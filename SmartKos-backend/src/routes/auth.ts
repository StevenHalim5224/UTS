import bcrypt from "bcryptjs";
import { Router } from "express";
import jwt from "jsonwebtoken";
import type { User } from "@prisma/client";
import { env } from "../config/env.js";
import { ApiError } from "../lib/api-error.js";
import { todayDate } from "../lib/dates.js";
import { asyncHandler } from "../lib/http.js";
import { catatGagalLogin, hapusRiwayatLogin, sisaBlokirLogin } from "../lib/login-limit.js";
import { varianNomorHp } from "../lib/nomor-hp.js";
import { SALT_ROUNDS } from "../lib/password.js";
import { prisma } from "../lib/prisma.js";
import { userToApi } from "../lib/serialize.js";
import {
  changePasswordSchema,
  klaimSchema,
  loginSchema,
  registerSchema,
} from "../lib/validation.js";
import { authenticate, authUserId, requirePenghuni } from "../middleware/auth.js";

export const authRouter = Router();


function buatToken(user: Pick<User, "id" | "role">): string {
  return jwt.sign({ role: user.role }, env.jwtSecret, {
    subject: user.id,
    expiresIn: env.jwtExpiresIn as jwt.SignOptions["expiresIn"],
  });
}

/** Cari data penghuni dari nomor HP (data terbaru lebih dulu). */
function cariPenghuniNomorHp(nomorHp: string) {
  return prisma.penghuni.findFirst({
    where: { nomorHp: { in: varianNomorHp(nomorHp) } },
    orderBy: { tanggalMasuk: "desc" },
    include: { kamar: true },
  });
}

authRouter.post(
  "/register",
  asyncHandler(async (req, res) => {
    const input = registerSchema.parse(req.body);

    const usernameDipakai = await prisma.user.findFirst({
      where: { username: { equals: input.username, mode: "insensitive" } },
      select: { id: true },
    });
    if (usernameDipakai) {
      throw ApiError.conflict("Username sudah terdaftar.");
    }

    const nomorHp = input.nomorHp;

    if (nomorHp) {
      const penghuniHp = await cariPenghuniNomorHp(nomorHp);
      if (penghuniHp) {
        const akunTertaut = await prisma.user.findFirst({
          where: { penghuniId: penghuniHp.id },
          select: { id: true },
        });
        if (akunTertaut) {
          throw ApiError.conflict("Nomor HP ini sudah terhubung ke akun lain.");
        }
      }

      const klaimMenunggu = await prisma.klaimAkun.findFirst({
        where: { nomorHp: { in: varianNomorHp(nomorHp) }, status: "MENUNGGU" },
        select: { id: true },
      });
      if (klaimMenunggu) {
        throw ApiError.conflict(
          "Nomor HP ini sedang menunggu verifikasi admin. Hubungi admin kos.",
        );
      }
    }

    const user = await prisma.user.create({
      data: {
        nama: input.nama,
        username: input.username,
        password: await bcrypt.hash(input.password, SALT_ROUNDS),
        role: "PENGHUNI",
        ...(nomorHp
          ? { klaim: { create: { nomorHp, diajukanPada: todayDate() } } }
          : {}),
      },
      include: { klaim: true },
    });

    res.status(201).json({
      success: true,
      message: nomorHp
        ? "Registrasi berhasil. Permintaan penautan nomor HP dikirim ke admin untuk disetujui."
        : "Registrasi berhasil. Silakan login.",
      user: userToApi(user),
    });
  }),
);

authRouter.post(
  "/login",
  asyncHandler(async (req, res) => {
    const input = loginSchema.parse(req.body);
    const kunci = `${req.ip ?? "tanpa-ip"}|${input.username.toLowerCase()}`;

    const menitBlokir = sisaBlokirLogin(kunci);
    if (menitBlokir > 0) {
      throw ApiError.tooManyRequests(
        `Terlalu banyak percobaan login yang gagal. Coba lagi dalam ${menitBlokir} menit.`,
      );
    }

    const user = await prisma.user.findFirst({
      where: { username: { equals: input.username, mode: "insensitive" } },
      include: { klaim: true },
    });

    const cocok = user ? await bcrypt.compare(input.password, user.password) : false;
    if (!user || !cocok) {
      catatGagalLogin(kunci);
      throw ApiError.unauthorized("Username atau Password salah.");
    }

    hapusRiwayatLogin(kunci);

    res.json({
      success: true,
      message: "Login berhasil.",
      token: buatToken(user),
      user: userToApi(user),
    });
  }),
);

authRouter.post("/logout", (_req, res) => {
  // JWT bersifat stateless: klien cukup membuang token yang tersimpan.
  res.json({ success: true, message: "Logout berhasil." });
});

authRouter.get(
  "/me",
  authenticate,
  asyncHandler(async (req, res) => {
    const user = await prisma.user.findUnique({
      where: { id: authUserId(req) },
      include: { klaim: true },
    });
    if (!user) throw ApiError.unauthorized("Akun tidak ditemukan.");
    res.json({ success: true, user: userToApi(user) });
  }),
);

authRouter.patch(
  "/password",
  authenticate,
  asyncHandler(async (req, res) => {
    const input = changePasswordSchema.parse(req.body);
    const userId = authUserId(req);

    const user = await prisma.user.findUnique({ where: { id: userId } });
    if (!user) throw ApiError.unauthorized("Akun tidak ditemukan.");

    if (user.role === "ADMIN") {
      throw ApiError.forbidden(
        "Password akun administrator bersifat tetap dan tidak dapat diubah.",
      );
    }

    const cocok = await bcrypt.compare(input.lama, user.password);
    if (!cocok) throw ApiError.badRequest("Password lama tidak sesuai.");
    if (input.lama === input.baru) {
      throw ApiError.badRequest("Password baru harus berbeda dari password lama.");
    }

    await prisma.user.update({
      where: { id: userId },
      data: { password: await bcrypt.hash(input.baru, SALT_ROUNDS), harusGantiPassword: false },
    });

    res.json({ success: true, message: "Password berhasil diubah." });
  }),
);

/** Penghuni mengajukan penautan akun ke data penghuni (butuh persetujuan admin). */
authRouter.post(
  "/klaim",
  authenticate,
  requirePenghuni,
  asyncHandler(async (req, res) => {
    const input = klaimSchema.parse(req.body);
    const userId = authUserId(req);

    const user = await prisma.user.findUnique({
      where: { id: userId },
      include: { klaim: true },
    });
    if (!user) throw ApiError.unauthorized("Akun tidak ditemukan.");
    if (user.penghuniId) {
      throw ApiError.conflict("Akun Anda sudah terhubung ke data penghuni.");
    }
    if (user.klaim?.status === "MENUNGGU") {
      throw ApiError.conflict(
        "Permintaan sebelumnya masih menunggu persetujuan admin.",
      );
    }

    const penghuniHp = await cariPenghuniNomorHp(input.nomorHp);
    if (penghuniHp) {
      const akunLain = await prisma.user.findFirst({
        where: { penghuniId: penghuniHp.id, id: { not: userId } },
        select: { id: true },
      });
      if (akunLain) {
        throw ApiError.conflict("Nomor HP ini sudah terhubung ke akun lain.");
      }
    }

    await prisma.klaimAkun.upsert({
      where: { userId },
      create: { userId, nomorHp: input.nomorHp, diajukanPada: todayDate() },
      update: {
        nomorHp: input.nomorHp,
        status: "MENUNGGU",
        diajukanPada: todayDate(),
        diputuskanPada: null,
        catatan: null,
      },
    });

    res.status(201).json({
      success: true,
      message:
        "Permintaan penautan dikirim. Admin akan memeriksa dan menyetujuinya.",
    });
  }),
);

authRouter.delete(
  "/klaim",
  authenticate,
  requirePenghuni,
  asyncHandler(async (req, res) => {
    const userId = authUserId(req);
    const klaim = await prisma.klaimAkun.findUnique({ where: { userId } });
    if (!klaim || klaim.status !== "MENUNGGU") {
      throw ApiError.badRequest("Tidak ada permintaan yang aktif.");
    }

    await prisma.klaimAkun.delete({ where: { userId } });
    res.json({ success: true, message: "Permintaan penautan dibatalkan." });
  }),
);

import bcrypt from "bcryptjs";
import { Router } from "express";
import { ApiError } from "../lib/api-error.js";
import { parseDateOnly, todayDate, toDateOnly } from "../lib/dates.js";
import { asyncHandler, param } from "../lib/http.js";
import { varianNomorHp } from "../lib/nomor-hp.js";
import { buatPasswordSementara, SALT_ROUNDS } from "../lib/password.js";
import { prisma } from "../lib/prisma.js";
import { penghuniToApi } from "../lib/serialize.js";
import { penghuniSchema } from "../lib/validation.js";
import { authenticate, authUserId, requireAdmin } from "../middleware/auth.js";

export const penghuniRouter = Router();

penghuniRouter.use(authenticate);

/** Admin melihat semua penghuni; penghuni hanya melihat data miliknya. */
penghuniRouter.get(
  "/",
  asyncHandler(async (req, res) => {
    const user = req.authUser!;
    const where =
      user.role === "ADMIN"
        ? {}
        : { user: { is: { id: authUserId(req) } } };

    const daftar = await prisma.penghuni.findMany({
      where,
      orderBy: { tanggalMasuk: "desc" },
      include: { user: { select: { id: true } } },
    });

    res.json({ success: true, data: daftar.map(penghuniToApi) });
  }),
);

/** Nomor HP tidak boleh dipakai dua penghuni aktif. */
async function pastikanNomorHpBebas(nomorHp: string, kecualiId?: string) {
  const bentrok = await prisma.penghuni.findFirst({
    where: {
      nomorHp: { in: varianNomorHp(nomorHp) },
      statusAktif: true,
      ...(kecualiId ? { id: { not: kecualiId } } : {}),
    },
    select: { id: true },
  });
  if (bentrok) {
    throw ApiError.conflict("Nomor HP sudah dipakai penghuni aktif lain.");
  }
}

/** Sinkronkan status kamar berdasarkan penghuni aktif yang menempatinya. */
async function sinkronStatusKamar(kamarId: string | null) {
  if (!kamarId) return;
  const aktif = await prisma.penghuni.count({
    where: { kamarId, statusAktif: true },
  });
  await prisma.kamar.update({
    where: { id: kamarId },
    data: { status: aktif > 0 ? "TERISI" : "KOSONG" },
  });
}

penghuniRouter.post(
  "/",
  requireAdmin,
  asyncHandler(async (req, res) => {
    const input = penghuniSchema.parse(req.body);
    await pastikanNomorHpBebas(input.nomorHp);

    const kamar = await prisma.kamar.findUnique({ where: { id: input.kamarId } });
    if (!kamar) throw ApiError.badRequest("Kamar yang dipilih tidak ditemukan.");
    if (kamar.status !== "KOSONG") {
      throw ApiError.conflict(`Kamar ${kamar.nomor} sudah terisi. Pilih kamar lain.`);
    }

    const penghuni = await prisma.$transaction(async (tx) => {
      const baru = await tx.penghuni.create({
        data: {
          nama: input.nama,
          nomorHp: input.nomorHp,
          username: input.nomorHp,
          kamarId: kamar.id,
          tanggalMasuk: input.tanggalMasuk
            ? parseDateOnly(input.tanggalMasuk)
            : todayDate(),
          statusAktif: true,
        },
      });
      await tx.kamar.update({
        where: { id: kamar.id },
        data: { status: "TERISI" },
      });
      return baru;
    });

    res.status(201).json({
      success: true,
      message: `${penghuni.nama} ditambahkan ke Kamar ${kamar.nomor}.`,
      data: penghuniToApi(penghuni),
    });
  }),
);

penghuniRouter.patch(
  "/:id",
  requireAdmin,
  asyncHandler(async (req, res) => {
    const input = penghuniSchema.parse(req.body);
    const target = await prisma.penghuni.findUnique({ where: { id: param(req, "id") } });
    if (!target) throw ApiError.notFound("Data penghuni tidak ditemukan.");
    if (!target.statusAktif) {
      throw ApiError.conflict(
        "Penghuni yang sudah keluar tidak dapat diedit. Hapus datanya bila sudah tidak diperlukan.",
      );
    }

    await pastikanNomorHpBebas(input.nomorHp, target.id);

    const kamarBaru = await prisma.kamar.findUnique({ where: { id: input.kamarId } });
    if (!kamarBaru) throw ApiError.badRequest("Kamar yang dipilih tidak ditemukan.");

    const pindah = kamarBaru.id !== target.kamarId;
    if (pindah && kamarBaru.status !== "KOSONG") {
      throw ApiError.conflict(
        `Kamar ${kamarBaru.nomor} sudah terisi. Pilih kamar kosong.`,
      );
    }

    const updated = await prisma.$transaction(async (tx) => {
      const hasil = await tx.penghuni.update({
        where: { id: target.id },
        data: {
          nama: input.nama,
          nomorHp: input.nomorHp,
          kamarId: kamarBaru.id,
          ...(target.username === target.nomorHp
            ? { username: input.nomorHp }
            : {}),
        },
      });

      if (pindah) {
        await tx.kamar.update({
          where: { id: kamarBaru.id },
          data: { status: "TERISI" },
        });
      }

      return hasil;
    });

    if (pindah && target.kamarId) {
      await sinkronStatusKamar(target.kamarId);
    }

    res.json({
      success: true,
      message: pindah
        ? `${updated.nama} dipindahkan ke Kamar ${kamarBaru.nomor}. Tagihan yang sudah terbit tidak berubah.`
        : `Data ${updated.nama} diperbarui.`,
      data: penghuniToApi(updated),
    });
  }),
);

penghuniRouter.post(
  "/:id/checkout",
  requireAdmin,
  asyncHandler(async (req, res) => {
    const target = await prisma.penghuni.findUnique({ where: { id: param(req, "id") } });
    if (!target) throw ApiError.notFound("Data penghuni tidak ditemukan.");
    if (!target.statusAktif) throw ApiError.conflict("Penghuni ini sudah checkout.");

    const updated = await prisma.penghuni.update({
      where: { id: target.id },
      data: { statusAktif: false, tanggalKeluar: todayDate() },
    });

    await sinkronStatusKamar(target.kamarId);

    res.json({
      success: true,
      message: `${target.nama} berhasil checkout.`,
      data: penghuniToApi(updated),
    });
  }),
);

/** Admin mereset password akun penghuni menjadi password sementara sekali pakai. */
penghuniRouter.post(
  "/:id/reset-password",
  requireAdmin,
  asyncHandler(async (req, res) => {
    const target = await prisma.penghuni.findUnique({
      where: { id: param(req, "id") },
      include: { user: { select: { id: true, role: true } } },
    });
    if (!target) throw ApiError.notFound("Data penghuni tidak ditemukan.");
    if (!target.user) {
      throw ApiError.conflict("Penghuni ini belum punya akun untuk direset.");
    }
    if (target.user.role === "ADMIN") {
      throw ApiError.forbidden(
        "Password akun administrator bersifat tetap dan tidak dapat diubah.",
      );
    }

    const passwordSementara = buatPasswordSementara(10);
    await prisma.user.update({
      where: { id: target.user.id },
      data: {
        password: await bcrypt.hash(passwordSementara, SALT_ROUNDS),
        harusGantiPassword: true,
      },
    });

    res.json({
      success: true,
      message: `Password ${target.nama} berhasil direset. Berikan password sementara ke penghuni.`,
      passwordSementara,
    });
  }),
);

penghuniRouter.delete(
  "/:id",
  requireAdmin,
  asyncHandler(async (req, res) => {
    const target = await prisma.penghuni.findUnique({ where: { id: param(req, "id") } });
    if (!target) throw ApiError.notFound("Data penghuni tidak ditemukan.");
    if (target.statusAktif) {
      throw ApiError.conflict("Checkout penghuni dulu sebelum menghapus datanya.");
    }

    // Relasi tagihan, transaksi, dan akun dilepas otomatis (onDelete: SetNull),
    // jadi riwayat keuangan tetap tersimpan.
    await prisma.penghuni.delete({ where: { id: target.id } });

    res.json({
      success: true,
      message: `Data ${target.nama} dihapus${
        toDateOnly(target.tanggalKeluar)
          ? ` (keluar ${toDateOnly(target.tanggalKeluar)})`
          : ""
      }.`,
    });
  }),
);

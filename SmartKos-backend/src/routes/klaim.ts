import { Router } from "express";
import { ApiError } from "../lib/api-error.js";
import { todayDate, toDateOnly } from "../lib/dates.js";
import { asyncHandler, param } from "../lib/http.js";
import { varianNomorHp } from "../lib/nomor-hp.js";
import { prisma } from "../lib/prisma.js";
import { klaimDecisionSchema } from "../lib/validation.js";
import { authenticate, requireAdmin } from "../middleware/auth.js";

export const klaimRouter = Router();

klaimRouter.use(authenticate, requireAdmin);

/** Daftar permintaan penautan yang belum diputuskan. */
klaimRouter.get(
  "/",
  asyncHandler(async (_req, res) => {
    const daftar = await prisma.klaimAkun.findMany({
      where: { status: "MENUNGGU" },
      orderBy: { diajukanPada: "asc" },
      include: { user: { select: { id: true, nama: true, username: true } } },
    });

    const data = await Promise.all(
      daftar.map(async (klaim) => {
        const target = await prisma.penghuni.findFirst({
          where: { nomorHp: { in: varianNomorHp(klaim.nomorHp) } },
          orderBy: { tanggalMasuk: "desc" },
          include: { kamar: { select: { nomor: true } } },
        });

        const sudahDipakai = target
          ? Boolean(
              await prisma.user.findFirst({
                where: { penghuniId: target.id, id: { not: klaim.userId } },
                select: { id: true },
              }),
            )
          : false;

        return {
          userId: klaim.userId,
          nama: klaim.user.nama,
          username: klaim.user.username,
          nomorHp: klaim.nomorHp,
          diajukanPada: toDateOnly(klaim.diajukanPada) ?? "",
          penghuniNama: target?.nama ?? null,
          nomorKamar: target?.kamar?.nomor ?? null,
          statusPenghuni: target
            ? target.statusAktif
              ? "Aktif"
              : "Tidak aktif"
            : "Tidak ditemukan",
          sudahDipakai,
        };
      }),
    );

    res.json({ success: true, data });
  }),
);

klaimRouter.post(
  "/:userId",
  asyncHandler(async (req, res) => {
    const input = klaimDecisionSchema.parse(req.body);
    const userId = param(req, "userId");
    const catatan = input.catatan?.trim() || undefined;

    const user = await prisma.user.findUnique({
      where: { id: userId },
      include: { klaim: true },
    });
    if (!user?.klaim || user.klaim.status !== "MENUNGGU") {
      throw ApiError.notFound("Permintaan ini sudah diproses atau tidak ditemukan.");
    }

    if (!input.setujui) {
      await prisma.klaimAkun.update({
        where: { userId },
        data: {
          status: "DITOLAK",
          diputuskanPada: todayDate(),
          catatan: catatan ?? null,
        },
      });
      res.json({
        success: true,
        message: `Permintaan ${user.nama} ditolak.`,
      });
      return;
    }

    const target = await prisma.penghuni.findFirst({
      where: { nomorHp: { in: varianNomorHp(user.klaim.nomorHp) } },
      orderBy: { tanggalMasuk: "desc" },
      include: { kamar: { select: { nomor: true } } },
    });

    if (!target) {
      throw ApiError.badRequest(
        "Belum ada data penghuni dengan nomor HP tersebut. Tambahkan penghuni dulu, lalu setujui klaimnya.",
      );
    }
    if (!target.statusAktif) {
      throw ApiError.conflict(
        "Data penghuni dengan nomor HP tersebut sudah tidak aktif.",
      );
    }

    const akunLain = await prisma.user.findFirst({
      where: { penghuniId: target.id, id: { not: userId } },
      select: { id: true },
    });
    if (akunLain) {
      throw ApiError.conflict("Data penghuni ini sudah terhubung ke akun lain.");
    }

    await prisma.$transaction([
      prisma.user.update({
        where: { id: userId },
        data: { penghuniId: target.id },
      }),
      prisma.klaimAkun.update({
        where: { userId },
        data: {
          status: "DISETUJUI",
          diputuskanPada: todayDate(),
          catatan: catatan ?? null,
        },
      }),
      prisma.penghuni.update({
        where: { id: target.id },
        data: { username: target.username || user.username },
      }),
    ]);

    res.json({
      success: true,
      message: `Klaim ${user.nama} disetujui${
        target.kamar ? ` untuk Kamar ${target.kamar.nomor}` : ""
      }.`,
    });
  }),
);

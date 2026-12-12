import { Router } from "express";
import { asyncHandler } from "../lib/http.js";
import { prisma } from "../lib/prisma.js";
import { authenticate, requireAdmin } from "../middleware/auth.js";

export const dashboardRouter = Router();

dashboardRouter.use(authenticate, requireAdmin);

/** Angka ringkas untuk halaman Ringkasan admin. */
dashboardRouter.get(
  "/summary",
  asyncHandler(async (_req, res) => {
    const [totalKamar, kamarTerisi, penghuniAktif, laporanTerbuka, keuangan] =
      await Promise.all([
        prisma.kamar.count(),
        prisma.kamar.count({ where: { status: "TERISI" } }),
        prisma.penghuni.count({ where: { statusAktif: true } }),
        prisma.keluhan.count({ where: { status: { not: "SELESAI" } } }),
        prisma.transaksi.groupBy({
          by: ["tipe"],
          _sum: { jumlah: true },
        }),
      ]);

    const pemasukan =
      keuangan.find((item) => item.tipe === "PEMASUKAN")?._sum.jumlah ?? 0;
    const pengeluaran =
      keuangan.find((item) => item.tipe === "PENGELUARAN")?._sum.jumlah ?? 0;

    res.json({
      success: true,
      data: {
        totalKamar,
        kamarTerisi,
        kamarKosong: totalKamar - kamarTerisi,
        penghuniAktif,
        laporanTerbuka,
        pemasukan,
        pengeluaran,
        saldoBersih: pemasukan - pengeluaran,
      },
    });
  }),
);

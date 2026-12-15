import { Router } from "express";
import { daftarBulanTerakhir, parseDateOnly } from "../lib/dates.js";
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

interface BarisGrafik {
  periode: string;
  total: bigint | number | string;
}

/** Total pemasukan per bulan selama 12 bulan terakhir (bulan tanpa data = 0). */
dashboardRouter.get(
  "/grafik",
  asyncHandler(async (_req, res) => {
    const bulan = daftarBulanTerakhir(12);
    const mulai = parseDateOnly(`${bulan[0]!.periode}-01`);

    const baris = await prisma.$queryRaw<BarisGrafik[]>`
      SELECT to_char("tanggal", 'YYYY-MM') AS periode, SUM("jumlah") AS total
      FROM "Transaksi"
      WHERE "tipe" = 'PEMASUKAN' AND "tanggal" >= ${mulai}
      GROUP BY 1
      ORDER BY 1
    `;

    const peta = new Map(baris.map((item) => [item.periode, Number(item.total)]));

    res.json({
      success: true,
      data: bulan.map((item) => ({
        ...item,
        pemasukan: peta.get(item.periode) ?? 0,
      })),
    });
  }),
);

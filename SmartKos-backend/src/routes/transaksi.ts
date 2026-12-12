import { Router } from "express";
import { parseDateOnly, todayDate } from "../lib/dates.js";
import { asyncHandler } from "../lib/http.js";
import { prisma } from "../lib/prisma.js";
import { tipeTransaksiToDb, transaksiToApi } from "../lib/serialize.js";
import { transaksiSchema } from "../lib/validation.js";
import { authenticate, authUserId, requireAdmin } from "../middleware/auth.js";

export const transaksiRouter = Router();

transaksiRouter.use(authenticate);

/**
 * Keuangan hanya untuk admin. Akun penghuni menerima daftar kosong (bukan
 * error) supaya halaman dashboard-nya tetap bisa memuat data lain.
 */
transaksiRouter.get(
  "/",
  asyncHandler(async (req, res) => {
    const me = await prisma.user.findUnique({
      where: { id: authUserId(req) },
      select: { role: true },
    });
    if (me?.role !== "ADMIN") {
      res.json({ success: true, data: [] });
      return;
    }

    const daftar = await prisma.transaksi.findMany({
      orderBy: [{ tanggal: "desc" }, { createdAt: "desc" }],
    });
    res.json({ success: true, data: daftar.map(transaksiToApi) });
  }),
);

transaksiRouter.post(
  "/",
  requireAdmin,
  asyncHandler(async (req, res) => {
    const input = transaksiSchema.parse(req.body);

    const transaksi = await prisma.transaksi.create({
      data: {
        keterangan: input.keterangan,
        jumlah: input.jumlah,
        tipe: tipeTransaksiToDb[input.tipe]!,
        tanggal: input.tanggal ? parseDateOnly(input.tanggal) : todayDate(),
      },
    });

    res.status(201).json({
      success: true,
      message: "Transaksi berhasil ditambahkan.",
      data: transaksiToApi(transaksi),
    });
  }),
);

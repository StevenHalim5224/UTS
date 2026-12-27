import { Router, type Request } from "express";
import type { Tagihan } from "@prisma/client";
import { env } from "../config/env.js";
import { ApiError } from "../lib/api-error.js";
import { currentPeriode, dueDateForPeriode, todayDate } from "../lib/dates.js";
import { labelPeriode } from "../lib/format-periode.js";
import { asyncHandler, param } from "../lib/http.js";
import {
  buatTokenSnap,
  cekStatusMidtrans,
  klasifikasiStatus,
} from "../lib/midtrans.js";
import { prisma } from "../lib/prisma.js";
import { tagihanToApi } from "../lib/serialize.js";
import { uploadBuktiTransfer } from "../lib/upload.js";
import { bayarSchema, verifikasiSchema } from "../lib/validation.js";
import { authenticate, authUserId, requireAdmin, requirePenghuni } from "../middleware/auth.js";

export const tagihanRouter = Router();

tagihanRouter.use(authenticate);

async function profilSaya(userId: string) {
  return prisma.user.findUnique({
    where: { id: userId },
    select: { role: true, penghuniId: true },
  });
}

/** Admin melihat semua tagihan; penghuni hanya tagihan miliknya. */
tagihanRouter.get(
  "/",
  asyncHandler(async (req, res) => {
    const me = await profilSaya(authUserId(req));
    const daftar = await prisma.tagihan.findMany({
      where:
        me?.role === "ADMIN"
          ? {}
          : { penghuniId: me?.penghuniId ?? "00000000-0000-0000-0000-000000000000" },
      orderBy: [{ periode: "desc" }, { namaPenghuni: "asc" }],
    });
    res.json({ success: true, data: daftar.map(tagihanToApi) });
  }),
);

/** Terbitkan tagihan bulan berjalan untuk semua penghuni aktif. */
tagihanRouter.post(
  "/generate",
  requireAdmin,
  asyncHandler(async (_req, res) => {
    const periode = currentPeriode();
    const aktif = await prisma.penghuni.findMany({
      where: { statusAktif: true },
      include: { kamar: true },
    });

    const sudahAda = new Set(
      (
        await prisma.tagihan.findMany({
          where: { periode },
          select: { penghuniId: true },
        })
      )
        .map((item) => item.penghuniId)
        .filter((id): id is string => Boolean(id)),
    );

    let dibuat = 0;
    let dilewati = 0;

    for (const penghuni of aktif) {
      if (sudahAda.has(penghuni.id)) continue;
      if (!penghuni.kamar) {
        dilewati += 1;
        continue;
      }

      await prisma.tagihan.create({
        data: {
          penghuniId: penghuni.id,
          namaPenghuni: penghuni.nama,
          kamarId: penghuni.kamar.id,
          nomorKamar: penghuni.kamar.nomor,
          periode,
          tanggalJatuhTempo: dueDateForPeriode(periode, penghuni.tanggalMasuk.getUTCDate()),
          jumlah: penghuni.kamar.harga,
          status: "BELUM_DIBAYAR",
        },
      });
      dibuat += 1;
    }

    res.json({
      success: true,
      message:
        dibuat > 0
          ? `${dibuat} tagihan ${labelPeriode(periode)} dibuat.`
          : `Tagihan ${labelPeriode(periode)} sudah dibuat untuk semua penghuni aktif.`,
      dibuat,
      dilewati,
      periode,
    });
  }),
);

/** Penghuni mengirim konfirmasi pembayaran tunai (bukti transfer opsional). */
tagihanRouter.post(
  "/:id/bayar",
  requirePenghuni,
  uploadBuktiTransfer.single("bukti"),
  asyncHandler(async (req, res) => {
    const input = bayarSchema.parse(req.body);
    const me = await profilSaya(authUserId(req));
    if (!me?.penghuniId) {
      throw ApiError.forbidden("Akun Anda belum terhubung ke data penghuni.");
    }

    const tagihan = await prisma.tagihan.findUnique({
      where: { id: param(req, "id") },
      include: { penghuni: { select: { statusAktif: true } } },
    });
    if (!tagihan) throw ApiError.notFound("Tagihan tidak ditemukan.");
    if (tagihan.penghuniId !== me.penghuniId) {
      throw ApiError.forbidden("Anda hanya dapat membayar tagihan milik sendiri.");
    }
    if (tagihan.penghuni && !tagihan.penghuni.statusAktif) {
      throw ApiError.conflict(
        "Penghuni yang sudah checkout tidak bisa mengirim pembayaran.",
      );
    }
    if (tagihan.status !== "BELUM_DIBAYAR") {
      throw ApiError.conflict("Tagihan ini tidak berada pada status Belum Dibayar.");
    }

    const updated = await prisma.tagihan.update({
      where: { id: tagihan.id },
      data: {
        status: "MENUNGGU_VERIFIKASI",
        tanggalBayar: todayDate(),
        metode: input.metode,
        catatan: input.catatan?.trim() || null,
        ...(req.file ? { buktiTransfer: req.file.filename } : {}),
      },
    });

    res.json({
      success: true,
      message:
        "Konfirmasi pembayaran terkirim. Admin akan memverifikasi dalam 1x24 jam.",
      data: tagihanToApi(updated),
    });
  }),
);

/** Tagihan milik penghuni yang masih boleh dibayar. */
async function tagihanUntukDibayar(req: Request, penghuniId: string) {
  const tagihan = await prisma.tagihan.findUnique({
    where: { id: param(req, "id") },
    include: { penghuni: { select: { statusAktif: true } } },
  });

  if (!tagihan) throw ApiError.notFound("Tagihan tidak ditemukan.");
  if (tagihan.penghuniId !== penghuniId) {
    throw ApiError.forbidden("Anda hanya dapat membayar tagihan milik sendiri.");
  }
  if (tagihan.penghuni && !tagihan.penghuni.statusAktif) {
    throw ApiError.conflict(
      "Penghuni yang sudah checkout tidak bisa mengirim pembayaran.",
    );
  }
  if (tagihan.status !== "BELUM_DIBAYAR") {
    throw ApiError.conflict("Tagihan ini tidak berada pada status Belum Dibayar.");
  }
  return tagihan;
}

function buatOrderId(tagihanId: string) {
  return `SK-${tagihanId.slice(0, 8)}-${Date.now()}`;
}

function pesanMidtrans(error: unknown) {
  const detail = error instanceof Error ? error.message : "Kesalahan tidak diketahui";
  return `Gagal memproses pembayaran online: ${detail}`;
}

/** Buat pesanan Snap. Pesanan pending yang ada dipakai ulang agar tidak ada dua tagihan aktif. */
tagihanRouter.post(
  "/:id/midtrans",
  requirePenghuni,
  asyncHandler(async (req, res) => {
    if (!env.midtransAktif) {
      throw new ApiError(503, "Pembayaran online belum dikonfigurasi admin.");
    }
    const me = await profilSaya(authUserId(req));
    if (!me?.penghuniId) {
      throw ApiError.forbidden("Akun Anda belum terhubung ke data penghuni.");
    }
    const tagihan = await tagihanUntukDibayar(req, me.penghuniId);

    const orderLama =
      tagihan.midtransOrderId && tagihan.midtransStatus === "pending"
        ? tagihan.midtransOrderId
        : null;

    let orderId = orderLama ?? buatOrderId(tagihan.id);
    let token: string;

    try {
      token = await buatTokenSnap(orderId, tagihan.jumlah);
    } catch (error) {
      if (!orderLama) throw new ApiError(502, pesanMidtrans(error));

      orderId = buatOrderId(tagihan.id);
      try {
        token = await buatTokenSnap(orderId, tagihan.jumlah);
      } catch (errorBaru) {
        throw new ApiError(502, pesanMidtrans(errorBaru));
      }
    }

    await prisma.tagihan.update({
      where: { id: tagihan.id },
      data: {
        midtransOrderId: orderId,
        midtransToken: token,
        midtransStatus: "pending",
      },
    });

    res.json({
      success: true,
      message: "Pesanan pembayaran online dibuat.",
      data: { orderId, token, clientKey: env.midtransClientkey },
    });
  }),
);

/** Tandai tagihan Lunas dan catat pemasukan sekali saja. */
async function lunasTagihan(tagihan: Tagihan, metode: string, statusMidtrans: string) {
  return prisma.$transaction(async (tx) => {
    const sudahAda = await tx.transaksi.findUnique({
      where: { tagihanId: tagihan.id },
    });
    const hasil = await tx.tagihan.update({
      where: { id: tagihan.id },
      data: {
        status: "LUNAS",
        tanggalBayar: todayDate(),
        metode,
        midtransStatus: statusMidtrans,
      },
    });
    if (!sudahAda) {
      await tx.transaksi.create({
        data: {
          keterangan: `Pembayaran sewa ${labelPeriode(tagihan.periode)} - ${tagihan.namaPenghuni}`,
          jumlah: tagihan.jumlah,
          tipe: "PEMASUKAN",
          tanggal: todayDate(),
          tagihanId: tagihan.id,
        },
      });
    }
    return hasil;
  });
}

/** Tanya status pesanan ke Midtrans lalu perbarui tagihan. */
tagihanRouter.post(
  "/:id/cek-status",
  requirePenghuni,
  asyncHandler(async (req, res) => {
    const me = await profilSaya(authUserId(req));
    if (!me?.penghuniId) {
      throw ApiError.forbidden("Akun Anda belum terhubung ke data penghuni.");
    }
    const tagihan = await prisma.tagihan.findUnique({
      where: { id: param(req, "id") },
    });
    if (!tagihan) throw ApiError.notFound("Tagihan tidak ditemukan.");
    if (tagihan.penghuniId !== me.penghuniId) {
      throw ApiError.forbidden("Anda hanya dapat membayar tagihan milik sendiri.");
    }

    if (tagihan.status === "LUNAS") {
      res.json({
        success: true,
        message: "Tagihan ini sudah lunas.",
        data: tagihanToApi(tagihan),
      });
      return;
    }
    if (tagihan.status !== "BELUM_DIBAYAR") {
      throw ApiError.conflict("Tagihan ini sedang menunggu verifikasi admin.");
    }
    if (!tagihan.midtransToken || !tagihan.midtransOrderId) {
      throw ApiError.conflict(
        "Belum ada pesanan pembayaran online untuk tagihan ini.",
      );
    }

    let status;
    try {
      status = await cekStatusMidtrans(
        tagihan.midtransToken,
        tagihan.midtransOrderId,
      );
    } catch (error) {
      throw new ApiError(502, pesanMidtrans(error));
    }

    const hasil = klasifikasiStatus(status);
    if (hasil === "LUNAS") {
      const updated = await lunasTagihan(
        tagihan,
        "Bayar online (Midtrans)",
        status.transactionStatus,
      );
      res.json({
        success: true,
        message: "Pembayaran berhasil. Tagihan sudah lunas.",
        data: tagihanToApi(updated),
      });
      return;
    }

    const updated = await prisma.tagihan.update({
      where: { id: tagihan.id },
      data: {
        midtransStatus: hasil === "PENDING" ? "pending" : status.transactionStatus,
      },
    });
    res.json({
      success: true,
      message:
        hasil === "PENDING"
          ? "Pembayaran belum selesai. Selesaikan pembayaran lalu klik Cek status."
          : "Pembayaran gagal atau kadaluwarsa. Silakan buat pembayaran baru.",
      data: tagihanToApi(updated),
    });
  }),
);

/** Admin menyetujui (tagihan Lunas + transaksi masuk) atau menolak pembayaran. */
tagihanRouter.post(
  "/:id/verifikasi",
  requireAdmin,
  asyncHandler(async (req, res) => {
    const input = verifikasiSchema.parse(req.body);

    const tagihan = await prisma.tagihan.findUnique({ where: { id: param(req, "id") } });
    if (!tagihan) throw ApiError.notFound("Tagihan tidak ditemukan.");
    if (tagihan.status !== "MENUNGGU_VERIFIKASI") {
      throw ApiError.conflict("Tagihan ini tidak sedang menunggu verifikasi.");
    }

    if (!input.setujui) {
      const updated = await prisma.tagihan.update({
        where: { id: tagihan.id },
        data: {
          status: "BELUM_DIBAYAR",
          tanggalBayar: null,
          metode: null,
          catatan: null,
          buktiTransfer: null,
        },
      });
      res.json({
        success: true,
        message: `Pembayaran ${tagihan.namaPenghuni} ditolak. Tagihan kembali Belum Dibayar.`,
        data: tagihanToApi(updated),
      });
      return;
    }

    const updated = await prisma.$transaction(async (tx) => {
      const hasil = await tx.tagihan.update({
        where: { id: tagihan.id },
        data: { status: "LUNAS", tanggalBayar: tagihan.tanggalBayar ?? todayDate() },
      });

      await tx.transaksi.create({
        data: {
          keterangan: `Pembayaran sewa ${labelPeriode(tagihan.periode)} - ${tagihan.namaPenghuni}`,
          jumlah: tagihan.jumlah,
          tipe: "PEMASUKAN",
          tanggal: todayDate(),
          tagihanId: tagihan.id,
        },
      });

      return hasil;
    });

    res.json({
      success: true,
      message: `Pembayaran ${tagihan.namaPenghuni} diverifikasi dan masuk ke pemasukan.`,
      data: tagihanToApi(updated),
    });
  }),
);

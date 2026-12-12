import { Router } from "express";
import { ApiError } from "../lib/api-error.js";
import { todayDate } from "../lib/dates.js";
import { asyncHandler, param } from "../lib/http.js";
import { prisma } from "../lib/prisma.js";
import { keluhanToApi, statusKeluhanToDb } from "../lib/serialize.js";
import { keluhanSchema, keluhanStatusSchema } from "../lib/validation.js";
import { authenticate, authUserId, requireAdmin } from "../middleware/auth.js";

export const keluhanRouter = Router();

keluhanRouter.use(authenticate);

/** Admin melihat semua laporan; penghuni hanya laporan kamarnya. */
keluhanRouter.get(
  "/",
  asyncHandler(async (req, res) => {
    const me = await prisma.user.findUnique({
      where: { id: authUserId(req) },
      select: {
        role: true,
        penghuni: { select: { kamarId: true, statusAktif: true } },
      },
    });

    const where =
      me?.role === "ADMIN"
        ? {}
        : { kamarId: me?.penghuni?.kamarId ?? "00000000-0000-0000-0000-000000000000" };

    const daftar = await prisma.keluhan.findMany({
      where,
      orderBy: { tanggal: "desc" },
    });
    res.json({ success: true, data: daftar.map(keluhanToApi) });
  }),
);

keluhanRouter.post(
  "/",
  asyncHandler(async (req, res) => {
    const input = keluhanSchema.parse(req.body);
    const userId = authUserId(req);

    const me = await prisma.user.findUnique({
      where: { id: userId },
      select: {
        role: true,
        penghuni: { select: { kamarId: true, statusAktif: true } },
      },
    });

    // Laporan keluhan dibuat oleh penghuni; admin hanya menindaklanjuti.
    if (me?.role === "ADMIN") {
      throw ApiError.forbidden("Laporan keluhan dibuat oleh penghuni.");
    }
    if (!me?.penghuni?.kamarId) {
      throw ApiError.forbidden("Akun Anda belum terhubung ke kamar.");
    }
    if (!me.penghuni.statusAktif) {
      throw ApiError.conflict("Penghuni yang sudah checkout tidak bisa melapor.");
    }
    // Penghuni hanya boleh melapor untuk kamarnya sendiri.
    const kamarId = me.penghuni.kamarId;

    const kamar = await prisma.kamar.findUnique({ where: { id: kamarId } });
    if (!kamar) throw ApiError.badRequest("Kamar laporan tidak ditemukan.");

    const keluhan = await prisma.keluhan.create({
      data: {
        kamarId: kamar.id,
        nomorKamar: kamar.nomor,
        kategori: input.kategori,
        deskripsi: input.deskripsi,
        status: "PENDING",
        tanggal: todayDate(),
      },
    });

    res.status(201).json({
      success: true,
      message: "Keluhan berhasil dikirim ke admin.",
      data: keluhanToApi(keluhan),
    });
  }),
);

/** Admin memajukan status: Pending -> Proses -> Selesai. */
keluhanRouter.patch(
  "/:id/status",
  requireAdmin,
  asyncHandler(async (req, res) => {
    const input = keluhanStatusSchema.parse(req.body);
    const target = await prisma.keluhan.findUnique({ where: { id: param(req, "id") } });
    if (!target) throw ApiError.notFound("Laporan tidak ditemukan.");
    if (target.status === "SELESAI") {
      throw ApiError.conflict(
        "Laporan ini sudah selesai dan tidak bisa dimajukan lagi.",
      );
    }

    const urutan = { PENDING: 0, PROSES: 1, SELESAI: 2 } as const;
    const tujuan = statusKeluhanToDb[input.status]!;
    if (urutan[tujuan] <= urutan[target.status]) {
      throw ApiError.badRequest(
        "Status laporan hanya bisa dimajukan: Pending -> Proses -> Selesai.",
      );
    }

    const updated = await prisma.keluhan.update({
      where: { id: target.id },
      data: { status: tujuan },
    });

    res.json({
      success: true,
      message: `Status laporan diubah ke ${input.status}.`,
      data: keluhanToApi(updated),
    });
  }),
);

/** Admin boleh menghapus laporan mana pun; penghuni hanya laporan kamarnya. */
keluhanRouter.delete(
  "/:id",
  asyncHandler(async (req, res) => {
    const userId = authUserId(req);
    const me = await prisma.user.findUnique({
      where: { id: userId },
      select: { role: true, penghuni: { select: { kamarId: true } } },
    });

    const target = await prisma.keluhan.findUnique({ where: { id: param(req, "id") } });
    if (!target) throw ApiError.notFound("Laporan tidak ditemukan.");

    if (me?.role !== "ADMIN") {
      if (!me?.penghuni?.kamarId || target.kamarId !== me.penghuni.kamarId) {
        throw ApiError.forbidden("Anda hanya dapat menghapus laporan kamar Anda.");
      }
    }

    await prisma.keluhan.delete({ where: { id: target.id } });
    res.json({ success: true, message: "Laporan keluhan dihapus." });
  }),
);

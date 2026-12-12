import { Router } from "express";
import { ApiError } from "../lib/api-error.js";
import { asyncHandler, param } from "../lib/http.js";
import { kamarIdUntukNomor, nomorTidakBisaJadiId } from "../lib/kamar-id.js";
import { prisma } from "../lib/prisma.js";
import { kamarToApi } from "../lib/serialize.js";
import { kamarSchema } from "../lib/validation.js";
import { authenticate, requireAdmin } from "../middleware/auth.js";

export const kamarRouter = Router();

kamarRouter.use(authenticate);

/** Semua user yang login butuh daftar kamar (admin dan penghuni). */
kamarRouter.get(
  "/",
  asyncHandler(async (_req, res) => {
    const kamar = await prisma.kamar.findMany({ orderBy: { nomor: "asc" } });
    res.json({ success: true, data: kamar.map(kamarToApi) });
  }),
);

/** Nomor kamar unik tanpa peduli huruf besar/kecil. */
async function pastikanNomorUnik(nomor: string, kecualiId?: string) {
  const bentrok = await prisma.kamar.findFirst({
    where: {
      nomor: { equals: nomor, mode: "insensitive" },
      ...(kecualiId ? { id: { not: kecualiId } } : {}),
    },
    select: { id: true },
  });
  if (bentrok) {
    throw ApiError.conflict(`Kamar ${nomor} sudah ada. Gunakan nomor lain.`);
  }
}

/** ID kamar mengikuti nomor, jadi ID pun tidak boleh bertabrakan. */
async function pastikanIdBebas(id: string, kecualiId?: string) {
  const bentrok = await prisma.kamar.findFirst({
    where: { id, ...(kecualiId ? { NOT: { id: kecualiId } } : {}) },
    select: { id: true },
  });
  if (bentrok) {
    throw ApiError.conflict(`ID kamar ${id} sudah dipakai kamar lain.`);
  }
}

kamarRouter.post(
  "/",
  requireAdmin,
  asyncHandler(async (req, res) => {
    const input = kamarSchema.parse(req.body);
    if (nomorTidakBisaJadiId(input.nomor)) {
      throw ApiError.badRequest("Nomor kamar harus memuat huruf atau angka.");
    }
    await pastikanNomorUnik(input.nomor);

    const id = kamarIdUntukNomor(input.nomor);
    await pastikanIdBebas(id);

    const kamar = await prisma.kamar.create({
      data: { id, nomor: input.nomor, tipe: input.tipe, harga: input.harga },
    });

    res.status(201).json({
      success: true,
      message: `Kamar ${kamar.nomor} berhasil ditambahkan.`,
      data: kamarToApi(kamar),
    });
  }),
);

kamarRouter.patch(
  "/:id",
  requireAdmin,
  asyncHandler(async (req, res) => {
    const input = kamarSchema.parse(req.body);
    const target = await prisma.kamar.findUnique({ where: { id: param(req, "id") } });
    if (!target) throw ApiError.notFound("Kamar tidak ditemukan.");
    if (nomorTidakBisaJadiId(input.nomor)) {
      throw ApiError.badRequest("Nomor kamar harus memuat huruf atau angka.");
    }

    await pastikanNomorUnik(input.nomor, target.id);

    // Nomor berubah berarti ID ikut berubah; relasi ikut lewat ON UPDATE CASCADE.
    const idBaru = kamarIdUntukNomor(input.nomor);
    if (idBaru !== target.id) {
      await pastikanIdBebas(idBaru, target.id);
    }

    const kamar = await prisma.kamar.update({
      where: { id: target.id },
      data: {
        id: idBaru,
        nomor: input.nomor,
        tipe: input.tipe,
        harga: input.harga,
      },
    });

    res.json({
      success: true,
      message: `Kamar ${kamar.nomor} berhasil diperbarui.`,
      data: kamarToApi(kamar),
    });
  }),
);

kamarRouter.delete(
  "/:id",
  requireAdmin,
  asyncHandler(async (req, res) => {
    const target = await prisma.kamar.findUnique({
      where: { id: param(req, "id") },
      include: { penghuni: { where: { statusAktif: true }, select: { id: true } } },
    });
    if (!target) throw ApiError.notFound("Kamar tidak ditemukan.");
    if (target.penghuni.length > 0) {
      throw ApiError.conflict(
        `Kamar ${target.nomor} masih dihuni. Checkout penghuninya dulu.`,
      );
    }

    await prisma.kamar.delete({ where: { id: target.id } });
    res.json({ success: true, message: `Kamar ${target.nomor} dihapus.` });
  }),
);

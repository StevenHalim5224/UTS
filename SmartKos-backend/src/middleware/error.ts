import { Prisma } from "@prisma/client";
import multer from "multer";
import type { NextFunction, Request, Response } from "express";
import { ZodError } from "zod";
import { ApiError } from "../lib/api-error.js";

/** 404 untuk endpoint yang tidak dikenal. */
export function notFoundHandler(req: Request, res: Response) {
  res.status(404).json({
    success: false,
    message: `Endpoint ${req.method} ${req.originalUrl} tidak ditemukan.`,
  });
}

/** Tipe galat dari body-parser (JSON rusak, data terlalu besar). */
function tipeGalatBody(error: unknown): string | undefined {
  if (typeof error !== "object" || error === null) return undefined;
  const { type } = error as { type?: unknown };
  return typeof type === "string" ? type : undefined;
}

/** Semua error dikirim dengan bentuk yang sama: { success, message }. */
export function errorHandler(
  error: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction,
) {
  if (error instanceof ApiError) {
    res.status(error.status).json({
      success: false,
      message: error.message,
      ...(error.details ? { details: error.details } : {}),
    });
    return;
  }

  const tipeBody = tipeGalatBody(error);
  if (tipeBody === "entity.parse.failed") {
    res.status(400).json({ success: false, message: "Format data JSON tidak valid." });
    return;
  }
  if (tipeBody === "entity.too.large") {
    res.status(413).json({ success: false, message: "Ukuran data terlalu besar." });
    return;
  }

  if (error instanceof ZodError) {
    res.status(400).json({
      success: false,
      message: error.issues[0]?.message ?? "Data yang dikirim tidak valid.",
      details: error.issues.map((issue) => ({
        field: issue.path.join("."),
        message: issue.message,
      })),
    });
    return;
  }

  if (error instanceof multer.MulterError) {
    const pesan =
      error.code === "LIMIT_FILE_SIZE"
        ? "Ukuran file maksimal 5 MB."
        : "Unggah bukti transfer gagal. Periksa kembali file yang dikirim.";
    res.status(400).json({ success: false, message: pesan });
    return;
  }

  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    if (error.code === "P2002") {
      res.status(409).json({
        success: false,
        message: "Data serupa sudah ada. Periksa kembali isian Anda.",
      });
      return;
    }
    if (error.code === "P2025") {
      res.status(404).json({ success: false, message: "Data tidak ditemukan." });
      return;
    }
  }

  console.error("[error]", error);
  res.status(500).json({
    success: false,
    message: "Terjadi kesalahan pada server. Coba lagi beberapa saat lagi.",
  });
}

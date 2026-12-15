import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import multer from "multer";
import { env } from "../config/env.js";
import { ApiError } from "./api-error.js";

/** Folder penyimpanan bukti transfer (di luar folder publik frontend). */
export const uploadDir = path.resolve(process.cwd(), env.uploadDir);
fs.mkdirSync(uploadDir, { recursive: true });

const EKSTENSI: Record<string, string> = {
  "image/jpeg": ".jpg",
  "image/png": ".png",
  "image/webp": ".webp",
  "application/pdf": ".pdf",
};

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, uploadDir),
  filename: (_req, file, cb) => {
    const ext = EKSTENSI[file.mimetype] ?? path.extname(file.originalname);
    cb(null, `${Date.now()}-${crypto.randomUUID()}${ext}`);
  },
});

/** Bukti transfer: satu file gambar/PDF, maksimal 5 MB. */
export const uploadBuktiTransfer = multer({
  storage,
  limits: { fileSize: env.maxUploadBytes, files: 1 },
  fileFilter: (_req, file, cb) => {
    if (!EKSTENSI[file.mimetype]) {
      cb(ApiError.badRequest("Bukti transfer harus berupa gambar JPG/PNG/WEBP atau PDF."));
      return;
    }
    cb(null, true);
  },
});

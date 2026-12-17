import { z } from "zod";
import { normalisasiNomorHp } from "./nomor-hp.js";

/** Skema validasi input; pesan galat dipakai langsung oleh frontend. */

const teks = (label: string, min = 1, max = 255) =>
  z
    .string({ message: `${label} wajib diisi.` })
    .trim()
    .min(min, `${label} minimal ${min} karakter.`)
    .max(max, `${label} maksimal ${max} karakter.`);

const nomorHp = z
  .string({ message: "Nomor HP wajib diisi." })
  .transform((value) => normalisasiNomorHp(value))
  .refine((value) => /^628[1-35-9]\d{7,10}$/.test(value), {
    message: "Nomor HP tidak valid. Gunakan nomor HP Indonesia, contoh 812-3456-7890.",
  });

const tanggalIso = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Format tanggal harus YYYY-MM-DD.");

const email = z
  .string({ message: "Email wajib diisi." })
  .trim()
  .min(1, "Email wajib diisi.")
  .max(160, "Email maksimal 160 karakter.")
  .regex(/^[^\s@]+@[^\s@]+\.[^\s@]+$/, "Format email tidak valid.")
  .transform((value) => value.toLowerCase());

export const registerSchema = z.object({
  nama: teks("Nama", 2, 120),
  username: teks("Username", 3, 50),
  email,
  password: z
    .string({ message: "Password wajib diisi." })
    .min(6, "Password minimal 6 karakter."),
  nomorHp: nomorHp.optional(),
});

export const lupaPasswordSchema = z.object({
  identifier: teks("Username atau email", 3, 160),
});

export const emailSchema = z.object({ email });

export const loginSchema = z.object({
  username: teks("Username"),
  password: z.string({ message: "Password wajib diisi." }).min(1, "Password wajib diisi."),
});

export const changePasswordSchema = z.object({
  lama: z.string({ message: "Password lama wajib diisi." }).min(1, "Password lama wajib diisi."),
  baru: z.string({ message: "Password baru wajib diisi." }).min(6, "Password baru minimal 6 karakter."),
});

export const klaimSchema = z.object({ nomorHp });

export const klaimDecisionSchema = z.object({
  setujui: z.boolean({ message: "Keputusan klaim wajib diisi." }),
  catatan: z.string().trim().max(255).optional(),
});

export const kamarSchema = z.object({
  nomor: teks("Nomor kamar", 1, 20),
  tipe: teks("Tipe kamar", 1, 40),
  harga: z.coerce
    .number({ message: "Harga sewa harus berupa angka." })
    .int("Harga sewa harus bilangan bulat.")
    .positive("Harga sewa harus lebih dari 0."),
});

export const penghuniSchema = z.object({
  nama: teks("Nama", 2, 120),
  nomorHp,
  kamarId: teks("Kamar", 1, 60),
  tanggalMasuk: tanggalIso.optional(),
});

export const transaksiSchema = z.object({
  keterangan: teks("Keterangan", 1, 180),
  jumlah: z.coerce
    .number({ message: "Jumlah harus berupa angka." })
    .int("Jumlah harus bilangan bulat.")
    .positive("Jumlah harus lebih dari 0."),
  tipe: z.enum(["Pemasukan", "Pengeluaran"], {
    message: "Tipe transaksi harus Pemasukan atau Pengeluaran.",
  }),
  tanggal: tanggalIso.optional(),
});

export const keluhanSchema = z.object({
  kamarId: teks("Kamar", 1, 60),
  kategori: teks("Kategori", 1, 60),
  deskripsi: teks("Deskripsi", 1, 1000),
});

export const keluhanStatusSchema = z.object({
  status: z.enum(["Pending", "Proses", "Selesai"], {
    message: "Status harus Pending, Proses, atau Selesai.",
  }),
});

export const bayarSchema = z.object({
  metode: teks("Metode pembayaran", 1, 40),
  catatan: z.string().trim().max(500).optional(),
});

export const verifikasiSchema = z.object({
  setujui: z.boolean({ message: "Keputusan verifikasi wajib diisi." }),
});

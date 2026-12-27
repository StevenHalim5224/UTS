export type StatusKamar = "Kosong" | "Terisi";
export type TipeTransaksi = "Pemasukan" | "Pengeluaran";
export type PrioritasKeluhan = "Rendah" | "Sedang" | "Tinggi";
export type StatusKeluhan = "Pending" | "Proses" | "Selesai";
export type RoleUser = "admin" | "penghuni";
export type StatusTagihan = "Belum Dibayar" | "Menunggu Verifikasi" | "Lunas";
export type StatusKlaim = "Menunggu" | "Disetujui" | "Ditolak";

export interface Kamar {
  id: string;
  nomor: string;
  tipe: string;
  harga: number;
  status: StatusKamar;
}

export interface Penghuni {
  id: string;
  nama: string;
  /** Username akun login milik penghuni (opsional untuk data lama). */
  username?: string;
  /** Email akun login yang tertaut (untuk reset password). */
  emailAkun?: string;
  nomorHp: string;
  tanggalMasuk: string;
  tanggalKeluar: string | null;
  kamarId: string;
  statusAktif: boolean;
  /** Ada bila penghuni ini sudah punya akun login. */
  userId?: string;
}

/** Permintaan penautan nomor HP ke data penghuni; harus disetujui admin. */
export interface KlaimKamar {
  nomorHp: string;
  status: StatusKlaim;
  /** Format YYYY-MM-DD */
  diajukanPada: string;
  /** Format YYYY-MM-DD */
  diputuskanPada?: string;
  catatan?: string;
}

export interface User {
  id: string;
  nama: string;
  username: string;
  email?: string;
  role: RoleUser;
  /** true setelah admin mereset password; wajib ganti password saat login. */
  harusGantiPassword?: boolean;
  /** Menghubungkan akun login dengan data penghuni (kamar & tagihan). */
  penghuniId?: string;
  klaim?: KlaimKamar;
}

export interface Tagihan {
  id: string;
  penghuniId: string;
  /** Salinan nama penghuni saat tagihan diterbitkan. */
  namaPenghuni?: string;
  kamarId: string;
  /** Salinan nomor kamar saat tagihan diterbitkan. */
  nomorKamar?: string;
  /** Format YYYY-MM */
  periode: string;
  tanggalJatuhTempo: string;
  jumlah: number;
  status: StatusTagihan;
  tanggalBayar?: string | null;
  metode?: string;
  catatan?: string;
  /** Path file bukti transfer yang diunggah penghuni. */
  buktiTransfer?: string;
  /** Status pesanan Midtrans terakhir: "pending" berarti masih menunggu pembayaran. */
  midtransStatus?: string;
}

export interface Transaksi {
  id: string;
  keterangan: string;
  jumlah: number;
  tipe: TipeTransaksi;
  tanggal: string;
}

/** Satu batang pada grafik pemasukan bulanan di dashboard admin. */
export interface GrafikBulanan {
  /** Format YYYY-MM */
  periode: string;
  /** Label singkat, misal "Des 26" */
  label: string;
  pemasukan: number;
}

export interface Keluhan {
  id: string;
  kamarId: string;
  /** Salinan nomor kamar saat laporan dibuat. */
  nomorKamar?: string;
  kategori: string;
  deskripsi: string;
  status: StatusKeluhan;
  tanggal: string;
}

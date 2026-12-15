import type { Tagihan } from "../types";
import { hariIni } from "./format";

/** Pengingat muncul mulai H-3 sebelum jatuh tempo. */
export const BATAS_HARI_PENGINGAT = 3;

export interface PengingatTagihan {
  tagihan: Tagihan;
  /** Sisa hari ke jatuh tempo; negatif berarti sudah lewat. */
  sisaHari: number;
  terlambat: boolean;
}

/** Selisih hari antara dua tanggal YYYY-MM-DD tanpa terpengaruh zona waktu. */
function selisihHari(dari: string, sampai: string): number {
  const awal = Date.parse(`${dari}T00:00:00Z`);
  const akhir = Date.parse(`${sampai}T00:00:00Z`);
  if (Number.isNaN(awal) || Number.isNaN(akhir)) return Number.POSITIVE_INFINITY;
  return Math.round((akhir - awal) / 86_400_000);
}

/** Tagihan Belum Dibayar yang jatuh tempo dalam 3 hari atau sudah lewat. */
export function daftarPengingat(
  daftar: Tagihan[],
  sekarang = hariIni(),
): PengingatTagihan[] {
  return daftar
    .filter((tagihan) => tagihan.status === "Belum Dibayar")
    .map((tagihan) => {
      const sisaHari = selisihHari(sekarang, tagihan.tanggalJatuhTempo);
      return { tagihan, sisaHari, terlambat: sisaHari < 0 };
    })
    .filter((item) => item.sisaHari <= BATAS_HARI_PENGINGAT)
    .sort((a, b) => a.sisaHari - b.sisaHari);
}

/** Teks singkat status pengingat untuk badge. */
export function labelPengingat(item: Pick<PengingatTagihan, "sisaHari">): string {
  if (item.sisaHari < 0) return `Terlambat ${Math.abs(item.sisaHari)} hari`;
  if (item.sisaHari === 0) return "Jatuh tempo hari ini";
  return `Jatuh tempo ${item.sisaHari} hari lagi`;
}

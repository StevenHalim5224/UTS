/**
 * Semua tanggal disimpan sebagai DateTime UTC pukul 00:00 dan dikirim ke
 * frontend sebagai "YYYY-MM-DD" agar sama dengan data lama di localStorage.
 */

const pad = (value: number) => String(value).padStart(2, "0");

const NAMA_BULAN = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];

/** "2026-10-15" -> Date UTC 2026-10-15T00:00:00Z */
export function parseDateOnly(value: string): Date {
  const cocok = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value.trim());
  if (!cocok) {
    throw new Error(`Format tanggal harus YYYY-MM-DD, diterima: ${value}`);
  }
  const [, tahun, bulan, tanggal] = cocok;
  return new Date(Date.UTC(Number(tahun), Number(bulan) - 1, Number(tanggal)));
}

/** Date -> "2026-10-15" (mengikuti nilai UTC yang disimpan). */
export function toDateOnly(value: Date | null | undefined): string | null {
  if (!value) return null;
  return value.toISOString().slice(0, 10);
}

/** Tanggal hari ini waktu lokal server, format YYYY-MM-DD. */
export function todayIso(): string {
  const now = new Date();
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

/** Tanggal hari ini sebagai DateTime UTC pukul 00:00. */
export function todayDate(): Date {
  return parseDateOnly(todayIso());
}

/** Periode bulan berjalan, format YYYY-MM. */
export function currentPeriode(): string {
  const now = new Date();
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}`;
}

/**
 * Jatuh tempo bulanan tidak boleh melewati akhir bulan (misal periode Februari
 * dengan tanggal 31 akan digeser ke hari terakhir bulan itu).
 */
export function dueDateForPeriode(periode: string, day = 10): Date {
  const [tahun, bulan] = periode.split("-").map(Number);
  const akhirBulan = new Date(Date.UTC(tahun, bulan, 0)).getUTCDate();
  return new Date(Date.UTC(tahun, bulan - 1, Math.min(day, akhirBulan)));
}

/** Daftar bulan terakhir (default 12) yang berakhir di bulan berjalan. */
export function daftarBulanTerakhir(jumlah = 12, sekarang = new Date()) {
  const hasil: { periode: string; label: string }[] = [];
  for (let mundur = jumlah - 1; mundur >= 0; mundur -= 1) {
    const tanggal = new Date(sekarang.getFullYear(), sekarang.getMonth() - mundur, 1);
    const tahun = tanggal.getFullYear();
    const bulan = tanggal.getMonth();
    hasil.push({
      periode: `${tahun}-${pad(bulan + 1)}`,
      label: `${NAMA_BULAN[bulan]} ${String(tahun).slice(-2)}`,
    });
  }
  return hasil;
}

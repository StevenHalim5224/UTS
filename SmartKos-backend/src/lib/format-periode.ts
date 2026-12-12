const periodeFormatter = new Intl.DateTimeFormat("id-ID", {
  month: "long",
  year: "numeric",
  timeZone: "UTC",
});

/** "2026-10" -> "Oktober 2026"; nilai rusak dikembalikan apa adanya. */
export function labelPeriode(periode: string): string {
  const [tahun, bulan] = (periode ?? "").split("-").map(Number);
  if (!tahun || !bulan || bulan < 1 || bulan > 12) return periode || "-";
  return periodeFormatter.format(new Date(Date.UTC(tahun, bulan - 1, 1)));
}

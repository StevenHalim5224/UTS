/**
 * ID kamar dibuat dari nomornya supaya mudah dibaca: "101" menjadi "k-101".
 * Nomor yang berisi spasi atau tanda baca dirapikan menjadi tanda hubung.
 */
export function kamarIdUntukNomor(nomor: string): string {
  const slug = nomor
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

  return `k-${slug}`;
}

/** Nomor yang tidak menyisakan huruf/angka tidak bisa dijadikan ID. */
export function nomorTidakBisaJadiId(nomor: string): boolean {
  return kamarIdUntukNomor(nomor) === "k-";
}

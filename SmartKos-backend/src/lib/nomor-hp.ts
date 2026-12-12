/**
 * Format baku nomor HP: `62…` tanpa tanda plus.
 * `0812…`, `812…`, dan `+62 812…` semuanya menjadi `62812…`.
 */
export function normalisasiNomorHp(value: string): string {
  let digit = value.replace(/\D/g, "");
  while (digit.startsWith("0")) digit = digit.slice(1);
  if (!digit) return "";
  if (digit.startsWith("62")) return digit;
  if (digit.startsWith("8")) return `62${digit}`;
  return digit;
}

/**
 * Bentuk yang dicari di database: format baku dan format lokal lama (`08…`),
 * supaya data yang tersimpan sebelum aturan +62 tetap cocok.
 */
export function varianNomorHp(value: string): string[] {
  const baku = normalisasiNomorHp(value);
  if (!baku.startsWith("62")) return baku ? [baku] : [];
  return [baku, `0${baku.slice(2)}`];
}

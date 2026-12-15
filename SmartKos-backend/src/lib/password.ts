import crypto from "node:crypto";

export const SALT_ROUNDS = 10;

/** Karakter tanpa 0/O/1/l/I supaya password sementara mudah dibaca dan diketik. */
const KARAKTER = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789";

/** Password acak sekali pakai yang dibuat admin untuk penghuni. */
export function buatPasswordSementara(panjang = 10): string {
  let hasil = "";
  for (let ke = 0; ke < panjang; ke += 1) {
    hasil += KARAKTER[crypto.randomInt(KARAKTER.length)];
  }
  return hasil;
}

/**
 * Pembatas percobaan login gagal yang disimpan di memori proses.
 * Kunci = alamat IP + username; batas 10 kali gagal per 15 menit.
 */
export const BATAS_PERCOBAAN_LOGIN = 10;
export const JENDELA_LOGIN_MS = 15 * 60 * 1000;

const MAKS_ENTRI = 1000;

interface Riwayat {
  gagal: number;
  mulai: number;
}

const riwayat = new Map<string, Riwayat>();

function kedaluwarsa(data: Riwayat, sekarang: number): boolean {
  return sekarang - data.mulai >= JENDELA_LOGIN_MS;
}

/** Menit sisa blokir; 0 berarti masih boleh mencoba login. */
export function sisaBlokirLogin(kunci: string, sekarang = Date.now()): number {
  const data = riwayat.get(kunci);
  if (!data) return 0;
  if (kedaluwarsa(data, sekarang)) {
    riwayat.delete(kunci);
    return 0;
  }
  if (data.gagal < BATAS_PERCOBAAN_LOGIN) return 0;
  return Math.max(1, Math.ceil((data.mulai + JENDELA_LOGIN_MS - sekarang) / 60000));
}

export function catatGagalLogin(kunci: string, sekarang = Date.now()): void {
  const data = riwayat.get(kunci);
  if (!data || kedaluwarsa(data, sekarang)) {
    riwayat.set(kunci, { gagal: 1, mulai: sekarang });
  } else {
    data.gagal += 1;
  }
  if (riwayat.size > MAKS_ENTRI) bersihkanKedaluwarsa(sekarang);
}

export function hapusRiwayatLogin(kunci: string): void {
  riwayat.delete(kunci);
}

function bersihkanKedaluwarsa(sekarang: number): void {
  for (const [kunci, data] of riwayat) {
    if (kedaluwarsa(data, sekarang)) riwayat.delete(kunci);
  }
}

/** Hanya untuk pengujian. */
export function resetBatasLogin(): void {
  riwayat.clear();
}

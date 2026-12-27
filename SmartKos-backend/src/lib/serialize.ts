import type {
  Keluhan as KeluhanRecord,
  Kamar as KamarRecord,
  KlaimAkun,
  Penghuni as PenghuniRecord,
  StatusKeluhan,
  StatusKamar,
  StatusKlaim,
  StatusTagihan,
  Tagihan as TagihanRecord,
  TipeTransaksi,
  Transaksi as TransaksiRecord,
  Role,
  User as UserRecord,
} from "@prisma/client";
import { toDateOnly } from "./dates.js";

/**
 * Database memakai enum huruf besar; frontend memakai label Indonesia yang
 * sudah ada sejak versi localStorage. Semua penerjemahan ada di file ini.
 */

type RoleApi = "admin" | "penghuni";

const roleToApi: Record<Role, RoleApi> = {
  ADMIN: "admin",
  PENGHUNI: "penghuni",
};

const statusKamarToApi: Record<StatusKamar, "Kosong" | "Terisi"> = {
  KOSONG: "Kosong",
  TERISI: "Terisi",
};

const statusTagihanToApi: Record<StatusTagihan, string> = {
  BELUM_DIBAYAR: "Belum Dibayar",
  MENUNGGU_VERIFIKASI: "Menunggu Verifikasi",
  LUNAS: "Lunas",
};

const tipeTransaksiToApi: Record<TipeTransaksi, "Pemasukan" | "Pengeluaran"> = {
  PEMASUKAN: "Pemasukan",
  PENGELUARAN: "Pengeluaran",
};

export const tipeTransaksiToDb: Record<string, TipeTransaksi> = {
  Pemasukan: "PEMASUKAN",
  Pengeluaran: "PENGELUARAN",
};

const statusKeluhanToApi: Record<StatusKeluhan, string> = {
  PENDING: "Pending",
  PROSES: "Proses",
  SELESAI: "Selesai",
};

export const statusKeluhanToDb: Record<string, StatusKeluhan> = {
  Pending: "PENDING",
  Proses: "PROSES",
  Selesai: "SELESAI",
};

const statusKlaimToApi: Record<StatusKlaim, string> = {
  MENUNGGU: "Menunggu",
  DISETUJUI: "Disetujui",
  DITOLAK: "Ditolak",
};

type KlaimRingkas = Pick<
  KlaimAkun,
  "nomorHp" | "status" | "diajukanPada" | "diputuskanPada" | "catatan"
>;

interface UserApi {
  id: string;
  nama: string;
  username: string;
  email?: string;
  role: RoleApi;
  harusGantiPassword: boolean;
  penghuniId?: string;
  klaim?: {
    nomorHp: string;
    status: string;
    diajukanPada: string;
    diputuskanPada?: string;
    catatan?: string;
  };
}

function klaimToApi(klaim: KlaimRingkas) {
  const diputuskanPada = toDateOnly(klaim.diputuskanPada);
  return {
    nomorHp: klaim.nomorHp,
    status: statusKlaimToApi[klaim.status],
    diajukanPada: toDateOnly(klaim.diajukanPada) ?? "",
    ...(diputuskanPada ? { diputuskanPada } : {}),
    ...(klaim.catatan ? { catatan: klaim.catatan } : {}),
  };
}

export function userToApi(user: UserRecord & { klaim?: KlaimRingkas | null }): UserApi {
  return {
    id: user.id,
    nama: user.nama,
    username: user.username,
    ...(user.email ? { email: user.email } : {}),
    role: roleToApi[user.role],
    harusGantiPassword: user.harusGantiPassword,
    ...(user.penghuniId ? { penghuniId: user.penghuniId } : {}),
    ...(user.klaim ? { klaim: klaimToApi(user.klaim) } : {}),
  };
}

export function kamarToApi(kamar: KamarRecord) {
  return {
    id: kamar.id,
    nomor: kamar.nomor,
    tipe: kamar.tipe,
    harga: kamar.harga,
    status: statusKamarToApi[kamar.status],
  };
}

export function penghuniToApi(
  penghuni: PenghuniRecord & { user?: { id: string; email?: string | null } | null },
) {
  return {
    id: penghuni.id,
    nama: penghuni.nama,
    username: penghuni.username ?? undefined,
    emailAkun: penghuni.user?.email ?? undefined,
    nomorHp: penghuni.nomorHp,
    tanggalMasuk: toDateOnly(penghuni.tanggalMasuk) ?? "",
    tanggalKeluar: toDateOnly(penghuni.tanggalKeluar),
    kamarId: penghuni.kamarId ?? "",
    statusAktif: penghuni.statusAktif,
    userId: penghuni.user?.id,
  };
}

export function tagihanToApi(tagihan: TagihanRecord) {
  return {
    id: tagihan.id,
    penghuniId: tagihan.penghuniId ?? "",
    namaPenghuni: tagihan.namaPenghuni,
    kamarId: tagihan.kamarId ?? "",
    nomorKamar: tagihan.nomorKamar,
    periode: tagihan.periode,
    tanggalJatuhTempo: toDateOnly(tagihan.tanggalJatuhTempo) ?? "",
    jumlah: tagihan.jumlah,
    status: statusTagihanToApi[tagihan.status],
    tanggalBayar: toDateOnly(tagihan.tanggalBayar),
    metode: tagihan.metode ?? undefined,
    catatan: tagihan.catatan ?? undefined,
    buktiTransfer: tagihan.buktiTransfer
      ? `/uploads/${tagihan.buktiTransfer.split(/[\\/]/).pop()}`
      : undefined,
    midtransStatus: tagihan.midtransStatus ?? undefined,
  };
}

export function transaksiToApi(transaksi: TransaksiRecord) {
  return {
    id: transaksi.id,
    keterangan: transaksi.keterangan,
    jumlah: transaksi.jumlah,
    tipe: tipeTransaksiToApi[transaksi.tipe],
    tanggal: toDateOnly(transaksi.tanggal) ?? "",
  };
}

export function keluhanToApi(keluhan: KeluhanRecord) {
  return {
    id: keluhan.id,
    kamarId: keluhan.kamarId ?? "",
    nomorKamar: keluhan.nomorKamar,
    kategori: keluhan.kategori,
    deskripsi: keluhan.deskripsi,
    status: statusKeluhanToApi[keluhan.status],
    tanggal: toDateOnly(keluhan.tanggal) ?? "",
  };
}

import bcrypt from "bcryptjs";
import { PrismaClient } from "@prisma/client";
import { kamarIdUntukNomor } from "../src/lib/kamar-id.js";

/**
 * Data awal SmartKos: sama dengan dummyData frontend supaya demo langsung
 * berisi kamar contoh, penghuni, tagihan, dan transaksi.
 *
 * Jalankan: npm run db:seed  (data lama akan diganti)
 */

const prisma = new PrismaClient();

const tgl = (iso: string) => new Date(`${iso}T00:00:00.000Z`);

async function main() {
  // Urutan hapus mengikuti relasi antar tabel.
  await prisma.transaksi.deleteMany();
  await prisma.tagihan.deleteMany();
  await prisma.keluhan.deleteMany();
  await prisma.klaimAkun.deleteMany();
  await prisma.user.deleteMany();
  await prisma.penghuni.deleteMany();
  await prisma.kamar.deleteMany();

  const daftarKamar = [
    { nomor: "101", tipe: "Standar", harga: 1000000, status: "KOSONG" as const },
    { nomor: "102", tipe: "VIP", harga: 1500000, status: "TERISI" as const },
    { nomor: "103", tipe: "Standar", harga: 900000, status: "KOSONG" as const },
  ];

  await prisma.kamar.createMany({
    data: daftarKamar.map((kamar) => ({ ...kamar, id: kamarIdUntukNomor(kamar.nomor) })),
  });

  await prisma.penghuni.create({
    data: {
      id: "P-01",
      nama: "Budi Santoso",
      username: "08123456789",
      nomorHp: "08123456789",
      tanggalMasuk: tgl("2026-10-01"),
      kamarId: kamarIdUntukNomor("102"),
      statusAktif: true,
    },
  });

  await prisma.tagihan.createMany({
    data: [
      {
        id: "T-002",
        penghuniId: "P-01",
        namaPenghuni: "Budi Santoso",
        kamarId: kamarIdUntukNomor("102"),
        nomorKamar: "102",
        periode: "2026-10",
        tanggalJatuhTempo: tgl("2026-10-15"),
        jumlah: 1500000,
        status: "BELUM_DIBAYAR",
      },
      {
        id: "T-001",
        penghuniId: "P-01",
        namaPenghuni: "Budi Santoso",
        kamarId: kamarIdUntukNomor("102"),
        nomorKamar: "102",
        periode: "2026-09",
        tanggalJatuhTempo: tgl("2026-09-15"),
        jumlah: 1500000,
        status: "LUNAS",
        tanggalBayar: tgl("2026-09-02"),
        metode: "Transfer Bank",
      },
    ],
  });

  await prisma.transaksi.create({
    data: {
      id: "TR-001",
      keterangan: "Pembayaran Sewa Sep 2026 - Budi Santoso",
      jumlah: 1500000,
      tipe: "PEMASUKAN",
      tanggal: tgl("2026-09-02"),
    },
  });

  await prisma.user.create({
    data: {
      id: "U-ADMIN",
      nama: "Administrator",
      username: "Admin",
      password: await bcrypt.hash("Admin", 10),
      role: "ADMIN",
    },
  });

  console.log("Seed selesai. Login admin: Admin / Admin");
}

main()
  .catch((error) => {
    console.error("Seed gagal:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

-- CreateEnum
CREATE TYPE "Role" AS ENUM ('ADMIN', 'PENGHUNI');

-- CreateEnum
CREATE TYPE "StatusKamar" AS ENUM ('KOSONG', 'TERISI');

-- CreateEnum
CREATE TYPE "StatusTagihan" AS ENUM ('BELUM_DIBAYAR', 'MENUNGGU_VERIFIKASI', 'LUNAS');

-- CreateEnum
CREATE TYPE "TipeTransaksi" AS ENUM ('PEMASUKAN', 'PENGELUARAN');

-- CreateEnum
CREATE TYPE "StatusKeluhan" AS ENUM ('PENDING', 'PROSES', 'SELESAI');

-- CreateEnum
CREATE TYPE "StatusKlaim" AS ENUM ('MENUNGGU', 'DISETUJUI', 'DITOLAK');

-- CreateTable
CREATE TABLE "User" (
    "id" TEXT NOT NULL,
    "nama" TEXT NOT NULL,
    "username" TEXT NOT NULL,
    "password" TEXT NOT NULL,
    "role" "Role" NOT NULL DEFAULT 'PENGHUNI',
    "penghuniId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "User_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "KlaimAkun" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "nomorHp" TEXT NOT NULL,
    "status" "StatusKlaim" NOT NULL DEFAULT 'MENUNGGU',
    "diajukanPada" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "diputuskanPada" TIMESTAMP(3),
    "catatan" TEXT,

    CONSTRAINT "KlaimAkun_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Kamar" (
    "id" TEXT NOT NULL,
    "nomor" TEXT NOT NULL,
    "tipe" TEXT NOT NULL,
    "harga" INTEGER NOT NULL,
    "status" "StatusKamar" NOT NULL DEFAULT 'KOSONG',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Kamar_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Penghuni" (
    "id" TEXT NOT NULL,
    "nama" TEXT NOT NULL,
    "username" TEXT,
    "nomorHp" TEXT NOT NULL,
    "tanggalMasuk" TIMESTAMP(3) NOT NULL,
    "tanggalKeluar" TIMESTAMP(3),
    "kamarId" TEXT,
    "statusAktif" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Penghuni_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Tagihan" (
    "id" TEXT NOT NULL,
    "penghuniId" TEXT,
    "namaPenghuni" TEXT NOT NULL,
    "kamarId" TEXT,
    "nomorKamar" TEXT NOT NULL,
    "periode" TEXT NOT NULL,
    "tanggalJatuhTempo" TIMESTAMP(3) NOT NULL,
    "jumlah" INTEGER NOT NULL,
    "status" "StatusTagihan" NOT NULL DEFAULT 'BELUM_DIBAYAR',
    "tanggalBayar" TIMESTAMP(3),
    "metode" TEXT,
    "catatan" TEXT,
    "buktiTransfer" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Tagihan_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Transaksi" (
    "id" TEXT NOT NULL,
    "keterangan" TEXT NOT NULL,
    "jumlah" INTEGER NOT NULL,
    "tipe" "TipeTransaksi" NOT NULL,
    "tanggal" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "tagihanId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Transaksi_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Keluhan" (
    "id" TEXT NOT NULL,
    "kamarId" TEXT,
    "nomorKamar" TEXT NOT NULL,
    "kategori" TEXT NOT NULL,
    "deskripsi" TEXT NOT NULL,
    "status" "StatusKeluhan" NOT NULL DEFAULT 'PENDING',
    "tanggal" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Keluhan_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "User_username_key" ON "User"("username");

-- CreateIndex
CREATE UNIQUE INDEX "User_penghuniId_key" ON "User"("penghuniId");

-- CreateIndex
CREATE UNIQUE INDEX "KlaimAkun_userId_key" ON "KlaimAkun"("userId");

-- CreateIndex
CREATE INDEX "KlaimAkun_status_idx" ON "KlaimAkun"("status");

-- CreateIndex
CREATE UNIQUE INDEX "Kamar_nomor_key" ON "Kamar"("nomor");

-- CreateIndex
CREATE INDEX "Penghuni_nomorHp_idx" ON "Penghuni"("nomorHp");

-- CreateIndex
CREATE INDEX "Penghuni_kamarId_idx" ON "Penghuni"("kamarId");

-- CreateIndex
CREATE INDEX "Tagihan_periode_idx" ON "Tagihan"("periode");

-- CreateIndex
CREATE INDEX "Tagihan_status_idx" ON "Tagihan"("status");

-- CreateIndex
CREATE UNIQUE INDEX "Tagihan_penghuniId_periode_key" ON "Tagihan"("penghuniId", "periode");

-- CreateIndex
CREATE UNIQUE INDEX "Transaksi_tagihanId_key" ON "Transaksi"("tagihanId");

-- CreateIndex
CREATE INDEX "Keluhan_status_idx" ON "Keluhan"("status");

-- AddForeignKey
ALTER TABLE "User" ADD CONSTRAINT "User_penghuniId_fkey" FOREIGN KEY ("penghuniId") REFERENCES "Penghuni"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "KlaimAkun" ADD CONSTRAINT "KlaimAkun_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Penghuni" ADD CONSTRAINT "Penghuni_kamarId_fkey" FOREIGN KEY ("kamarId") REFERENCES "Kamar"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Tagihan" ADD CONSTRAINT "Tagihan_penghuniId_fkey" FOREIGN KEY ("penghuniId") REFERENCES "Penghuni"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Tagihan" ADD CONSTRAINT "Tagihan_kamarId_fkey" FOREIGN KEY ("kamarId") REFERENCES "Kamar"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Transaksi" ADD CONSTRAINT "Transaksi_tagihanId_fkey" FOREIGN KEY ("tagihanId") REFERENCES "Tagihan"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Keluhan" ADD CONSTRAINT "Keluhan_kamarId_fkey" FOREIGN KEY ("kamarId") REFERENCES "Kamar"("id") ON DELETE SET NULL ON UPDATE CASCADE;

/*
  Warnings:

  - A unique constraint covering the columns `[midtransOrderId]` on the table `Tagihan` will be added. If there are existing duplicate values, this will fail.

*/
-- AlterTable
ALTER TABLE "Tagihan" ADD COLUMN     "midtransOrderId" TEXT,
ADD COLUMN     "midtransStatus" TEXT;

-- CreateIndex
CREATE UNIQUE INDEX "Tagihan_midtransOrderId_key" ON "Tagihan"("midtransOrderId");

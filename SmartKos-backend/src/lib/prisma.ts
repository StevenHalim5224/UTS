import { PrismaClient } from "@prisma/client";

/**
 * Satu instance Prisma untuk seluruh proses. Saat hot reload (tsx watch) modul
 * bisa dievaluasi ulang, jadi instance lama dipakai kembali agar koneksi tidak
 * menumpuk.
 */
const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    log: process.env.NODE_ENV === "production" ? ["error"] : ["warn", "error"],
  });

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = prisma;
}

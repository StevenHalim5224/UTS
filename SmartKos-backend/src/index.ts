import { createApp } from "./app.js";
import { env } from "./config/env.js";
import { prisma } from "./lib/prisma.js";

const app = createApp();
const host = process.env.HOST ?? "127.0.0.1";

const server = app.listen(env.port, host, () => {
  // Alamat yang diketik di browser. Server tetap hanya terbuka untuk komputer ini.
  console.log(`SmartKos API berjalan di http://localhost:${env.port}`);
  console.log(`CORS diizinkan untuk: ${env.corsOrigin.join(", ")}`);
});

async function shutdown(signal: string) {
  console.log(`\n${signal} diterima, menutup server...`);
  server.close();
  await prisma.$disconnect();
  process.exit(0);
}

process.on("SIGINT", () => void shutdown("SIGINT"));
process.on("SIGTERM", () => void shutdown("SIGTERM"));

import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    environment: "node",
    // Nilai uji dipakai lebih dulu supaya tes tidak pernah menyentuh database asli.
    env: {
      NODE_ENV: "test",
      DATABASE_URL: process.env.DATABASE_URL ?? "postgresql://uji:uji@localhost:5432/uji",
      JWT_SECRET: process.env.JWT_SECRET ?? "rahasia-khusus-pengujian",
    },
  },
});

import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import tailwindcss from '@tailwindcss/vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    react(),
    tailwindcss()
  ],
  server: {
    // Loopback saja, tapi diakses lewat nama host yang ramah: http://localhost:5173
    host: "localhost",
    port: 5173,
    // Frontend memanggil /api dan /uploads; Vite meneruskannya ke Express.
    proxy: {
      "/api": "http://127.0.0.1:4000",
      "/uploads": "http://127.0.0.1:4000",
    },
  },
  build: {
    rollupOptions: {
      output: {
        // Pisahkan library besar agar cache browser tidak batal saat kode app berubah.
        manualChunks(id) {
          if (!id.includes("node_modules")) return;
          if (id.includes("react-router")) return "router";
          if (
            id.includes("node_modules/react/") ||
            id.includes("node_modules/react-dom/") ||
            id.includes("node_modules/scheduler/")
          ) {
            return "react";
          }
          return "vendor";
        },
      },
    },
  },
})

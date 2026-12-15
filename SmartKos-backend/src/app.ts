import cors from "cors";
import express from "express";
import { env } from "./config/env.js";
import { uploadDir } from "./lib/upload.js";
import { errorHandler, notFoundHandler } from "./middleware/error.js";
import { securityHeaders } from "./middleware/security.js";
import { authRouter } from "./routes/auth.js";
import { dashboardRouter } from "./routes/dashboard.js";
import { kamarRouter } from "./routes/kamar.js";
import { keluhanRouter } from "./routes/keluhan.js";
import { klaimRouter } from "./routes/klaim.js";
import { penghuniRouter } from "./routes/penghuni.js";
import { tagihanRouter } from "./routes/tagihan.js";
import { transaksiRouter } from "./routes/transaksi.js";

export function createApp() {
  const app = express();

  app.disable("x-powered-by");
  app.use(securityHeaders);
  app.use(cors({ origin: env.corsOrigin }));
  app.use(express.json({ limit: "1mb" }));

  // Bukti transfer disajikan sebagai file statis agar bisa dibuka admin.
  app.use("/uploads", express.static(uploadDir, { maxAge: "1h" }));

  app.get("/api/health", (_req, res) => {
    res.json({ success: true, message: "SmartKos API aktif." });
  });

  app.use("/api/auth", authRouter);
  app.use("/api/kamar", kamarRouter);
  app.use("/api/penghuni", penghuniRouter);
  app.use("/api/klaim", klaimRouter);
  app.use("/api/tagihan", tagihanRouter);
  app.use("/api/transaksi", transaksiRouter);
  app.use("/api/keluhan", keluhanRouter);
  app.use("/api/dashboard", dashboardRouter);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}

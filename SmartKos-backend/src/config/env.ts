import "dotenv/config";

/** Ambil nilai env yang sudah di-trim, atau fallback bila kosong. */
function readEnv(key: string, fallback: string): string {
  const value = process.env[key];
  return value && value.trim() !== "" ? value.trim() : fallback;
}

const jwtSecret = readEnv("JWT_SECRET", "smartkos-dev-secret-ganti-di-production");

if (jwtSecret === "smartkos-dev-secret-ganti-di-production") {
  console.warn(
    "[peringatan] JWT_SECRET belum diisi di .env. Nilai bawaan hanya untuk pengembangan.",
  );
}

if (!process.env.DATABASE_URL) {
  console.error(
    "[error] DATABASE_URL belum diisi. Salin SmartKos-backend/.env.example menjadi SmartKos-backend/.env lalu sesuaikan koneksi PostgreSQL.",
  );
  process.exit(1);
}

/** Port dari env bisa berisi 0/kosong (misal diatur shell); pakai 4000 bila tidak masuk akal. */
function readPort(): number {
  const port = Number(readEnv("PORT", "4000"));
  return Number.isInteger(port) && port > 0 && port < 65536 ? port : 4000;
}

const smtpUser = readEnv("SMTP_USER", "");
const smtpPass = readEnv("SMTP_PASS", "");
const portSmtp = Number(readEnv("SMTP_PORT", "465"));

const midtransServerkey = readEnv("MIDTRANS_SERVER_KEY", "")
const midtransClientkey = readEnv("MIDTRANS_CLIENT_KEY", "")

export const env = {
  port: readPort(),
  databaseUrl: readEnv("DATABASE_URL", ""),
  jwtSecret,
  jwtExpiresIn: readEnv("JWT_EXPIRES_IN", "7d"),
  corsOrigin: readEnv("CORS_ORIGIN", "http://localhost:5173")
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean),
  uploadDir: readEnv("UPLOAD_DIR", "uploads"),
  maxUploadBytes: 5 * 1024 * 1024,
  // Google SMTP (atau SMTP lain): default smtp.gmail.com:465 dengan App Password.
  smtpHost: readEnv("SMTP_HOST", "smtp.gmail.com"),
  smtpPort: Number.isInteger(portSmtp) && portSmtp > 0 && portSmtp < 65536 ? portSmtp : 465,
  smtpUser,
  smtpPass,
  smtpFrom: readEnv("SMTP_FROM", smtpUser ? `"SmartKos" <${smtpUser}>` : ""),
  midtransServerkey,
  midtransClientkey,
  midtransProduction: readEnv("MIDTRANS_IS_PRODUCTION", "false") === "true",
  midtransAktif: Boolean(midtransServerkey && midtransClientkey),
  emailAktif: Boolean(smtpUser && smtpPass),
};

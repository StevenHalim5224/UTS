import nodemailer, { type Transporter } from "nodemailer";
import { env } from "../config/env.js";
import { ApiError } from "./api-error.js";

/** Pengiriman email lewat SMTP (misalnya Google SMTP dengan App Password). */

let transporter: Transporter | null = null;

function dapatkanTransporter(): Transporter {
  if (!transporter) {
    transporter = nodemailer.createTransport({
      host: env.smtpHost,
      port: env.smtpPort,
      secure: env.smtpPort === 465,
      auth: { user: env.smtpUser, pass: env.smtpPass },
    });
  }
  return transporter;
}

export interface EmailResetPassword {
  ke: string;
  nama: string;
  username: string;
  passwordSementara: string;
}

/** Kirim password sementara ke email penghuni. Melempar ApiError bila gagal. */
export async function kirimEmailResetPassword(data: EmailResetPassword): Promise<void> {
  try {
    await dapatkanTransporter().sendMail({
      from: env.smtpFrom,
      to: data.ke,
      subject: "Pemulihan akun SmartKos",
      text: [
        `Halo ${data.nama},`,
        "",
        "Permintaan pemulihan akun SmartKos Anda diterima.",
        `Username: ${data.username}`,
        `Password sementara: ${data.passwordSementara}`,
        "",
        "Masuk dengan password sementara itu. Aplikasi akan meminta Anda membuat password baru sebelum membuka menu lain.",
        "Jika Anda tidak merasa meminta pemulihan akun, segera hubungi admin kos.",
      ].join("\n"),
    });
  } catch (error) {
    console.error("Gagal mengirim email reset password:", error);
    throw new ApiError(
      502,
      "Permintaan reset password gagal diproses. Coba lagi beberapa saat lagi.",
    );
  }
}

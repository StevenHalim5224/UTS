import nodemailer, { type Transporter } from "nodemailer";
import { env } from "../config/env.js";
import { ApiError } from "./api-error.js";

/** Pengiriman email lewat SMTP (misalnya Google SMTP dengan App Password). */

let transporter: Transporter | null = null;

export const emailTerkonfigurasi = () => env.emailAktif;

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

function amanHtml(teks: string): string {
  return teks
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export interface EmailResetPassword {
  ke: string;
  nama: string;
  username: string;
  passwordSementara: string;
}

/** Kirim password sementara ke email penghuni. Melempar ApiError bila gagal. */
export async function kirimEmailResetPassword(data: EmailResetPassword): Promise<void> {
  if (!emailTerkonfigurasi()) {
    throw new ApiError(
      503,
      "Fitur reset password lewat email belum dikonfigurasi. Hubungi admin kos.",
    );
  }

  const nama = amanHtml(data.nama);
  const username = amanHtml(data.username);
  const sandi = amanHtml(data.passwordSementara);

  try {
    await dapatkanTransporter().sendMail({
      from: env.smtpFrom,
      to: data.ke,
      subject: "Password sementara SmartKos",
      text: [
        `Halo ${data.nama},`,
        "",
        "Permintaan reset password akun SmartKos Anda diterima.",
        `Username: ${data.username}`,
        `Password sementara: ${data.passwordSementara}`,
        "",
        "Masuk dengan password sementara itu. Aplikasi akan meminta Anda membuat password baru sebelum membuka menu lain.",
        "Jika Anda tidak merasa meminta reset password, segera hubungi admin kos.",
      ].join("\n"),
      html: `
        <div style="font-family: Georgia, 'Times New Roman', serif; color: #17251f; max-width: 520px; margin: 0 auto; padding: 24px; background: #fbf9f2; border: 1px solid #d7d1bf; border-radius: 8px;">
          <p style="font-size: 12px; letter-spacing: 0.08em; text-transform: uppercase; color: #5b6a5e; margin: 0 0 12px;">Reset password SmartKos</p>
          <p style="font-family: Arial, Helvetica, sans-serif; font-size: 14px; line-height: 1.6; margin: 0 0 12px;">Halo ${nama}, permintaan reset password akun SmartKos Anda diterima.</p>
          <p style="font-family: Arial, Helvetica, sans-serif; font-size: 14px; line-height: 1.6; margin: 0 0 6px;">Username: <strong>${username}</strong></p>
          <p style="font-size: 26px; letter-spacing: 2px; font-weight: 600; margin: 0 0 14px; padding: 12px 16px; background: #f4f0e4; border: 1px solid #d7d1bf; border-radius: 6px; display: inline-block;">${sandi}</p>
          <p style="font-family: Arial, Helvetica, sans-serif; font-size: 14px; line-height: 1.6; margin: 0 0 12px;">Masuk dengan password sementara itu. Aplikasi akan meminta Anda membuat password baru sebelum membuka menu lain.</p>
          <p style="font-family: Arial, Helvetica, sans-serif; font-size: 13px; line-height: 1.6; color: #5b6a5e; margin: 0;">Jika Anda tidak merasa meminta reset password, segera hubungi admin kos.</p>
        </div>
      `,
    });
  } catch (error) {
    console.error("Gagal mengirim email reset password:", error);
    throw new ApiError(
      502,
      "Permintaan reset password gagal diproses. Coba lagi beberapa saat lagi.",
    );
  }
}

/**
 * Klien API SmartKos.
 *
 * Di development, Vite mem-proxy /api dan /uploads ke server Express sehingga
 * frontend cukup memakai path relatif. Untuk build produksi, isi VITE_API_URL
 * dengan alamat server, misalnya "http://localhost:4000".
 */

const API_BASE = (import.meta.env.VITE_API_URL ?? "").replace(/\/+$/, "");
const TOKEN_KEY = "smartkos_token";

export const tokenStore = {
  get: (): string | null => {
    try {
      return localStorage.getItem(TOKEN_KEY);
    } catch {
      return null;
    }
  },
  set: (token: string) => {
    try {
      localStorage.setItem(TOKEN_KEY, token);
    } catch {
      // Mode privat: token tetap dipakai di memori lewat state context.
    }
  },
  clear: () => {
    try {
      localStorage.removeItem(TOKEN_KEY);
    } catch {
      // abaikan
    }
  },
};

export class ApiError extends Error {
  readonly status: number;
  readonly details?: unknown;

  constructor(message: string, status: number, details?: unknown) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.details = details;
  }
}

interface OpsiPermintaan {
  method?: "GET" | "POST" | "PATCH" | "DELETE";
  body?: unknown;
  form?: FormData;
  /** `null` = jangan kirim token (dipakai saat login/registrasi). */
  token?: string | null;
}

export async function apiRequest<T>(
  path: string,
  opsi: OpsiPermintaan = {},
): Promise<T> {
  const token = opsi.token === undefined ? tokenStore.get() : opsi.token;
  const headers: Record<string, string> = {};
  if (token) headers.Authorization = `Bearer ${token}`;

  let body: BodyInit | undefined;
  if (opsi.form) {
    body = opsi.form;
  } else if (opsi.body !== undefined) {
    headers["Content-Type"] = "application/json";
    body = JSON.stringify(opsi.body);
  }

  let respons: Response;
  try {
    respons = await fetch(`${API_BASE}/api${path}`, {
      method: opsi.method ?? "GET",
      headers,
      body,
    });
  } catch {
    throw new ApiError(
      "Tidak dapat menghubungi server. Pastikan backend sudah berjalan.",
      0,
    );
  }

  const teks = await respons.text();
  let data: unknown = null;
  if (teks) {
    try {
      data = JSON.parse(teks);
    } catch {
      data = null;
    }
  }

  if (!respons.ok) {
    const pesan =
      (data as { message?: string } | null)?.message ??
      `Permintaan gagal (${respons.status}).`;
    throw new ApiError(pesan, respons.status, (data as { details?: unknown } | null)?.details);
  }

  return data as T;
}

/** URL file bukti transfer agar bisa dibuka di browser. */
export const urlBuktiTransfer = (path?: string) =>
  path ? `${API_BASE}${path}` : "";

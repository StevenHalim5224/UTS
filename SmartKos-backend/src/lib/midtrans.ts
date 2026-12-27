import { env } from "../config/env.js";

const snapBase = () =>
  env.midtransProduction
    ? "https://app.midtrans.com"
    : "https://app.sandbox.midtrans.com";

const apiBase = () =>
  env.midtransProduction
    ? "https://api.midtrans.com"
    : "https://api.sandbox.midtrans.com";

const authHeaders = () =>
  `Basic ${Buffer.from(`${env.midtransServerkey}:`).toString("base64")}`;

export interface StatusMidtrans {
  transactionStatus: string;
  fraudStatus?: string;
}

/** Buat token popup Snap. orderId yang sama boleh dipakai ulang selama masih pending. */
export async function buatTokenSnap(orderId: string, grossAmount: number) {
  const res = await fetch(`${snapBase()}/snap/v1/transactions`, {
    method: "POST",
    headers: {
      Accept: "application/json",
      "Content-Type": "application/json",
      Authorization: authHeaders(),
    },
    body: JSON.stringify({
      transaction_details: { order_id: orderId, gross_amount: grossAmount },
    }),
  });

  const data = (await res.json().catch(() => null)) as {
    token?: string;
    error_messages?: string[];
  } | null;

  if (!res.ok || !data?.token) {
    throw new Error(
      `Midtrans menolak transaksi: ${data?.error_messages?.join(", ") ?? res.status}`,
    );
  }
  return data.token;
}

interface ResponsStatus {
  transaction_status?: string;
  fraud_status?: string;
  error_messages?: string[];
}

function normalisasiStatus(data: ResponsStatus): StatusMidtrans {
  return {
    transactionStatus: (data.transaction_status ?? "").toLowerCase(),
    fraudStatus: data.fraud_status?.toLowerCase(),
  };
}

/** Status lewat Snap. Mengembalikan null bila endpoint Snap ditolak (401/403). */
async function cekStatusSnap(token: string): Promise<StatusMidtrans | null> {
  const res = await fetch(
    `${snapBase()}/snap/v1/transactions/${encodeURIComponent(token)}/status`,
    { headers: { Accept: "application/json", Authorization: authHeaders() } },
  );
  const data = (await res.json().catch(() => null)) as ResponsStatus | null;

  if (data?.transaction_status) return normalisasiStatus(data);
  // Transaksi Snap yang belum dibayar: HTTP 201 dengan pesan "Payment has not been made".
  if (
    res.status === 201 ||
    data?.error_messages?.some((pesan) => /not been made/i.test(pesan))
  ) {
    return { transactionStatus: "pending" };
  }
  if (res.status === 404) return { transactionStatus: "pending" };
  if (res.status === 401 || res.status === 403) return null;
  throw new Error(`Gagal memeriksa status Midtrans (${res.status}).`);
}

async function cekStatusCore(orderId: string): Promise<StatusMidtrans> {
  const res = await fetch(`${apiBase()}/v2/${encodeURIComponent(orderId)}/status`, {
    headers: { Accept: "application/json", Authorization: authHeaders() },
  });
  const data = (await res.json().catch(() => null)) as ResponsStatus | null;
  if (!res.ok || !data?.transaction_status) {
    throw new Error(`Gagal memeriksa status Midtrans (${res.status}).`);
  }
  return normalisasiStatus(data);
}

/** Tanya status transaksi: Snap dulu (token), lalu Core API (order id). */
export async function cekStatusMidtrans(
  token: string,
  orderId: string,
): Promise<StatusMidtrans> {
  const viaSnap = await cekStatusSnap(token);
  if (viaSnap) return viaSnap;
  return cekStatusCore(orderId);
}

export type StatusBayar = "LUNAS" | "PENDING" | "GAGAL";

export function klasifikasiStatus(status: StatusMidtrans): StatusBayar {
  if (status.transactionStatus === "settlement") return "LUNAS";
  if (status.transactionStatus === "capture") {
    if (status.fraudStatus === "accept") return "LUNAS";
    if (status.fraudStatus === "deny") return "GAGAL";
    return "PENDING";
  }
  if (status.transactionStatus === "pending") return "PENDING";
  if (status.transactionStatus === "authorize") return "PENDING";
  return "GAGAL";
}

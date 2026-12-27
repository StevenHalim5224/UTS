import { AlertCircle, Receipt } from "lucide-react";
import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { Link, useSearchParams } from "react-router-dom";
import BackLink from "../components/BackLink";
import Modal from "../components/Modal";
import { useToast } from "../components/Toast";
import { useKos } from "../context/kosContext";
import type { Tagihan } from "../types";
import {
  formatTanggal,
  hariIni,
  labelPeriode,
  rupiah,
  statusTagihan,
} from "../utils/format";

const METODE_MIDTRANS = "Bayar online (Midtrans)";
const METODE_PEMBAYARAN = [METODE_MIDTRANS, "Tunai"];
const SNAP_SCRIPT_ID = "midtrans-snap";
// Samakan dengan MIDTRANS_IS_PRODUCTION di backend: sandbox memakai app.sandbox.midtrans.com.
const SNAP_URL = "https://app.sandbox.midtrans.com/snap/snap.js";

declare global {
  interface Window {
    snap?: {
      pay: (
        token: string,
        callbacks?: {
          onSuccess?: (result: unknown) => void;
          onPending?: (result: unknown) => void;
          onError?: (result: unknown) => void;
          onClose?: () => void;
        },
      ) => void;
    };
  }
}

/** Muat Snap.js sekali; client key datang dari respons backend. */
function muatSnap(clientKey: string): Promise<void> {
  return new Promise((resolve, reject) => {
    if (window.snap) {
      resolve();
      return;
    }
    let script = document.getElementById(SNAP_SCRIPT_ID) as HTMLScriptElement | null;
    if (!script) {
      script = document.createElement("script");
      script.id = SNAP_SCRIPT_ID;
      script.src = SNAP_URL;
      script.async = true;
      script.setAttribute("data-client-key", clientKey);
      script.addEventListener(
        "error",
        () => reject(new Error("Gagal memuat Midtrans Snap.")),
        { once: true },
      );
      document.head.appendChild(script);
    }
    script.addEventListener("load", () => resolve(), { once: true });
  });
}

export default function TagihanSaya() {
  const {
    tagihanSaya,
    penghuniSaya,
    kamarSaya,
    bayarTagihan,
    bayarOnline,
    cekStatusTagihan,
    muatUlang,
    currentUser,
  } = useKos();
  const { notify } = useToast();
  const [searchParams, setSearchParams] = useSearchParams();
  const [selected, setSelected] = useState<Tagihan | null>(null);
  const [metode, setMetode] = useState(METODE_PEMBAYARAN[0]);
  const [catatan, setCatatan] = useState("");
  const [memproses, setMemproses] = useState(false);
  const [cekId, setCekId] = useState<string | null>(null);
  const dibukaDariQuery = useRef(false);

  const ringkasan = useMemo(() => {
    let belumDibayar = 0;
    let sudahDibayar = 0;
    let menunggu = 0;
    let terdekat: Tagihan | null = null;

    for (const t of tagihanSaya) {
      if (t.status === "Lunas") {
        sudahDibayar += t.jumlah;
        continue;
      }
      if (t.status === "Menunggu Verifikasi") {
        menunggu += 1;
        continue;
      }
      belumDibayar += t.jumlah;
      if (!terdekat || t.tanggalJatuhTempo < terdekat.tanggalJatuhTempo) {
        terdekat = t;
      }
    }

    return { belumDibayar, sudahDibayar, menunggu, terdekat };
  }, [tagihanSaya]);

  const bukaPembayaran = (tagihan: Tagihan) => {
    setSelected(tagihan);
    setMetode(METODE_PEMBAYARAN[0]);
    setCatatan("");
    setMemproses(false);
  };

  // Tombol "Konfirmasi pembayaran" di ringkasan membuka form langsung.
  useEffect(() => {
    if (dibukaDariQuery.current) return;
    const id = searchParams.get("bayar");
    if (!id || !penghuniSaya?.statusAktif) return;
    const target = tagihanSaya.find(
      (t) => t.id === id && t.status === "Belum Dibayar",
    );
    if (!target) return;
    dibukaDariQuery.current = true;
    setSelected(target);
    setMetode(METODE_PEMBAYARAN[0]);
    setCatatan("");
    setMemproses(false);
  }, [searchParams, tagihanSaya, penghuniSaya]);

  const tutupPembayaran = () => {
    setSelected(null);
    if (searchParams.has("bayar")) {
      const next = new URLSearchParams(searchParams);
      next.delete("bayar");
      setSearchParams(next, { replace: true });
    }
  };

  const selesaikanPembayaranOnline = async (id: string) => {
    const hasil = await cekStatusTagihan(id);
    setMemproses(false);
    if (!hasil.success) {
      notify(hasil.message, "error");
      return;
    }
    tutupPembayaran();
    notify(hasil.message, hasil.lunas ? "success" : "info");
  };

  const cekStatusBaris = async (id: string) => {
    setCekId(id);
    const hasil = await cekStatusTagihan(id);
    setCekId(null);
    if (!hasil.success) {
      notify(hasil.message, "error");
      return;
    }
    notify(hasil.message, hasil.lunas ? "success" : "info");
  };

  const handleBayar = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!selected || memproses) return;

    if (metode === METODE_MIDTRANS) {
      setMemproses(true);
      const id = selected.id;
      try {
        const hasil = await bayarOnline(id);
        if (!hasil.success || !hasil.data) {
          setMemproses(false);
          notify(hasil.message, "error");
          return;
        }
        await muatSnap(hasil.data.clientKey);
        const snap = window.snap;
        if (!snap) {
          setMemproses(false);
          notify("Midtrans Snap tidak tersedia. Muat ulang halaman lalu coba lagi.", "error");
          return;
        }
        let selesai = false;
        snap.pay(hasil.data.token, {
          onSuccess: () => {
            selesai = true;
            void selesaikanPembayaranOnline(id);
          },
          onPending: () => {
            selesai = true;
            void selesaikanPembayaranOnline(id);
          },
          onError: () => {
            selesai = true;
            setMemproses(false);
            notify("Pembayaran online gagal. Coba lagi atau pilih Tunai.", "error");
            void muatUlang();
          },
          onClose: () => {
            setMemproses(false);
            if (selesai) return;
            notify(
              "Pembayaran belum selesai. Selesaikan pembayaran lalu klik Cek status.",
              "info",
            );
            void muatUlang();
          },
        });
      } catch (error) {
        setMemproses(false);
        notify(
          error instanceof Error ? error.message : "Gagal memulai pembayaran online.",
          "error",
        );
      }
      return;
    }

    setMemproses(true);
    const hasil = await bayarTagihan(selected.id, metode, catatan.trim() || undefined);
    setMemproses(false);
    if (!hasil.success) {
      notify(hasil.message, "error");
      return;
    }
    tutupPembayaran();
    notify(hasil.message);
  };

  if (currentUser?.role === "admin") {
    return (
      <div className="u-wrap">
        <BackLink />
        <div className="page-heading">
          <div>
            <p className="eyebrow">Tagihan saya</p>
            <h2>Tagihan &amp; pembayaran</h2>
          </div>
        </div>
        <div className="empty-panel">
          <h3>Halaman khusus penghuni</h3>
          <p>
            Kelola dan verifikasi tagihan semua penghuni melalui menu Keuangan.
          </p>
          <Link to="/keuangan" className="primary-link">
            Buka keuangan
          </Link>
        </div>
      </div>
    );
  }

  if (!penghuniSaya) {
    return (
      <div className="u-wrap">
        <BackLink />
        <div className="page-heading">
          <div>
            <p className="eyebrow">Tagihan saya</p>
            <h2>Tagihan &amp; pembayaran</h2>
          </div>
        </div>
        <div className="empty-panel">
          <AlertCircle size={26} className="empty-icon" aria-hidden="true" />
          <h3>Akun belum terhubung ke kamar</h3>
          <p>
            Hubungkan akun dengan nomor HP yang terdaftar agar tagihan dan kamar
            Anda muncul di sini.
          </p>
          <Link to="/profil" className="primary-link">
            Hubungkan di Profil
          </Link>
        </div>
      </div>
    );
  }

  const belumLunas = ringkasan.belumDibayar > 0;

  return (
    <div className="u-wrap">
      <BackLink />
      <div className="page-heading">
        <div>
          <p className="eyebrow">Tagihan saya</p>
          <h2>Tagihan &amp; pembayaran</h2>
          <p>
            Kamar {kamarSaya?.nomor ?? "-"} · {currentUser?.nama}
          </p>
        </div>
      </div>

      {!penghuniSaya.statusAktif && (
        <div className="notice notice-warning">
          Status penghuni Anda sudah tidak aktif (sudah checkout), jadi
          pembayaran baru tidak dapat dikirim dari akun ini. Riwayat tagihan
          tetap ditampilkan.
        </div>
      )}

      <div className="user-split">
        <div className="u-stack">
        <section
          className={`bill-card${belumLunas ? " bill-card--warning" : ""}`}
          aria-label="Ringkasan tagihan"
        >
          {belumLunas ? (
            <>
              <p className="bill-card-label">
                {ringkasan.terdekat ? statusTagihan(ringkasan.terdekat).label : "Belum dibayar"}
              </p>
              <p className="bill-card-amount">{rupiah(ringkasan.belumDibayar)}</p>
              <p className="caption">
                Jatuh tempo{" "}
                {ringkasan.terdekat
                  ? formatTanggal(ringkasan.terdekat.tanggalJatuhTempo)
                  : "-"}
              </p>
            </>
          ) : (
            <>
              <p className="bill-card-label">
                {ringkasan.menunggu > 0
                  ? "Menunggu verifikasi"
                  : "Semua tagihan lunas"}
              </p>
              <p className="bill-card-amount">{rupiah(ringkasan.sudahDibayar)}</p>
              <p className="caption">
                {ringkasan.menunggu > 0
                  ? `${ringkasan.menunggu} pembayaran menunggu verifikasi admin.`
                  : "Tidak ada tagihan yang perlu dibayar."}
              </p>
            </>
          )}
        </section>

        <div className="summary-row">
          <span>Total sudah dibayar</span>
          <strong>{rupiah(ringkasan.sudahDibayar)}</strong>
        </div>
        </div>

        <section className="list-card" aria-labelledby="judul-riwayat-tagihan">
          <div className="list-card-head">
            <h3 id="judul-riwayat-tagihan">Riwayat tagihan</h3>
            <span className="caption">{tagihanSaya.length} tagihan</span>
          </div>
          {tagihanSaya.length > 0 ? (
            tagihanSaya.map((t) => {
              const badge = statusTagihan(t);
              return (
                <article className="list-row" key={t.id}>
                  <div className="list-row-top">
                    <span className="list-row-title">
                      {labelPeriode(t.periode)}
                    </span>
                    <span className={`badge ${badge.color}`}>{badge.label}</span>
                  </div>
                  <div className="list-row-top">
                    <span className="list-row-amount">{rupiah(t.jumlah)}</span>
                    {t.status === "Belum Dibayar" &&
                    penghuniSaya.statusAktif ? (
                      <div className="flex items-center gap-2">
                        {t.midtransStatus === "pending" && (
                          <button
                            type="button"
                            onClick={() => void cekStatusBaris(t.id)}
                            className="btn-secondary btn-sm"
                            disabled={cekId === t.id}
                          >
                            {cekId === t.id ? "Memeriksa..." : "Cek status"}
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => bukaPembayaran(t)}
                          className="btn-primary btn-sm"
                        >
                          <Receipt size={14} aria-hidden="true" /> Bayar
                        </button>
                      </div>
                    ) : (
                      <span className="caption">
                        {t.status === "Menunggu Verifikasi"
                          ? "Menunggu verifikasi admin"
                          : t.status === "Lunas"
                            ? t.tanggalBayar
                              ? `Dibayar ${formatTanggal(t.tanggalBayar)}`
                              : "Lunas"
                            : "Hubungi admin kos"}
                      </span>
                    )}
                  </div>
                  <span className="caption">
                    Jatuh tempo {formatTanggal(t.tanggalJatuhTempo)}
                  </span>
                </article>
              );
            })
          ) : (
            <p className="list-empty">
              Belum ada tagihan. Admin akan menerbitkan tagihan sewa Anda.
            </p>
          )}
        </section>
      </div>

      {selected && (
        <Modal
          title={`Pembayaran ${labelPeriode(selected.periode)}`}
          onClose={tutupPembayaran}
        >
          <form onSubmit={handleBayar} className="modal-body space-y-4">
            <div className="info-box space-y-1.5">
              <div className="flex justify-between gap-4">
                <span className="text-slate-500">Jumlah</span>
                <strong className="text-slate-800">
                  {rupiah(selected.jumlah)}
                </strong>
              </div>
              <div className="flex justify-between gap-4">
                <span className="text-slate-500">Jatuh tempo</span>
                <span className="text-slate-700">
                  {formatTanggal(selected.tanggalJatuhTempo)}
                </span>
              </div>
              <div className="flex justify-between gap-4">
                <span className="text-slate-500">Status</span>
                <span className="text-slate-700">
                  {selected.tanggalJatuhTempo < hariIni()
                    ? "Terlambat"
                    : "Belum dibayar"}
                </span>
              </div>
            </div>

            <div>
              <label htmlFor="metode" className="form-label">
                Metode pembayaran
              </label>
              <select
                id="metode"
                className="form-input"
                value={metode}
                onChange={(e) => setMetode(e.target.value)}
              >
                {METODE_PEMBAYARAN.map((item) => (
                  <option key={item} value={item}>
                    {item}
                  </option>
                ))}
              </select>
            </div>

            {metode === METODE_MIDTRANS ? (
              <p className="form-hint">
                Popup Midtrans terbuka untuk memilih VA, QRIS, e-wallet, atau kartu.
                Status tagihan berubah menjadi Lunas setelah pembayaran
                terkonfirmasi.
              </p>
            ) : (
              <>
                <div>
                  <label htmlFor="catatan" className="form-label">
                    Catatan (opsional)
                  </label>
                  <textarea
                    id="catatan"
                    rows={2}
                    className="form-input resize-y"
                    value={catatan}
                    onChange={(e) => setCatatan(e.target.value)}
                    placeholder="Contoh: dibayar langsung ke admin"
                  />
                </div>
                <p className="form-hint">
                  Pembayaran tunai diserahkan langsung ke admin. Admin akan
                  memverifikasi, lalu status tagihan berubah menjadi Lunas.
                </p>
              </>
            )}

            <div className="modal-actions">
              <button
                type="button"
                onClick={tutupPembayaran}
                className="btn-secondary"
                disabled={memproses}
              >
                Batal
              </button>
              <button type="submit" className="btn-primary" disabled={memproses}>
                {memproses
                  ? "Memproses..."
                  : metode === METODE_MIDTRANS
                    ? "Bayar online"
                    : "Kirim konfirmasi"}
              </button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}

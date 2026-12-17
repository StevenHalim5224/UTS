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

const METODE_PEMBAYARAN = ["Transfer Bank", "QRIS", "Tunai"];

export default function TagihanSaya() {
  const { tagihanSaya, penghuniSaya, kamarSaya, bayarTagihan, currentUser } =
    useKos();
  const { notify } = useToast();
  const [searchParams, setSearchParams] = useSearchParams();
  const [selected, setSelected] = useState<Tagihan | null>(null);
  const [metode, setMetode] = useState(METODE_PEMBAYARAN[0]);
  const [catatan, setCatatan] = useState("");
  const [bukti, setBukti] = useState<File | null>(null);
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
    setBukti(null);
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
    setBukti(null);
  }, [searchParams, tagihanSaya, penghuniSaya]);

  const tutupPembayaran = () => {
    setSelected(null);
    if (searchParams.has("bayar")) {
      const next = new URLSearchParams(searchParams);
      next.delete("bayar");
      setSearchParams(next, { replace: true });
    }
  };

  const handleBayar = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!selected) return;

    const hasil = await bayarTagihan(
      selected.id,
      metode,
      catatan.trim() || undefined,
      bukti,
    );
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
                      <button
                        type="button"
                        onClick={() => bukaPembayaran(t)}
                        className="btn-primary btn-sm"
                      >
                        <Receipt size={14} aria-hidden="true" /> Bayar
                      </button>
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
                onChange={(e) => {
                  setMetode(e.target.value);
                  // Tunai tidak butuh bukti transfer.
                  if (e.target.value === "Tunai") setBukti(null);
                }}
              >
                {METODE_PEMBAYARAN.map((item) => (
                  <option key={item} value={item}>
                    {item}
                  </option>
                ))}
              </select>
            </div>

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
                placeholder="Contoh: transfer dari BCA a.n. Budi"
              />
            </div>

            {metode === "Tunai" ? (
              <p className="form-hint">
                Pembayaran tunai diserahkan langsung ke admin, jadi tidak perlu
                mengunggah bukti.
              </p>
            ) : (
              <div>
                <label htmlFor="bukti" className="form-label">
                  Bukti pembayaran (opsional)
                </label>
                <input
                  id="bukti"
                  type="file"
                  accept="image/jpeg,image/png,image/webp,application/pdf"
                  className="form-input"
                  onChange={(e) => setBukti(e.target.files?.[0] ?? null)}
                />
                <p className="form-hint">
                  JPG, PNG, WEBP, atau PDF maksimal 5 MB. Bukti ini membantu
                  admin memverifikasi pembayaran.
                </p>
              </div>
            )}

            <p className="form-hint">
              Setelah dikirim, admin akan memverifikasi pembayaran Anda. Status
              tagihan berubah menjadi Lunas setelah diverifikasi.
            </p>

            <div className="modal-actions">
              <button
                type="button"
                onClick={tutupPembayaran}
                className="btn-secondary"
              >
                Batal
              </button>
              <button type="submit" className="btn-primary">
                Kirim konfirmasi
              </button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}

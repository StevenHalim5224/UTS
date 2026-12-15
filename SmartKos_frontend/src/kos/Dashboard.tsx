import {
  ArrowRight,
  ArrowUpRight,
  CircleAlert,
  CircleCheck,
  DoorOpen,
  MessageSquare,
  Receipt,
  Users,
  Wallet,
} from "lucide-react";
import { useMemo } from "react";
import { Link } from "react-router-dom";
import PengingatJatuhTempo from "../components/PengingatJatuhTempo";
import { useKos } from "../context/kosContext";
import { formatTanggal, rupiah } from "../utils/format";
import { daftarPengingat } from "../utils/pengingat";

export default function Dashboard() {
  const {
    kamar,
    penghuni,
    tagihan,
    transaksi,
    grafikBulanan,
    keluhan,
    currentUser,
    penghuniSaya,
    kamarSaya,
    tagihanSaya,
  } = useKos();
  const isAdmin = currentUser?.role === "admin";

  const pengingat = useMemo(
    () => daftarPengingat(isAdmin ? tagihan : tagihanSaya),
    [isAdmin, tagihan, tagihanSaya],
  );

  const transaksiTerbaru = useMemo(
    () =>
      [...transaksi]
        .sort((a, b) => b.tanggal.localeCompare(a.tanggal))
        .slice(0, 4),
    [transaksi],
  );

  if (!isAdmin) {
    const klaimMenunggu = currentUser?.klaim?.status === "Menunggu";
    const laporanAktif = keluhan
      .filter((k) => k.kamarId === kamarSaya?.id)
      .filter((k) => k.status !== "Selesai").length;
    const tagihanBelum = tagihanSaya.filter((t) => t.status === "Belum Dibayar");
    const totalBelum = tagihanBelum.reduce((total, t) => total + t.jumlah, 0);
    const terdekat = [...tagihanBelum].sort((a, b) =>
      a.tanggalJatuhTempo.localeCompare(b.tanggalJatuhTempo),
    )[0];

    return (
      <div className="dashboard space-y-6">
        <div className="page-heading">
          <div>
            <p className="eyebrow">PENGHUNI WORKSPACE</p>
            <h2>Selamat datang, {currentUser?.nama}!</h2>
            <p>Pantau informasi kamar, tagihan, dan keluhan Anda di sini.</p>
          </div>
        </div>

        <section className="stats-grid" aria-label="Statistik Penghuni">
          <article className="stat-card">
            <div className="stat-top">
              <span>Kamar Anda</span>
              <DoorOpen size={19} aria-hidden="true" />
            </div>
            <p className="stat-value">
              {kamarSaya ? `Kamar ${kamarSaya.nomor}` : "-"}
            </p>
            <small className="text-slate-500 mt-2 block font-medium">
              {kamarSaya ? `Tipe: ${kamarSaya.tipe}` : "Belum mendapat kamar"}
            </small>
          </article>

          <article className="stat-card">
            <div className="stat-top">
              <span>Status Penghuni</span>
              <Users size={19} aria-hidden="true" />
            </div>
            <p className="stat-value">
              {penghuniSaya
                ? penghuniSaya.statusAktif
                  ? "Aktif"
                  : "Sudah keluar"
                : "Belum tertaut"}
            </p>
            <small className="text-slate-500 mt-2 block font-medium">
              {penghuniSaya
                ? penghuniSaya.statusAktif
                  ? "Terdaftar di sistem"
                  : "Tidak lagi menempati kamar"
                : klaimMenunggu
                  ? "Menunggu persetujuan admin"
                  : "Ajukan penautan di halaman Profil"}
            </small>
          </article>

          <article className="stat-card">
            <div className="stat-top">
              <span>Laporan Aktif</span>
              <MessageSquare size={19} aria-hidden="true" />
            </div>
            <p className="stat-value">{laporanAktif}</p>
            <small className="text-slate-500 mt-2 block font-medium">
              Keluhan belum selesai
            </small>
          </article>

          <article className="stat-card">
            <div className="stat-top">
              <span>Tagihan Belum Dibayar</span>
              <Wallet size={19} aria-hidden="true" />
            </div>
            <p className="stat-value">{rupiah(totalBelum)}</p>
            <small className="text-slate-500 mt-2 block font-medium">
              {terdekat
                ? `Jatuh tempo ${formatTanggal(terdekat.tanggalJatuhTempo)}`
                : "Semua tagihan sudah lunas"}
            </small>
          </article>
        </section>

        <PengingatJatuhTempo pengingat={pengingat} ke="/tagihan-saya" />

        <div className="dashboard-panels">
          <section className="panel form-panel">
            <h3>Akses Cepat</h3>
            <Link className="action-row" to="/tagihan-saya">
              <span>
                <Receipt size={20} aria-hidden="true" />
                Cek Tagihan Saya
              </span>
              <ArrowUpRight size={17} aria-hidden="true" />
            </Link>
            <Link className="action-row" to="/keluhan-saya">
              <span>
                <CircleAlert size={20} aria-hidden="true" />
                Lapor Keluhan Baru
              </span>
              <ArrowUpRight size={17} aria-hidden="true" />
            </Link>
            <Link className="action-row" to="/profil">
              <span>
                <Users size={20} aria-hidden="true" />
                {penghuniSaya
                  ? "Profil & Kamar Saya"
                  : klaimMenunggu
                    ? "Cek Status Penautan"
                    : "Ajukan Penautan Kamar"}
              </span>
              <ArrowUpRight size={17} aria-hidden="true" />
            </Link>
          </section>
        </div>
      </div>
    );
  }

  const terisi = kamar.filter((k) => k.status === "Terisi").length;
  const kosong = kamar.length - terisi;
  const aktif = penghuni.filter((p) => p.statusAktif).length;
  const pemasukan = transaksi
    .filter((t) => t.tipe === "Pemasukan")
    .reduce((total, t) => total + t.jumlah, 0);
  const pengeluaran = transaksi
    .filter((t) => t.tipe === "Pengeluaran")
    .reduce((total, t) => total + t.jumlah, 0);
  const laporanTerbuka = keluhan.filter((k) => k.status !== "Selesai").length;
  const totalGrafik = grafikBulanan.reduce((total, item) => total + item.pemasukan, 0);
  const puncakGrafik = Math.max(1, ...grafikBulanan.map((item) => item.pemasukan));

  const statistik = [
    {
      label: "Kamar terisi / total",
      value: `${terisi} / ${kamar.length}`,
      icon: DoorOpen,
      color: "",
    },
    { label: "Penghuni aktif", value: aktif, icon: Users, color: "" },
    {
      label: "Laporan terbuka",
      value: laporanTerbuka,
      icon: MessageSquare,
      color: "",
    },
    {
      label: "Saldo bersih",
      value: rupiah(pemasukan - pengeluaran),
      icon: Wallet,
      color: "green",
    },
  ];

  return (
    <div className="dashboard space-y-6">
      <div className="page-heading">
        <div>
          <p className="eyebrow">SMARTKOS WORKSPACE</p>
          <h2>Bisnis Anda, dalam kendali.</h2>
          <p>Pantau hunian, keuangan, dan layanan penghuni.</p>
        </div>
        <Link to="/kamar" className="primary-link">
          <DoorOpen size={17} aria-hidden="true" />
          Kelola kamar <ArrowUpRight size={16} aria-hidden="true" />
        </Link>
      </div>

      <section className="stats-grid" aria-label="Statistik kos">
        {statistik.map(({ label, value, icon: Icon, color }) => (
          <article key={label} className={`stat-card ${color}`}>
            <div className="stat-top">
              <span>{label}</span>
              <Icon size={19} aria-hidden="true" />
            </div>
            <p className="stat-value">{value}</p>
          </article>
        ))}
      </section>

      <div className="dashboard-panels">
        <section className="panel form-panel">
          <h3>Prioritas hari ini</h3>
          <Link className="action-row" to="/kamar">
            <span>
              <DoorOpen size={20} aria-hidden="true" />
              Kamar tersedia
            </span>
            <strong>
              {kosong}
              <ArrowUpRight size={17} aria-hidden="true" />
            </strong>
          </Link>
          <Link className="action-row" to="/keluhan">
            <span>
              <MessageSquare size={20} aria-hidden="true" />
              Laporan penghuni
            </span>
            <strong>
              {laporanTerbuka}
              <ArrowUpRight size={17} aria-hidden="true" />
            </strong>
          </Link>
          <Link className="action-row" to="/penghuni">
            <span>
              <Users size={20} aria-hidden="true" />
              Data penghuni
            </span>
            <ArrowUpRight size={17} aria-hidden="true" />
          </Link>
        </section>

        <section className="panel form-panel">
          <h3>Ringkasan arus kas</h3>
          <div className="cash-row">
            <span className="cash-icon income">
              <ArrowRight size={19} aria-hidden="true" />
            </span>
            <div>
              <strong>Total pemasukan</strong>
              <small>Dana masuk yang tercatat</small>
            </div>
            <b className="income-text">{rupiah(pemasukan)}</b>
          </div>
          <div className="cash-row">
            <span className="cash-icon expense">
              <ArrowUpRight size={19} aria-hidden="true" />
            </span>
            <div>
              <strong>Total pengeluaran</strong>
              <small>Biaya operasional tercatat</small>
            </div>
            <b className="expense-text">{rupiah(pengeluaran)}</b>
          </div>
          <Link to="/keuangan" className="panel-link">
            Lihat rincian keuangan <ArrowRight size={15} aria-hidden="true" />
          </Link>
        </section>
      </div>

      <PengingatJatuhTempo pengingat={pengingat} ke="/keuangan" tampilkanPenghuni />

      <section className="panel grafik-panel" aria-label="Grafik pemasukan 12 bulan">
        <div className="panel-heading">
          <div>
            <h3>Pemasukan 12 bulan</h3>
            <p>Total pemasukan tiap bulan dari transaksi yang tercatat.</p>
          </div>
          <span className="grafik-total">{rupiah(totalGrafik)}</span>
        </div>
        {grafikBulanan.length ? (
          <div className="grafik-wrap">
            <div
              className="grafik-chart"
              role="img"
              aria-label={`Grafik batang pemasukan 12 bulan terakhir, total ${rupiah(totalGrafik)}`}
            >
              {grafikBulanan.map((item) => {
                const tinggi =
                  item.pemasukan > 0
                    ? Math.max(4, Math.round((item.pemasukan / puncakGrafik) * 100))
                    : 0;
                return (
                  <div className="grafik-kolom" key={item.periode}>
                    <div
                      className="grafik-batang-track"
                      title={`${item.label}: ${rupiah(item.pemasukan)}`}
                    >
                      <div
                        className={`grafik-batang${item.pemasukan > 0 ? "" : " kosong"}`}
                        style={{ height: `${tinggi}%` }}
                      />
                    </div>
                    <span className="grafik-label">{item.label}</span>
                  </div>
                );
              })}
            </div>
          </div>
        ) : (
          <p className="grafik-kosong">Belum ada data pemasukan.</p>
        )}
      </section>

      <section className="panel">
        <div className="panel-heading">
          <div>
            <h3>Transaksi terbaru</h3>
            <p>Aktivitas keuangan yang terakhir dicatat.</p>
          </div>
          <Link to="/keuangan" className="text-link">
            Lihat semua <ArrowRight size={15} aria-hidden="true" />
          </Link>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr>
                <th scope="col">Tanggal</th>
                <th scope="col">Keterangan</th>
                <th scope="col">Tipe</th>
                <th scope="col" className="text-right">
                  Jumlah
                </th>
              </tr>
            </thead>
            <tbody>
              {transaksiTerbaru.length ? (
                transaksiTerbaru.map((t) => (
                  <tr key={t.id}>
                    <td>{t.tanggal}</td>
                    <td className="font-medium">{t.keterangan}</td>
                    <td>
                      <span
                        className={`transaction-badge ${
                          t.tipe === "Pemasukan" ? "income" : "expense"
                        }`}
                      >
                        {t.tipe}
                      </span>
                    </td>
                    <td
                      className={`text-right font-semibold whitespace-nowrap ${
                        t.tipe === "Pemasukan" ? "income-text" : "expense-text"
                      }`}
                    >
                      {rupiah(t.jumlah)}
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={4} className="empty-cell">
                    <CircleCheck size={24} aria-hidden="true" />
                    <p>Belum ada transaksi. Tambahkan melalui menu Keuangan.</p>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

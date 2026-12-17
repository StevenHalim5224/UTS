import {
  ArrowRight,
  ArrowUpRight,
  ChevronRight,
  CircleCheck,
  DoorOpen,
  MessageSquare,
  Users,
  Wallet,
} from "lucide-react";
import { useMemo } from "react";
import { Link } from "react-router-dom";
import PengingatJatuhTempo from "../components/PengingatJatuhTempo";
import { useKos } from "../context/kosContext";
import {
  formatTanggal,
  hariIni,
  labelPeriode,
  rupiah,
  statusColor,
} from "../utils/format";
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
    permintaanKlaim,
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

  const tanggalPanjang = useMemo(
    () =>
      new Intl.DateTimeFormat("id-ID", {
        weekday: "long",
        day: "numeric",
        month: "long",
        timeZone: "Asia/Jakarta",
      }).format(new Date()),
    [],
  );

  const bulanTahun = useMemo(
    () =>
      new Intl.DateTimeFormat("id-ID", {
        month: "long",
        year: "numeric",
        timeZone: "Asia/Jakarta",
      }).format(new Date()),
    [],
  );

  if (!isAdmin) {
    const klaimMenunggu = currentUser?.klaim?.status === "Menunggu";
    const namaPanggilan =
      (currentUser?.nama || currentUser?.username || "").trim().split(/\s+/)[0] ||
      "Penghuni";
    const kamarIdSaya = penghuniSaya?.kamarId;
    const riwayatLaporan = keluhan
      .filter((k) => k.kamarId === kamarIdSaya)
      .sort((a, b) => b.tanggal.localeCompare(a.tanggal))
      .slice(0, 2);
    const tagihanBelum = tagihanSaya.filter((t) => t.status === "Belum Dibayar");
    const terdekat = [...tagihanBelum].sort((a, b) =>
      a.tanggalJatuhTempo.localeCompare(b.tanggalJatuhTempo),
    )[0];
    const menungguVerifikasi = tagihanSaya.find(
      (t) => t.status === "Menunggu Verifikasi",
    );
    const tagihanTerakhir = tagihanSaya[0];

    const statusPenghuni = penghuniSaya
      ? penghuniSaya.statusAktif
        ? "Aktif"
        : "Sudah keluar"
      : klaimMenunggu
        ? "Menunggu persetujuan admin"
        : "Belum terhubung";
    const subSapaan = kamarSaya
      ? `Kamar ${kamarSaya.nomor} · ${statusPenghuni}`
      : penghuniSaya
        ? statusPenghuni
        : klaimMenunggu
          ? "Permintaan penautan menunggu persetujuan admin"
          : "Akun belum terhubung ke kamar";

    return (
      <div className="u-wrap">
        <div className="page-heading">
          <div>
            <p className="eyebrow">{tanggalPanjang}</p>
            <h2>Selamat datang, {namaPanggilan}</h2>
            <p>{subSapaan}</p>
          </div>
        </div>

        <div className="user-dashboard">
          <div className="user-main">
        {!penghuniSaya ? (
          <section className="surface-card" aria-label="Hubungkan akun">
            <h3 className="card-title">Akun belum terhubung</h3>
            <p className="caption">
              Ajukan penautan dengan nomor HP yang terdaftar di data penghuni.
              Admin akan memeriksa dan menyetujui sebelum kamar dan tagihan
              muncul.
            </p>
            <Link to="/profil" className="btn-primary w-full">
              Ajukan penautan kamar
            </Link>
          </section>
        ) : terdekat ? (
          <section
            className="bill-card bill-card--warning"
            aria-label="Tagihan yang perlu dibayar"
          >
            <p className="bill-card-cap">
              Tagihan {labelPeriode(terdekat.periode)}
            </p>
            <p className="bill-card-amount">{rupiah(terdekat.jumlah)}</p>
            <p
              className={`bill-card-status${
                terdekat.tanggalJatuhTempo < hariIni() ? " is-danger" : ""
              }`}
            >
              {terdekat.tanggalJatuhTempo < hariIni()
                ? "Terlambat"
                : "Belum dibayar"}{" "}
              · jatuh tempo {formatTanggal(terdekat.tanggalJatuhTempo)}
            </p>
            {penghuniSaya.statusAktif ? (
              <Link
                to={`/tagihan-saya?bayar=${terdekat.id}`}
                className="primary-link"
              >
                Konfirmasi pembayaran
              </Link>
            ) : (
              <Link to="/tagihan-saya" className="btn-secondary">
                Lihat tagihan
              </Link>
            )}
          </section>
        ) : menungguVerifikasi ? (
          <section className="bill-card" aria-label="Tagihan menunggu verifikasi">
            <p className="bill-card-cap">
              Tagihan {labelPeriode(menungguVerifikasi.periode)}
            </p>
            <p className="bill-card-amount">
              {rupiah(menungguVerifikasi.jumlah)}
            </p>
            <p className="bill-card-status">
              Menunggu verifikasi admin · jatuh tempo{" "}
              {formatTanggal(menungguVerifikasi.tanggalJatuhTempo)}
            </p>
            <Link to="/tagihan-saya" className="btn-secondary">
              Lihat tagihan
            </Link>
          </section>
        ) : tagihanTerakhir ? (
          <section className="bill-card bill-card--ok" aria-label="Tagihan terakhir">
            <p className="bill-card-cap">
              Tagihan {labelPeriode(tagihanTerakhir.periode)}
            </p>
            <p className="bill-card-amount">{rupiah(tagihanTerakhir.jumlah)}</p>
            <p className="bill-card-status is-success">
              Lunas
              {tagihanTerakhir.tanggalBayar
                ? ` · dibayar ${formatTanggal(tagihanTerakhir.tanggalBayar)}`
                : ""}
            </p>
            <Link to="/tagihan-saya" className="btn-secondary">
              Lihat tagihan
            </Link>
          </section>
        ) : (
          <section className="bill-card" aria-label="Tagihan">
            <p className="bill-card-cap">Tagihan</p>
            <p className="bill-card-label">Belum ada tagihan</p>
            <p className="caption">
              Admin akan menerbitkan tagihan sewa Anda.
            </p>
          </section>
        )}

          <section className="list-card" aria-labelledby="judul-laporan-terakhir">
            <div className="list-card-head">
              <h3 id="judul-laporan-terakhir">Laporan terakhir</h3>
              <Link to="/keluhan-saya" className="text-link">
                Lihat semua <ArrowRight size={14} aria-hidden="true" />
              </Link>
            </div>
            {riwayatLaporan.length > 0 ? (
              riwayatLaporan.map((k) => (
                <article className="list-row" key={k.id}>
                  <div className="list-row-top">
                    <span className="category-tag">
                      {k.kategori || "Fasilitas"}
                    </span>
                    <span className={`badge ${statusColor(k.status)}`}>
                      {k.status}
                    </span>
                  </div>
                  <p className="report-desc">{k.deskripsi}</p>
                  <span className="caption">{formatTanggal(k.tanggal)}</span>
                </article>
              ))
            ) : (
              <p className="list-empty">
                Belum ada laporan. Sampaikan kendala kamar lewat menu Lapor
                keluhan.
              </p>
            )}
          </section>
        </div>

        <aside className="user-aside">
          {kamarSaya && (
            <section className="surface-card" aria-label="Kamar saya">
              <p className="eyebrow">Kamar saya</p>
              <div>
                <p className="room-number">Kamar {kamarSaya.nomor}</p>
                <p className="caption">
                  {kamarSaya.tipe} · {rupiah(kamarSaya.harga)} / bulan
                </p>
              </div>
              {penghuniSaya && (
                <>
                  <hr className="rule" />
                  <div className="profile-row">
                    <span>Tanggal masuk</span>
                    <strong>{formatTanggal(penghuniSaya.tanggalMasuk)}</strong>
                  </div>
                </>
              )}
              <Link to="/profil" className="text-link">
                Lihat profil &amp; kamar{" "}
                <ArrowRight size={14} aria-hidden="true" />
              </Link>
            </section>
          )}

          <nav className="list-card" aria-label="Menu cepat">
            <Link to="/keluhan-saya" className="list-row list-row-link">
              <span className="list-row-title">Lapor keluhan</span>
              <ChevronRight
                size={16}
                aria-hidden="true"
                className="text-slate-500"
              />
            </Link>
            <Link to="/profil" className="list-row list-row-link">
              <span className="list-row-title">Profil &amp; kamar saya</span>
              <ChevronRight
                size={16}
                aria-hidden="true"
                className="text-slate-500"
              />
            </Link>
          </nav>
        </aside>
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
  const laporanDiproses = keluhan.filter((k) => k.status === "Proses").length;
  const totalGrafik = grafikBulanan.reduce((total, item) => total + item.pemasukan, 0);
  const puncakGrafik = Math.max(1, ...grafikBulanan.map((item) => item.pemasukan));
  const sekarang = new Date();
  const periodeSekarang = `${sekarang.getFullYear()}-${String(
    sekarang.getMonth() + 1,
  ).padStart(2, "0")}`;

  const statistik = [
    {
      label: "Kamar terisi",
      value: `${terisi} / ${kamar.length}`,
      icon: DoorOpen,
      meta: `${kosong} kamar kosong`,
    },
    {
      label: "Penghuni aktif",
      value: aktif,
      icon: Users,
      meta: `${permintaanKlaim.length} permintaan penautan`,
    },
    {
      label: "Laporan terbuka",
      value: laporanTerbuka,
      icon: MessageSquare,
      meta: `${laporanDiproses} sedang diproses`,
    },
    {
      label: "Saldo bersih",
      value: rupiah(pemasukan - pengeluaran),
      icon: Wallet,
      meta: `Pemasukan ${rupiah(pemasukan)}`,
    },
  ];

  return (
    <div className="space-y-6">
      <div className="page-heading">
        <div>
          <p className="eyebrow">Ringkasan · {bulanTahun}</p>
          <h2>Selamat datang, {currentUser?.nama || "Admin"}.</h2>
          <p>Kondisi kos bulan ini dalam satu halaman.</p>
        </div>
        <Link to="/kamar" className="primary-link">
          <DoorOpen size={17} aria-hidden="true" />
          Kelola kamar <ArrowUpRight size={16} aria-hidden="true" />
        </Link>
      </div>

      <section className="stats-grid" aria-label="Statistik kos">
        {statistik.map(({ label, value, icon: Icon, meta }) => (
          <article key={label} className="stat-card">
            <div className="stat-top">
              <span>{label}</span>
              <Icon size={18} aria-hidden="true" />
            </div>
            <p className="stat-value">{value}</p>
            <p className="stat-meta">{meta}</p>
          </article>
        ))}
      </section>

      <div className="dashboard-grid">
        <section className="panel grafik-panel" aria-label="Grafik pemasukan 12 bulan">
          <div className="panel-heading">
            <div>
              <h3>Pemasukan 12 bulan</h3>
              <p>Total pemasukan tiap bulan dari transaksi yang tercatat.</p>
            </div>
            <div className="grafik-head-total">
              <span className="grafik-total">{rupiah(totalGrafik)}</span>
              <small>total setahun</small>
            </div>
          </div>
          {grafikBulanan.length ? (
            <>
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
                    const bulanIni = item.periode === periodeSekarang;
                    return (
                      <div className="grafik-kolom" key={item.periode}>
                        <div
                          className="grafik-batang-track"
                          title={`${item.label}: ${rupiah(item.pemasukan)}`}
                        >
                          <div
                            className={`grafik-batang${
                              item.pemasukan > 0 ? "" : " kosong"
                            }${bulanIni ? " bulan-ini" : ""}`}
                            style={{ height: `${tinggi}%` }}
                          />
                        </div>
                        <span
                          className={`grafik-label${bulanIni ? " bulan-ini" : ""}`}
                        >
                          {item.label}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
              <div className="grafik-catatan">
                <hr className="rule" />
                <p>
                  Batang hijau muda menandai bulan berjalan. Hanya transaksi
                  pemasukan yang dihitung.
                </p>
              </div>
            </>
          ) : (
            <p className="grafik-kosong">Belum ada data pemasukan.</p>
          )}
        </section>

        <aside className="dashboard-aside">
          <PengingatJatuhTempo
            pengingat={pengingat}
            ke="/keuangan"
            tampilkanPenghuni
          />
          <section className="panel" aria-label="Status kamar">
            <div className="panel-heading">
              <h3>Status kamar</h3>
            </div>
            <div className="panel-body">
              <div className="status-list">
                <div className="status-row">
                  <span>Terisi</span>
                  <strong>{terisi}</strong>
                </div>
                <div className="status-row">
                  <span>Kosong</span>
                  <strong>{kosong}</strong>
                </div>
                <div className="status-row">
                  <span>Total kamar</span>
                  <strong>{kamar.length}</strong>
                </div>
              </div>
              <hr className="rule" />
              <p className="caption">
                {kosong > 0
                  ? `${kosong} kamar siap diisi penghuni baru.`
                  : "Semua kamar sedang terisi."}
              </p>
            </div>
          </section>
        </aside>
      </div>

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

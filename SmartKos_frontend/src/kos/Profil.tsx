import { BadgeCheck, Clock3, Link2, LogOut } from "lucide-react";
import { useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import BackLink from "../components/BackLink";
import NomorHpInput from "../components/NomorHpInput";
import { useToast } from "../components/Toast";
import { useKos } from "../context/kosContext";
import { formatTanggal, rupiah } from "../utils/format";
import { nomorHpTampil, validasiNomorHp } from "../utils/validasi";

type Pesan = { type: "" | "success" | "error"; text: string };

const pesanKosong: Pesan = { type: "", text: "" };

export default function Profil() {
  const {
    currentUser,
    penghuniSaya,
    kamarSaya,
    tagihanSaya,
    tautkanAkun,
    batalkanKlaim,
    gantiPassword,
    perbaruiEmail,
    logout,
  } = useKos();
  const { notify } = useToast();

  const [nomorHp, setNomorHp] = useState("");
  const [password, setPassword] = useState({
    lama: "",
    baru: "",
    konfirmasi: "",
  });
  const [pesanPassword, setPesanPassword] = useState<Pesan>(pesanKosong);
  const [emailAkun, setEmailAkun] = useState(currentUser?.email ?? "");
  const [pesanEmail, setPesanEmail] = useState<Pesan>(pesanKosong);

  if (!currentUser) return null;

  // Admin adalah akun tetap; halaman profil hanya untuk penghuni.
  if (currentUser.role === "admin") {
    return (
      <div className="u-wrap">
        <BackLink />
        <div className="page-heading">
          <div>
            <p className="eyebrow">Akun saya</p>
            <h2>Profil saya</h2>
          </div>
        </div>
        <div className="empty-panel">
          <h3>Halaman khusus penghuni</h3>
          <p>
            Akun administrator adalah akun tetap aplikasi. Profil, data kamar,
            dan penggantian password hanya berlaku untuk akun penghuni.
          </p>
          <Link to="/dashboard" className="primary-link">
            Kembali ke Ringkasan
          </Link>
        </div>
      </div>
    );
  }

  const klaim = currentUser.klaim;
  const klaimMenunggu = klaim?.status === "Menunggu";
  const belumDibayar = tagihanSaya.filter((t) => t.status !== "Lunas").length;

  const handleTautkan = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const hp = nomorHp.trim();
    const galat = validasiNomorHp(hp);
    if (galat) {
      notify(galat, "error");
      return;
    }

    const hasil = await tautkanAkun(hp);
    notify(hasil.message, hasil.success ? "success" : "error");
    if (hasil.success) setNomorHp("");
  };

  const handleBatalkanKlaim = async () => {
    const hasil = await batalkanKlaim();
    notify(hasil.message, hasil.success ? "success" : "error");
  };

  const handleGantiPassword = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();

    if (password.baru !== password.konfirmasi) {
      setPesanPassword({
        type: "error",
        text: "Konfirmasi password baru tidak cocok.",
      });
      return;
    }

    const hasil = await gantiPassword(password.lama, password.baru);
    setPesanPassword({
      type: hasil.success ? "success" : "error",
      text: hasil.message,
    });
    if (hasil.success) {
      setPassword({ lama: "", baru: "", konfirmasi: "" });
      notify("Password berhasil diubah.");
    }
  };

  const handleSimpanEmail = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setPesanEmail(pesanKosong);
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailAkun.trim())) {
      setPesanEmail({ type: "error", text: "Format email tidak valid." });
      return;
    }
    const hasil = await perbaruiEmail(emailAkun.trim());
    setPesanEmail({
      type: hasil.success ? "success" : "error",
      text: hasil.message,
    });
    if (hasil.success) notify(hasil.message);
  };

  const statusKamar = kamarSaya
    ? { label: "Terhubung", tone: "badge-success", ikon: true }
    : klaimMenunggu
      ? { label: "Menunggu admin", tone: "badge-warning", ikon: false }
      : klaim?.status === "Ditolak"
        ? { label: "Klaim ditolak", tone: "badge-danger", ikon: false }
        : { label: "Belum terhubung", tone: "badge-neutral", ikon: false };

  return (
    <div className="u-wrap">
      <BackLink />
      <div className="page-heading">
        <div>
          <p className="eyebrow">Akun saya</p>
          <h2>Profil saya</h2>
          <p>Kelola akun, kamar, dan keamanan.</p>
        </div>
      </div>

      <div className="user-cols">
      <section className="surface-card" aria-label="Akun">
        <div className="profile-top">
          <span className="avatar avatar-lg">
            {currentUser.nama?.slice(0, 1).toUpperCase() || "U"}
          </span>
          <div className="min-w-0">
            <h3 className="truncate">
              {currentUser.nama || currentUser.username}
            </h3>
            <p className="caption">@{currentUser.username}</p>
          </div>
        </div>
        <hr className="rule" />
        <dl className="profile-rows">
          <div className="profile-row">
            <dt>Peran akun</dt>
            <dd className="profile-value">Penghuni</dd>
          </div>
          <div className="profile-row">
            <dt>Status kamar</dt>
            <dd>
              <span className={`badge ${statusKamar.tone}`}>
                {statusKamar.ikon && (
                  <BadgeCheck size={13} aria-hidden="true" />
                )}
                {statusKamar.label}
              </span>
            </dd>
          </div>
          <div className="profile-row">
            <dt>Tagihan belum lunas</dt>
            <dd className="profile-value">{belumDibayar} tagihan</dd>
          </div>
        </dl>
        <hr className="rule" />
        <form onSubmit={handleSimpanEmail} className="flex flex-col gap-2">
          <label htmlFor="emailAkun" className="form-label">
            Email untuk reset password
          </label>
          <div className="email-form">
            <input
              id="emailAkun"
              type="email"
              autoComplete="email"
              required
              className="form-input"
              placeholder="nama@email.com"
              value={emailAkun}
              onChange={(e) => setEmailAkun(e.target.value)}
            />
            <button type="submit" className="btn-secondary">
              Simpan email
            </button>
          </div>
          <p className="form-hint">
            Password sementara saat lupa password dikirim ke email ini.
          </p>
          {pesanEmail.text && (
            <p
              role="status"
              className={`text-xs ${
                pesanEmail.type === "success"
                  ? "text-success"
                  : "text-danger"
              }`}
            >
              {pesanEmail.text}
            </p>
          )}
        </form>
        <button
          type="button"
          onClick={logout}
          className="btn-secondary w-full"
        >
          <LogOut size={15} aria-hidden="true" /> Keluar dari akun
        </button>
      </section>

      <section className="surface-card" aria-label="Kamar saya">
        <h3 className="card-title">Kamar saya</h3>

        {kamarSaya ? (
          <>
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
            <p className="caption">
              Perubahan data kamar hanya dapat dilakukan oleh admin kos.
            </p>
          </>
        ) : penghuniSaya ? (
          <div className="notice notice-warning">
            Status penghuni Anda sudah tidak aktif (sudah checkout). Hubungi
            admin kos jika Anda masih menempati kamar.
          </div>
        ) : klaimMenunggu ? (
          <>
            <div className="notice notice-warning">
              <p className="flex items-center gap-2 font-semibold">
                <Clock3 size={16} aria-hidden="true" /> Menunggu persetujuan
                admin
              </p>
              <p className="mt-2">
                Permintaan penautan untuk nomor{" "}
                <strong>{nomorHpTampil(klaim?.nomorHp ?? "")}</strong> diajukan{" "}
                {formatTanggal(klaim?.diajukanPada ?? "")}. Kamar dan tagihan
                baru muncul setelah admin menyetujui.
              </p>
            </div>
            <button
              type="button"
              className="btn-secondary w-full"
              onClick={handleBatalkanKlaim}
            >
              Batalkan permintaan
            </button>
          </>
        ) : (
          <>
            {klaim?.status === "Ditolak" && (
              <div className="notice notice-danger">
                <p className="font-semibold">Permintaan sebelumnya ditolak</p>
                <p className="mt-1">
                  {klaim.catatan ||
                    "Nomor HP belum cocok dengan data penghuni. Periksa nomornya atau hubungi admin kos."}
                </p>
              </div>
            )}
            <p className="caption">
              Ajukan nomor HP yang terdaftar pada data penghuni. Admin akan
              memeriksa dan menyetujui sebelum akun terhubung ke kamar.
            </p>
            <form onSubmit={handleTautkan} className="flex flex-col gap-4">
              <NomorHpInput
                id="nomorHp"
                label="Nomor HP terdaftar"
                required
                value={nomorHp}
                onChange={setNomorHp}
                hint="Pakai nomor yang tercatat pada data penghuni kos."
              />
              <button type="submit" className="btn-primary w-full">
                <Link2 size={16} aria-hidden="true" /> Ajukan penautan
              </button>
            </form>
          </>
        )}
      </section>
      </div>

      <section className="surface-card" aria-label="Ganti password">
        <div>
          <h3 className="card-title">Ganti password</h3>
          <p className="caption mt-1">
            Minimal 6 karakter. Jangan bagikan password ke orang lain.
          </p>
        </div>

        <form onSubmit={handleGantiPassword} className="password-grid">
          <div>
            <label htmlFor="passwordLama" className="form-label">
              Password lama
            </label>
            <input
              id="passwordLama"
              type="password"
              autoComplete="current-password"
              required
              className="form-input"
              placeholder="Password saat ini"
              value={password.lama}
              onChange={(e) =>
                setPassword({ ...password, lama: e.target.value })
              }
            />
          </div>
          <div>
            <label htmlFor="passwordBaru" className="form-label">
              Password baru
            </label>
            <input
              id="passwordBaru"
              type="password"
              autoComplete="new-password"
              required
              minLength={6}
              className="form-input"
              placeholder="Minimal 6 karakter"
              value={password.baru}
              onChange={(e) =>
                setPassword({ ...password, baru: e.target.value })
              }
            />
          </div>
          <div>
            <label htmlFor="passwordKonfirmasi" className="form-label">
              Ulangi password baru
            </label>
            <input
              id="passwordKonfirmasi"
              type="password"
              autoComplete="new-password"
              required
              minLength={6}
              className="form-input"
              placeholder="Ulangi password"
              value={password.konfirmasi}
              onChange={(e) =>
                setPassword({ ...password, konfirmasi: e.target.value })
              }
            />
          </div>

          <button
            type="submit"
            className="btn-primary w-full"
          >
            Simpan password
          </button>
          {pesanPassword.text && (
            <p
              role="status"
              className={`text-xs ${
                pesanPassword.type === "success"
                  ? "text-success"
                  : "text-danger"
              }`}
            >
              {pesanPassword.text}
            </p>
          )}
        </form>
      </section>
    </div>
  );
}

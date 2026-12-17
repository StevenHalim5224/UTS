import { Building2, ArrowRight, ShieldCheck, ArrowLeft } from "lucide-react";
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import NomorHpInput from "../components/NomorHpInput";
import { useKos } from "../context/kosContext";
import { validasiNomorHp } from "../utils/validasi";

type TampilanAuth = "login" | "register" | "lupa";

const formKosong = {
  nama: "",
  username: "",
  email: "",
  password: "",
  confirmPassword: "",
  nomorHp: "",
};

const Auth = () => {
  const { login, register, lupaPassword } = useKos();
  const navigate = useNavigate();
  const [tampilan, setTampilan] = useState<TampilanAuth>("login");
  const [formData, setFormData] = useState(formKosong);
  const [identifier, setIdentifier] = useState("");
  const [message, setMessage] = useState({ type: "", text: "" });
  const [proses, setProses] = useState(false);

  const isLoginMode = tampilan === "login";
  const isLupaMode = tampilan === "lupa";

  const gantiTampilan = (baru: TampilanAuth) => {
    setTampilan(baru);
    setMessage({ type: "", text: "" });
    setFormData(formKosong);
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setMessage({ type: "", text: "" });

    if (isLoginMode) {
      setProses(true);
      const hasil = await login(formData.username, formData.password);
      setProses(false);
      if (hasil.success) {
        navigate("/dashboard", { replace: true });
      } else {
        setMessage({ type: "error", text: hasil.message });
      }
      return;
    }

    if (formData.password !== formData.confirmPassword) {
      setMessage({
        type: "error",
        text: "Password dan konfirmasi password tidak cocok!",
      });
      return;
    }

    if (formData.username.trim().length < 3) {
      setMessage({ type: "error", text: "Username minimal 3 karakter." });
      return;
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email.trim())) {
      setMessage({ type: "error", text: "Format email tidak valid." });
      return;
    }

    if (formData.password.length < 6) {
      setMessage({ type: "error", text: "Password minimal 6 karakter." });
      return;
    }

    if (formData.nomorHp) {
      const galatHp = validasiNomorHp(formData.nomorHp);
      if (galatHp) {
        setMessage({ type: "error", text: galatHp });
        return;
      }
    }

    setProses(true);
    const res = await register(
      formData.nama,
      formData.username,
      formData.email,
      formData.password,
      formData.nomorHp,
    );
    setProses(false);
    if (res.success) {
      setMessage({ type: "success", text: res.message });
      setTampilan("login");
      setFormData(formKosong);
    } else {
      setMessage({ type: "error", text: res.message });
    }
  };

  const handleLupa = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setMessage({ type: "", text: "" });

    if (identifier.trim().length < 3) {
      setMessage({
        type: "error",
        text: "Masukkan username atau email akun Anda.",
      });
      return;
    }

    setProses(true);
    const hasil = await lupaPassword(identifier.trim());
    setProses(false);
    setMessage({
      type: hasil.success ? "success" : "error",
      text: hasil.message,
    });
    if (hasil.success) setIdentifier("");
  };

  return (
    <div className="auth-shell">
      <section className="auth-intro">
        <div className="brand">
          <span className="brand-icon">
            <Building2 size={22} aria-hidden="true" />
          </span>
          <span>
            smartkos<span className="brand-dot">.</span>
            <small>Aplikasi manajemen kos</small>
          </span>
        </div>
        <div>
          <p className="eyebrow">
            {isLoginMode
              ? "Catatan pengelola"
              : isLupaMode
                ? "Pemulihan akses"
                : "Akun penghuni"}
          </p>
          <h2>
            {isLoginMode ? (
              <>
                Catatan kos
                <br />
                <em>yang tidak tercecer.</em>
              </>
            ) : isLupaMode ? (
              <>
                Lupa password?
                <br />
                <em>Pulihkan lewat email.</em>
              </>
            ) : (
              "Satu akun untuk kamar, tagihan, dan laporan."
            )}
          </h2>
          <p>
            {isLoginMode
              ? "Kamar mana yang kosong, siapa yang belum bayar, dan laporan apa yang masih terbuka. Semua ada di satu tempat."
              : isLupaMode
                ? "Masukkan username atau email yang terdaftar. Sistem akan mengirim password sementara ke email akun Anda."
                : "Daftar dengan nomor HP yang terdaftar. Admin akan memeriksa dan menyetujui penautan ke data kamar Anda."}
          </p>
          {isLoginMode && (
            <div className="auth-feature">
              <ShieldCheck size={19} aria-hidden="true" /> Akses pengelola dan
              penghuni dipisah.
            </div>
          )}
        </div>
        <small>SmartKos · Aplikasi manajemen kos</small>
      </section>

      <div className="auth-form-wrap">
        <div className="auth-card">
          <div className="mb-6">
            <p className="eyebrow auth-eyebrow">
              {isLoginMode ? "Masuk" : isLupaMode ? "Lupa password" : "Daftar"}
            </p>
            <h1>
              {isLoginMode
                ? "Selamat datang kembali"
                : isLupaMode
                  ? "Reset password lewat email"
                  : "Buat akun penghuni"}
            </h1>
            <p className="auth-sub">
              {isLoginMode
                ? "Masuk untuk melanjutkan ke ruang kerja SmartKos."
                : isLupaMode
                  ? "Password sementara dikirim ke email akun. Setelah masuk, Anda wajib membuat password baru."
                  : "Isi data di bawah. Email dipakai untuk reset password. Penautan kamar diperiksa admin."}
            </p>
          </div>

          {message.text && (
            <div
              role="alert"
              className={`notice mb-4 text-center ${
                message.type === "error" ? "notice-danger" : "notice-success"
              }`}
            >
              {message.text}
            </div>
          )}

          {isLupaMode ? (
            <form onSubmit={handleLupa} className="space-y-4">
              <div>
                <label htmlFor="identifier" className="form-label">
                  Username atau email
                </label>
                <input
                  id="identifier"
                  autoComplete="email"
                  placeholder="Contoh: budi atau budi@email.com"
                  type="text"
                  required
                  className="form-input"
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                />
                <p className="form-hint">
                  Gunakan email yang tersimpan di akun Anda. Bila belum punya
                  email, minta admin mengatur email akun Anda.
                </p>
              </div>

              <button
                type="submit"
                disabled={proses}
                className="btn-primary mt-6 w-full"
              >
                {proses ? "Mengirim..." : "Kirim password sementara"}{" "}
                <ArrowRight size={17} aria-hidden="true" />
              </button>
            </form>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              {!isLoginMode && (
                <div>
                  <label htmlFor="nama" className="form-label">
                    Nama lengkap
                  </label>
                  <input
                    id="nama"
                    autoComplete="name"
                    placeholder="Masukkan nama lengkap"
                    type="text"
                    required
                    minLength={2}
                    className="form-input"
                    value={formData.nama}
                    onChange={(e) =>
                      setFormData({ ...formData, nama: e.target.value })
                    }
                  />
                </div>
              )}

              <div>
                <label htmlFor="username" className="form-label">
                  Username
                </label>
                <input
                  id="username"
                  autoComplete="username"
                  placeholder="Masukkan username"
                  type="text"
                  required
                  className="form-input"
                  value={formData.username}
                  onChange={(e) =>
                    setFormData({ ...formData, username: e.target.value })
                  }
                />
              </div>

              {!isLoginMode && (
                <div>
                  <label htmlFor="email" className="form-label">
                    Email
                  </label>
                  <input
                    id="email"
                    type="email"
                    autoComplete="email"
                    placeholder="Contoh: budi@email.com"
                    required
                    className="form-input"
                    value={formData.email}
                    onChange={(e) =>
                      setFormData({ ...formData, email: e.target.value })
                    }
                  />
                  <p className="form-hint">
                    Dipakai untuk reset password bila Anda lupa password.
                  </p>
                </div>
              )}

              {!isLoginMode && (
                <NomorHpInput
                  id="nomorHp"
                  label="Nomor HP / WhatsApp"
                  optional
                  value={formData.nomorHp}
                  onChange={(nomorHp) =>
                    setFormData({ ...formData, nomorHp })
                  }
                  hintId="petunjuk-nomorHp"
                  hint="Nomor HP tidak langsung menautkan akun. Admin akan memeriksa dan menyetujui permintaan Anda."
                />
              )}

              <div>
                <label htmlFor="password" className="form-label">
                  Password
                </label>
                <input
                  id="password"
                  autoComplete={
                    isLoginMode ? "current-password" : "new-password"
                  }
                  placeholder={
                    isLoginMode
                      ? "Masukkan password"
                      : "Minimal 6 karakter"
                  }
                  type="password"
                  required
                  className="form-input"
                  value={formData.password}
                  onChange={(e) =>
                    setFormData({ ...formData, password: e.target.value })
                  }
                />
              </div>

              {!isLoginMode && (
                <div>
                  <label htmlFor="confirmPassword" className="form-label">
                    Konfirmasi password
                  </label>
                  <input
                    id="confirmPassword"
                    autoComplete="new-password"
                    placeholder="Ulangi password"
                    type="password"
                    required
                    className="form-input"
                    value={formData.confirmPassword}
                    onChange={(e) =>
                      setFormData({
                        ...formData,
                        confirmPassword: e.target.value,
                      })
                    }
                  />
                </div>
              )}

              <button
                type="submit"
                disabled={proses}
                className="btn-primary mt-6 w-full"
              >
                {isLoginMode ? "Masuk" : "Daftar akun"}{" "}
                <ArrowRight size={17} aria-hidden="true" />
              </button>
            </form>
          )}

          {isLoginMode && (
            <p className="auth-note">
              Lupa password?{" "}
              <button
                type="button"
                className="auth-inline-button"
                onClick={() => gantiTampilan("lupa")}
              >
                Reset lewat email
              </button>
            </p>
          )}

          {isLupaMode && (
            <div className="auth-switch">
              <button
                type="button"
                className="inline-flex items-center gap-2"
                onClick={() => gantiTampilan("login")}
              >
                <ArrowLeft size={15} aria-hidden="true" /> Kembali ke halaman
                masuk
              </button>
            </div>
          )}

          {!isLupaMode && (
            <div className="auth-switch">
              {isLoginMode ? "Belum punya akun? " : "Sudah punya akun? "}
              <button
                type="button"
                onClick={() =>
                  gantiTampilan(isLoginMode ? "register" : "login")
                }
              >
                {isLoginMode ? "Daftar sebagai penghuni" : "Masuk di sini"}
              </button>
            </div>
          )}

          <p className="auth-note">
            Data akun dan kos tersimpan di server, bukan di browser ini.
          </p>
        </div>
      </div>
    </div>
  );
};

export default Auth;

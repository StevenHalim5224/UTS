import { Building2 } from "lucide-react";
import { useState, type FormEvent } from "react";
import { useToast } from "../components/Toast";
import { useKos } from "../context/kosContext";

/** Layar wajib ganti password setelah admin mereset akun penghuni. */
export default function WajibGantiPassword() {
  const { currentUser, gantiPassword, logout } = useKos();
  const { notify } = useToast();
  const [lama, setLama] = useState("");
  const [baru, setBaru] = useState("");
  const [konfirmasi, setKonfirmasi] = useState("");
  const [galat, setGalat] = useState("");
  const [proses, setProses] = useState(false);

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setGalat("");
    if (baru.length < 6) {
      setGalat("Password baru minimal 6 karakter.");
      return;
    }
    if (baru !== konfirmasi) {
      setGalat("Password baru dan konfirmasi tidak cocok.");
      return;
    }
    if (baru === lama) {
      setGalat("Password baru harus berbeda dari password sementara.");
      return;
    }

    setProses(true);
    const hasil = await gantiPassword(lama, baru);
    setProses(false);
    if (!hasil.success) {
      setGalat(hasil.message);
      return;
    }
    notify(hasil.message);
  };

  return (
    <div className="wajib-ganti">
      <div className="wajib-ganti-card">
        <div className="brand brand-sm">
          <span className="brand-icon">
            <Building2 size={18} aria-hidden="true" />
          </span>
          <span>
            smartkos<span className="brand-dot">.</span>
          </span>
        </div>

        <div>
          <p className="eyebrow">Akses dipulihkan</p>
          <h1>Buat password baru</h1>
        </div>
        <p>
          Halo {currentUser?.nama}. Password Anda baru direset admin. Masukkan
          password sementara dari admin, lalu buat password baru sebelum membuka
          menu lain.
        </p>

        {galat && (
          <div role="alert" className="notice notice-danger">
            {galat}
          </div>
        )}

        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <div>
            <label htmlFor="password-sementara" className="form-label">
              Password sementara dari admin
            </label>
            <input
              id="password-sementara"
              type="password"
              required
              autoComplete="current-password"
              className="form-input"
              placeholder="Masukkan password sementara"
              value={lama}
              onChange={(e) => setLama(e.target.value)}
            />
          </div>
          <div>
            <label htmlFor="password-baru" className="form-label">
              Password baru
            </label>
            <input
              id="password-baru"
              type="password"
              required
              minLength={6}
              autoComplete="new-password"
              className="form-input"
              placeholder="Minimal 6 karakter"
              value={baru}
              onChange={(e) => setBaru(e.target.value)}
            />
          </div>
          <div>
            <label htmlFor="password-konfirmasi" className="form-label">
              Konfirmasi password baru
            </label>
            <input
              id="password-konfirmasi"
              type="password"
              required
              autoComplete="new-password"
              className="form-input"
              placeholder="Ulangi password baru"
              value={konfirmasi}
              onChange={(e) => setKonfirmasi(e.target.value)}
            />
          </div>
          <button
            type="submit"
            className="btn-primary w-full"
            disabled={proses}
          >
            {proses ? "Menyimpan..." : "Simpan password baru"}
          </button>
          <p className="form-hint">
            Minimal 6 karakter dan berbeda dari password sementara.
          </p>
        </form>

        <hr className="rule" />
        <button type="button" className="text-button" onClick={logout}>
          Keluar dari akun
        </button>
      </div>
    </div>
  );
}

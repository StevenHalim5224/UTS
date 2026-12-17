import { Plus } from "lucide-react";
import { useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import BackLink from "../components/BackLink";
import ConfirmDialog from "../components/ConfirmDialog";
import Modal from "../components/Modal";
import { useToast } from "../components/Toast";
import { useKos } from "../context/kosContext";
import { formatTanggal, statusColor } from "../utils/format";

const KeluhanPenghuni = () => {
  const { keluhan, penghuniSaya, kamarSaya, tambahKeluhan, hapusKeluhan, currentUser } = useKos();
  const { notify } = useToast();
  const [showModal, setShowModal] = useState(false);
  const [hapusId, setHapusId] = useState<string | null>(null);
  const [formData, setFormData] = useState({
    kategori: "Listrik & Air",
    deskripsi: "",
  });

  const keluhanSaya = keluhan
    .filter((k) => k.kamarId === penghuniSaya?.kamarId)
    .sort((a, b) => b.tanggal.localeCompare(a.tanggal));

  const handleSimpan = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!penghuniSaya?.kamarId) return;

    const hasil = await tambahKeluhan({
      kamarId: penghuniSaya.kamarId,
      kategori: formData.kategori,
      deskripsi: formData.deskripsi,
    });

    if (!hasil.success) {
      notify(hasil.message, "error");
      return;
    }

    notify(hasil.message);
    setFormData({ kategori: "Listrik & Air", deskripsi: "" });
    setShowModal(false);
  };

  const handleHapus = async () => {
    if (!hapusId) return;
    const hasil = await hapusKeluhan(hapusId);
    if (!hasil.success) notify(hasil.message, "error");
    else notify(hasil.message);
  };

  if (currentUser?.role === "admin") {
    return (
      <div className="u-wrap">
        <BackLink />
        <div className="page-heading">
          <div>
            <p className="eyebrow">Laporan saya</p>
            <h2>Lapor keluhan</h2>
          </div>
        </div>
        <div className="empty-panel">
          <h3>Halaman khusus penghuni</h3>
          <p>
            Kelola laporan semua penghuni melalui menu Laporan Penghuni.
          </p>
          <Link to="/keluhan" className="primary-link">
            Buka laporan penghuni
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
            <p className="eyebrow">Laporan saya</p>
            <h2>Lapor keluhan</h2>
          </div>
        </div>
        <div className="empty-panel">
          <h3>Belum mendapat kamar</h3>
          <p>
            Anda belum terhubung ke kamar manapun. Silakan hubungi admin kos.
          </p>
        </div>
      </div>
    );
  }

  if (!penghuniSaya.statusAktif) {
    return (
      <div className="u-wrap">
        <BackLink />
        <div className="page-heading">
          <div>
            <p className="eyebrow">Laporan saya</p>
            <h2>Lapor keluhan</h2>
          </div>
        </div>
        <div className="empty-panel">
          <h3>Status sudah keluar</h3>
          <p>
            Data penghuni Anda sudah tidak aktif. Hubungi admin kos jika masih
            menempati kamar.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="u-wrap">
      <BackLink />
      <div className="page-heading">
        <div>
          <p className="eyebrow">Laporan saya</p>
          <h2>Lapor keluhan</h2>
          <p>
            Kamar {kamarSaya ? kamarSaya.nomor : "-"} · {currentUser?.nama}
          </p>
        </div>
      </div>

      <button
        type="button"
        onClick={() => setShowModal(true)}
        className="btn-primary w-full"
      >
        <Plus size={17} aria-hidden="true" /> Buat laporan
      </button>

      <div className="report-grid">
        {keluhanSaya.length > 0 ? (
          keluhanSaya.map((k) => (
            <article key={k.id} className="report-card">
              <div className="list-row-top">
                <span className="category-tag">
                  {k.kategori || "Fasilitas"}
                </span>
                <span className={`badge ${statusColor(k.status)}`}>
                  {k.status}
                </span>
              </div>
              <p className="report-desc">{k.deskripsi}</p>
              <div className="list-row-top">
                <span className="caption">{formatTanggal(k.tanggal)}</span>
                {k.status !== "Selesai" && (
                  <button
                    type="button"
                    onClick={() => setHapusId(k.id)}
                    className="link-action is-danger"
                  >
                    Batalkan laporan
                  </button>
                )}
              </div>
            </article>
          ))
        ) : (
          <div className="empty-panel">
            <h3>Belum ada laporan</h3>
            <p>
              Laporkan kendala listrik, air, atau fasilitas kamar lewat tombol
              Buat laporan.
            </p>
          </div>
        )}
      </div>

      {showModal && (
        <Modal title="Buat laporan" onClose={() => setShowModal(false)}>
          <form onSubmit={handleSimpan} className="modal-body space-y-4">
            <div>
              <label htmlFor="keluhan-kategori" className="form-label">
                Kategori kendala
              </label>
              <select
                id="keluhan-kategori"
                required
                className="form-input"
                value={formData.kategori}
                onChange={(e) => setFormData({ ...formData, kategori: e.target.value })}
              >
                <option value="Listrik & Air">Listrik & Air</option>
                <option value="Fasilitas Kamar">Fasilitas Kamar</option>
                <option value="Keamanan">Keamanan</option>
                <option value="Kebersihan">Kebersihan</option>
                <option value="Lainnya">Lainnya</option>
              </select>
            </div>

            <div>
              <label htmlFor="keluhan-deskripsi" className="form-label">
                Deskripsi keluhan
              </label>
              <textarea
                id="keluhan-deskripsi"
                required
                rows={3}
                className="form-input resize-y"
                value={formData.deskripsi}
                onChange={(e) => setFormData({ ...formData, deskripsi: e.target.value })}
                placeholder="Contoh: Lampu kamar mandi mati sejak kemarin."
              />
              <p className="form-hint">
                Tulis kendala sedetail mungkin agar admin mudah menindaklanjuti.
              </p>
            </div>

            <div className="modal-actions">
              <button
                type="button"
                onClick={() => setShowModal(false)}
                className="btn-secondary"
              >
                Batal
              </button>
              <button type="submit" className="btn-primary">
                Kirim laporan
              </button>
            </div>
          </form>
        </Modal>
      )}

      {hapusId && (
        <ConfirmDialog
          title="Batalkan laporan"
          message="Laporan keluhan ini akan dihapus dari daftar. Tindakan ini tidak dapat dibatalkan."
          confirmLabel="Ya, hapus"
          onConfirm={handleHapus}
          onClose={() => setHapusId(null)}
        />
      )}
    </div>
  );
};

export default KeluhanPenghuni;

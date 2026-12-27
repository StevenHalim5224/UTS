import { BadgeCheck, Plus, ShieldQuestion } from "lucide-react";
import { useMemo, useState, type FormEvent } from "react";
import ConfirmDialog from "../components/ConfirmDialog";
import Modal from "../components/Modal";
import NomorHpInput from "../components/NomorHpInput";
import { useToast } from "../components/Toast";
import { useKos } from "../context/kosContext";
import { formatTanggal, rupiah } from "../utils/format";
import { nomorHpTampil } from "../utils/validasi";

type ModeForm = "tambah" | "edit" | null;

interface Konfirmasi {
  aksi: "checkout" | "hapus";
  id: string;
  nama: string;
}

const DataPenghuni = () => {
  const {
    penghuni,
    kamar,
    permintaanKlaim,
    tambahPenghuni,
    editPenghuni,
    keluarPenghuni,
    hapusDataPenghuniLama,
    setujuiKlaim,
    aturEmailPenghuni,
  } = useKos();
  const { notify } = useToast();

  const [mode, setMode] = useState<ModeForm>(null);
  const [editId, setEditId] = useState<string | null>(null);
  const [formData, setFormData] = useState({
    nama: "",
    nomorHp: "",
    kamarId: "",
  });
  const [konfirmasi, setKonfirmasi] = useState<Konfirmasi | null>(null);
  const [klaimTarget, setKlaimTarget] = useState<{
    userId: string;
    nama: string;
    setujui: boolean;
  } | null>(null);

  const [emailTarget, setEmailTarget] = useState<{
    id: string;
    nama: string;
    email: string;
  } | null>(null);
  const [emailInput, setEmailInput] = useState("");

  const nomorKamarById = useMemo(
    () => new Map(kamar.map((k) => [k.id, k.nomor])),
    [kamar],
  );

  const penghuniDiedit = useMemo(
    () => (editId ? (penghuni.find((p) => p.id === editId) ?? null) : null),
    [editId, penghuni],
  );

  const kamarPilihan = useMemo(() => {
    if (penghuniDiedit) {
      return kamar.filter(
        (k) =>
          k.status === "Kosong" || k.id === penghuniDiedit.kamarId,
      );
    }
    return kamar.filter((k) => k.status === "Kosong");
  }, [kamar, penghuniDiedit]);

  const bukaTambah = (awalan?: { nama: string; nomorHp: string }) => {
    setMode("tambah");
    setEditId(null);
    setFormData({
      nama: awalan?.nama ?? "",
      nomorHp: awalan?.nomorHp ?? "",
      kamarId: "",
    });
  };

  const bukaEdit = (id: string) => {
    const target = penghuni.find((p) => p.id === id);
    if (!target) return;
    setMode("edit");
    setEditId(id);
    setFormData({
      nama: target.nama,
      nomorHp: target.nomorHp,
      kamarId: target.kamarId,
    });
  };

  const tutupForm = () => {
    setMode(null);
    setEditId(null);
  };

  const handleSimpan = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const hasil =
      mode === "edit" && editId
        ? await editPenghuni(editId, formData)
        : await tambahPenghuni(formData);

    if (!hasil.success) {
      notify(hasil.message, "error");
      return;
    }
    notify(hasil.message);
    tutupForm();
  };

  const handleKonfirmasi = async () => {
    if (!konfirmasi) return;
    const hasil =
      konfirmasi.aksi === "checkout"
        ? await keluarPenghuni(konfirmasi.id)
        : await hapusDataPenghuniLama(konfirmasi.id);
    if (!hasil.success) notify(hasil.message, "error");
    else notify(hasil.message);
  };

  const bukaEmail = (target: { id: string; nama: string; email?: string }) => {
    setEmailTarget({ id: target.id, nama: target.nama, email: target.email ?? "" });
    setEmailInput(target.email ?? "");
  };

  const handleSimpanEmail = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!emailTarget) return;
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailInput.trim())) {
      notify("Format email tidak valid.", "error");
      return;
    }
    const hasil = await aturEmailPenghuni(emailTarget.id, emailInput.trim());
    if (!hasil.success) {
      notify(hasil.message, "error");
      return;
    }
    notify(hasil.message);
    setEmailTarget(null);
  };

  const handleKlaim = async () => {
    if (!klaimTarget) return;
    const hasil = await setujuiKlaim(klaimTarget.userId, klaimTarget.setujui);
    if (!hasil.success) notify(hasil.message, "error");
    else notify(hasil.message);
  };

  const bulanTahun = new Intl.DateTimeFormat("id-ID", {
    month: "long",
    year: "numeric",
  }).format(new Date());
  const jumlahPunyaAkun = penghuni.filter((p) => p.userId).length;

  return (
    <div className="space-y-6">
      <div className="page-heading">
        <div>
          <p className="eyebrow">Manajemen · {bulanTahun}</p>
          <h2>Data penghuni</h2>
          <p>
            Kelola data penghuni, kamar, dan permintaan penautan akun.
          </p>
        </div>
        <button type="button" className="btn-primary" onClick={() => bukaTambah()}>
          <Plus size={17} aria-hidden="true" /> Tambah penghuni
        </button>
      </div>

      {permintaanKlaim.length > 0 && (
        <section
          className="claim-panel"
          aria-labelledby="judul-klaim"
        >
          <div className="claim-heading">
            <span className="claim-mark" aria-hidden="true">
              <ShieldQuestion size={20} />
            </span>
            <div>
              <h3 id="judul-klaim">
                Permintaan penautan akun
                <span className="claim-count">{permintaanKlaim.length}</span>
              </h3>
              <p>
                Akun tidak otomatis terhubung. Cocokkan nomor HP dengan data
                penghuni sebelum menyetujui.
              </p>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr>
                  <th scope="col">Akun</th>
                  <th scope="col">Nomor HP</th>
                  <th scope="col">Diajukan</th>
                  <th scope="col">Data penghuni</th>
                  <th scope="col" className="text-right">
                    Keputusan
                  </th>
                </tr>
              </thead>
              <tbody>
                {permintaanKlaim.map((klaim) => {
                  const bisaSetujui =
                    klaim.statusPenghuni === "Aktif" && !klaim.sudahDipakai;

                  return (
                    <tr key={klaim.userId}>
                      <td>
                        <strong className="block text-slate-800">
                          {klaim.nama}
                        </strong>
                        <span className="text-xs text-slate-500">
                          @{klaim.username}
                        </span>
                      </td>
                      <td className="whitespace-nowrap">
                        {nomorHpTampil(klaim.nomorHp)}
                      </td>
                      <td className="whitespace-nowrap">
                        {formatTanggal(klaim.diajukanPada)}
                      </td>
                      <td>
                        {klaim.statusPenghuni === "Aktif" ? (
                          <span className="text-slate-700">
                            {klaim.penghuniNama}
                            {klaim.nomorKamar
                              ? ` · Kamar ${klaim.nomorKamar}`
                              : ""}
                          </span>
                        ) : klaim.statusPenghuni === "Tidak aktif" ? (
                          <span className="text-warning">
                            Penghuni sudah keluar
                          </span>
                        ) : (
                          <span className="text-danger">
                            Belum ada data penghuni
                          </span>
                        )}
                        {klaim.sudahDipakai && (
                          <span className="badge-warning ml-2">
                            Sudah tertaut akun lain
                          </span>
                        )}
                      </td>
                      <td>
                        <div className="flex flex-wrap items-center justify-end gap-3">
                          {!bisaSetujui && (
                            <button
                              type="button"
                              className="btn-secondary btn-sm"
                              onClick={() =>
                                bukaTambah({
                                  nama: klaim.penghuniNama ?? klaim.nama,
                                  nomorHp: klaim.nomorHp,
                                })
                              }
                            >
                              <Plus size={14} aria-hidden="true" /> Tambah
                              penghuni
                            </button>
                          )}
                          <button
                            type="button"
                            className="btn-secondary btn-sm"
                            onClick={() =>
                              setKlaimTarget({
                                userId: klaim.userId,
                                nama: klaim.nama,
                                setujui: false,
                              })
                            }
                          >
                            Tolak
                          </button>
                          <button
                            type="button"
                            className="btn-primary btn-sm"
                            disabled={!bisaSetujui}
                            onClick={() =>
                              setKlaimTarget({
                                userId: klaim.userId,
                                nama: klaim.nama,
                                setujui: true,
                              })
                            }
                          >
                            <BadgeCheck size={14} aria-hidden="true" /> Setujui
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}

      <div className="data-card">
        <div className="panel-toolbar">
          <div>
            <h3>Daftar penghuni</h3>
            <p>
              {penghuni.length} penghuni · {jumlahPunyaAkun} punya akun
            </p>
          </div>
          <span className="caption">
            Akun tidak otomatis terhubung ke kamar.
          </span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr>
                <th scope="col">Nama penghuni</th>
                <th scope="col">Kontak</th>
                <th scope="col">Kamar</th>
                <th scope="col">Tanggal masuk</th>
                <th scope="col">Status</th>
                <th scope="col" className="text-right">
                  Aksi
                </th>
              </tr>
            </thead>
            <tbody>
              {penghuni.length > 0 ? (
                penghuni.map((p) => (
                  <tr key={p.id}>
                    <td className="font-semibold text-slate-800">{p.nama}</td>
                    <td>
                      <span className="text-slate-500">
                        {nomorHpTampil(p.nomorHp)}
                      </span>
                      {p.userId && (
                        <div className="email-cell mt-1">
                          <span className="caption">
                            {p.emailAkun ?? "Belum ada email akun"}
                          </span>
                          <button
                            type="button"
                            className="link-action is-muted"
                            onClick={() => bukaEmail(p)}
                          >
                            {p.emailAkun ? "Ubah email" : "Atur email"}
                          </button>
                        </div>
                      )}
                    </td>
                    <td className="text-slate-500">
                      Kamar {nomorKamarById.get(p.kamarId) ?? "Tidak diketahui"}
                    </td>
                    <td className="whitespace-nowrap text-slate-500">
                      {p.tanggalMasuk
                        ? formatTanggal(p.tanggalMasuk)
                        : "-"}
                    </td>
                    <td>
                      <span
                        className={`badge ${
                          p.statusAktif ? "badge-success" : "badge-neutral"
                        }`}
                      >
                        {p.statusAktif ? "Aktif" : "Sudah keluar"}
                      </span>
                    </td>
                    <td>
                      <div className="flex flex-wrap items-center justify-end gap-3">
                        {p.statusAktif ? (
                          <>
                            <button
                              type="button"
                              className="link-action is-muted"
                              onClick={() => bukaEdit(p.id)}
                            >
                              Edit
                            </button>
                            <button
                              type="button"
                              className="link-action is-danger"
                              onClick={() =>
                                setKonfirmasi({
                                  aksi: "checkout",
                                  id: p.id,
                                  nama: p.nama,
                                })
                              }
                            >
                              Checkout
                            </button>
                          </>
                        ) : (
                          <button
                            type="button"
                            className="link-action is-danger"
                            onClick={() =>
                              setKonfirmasi({
                                aksi: "hapus",
                                id: p.id,
                                nama: p.nama,
                              })
                            }
                          >
                            Hapus
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={6} className="empty-cell">
                    Belum ada data penghuni.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {mode && (
        <Modal
          title={
            mode === "edit" ? "Edit data penghuni" : "Tambah penghuni baru"
          }
          onClose={tutupForm}
        >
          <form onSubmit={handleSimpan} className="modal-body space-y-4">
            <div>
              <label htmlFor="penghuni-nama" className="form-label">
                Nama lengkap
              </label>
              <input
                id="penghuni-nama"
                type="text"
                required
                minLength={2}
                autoComplete="name"
                className="form-input"
                value={formData.nama}
                onChange={(e) =>
                  setFormData({ ...formData, nama: e.target.value })
                }
                placeholder="Contoh: Budi Santoso"
              />
            </div>

            <NomorHpInput
              id="penghuni-hp"
              label="Nomor HP / WhatsApp"
              required
              value={formData.nomorHp}
              onChange={(nomorHp) => setFormData({ ...formData, nomorHp })}
            />

            <div>
              <label htmlFor="penghuni-kamar" className="form-label">
                Kamar
              </label>
              <select
                id="penghuni-kamar"
                required
                className="form-input"
                disabled={kamarPilihan.length === 0}
                aria-describedby={
                  kamarPilihan.length === 0 ? "penghuni-kamar-hint" : undefined
                }
                value={formData.kamarId}
                onChange={(e) =>
                  setFormData({ ...formData, kamarId: e.target.value })
                }
              >
                <option value="">
                  {kamarPilihan.length === 0
                    ? "Tidak ada kamar kosong"
                    : "Pilih kamar"}
                </option>
                {kamarPilihan.map((k) => (
                  <option key={k.id} value={k.id}>
                    Kamar {k.nomor} · {k.tipe} ({rupiah(k.harga)})
                  </option>
                ))}
              </select>
              {kamarPilihan.length === 0 && (
                <p id="penghuni-kamar-hint" className="form-hint">
                  Belum ada kamar kosong. Tambah kamar atau checkout penghuni
                  lain sebelum menambahkan penghuni.
                </p>
              )}
              {mode === "edit" && (
                <p className="form-hint">
                  Pindah kamar akan mengosongkan kamar lama. Tagihan yang sudah
                  terbit tetap memakai kamar dan harga saat diterbitkan.
                </p>
              )}
            </div>

            <div className="modal-actions">
              <button type="button" className="btn-secondary" onClick={tutupForm}>
                Batal
              </button>
              <button
                type="submit"
                className="btn-primary"
                disabled={kamarPilihan.length === 0}
              >
                Simpan
              </button>
            </div>
          </form>
        </Modal>
      )}

      {konfirmasi && (
        <ConfirmDialog
          title={
            konfirmasi.aksi === "checkout"
              ? "Checkout penghuni"
              : "Hapus data penghuni"
          }
          message={
            konfirmasi.aksi === "checkout"
              ? `${konfirmasi.nama} akan ditandai sudah keluar dan kamarnya menjadi Kosong. Riwayat tagihan tetap disimpan.`
              : `Data ${konfirmasi.nama} akan dihapus permanen. Riwayat tagihan dan transaksi yang sudah ada tidak ikut dihapus.`
          }
          confirmLabel={
            konfirmasi.aksi === "checkout" ? "Ya, checkout" : "Ya, hapus"
          }
          onConfirm={handleKonfirmasi}
          onClose={() => setKonfirmasi(null)}
        />
      )}

      {emailTarget && (
        <Modal
          title="Email akun penghuni"
          onClose={() => setEmailTarget(null)}
        >
          <form onSubmit={handleSimpanEmail} className="modal-body space-y-4">
            <p className="text-sm leading-relaxed text-slate-600">
              Email untuk <strong>{emailTarget.nama}</strong> dipakai untuk
              reset password lewat tautan "Lupa password" di halaman login.
            </p>
            <div>
              <label htmlFor="email-akun" className="form-label">
                Email
              </label>
              <input
                id="email-akun"
                type="email"
                required
                autoComplete="off"
                className="form-input"
                placeholder="nama@email.com"
                value={emailInput}
                onChange={(e) => setEmailInput(e.target.value)}
              />
            </div>
            <div className="modal-actions">
              <button
                type="button"
                className="btn-secondary"
                onClick={() => setEmailTarget(null)}
              >
                Batal
              </button>
              <button type="submit" className="btn-primary">
                Simpan email
              </button>
            </div>
          </form>
        </Modal>
      )}

      {klaimTarget && (
        <ConfirmDialog
          title={
            klaimTarget.setujui
              ? "Setujui penautan akun"
              : "Tolak permintaan penautan"
          }
          message={
            klaimTarget.setujui
              ? `Akun ${klaimTarget.nama} akan terhubung ke data penghuni dengan nomor HP yang diajukan. Pastikan nomor HP sudah Anda verifikasi.`
              : `Permintaan ${klaimTarget.nama} akan ditolak. Penghuni dapat mengajukan nomor lain dari halaman Profil.`
          }
          confirmLabel={
            klaimTarget.setujui ? "Ya, setujui" : "Ya, tolak"
          }
          tone={klaimTarget.setujui ? "primary" : "danger"}
          onConfirm={handleKlaim}
          onClose={() => setKlaimTarget(null)}
        />
      )}
    </div>
  );
};

export default DataPenghuni;

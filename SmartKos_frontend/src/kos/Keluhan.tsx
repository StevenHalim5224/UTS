import { useState } from "react";
import ConfirmDialog from "../components/ConfirmDialog";
import { useToast } from "../components/Toast";
import { useKos } from "../context/kosContext";
import type { StatusKeluhan } from "../types";
import { formatTanggal, statusColor } from "../utils/format";

const Keluhan = () => {
  const { keluhan, kamar, ubahStatusKeluhan, hapusKeluhan } = useKos();
  const { notify } = useToast();
  const [hapusId, setHapusId] = useState<string | null>(null);

  const handleStatus = async (id: string, status: StatusKeluhan) => {
    const hasil = await ubahStatusKeluhan(id, status);
    if (!hasil.success) notify(hasil.message, "error");
    else notify(hasil.message, "info");
  };

  const handleHapus = async () => {
    if (!hapusId) return;
    const hasil = await hapusKeluhan(hapusId);
    if (!hasil.success) notify(hasil.message, "error");
    else notify(hasil.message);
  };

  const bulanTahun = new Intl.DateTimeFormat("id-ID", {
    month: "long",
    year: "numeric",
  }).format(new Date());
  const jumlahMenunggu = keluhan.filter((k) => k.status === "Pending").length;
  const jumlahDiproses = keluhan.filter((k) => k.status === "Proses").length;
  const jumlahSelesai = keluhan.filter((k) => k.status === "Selesai").length;

  return (
    <div className="space-y-6">
      <div className="page-heading">
        <div>
          <p className="eyebrow">Layanan · {bulanTahun}</p>
          <h2>Laporan penghuni</h2>
          <p>Daftar laporan dan perbaikan fasilitas kos.</p>
        </div>
      </div>

      <section className="stats-grid cols-3" aria-label="Statistik laporan">
        <article className="stat-card">
          <div className="stat-top">
            <span>Menunggu</span>
          </div>
          <p className="stat-value">{jumlahMenunggu}</p>
        </article>
        <article className="stat-card">
          <div className="stat-top">
            <span>Diproses</span>
          </div>
          <p className="stat-value">{jumlahDiproses}</p>
        </article>
        <article className="stat-card">
          <div className="stat-top">
            <span>Selesai</span>
          </div>
          <p className="stat-value">{jumlahSelesai}</p>
        </article>
      </section>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
        {keluhan.length > 0 ? (
          keluhan.map((k) => {
            const kamarTerkait = kamar.find((kmr) => kmr.id === k.kamarId);

            return (
              <article key={k.id} className="page-card pad flex flex-col gap-3">
                <div className="flex items-center justify-between gap-3">
                  <span className="category-tag">
                    {k.kategori || "Fasilitas"}
                  </span>
                  <span className={`badge ${statusColor(k.status)}`}>
                    {k.status}
                  </span>
                </div>

                <p className="report-desc">{k.deskripsi}</p>
                <p className="caption">
                  Kamar {kamarTerkait ? kamarTerkait.nomor : "tidak dikenal"} ·{" "}
                  {formatTanggal(k.tanggal)}
                </p>

                <hr className="rule" />

                <div className="flex items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={() =>
                      handleStatus(
                        k.id,
                        k.status === "Pending" ? "Proses" : "Selesai",
                      )
                    }
                    disabled={k.status === "Selesai"}
                    className={`link-action${k.status === "Selesai" ? " is-muted" : ""}`}
                  >
                    {k.status === "Pending"
                      ? "Mulai proses"
                      : k.status === "Proses"
                        ? "Tandai selesai"
                        : "Sudah selesai"}
                  </button>
                  <button
                    type="button"
                    onClick={() => setHapusId(k.id)}
                    className="link-action is-danger"
                  >
                    Hapus
                  </button>
                </div>
              </article>
            );
          })
        ) : (
          <div className="empty-panel col-span-full">
            <p>Tidak ada data keluhan saat ini.</p>
          </div>
        )}
      </div>

      {hapusId && (
        <ConfirmDialog
          title="Hapus laporan"
          message="Laporan keluhan ini akan dihapus permanen dari daftar."
          confirmLabel="Ya, hapus"
          onConfirm={handleHapus}
          onClose={() => setHapusId(null)}
        />
      )}
    </div>
  );
};

export default Keluhan;

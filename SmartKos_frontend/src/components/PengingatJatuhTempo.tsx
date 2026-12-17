import { ArrowRight, CalendarClock } from "lucide-react";
import { Link } from "react-router-dom";
import { formatTanggal, labelPeriode, rupiah } from "../utils/format";
import { labelPengingat, type PengingatTagihan } from "../utils/pengingat";

interface Props {
  pengingat: PengingatTagihan[];
  /** Halaman tujuan tautan "Lihat semua tagihan". */
  ke: string;
  /** Tampilkan nama penghuni dan kamar (untuk admin). */
  tampilkanPenghuni?: boolean;
}

/** Daftar tagihan yang jatuh tempo dalam 3 hari atau sudah lewat. */
export default function PengingatJatuhTempo({
  pengingat,
  ke,
  tampilkanPenghuni = false,
}: Props) {
  if (pengingat.length === 0) return null;

  const jumlahTerlambat = pengingat.filter((item) => item.terlambat).length;

  return (
    <section
      className={`panel pengingat-panel${jumlahTerlambat > 0 ? " ada-terlambat" : ""}`}
      aria-label="Pengingat tagihan jatuh tempo"
    >
      <div className="panel-heading">
        <div>
          <p className="eyebrow pengingat-eyebrow">
            {jumlahTerlambat > 0 ? "Perlu tindak lanjut" : "Pengingat"}
          </p>
          <h3>Tagihan jatuh tempo</h3>
          <p>
            {jumlahTerlambat > 0
              ? `${jumlahTerlambat} tagihan sudah lewat jatuh tempo.`
              : "Tagihan berikut jatuh tempo dalam 3 hari."}
          </p>
        </div>
      </div>
      <ul className="pengingat-list">
        {pengingat.map((item) => (
          <li
            key={item.tagihan.id}
            className={`pengingat-row${item.terlambat ? " terlambat" : ""}`}
          >
            <span className="pengingat-icon">
              <CalendarClock size={18} aria-hidden="true" />
            </span>
            <div className="pengingat-info">
              <strong>
                {tampilkanPenghuni
                  ? `${item.tagihan.namaPenghuni ?? "Penghuni"} · Kamar ${item.tagihan.nomorKamar ?? "-"}`
                  : `Tagihan ${labelPeriode(item.tagihan.periode)}`}
              </strong>
              <small>
                Jatuh tempo {formatTanggal(item.tagihan.tanggalJatuhTempo)} ·{" "}
                <span className="nowrap">{rupiah(item.tagihan.jumlah)}</span>
              </small>
            </div>
            <span
              className={`badge ${item.terlambat ? "badge-danger" : "badge-warning"}`}
            >
              {labelPengingat(item)}
            </span>
          </li>
        ))}
      </ul>
      <Link to={ke} className="pengingat-link">
        Lihat semua tagihan <ArrowRight size={15} aria-hidden="true" />
      </Link>
    </section>
  );
}

import { nomorHpLokal } from "../utils/validasi";

interface NomorHpInputProps {
  id: string;
  label: string;
  /** Nilai dalam format baku `62…`; nilai lama `08…` ikut diterima. */
  value: string;
  /** Mengirim nomor dalam format baku `62…`, atau "" bila kosong. */
  onChange: (nomor: string) => void;
  required?: boolean;
  optional?: boolean;
  hint?: string;
  hintId?: string;
  autoComplete?: string;
}

/**
 * Kolom nomor HP dengan awalan `+62` yang tidak bisa dihapus.
 * Pengguna hanya mengetik bagian setelah kode negara, misalnya `81234567890`.
 */
export default function NomorHpInput({
  id,
  label,
  value,
  onChange,
  required,
  optional,
  hint,
  hintId,
  autoComplete = "tel",
}: NomorHpInputProps) {
  return (
    <div>
      <label htmlFor={id} className="form-label">
        {label}
        {optional ? " (opsional)" : ""}
      </label>
      <div className="phone-field">
        <span className="phone-prefix" aria-hidden="true">
          +62
        </span>
        <input
          id={id}
          type="tel"
          inputMode="numeric"
          autoComplete={autoComplete}
          className="phone-input"
          placeholder="812 3456 7890"
          maxLength={12}
          required={required}
          aria-describedby={hintId}
          value={nomorHpLokal(value)}
          onChange={(e) => {
            let digit = e.target.value.replace(/\D/g, "").replace(/^0+/, "");
            if (digit.startsWith("62")) digit = digit.slice(2);
            digit = digit.slice(0, 12);
            onChange(digit ? `62${digit}` : "");
          }}
        />
      </div>
      {hint && (
        <p id={hintId} className="form-hint">
          {hint}
        </p>
      )}
    </div>
  );
}

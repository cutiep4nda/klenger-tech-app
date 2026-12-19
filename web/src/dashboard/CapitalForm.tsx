import { useId, useState, type FormEvent } from 'react';
import { api, ApiError } from '../api/client';
import { formatNumber, parseRupiahInput } from '../lib/format';

const MAX = 1_000_000_000;
const SAVE_ERROR: Record<string, string> = {
  NETWORK: 'Gagal menyimpan. Periksa koneksi ke tablet kasir, lalu coba lagi.',
  INTERNAL: 'Gagal menyimpan. Coba lagi sebentar lagi.',
};

interface Props {
  date: string;
  /** Modal tersimpan saat ini; null = belum diisi. */
  current: number | null;
  onSaved: (amount: number) => void;
  autoFocus?: boolean;
}

/** Isian modal (uang keluar) satu tanggal: `PUT /api/dashboard/capital/:date`. */
export function CapitalForm({ date, current, onSaved, autoFocus }: Props) {
  const id = useId();
  const [text, setText] = useState(current === null ? '' : formatNumber(current));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [saved, setSaved] = useState(false);

  const amount = parseRupiahInput(text);
  const tooBig = amount !== null && amount > MAX;
  const unchanged = amount === current;

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (amount === null || tooBig || unchanged) return;
    setBusy(true);
    setError('');
    setSaved(false);
    try {
      await api('PUT', `/dashboard/capital/${date}`, { amount });
      setSaved(true);
      onSaved(amount);
    } catch (err) {
      setError(err instanceof ApiError ? err.userMessage(SAVE_ERROR) : SAVE_ERROR.INTERNAL);
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="capital-form" onSubmit={(e) => void submit(e)} noValidate>
      <label htmlFor={id} className="field-label">
        {current === null ? 'Isi modal' : 'Ubah modal'}
      </label>
      <div className="capital-row">
        <div className="input-affix">
          <span className="input-affix-text" aria-hidden="true">
            Rp
          </span>
          <input
            id={id}
            className="field-input"
            inputMode="numeric"
            autoComplete="off"
            placeholder="0"
            value={text}
            autoFocus={autoFocus}
            aria-invalid={tooBig || undefined}
            onChange={(e) => {
              setSaved(false);
              const n = parseRupiahInput(e.target.value);
              // Tampilkan dengan pemisah ribuan saat mengetik.
              setText(n === null ? '' : formatNumber(n));
            }}
          />
        </div>
        <button type="submit" className="btn btn-primary" disabled={busy || amount === null || tooBig || unchanged}>
          {busy ? 'Menyimpan…' : 'Simpan'}
        </button>
      </div>
      {tooBig && <p className="field-error">Paling banyak Rp1.000.000.000.</p>}
      {error && (
        <p className="field-error" role="alert">
          {error}
        </p>
      )}
      {saved && !error && (
        <p className="field-ok" role="status">
          Modal tersimpan.
        </p>
      )}
    </form>
  );
}

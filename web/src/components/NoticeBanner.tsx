import { useEffect } from 'react';

export interface Notice {
  /** Berubah setiap pemberitahuan baru, agar penghitung waktu mulai lagi. */
  key: number;
  tone: 'success' | 'error';
  text: string;
  actionLabel?: string;
  onAction?: () => void;
}

const SUCCESS_MS = 6000;

/**
 * Pita pemberitahuan di atas antrean (UI-KASIR.md 3.3–3.5).
 * Sukses: hilang sendiri setelah 6 detik, boleh berisi tombol "Batalkan perubahan"/"Pulihkan".
 * Gagal: tetap tampil sampai ditutup atau diganti pemberitahuan lain.
 */
export function NoticeBanner({ notice, onDismiss }: { notice: Notice | null; onDismiss: () => void }) {
  useEffect(() => {
    if (!notice || notice.tone !== 'success') return;
    const t = window.setTimeout(onDismiss, SUCCESS_MS);
    return () => window.clearTimeout(t);
  }, [notice, onDismiss]);

  if (!notice) return null;
  return (
    <div className={`notice notice-${notice.tone}`} role={notice.tone === 'error' ? 'alert' : 'status'}>
      <span className="notice-text">{notice.text}</span>
      {notice.onAction && notice.actionLabel && (
        <button type="button" className="btn" onClick={notice.onAction}>
          {notice.actionLabel}
        </button>
      )}
      {notice.tone === 'error' && (
        <button type="button" className="btn" onClick={onDismiss}>
          Tutup
        </button>
      )}
    </div>
  );
}

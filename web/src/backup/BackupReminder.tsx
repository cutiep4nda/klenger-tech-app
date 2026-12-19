import { SAVED_HINT, type Backup } from './useBackup';

/**
 * Pita kuning di atas dashboard dan halaman kasir bila data belum dicadangkan > 7 hari (UI-DASHBOARD.md 4.4).
 * Bisa ditutup untuk sisa hari itu. Setelah unduhan dari pita ini berhasil, pita berganti petunjuk
 * menyimpan berkas ke tempat lain.
 */
export function BackupReminder({ backup }: { backup: Backup }) {
  const { showReminder, status, busy, from, error, saved, download, dismiss, clearMessage } = backup;

  if (saved && from === 'reminder') {
    return (
      <div className="notice notice-success" role="status">
        <span className="notice-text">{SAVED_HINT}</span>
        <button type="button" className="btn" onClick={clearMessage}>
          Tutup
        </button>
      </div>
    );
  }
  if (!showReminder) return null;
  return (
    <div className="notice notice-reminder" role="status">
      <span className="notice-text">
        {status?.last_backup_at ? 'Data belum dicadangkan lebih dari 7 hari.' : 'Data belum pernah dicadangkan.'}
        {error && from === 'reminder' && (
          <span className="notice-subtext" role="alert">
            {error}
          </span>
        )}
      </span>
      <button type="button" className="btn btn-primary" onClick={() => void download('reminder')} disabled={busy}>
        {busy && from === 'reminder' ? 'Menyimpan…' : 'Simpan cadangan sekarang'}
      </button>
      <button type="button" className="btn" onClick={dismiss}>
        Tutup untuk hari ini
      </button>
    </div>
  );
}

import { lastBackupText } from './backup';
import { SAVED_HINT, type Backup } from './useBackup';

/** Kotak "Cadangan data" di bagian bawah dashboard (UI-DASHBOARD.md 4.4). */
export function BackupBox({ backup }: { backup: Backup }) {
  const { status, busy, from, error, saved, download } = backup;
  return (
    <section className="backup-box" aria-labelledby="backup-title">
      <h2 id="backup-title">Cadangan data</h2>
      <p>{status ? lastBackupText(status) : 'Memuat…'}</p>
      <button type="button" className="btn btn-primary" onClick={() => void download('box')} disabled={busy}>
        {busy && from === 'box' ? 'Menyimpan…' : 'Simpan cadangan data'}
      </button>
      {saved && from === 'box' && (
        <p className="backup-hint" role="status">
          {SAVED_HINT}
        </p>
      )}
      {error && from === 'box' && (
        <p className="field-error" role="alert">
          {error}
        </p>
      )}
    </section>
  );
}

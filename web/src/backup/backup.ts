// Logika cadangan data yang tidak bergantung pada React (UI-DASHBOARD.md 4.4), agar mudah diuji.
import { formatDateTimeShort } from '../lib/format';

export interface BackupStatus {
  last_backup_at: string | null;
  days_since: number | null;
  reminder: boolean;
}

const DISMISS_KEY = 'backupReminderDismissed';

/** "Terakhir dicadangkan: 3 hari lalu (14 Des 2026, 20:15)" atau "Data belum pernah dicadangkan." */
export function lastBackupText(s: BackupStatus): string {
  if (!s.last_backup_at || s.days_since === null) return 'Data belum pernah dicadangkan.';
  const when = s.days_since === 0 ? 'hari ini' : s.days_since === 1 ? 'kemarin' : `${s.days_since} hari lalu`;
  return `Terakhir dicadangkan: ${when} (${formatDateTimeShort(s.last_backup_at)})`;
}

// localStorage bisa tidak tersedia (mode pribadi/penyimpanan penuh); pita tetap berfungsi, hanya tidak diingat.
export function isReminderDismissed(today: string): boolean {
  try {
    return localStorage.getItem(DISMISS_KEY) === today;
  } catch {
    return false;
  }
}

/** Ditutup untuk sisa hari itu: tanggal `today` dari jam server (bukan jam perangkat). */
export function dismissReminder(today: string): void {
  try {
    localStorage.setItem(DISMISS_KEY, today);
  } catch {
    // diabaikan
  }
}

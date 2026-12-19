import { useCallback, useEffect, useState } from 'react';
import { api, apiDownload, ApiError } from '../api/client';
import { serverNowMs, todayWib } from '../lib/clock';
import { dismissReminder, isReminderDismissed, type BackupStatus } from './backup';

export type BackupSource = 'reminder' | 'box';

export const SAVED_HINT =
  'Berkas disimpan di perangkat ini. Kirim juga ke WhatsApp/Google Drive Anda supaya aman bila tablet rusak.';

const FAILED: Record<string, string> = {
  NETWORK: 'Cadangan gagal diunduh. Periksa koneksi ke tablet kasir, lalu coba lagi.',
  INTERNAL: 'Cadangan gagal dibuat di tablet kasir. Coba lagi sebentar lagi.',
};

/** Menyimpan Blob sebagai berkas unduhan di perangkat ini. */
function saveFile(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.append(a);
  a.click();
  a.remove();
  // Beri waktu browser mulai menyimpan sebelum alamat sementara dilepas.
  window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

/**
 * Status cadangan, pita pengingat, dan tombol simpan cadangan (UI-DASHBOARD.md 4.4; UI-KASIR.md 3.6).
 * Status dimuat saat halaman dibuka dan saat jendela aktif lagi (tablet bisa menyala berhari-hari).
 */
export function useBackup() {
  const [status, setStatus] = useState<BackupStatus | null>(null);
  const [dismissed, setDismissed] = useState(() => isReminderDismissed(todayWib()));
  const [busy, setBusy] = useState(false);
  // Dari tombol mana unduhan dimulai: pesan sukses/gagal tampil di dekat tombol itu.
  const [from, setFrom] = useState<BackupSource>('box');
  const [error, setError] = useState('');
  const [saved, setSaved] = useState(false);

  const refresh = useCallback(async () => {
    try {
      setStatus(await api<BackupStatus>('GET', '/backup/status'));
      setDismissed(isReminderDismissed(todayWib()));
    } catch {
      // Status hanya pelengkap; gangguan koneksi sudah tampil di tempat lain di halaman.
    }
  }, []);

  useEffect(() => {
    void refresh();
    const onVisible = () => document.visibilityState === 'visible' && void refresh();
    document.addEventListener('visibilitychange', onVisible);
    return () => document.removeEventListener('visibilitychange', onVisible);
  }, [refresh]);

  const download = useCallback(async (source: BackupSource) => {
    setFrom(source);
    setBusy(true);
    setError('');
    setSaved(false);
    try {
      const { blob, filename } = await apiDownload('/backup');
      saveFile(blob, filename ?? 'kasir-backup.sqlite');
      setSaved(true);
      // Server mencatat waktu backup sesaat setelah pengiriman selesai; tampilkan langsung tanpa menunggu.
      setStatus({ last_backup_at: new Date(serverNowMs()).toISOString(), days_since: 0, reminder: false });
    } catch (err) {
      setError(err instanceof ApiError ? err.userMessage(FAILED) : FAILED.INTERNAL);
    } finally {
      setBusy(false);
    }
  }, []);

  const clearMessage = useCallback(() => {
    setSaved(false);
    setError('');
  }, []);

  const dismiss = useCallback(() => {
    dismissReminder(todayWib());
    setDismissed(true);
  }, []);

  return { status, showReminder: !!status?.reminder && !dismissed, busy, from, error, saved, download, dismiss, clearMessage };
}

export type Backup = ReturnType<typeof useBackup>;

import { afterEach, describe, expect, it, vi } from 'vitest';
import { apiDownload, onSessionExpired } from '../src/api/client';
import { dismissReminder, isReminderDismissed, lastBackupText } from '../src/backup/backup';

afterEach(() => vi.unstubAllGlobals());

describe('lastBackupText (UI-DASHBOARD.md 4.4)', () => {
  const at = '2026-12-14T13:15:00.000Z'; // 14 Des 20:15 WIB
  it('belum pernah', () => {
    expect(lastBackupText({ last_backup_at: null, days_since: null, reminder: true })).toBe('Data belum pernah dicadangkan.');
  });
  it('hari ini / kemarin / N hari lalu, jam WIB', () => {
    expect(lastBackupText({ last_backup_at: at, days_since: 3, reminder: false })).toBe(
      'Terakhir dicadangkan: 3 hari lalu (14 Des 2026, 20:15)',
    );
    expect(lastBackupText({ last_backup_at: at, days_since: 1, reminder: false })).toMatch(/: kemarin \(/);
    expect(lastBackupText({ last_backup_at: at, days_since: 0, reminder: false })).toMatch(/: hari ini \(/);
  });
});

describe('pita ditutup untuk sisa hari itu', () => {
  it('diingat per tanggal server di localStorage', () => {
    const store = new Map<string, string>();
    vi.stubGlobal('localStorage', {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => store.set(k, v),
    });
    expect(isReminderDismissed('2026-12-17')).toBe(false);
    dismissReminder('2026-12-17');
    expect(store.get('backupReminderDismissed')).toBe('2026-12-17');
    expect(isReminderDismissed('2026-12-17')).toBe(true);
    expect(isReminderDismissed('2026-12-18')).toBe(false);
  });
  it('localStorage tidak tersedia → tidak error, pita tetap tampil', () => {
    vi.stubGlobal('localStorage', {
      getItem: () => {
        throw new Error('diblokir');
      },
      setItem: () => {
        throw new Error('diblokir');
      },
    });
    expect(() => dismissReminder('2026-12-17')).not.toThrow();
    expect(isReminderDismissed('2026-12-17')).toBe(false);
  });
});

describe('apiDownload', () => {
  it('mengembalikan isi berkas dan nama dari Content-Disposition', async () => {
    vi.stubGlobal('fetch', async () =>
      new Response(new Uint8Array([1, 2, 3]), {
        headers: { 'Content-Disposition': 'attachment; filename="kasir-backup-20261217-2015.sqlite"' },
      }),
    );
    const { blob, filename } = await apiDownload('/backup');
    expect(filename).toBe('kasir-backup-20261217-2015.sqlite');
    expect(new Uint8Array(await blob.arrayBuffer())).toEqual(new Uint8Array([1, 2, 3]));
  });

  it('401 → ApiError dan event sesi habis', async () => {
    vi.stubGlobal('fetch', async () =>
      new Response(JSON.stringify({ error: { code: 'UNAUTHENTICATED', message: 'x' } }), { status: 401 }),
    );
    const expired = vi.fn();
    const off = onSessionExpired(expired);
    await expect(apiDownload('/backup')).rejects.toMatchObject({ status: 401, code: 'UNAUTHENTICATED' });
    off();
    expect(expired).toHaveBeenCalledOnce();
  });
});

import { randomUUID } from 'node:crypto';
import { mkdirSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import Database from 'better-sqlite3';
import type { Knex } from 'knex';
import { now, todayWib, wibDate } from '../clock.js';

// API.md bagian 7.

const LAST_BACKUP_KEY = 'last_backup_at';
const REMINDER_AFTER_DAYS = 7;
const DAY_MS = 24 * 60 * 60 * 1000;

export interface BackupStatus {
  last_backup_at: string | null;
  days_since: number | null;
  reminder: boolean;
}

export async function backupStatus(db: Knex): Promise<BackupStatus> {
  const row = await db('settings').where({ key: LAST_BACKUP_KEY }).first('value');
  if (!row) return { last_backup_at: null, days_since: null, reminder: true };
  // Selisih tanggal kalender WIB (bukan 24 jam): "kemarin" tetap 1 hari walau baru 2 jam lalu.
  // Jam tablet sempat mundur → anggap 0, bukan angka negatif.
  const days = Math.max(0, Math.round((Date.parse(todayWib()) - Date.parse(wibDate(new Date(row.value)))) / DAY_MS));
  return { last_backup_at: row.value, days_since: days, reminder: days > REMINDER_AFTER_DAYS };
}

export async function markBackupDone(db: Knex): Promise<void> {
  await db('settings')
    .insert({ key: LAST_BACKUP_KEY, value: now().toISOString() })
    .onConflict('key')
    .merge();
}

/** `kasir-backup-YYYYMMDD-HHmm.sqlite` menurut jam WIB. */
export function backupFileName(at: Date): string {
  const wib = new Date(at.getTime() + 7 * 60 * 60 * 1000).toISOString(); // 2026-12-17T20:15:…
  return `kasir-backup-${wib.slice(0, 10).replaceAll('-', '')}-${wib.slice(11, 13)}${wib.slice(14, 16)}.sqlite`;
}

/**
 * Membuat salinan konsisten database di `dir` dan mengembalikan jalurnya. Pemanggil wajib menghapusnya.
 * Salinan tidak berisi sesi login, dan berupa satu berkas mandiri (bukan mode WAL).
 */
export async function createBackupFile(db: Knex, dir: string): Promise<string> {
  mkdirSync(dir, { recursive: true });
  const file = join(dir, `sementara-${randomUUID()}.sqlite`);
  try {
    // Aman terhadap WAL; tidak boleh di dalam transaksi (Knex raw di luar transaksi).
    await db.raw('VACUUM INTO ?', [file]);
    const copy = new Database(file);
    try {
      // secure_delete menimpa isi baris yang dihapus dengan nol, jadi token sesi tidak tersisa di halaman kosong.
      copy.pragma('secure_delete = ON');
      copy.exec('DELETE FROM sessions');
      copy.pragma('journal_mode = DELETE');
    } finally {
      copy.close();
    }
    return file;
  } catch (err) {
    rmSync(file, { force: true });
    throw err;
  }
}

// npm run restore -- <berkas-backup> — memulihkan database dari berkas hasil tombol "Simpan cadangan data" (API.md 7).
// Hanya boleh saat server mati. Database lama (beserta -wal/-shm) tidak dihapus, tetapi dipindah ke BACKUP_DIR.
import { copyFileSync, existsSync, mkdirSync, renameSync, rmSync } from 'node:fs';
import { basename, dirname, join, resolve } from 'node:path';
import { createInterface } from 'node:readline/promises';
import Database from 'better-sqlite3';
import { config } from '../src/config.js';
import { openDb } from '../src/db/connection.js';
import { migrateLatest } from '../src/db/migrate.js';
import { backupFileName } from '../src/services/backup.js';

function fail(message: string): never {
  console.error(`Gagal: ${message}`);
  process.exit(1);
}

// `npm run restore -- <berkas>` dijalankan dari folder server/ (workspace); jalur relatif dihitung dari folder
// tempat perintah diketik (INIT_CWD dari npm), supaya `npm run restore -- ~/Download/x.sqlite` dan jalur relatif sama-sama benar.
const arg = process.argv[2];
if (!arg) fail('sebutkan berkas backup. Contoh: npm run restore -- ~/Download/kasir-backup-20261217-2015.sqlite');
const source = resolve(process.env.INIT_CWD ?? process.cwd(), arg);
if (!existsSync(source)) fail(`berkas tidak ditemukan: ${source}`);
if (source === config.dbFile) fail('berkas backup tidak boleh sama dengan database aplikasi.');

// 1. Server harus mati: bila /api/health menjawab, berhenti.
try {
  await fetch(`http://127.0.0.1:${config.port}/api/health`, { signal: AbortSignal.timeout(2000) });
  fail(`server masih berjalan di port ${config.port}. Matikan dulu (Ctrl+C di terminalnya), lalu ulangi.`);
} catch {
  // Tidak ada yang menjawab: server mati.
}

// 2. Salin ke berkas sementara di samping database, lalu periksa salinannya (berkas asli pengguna tidak disentuh).
//    Database aplikasi baru diganti dengan satu kali ganti nama, jadi tidak pernah setengah tersalin.
const dbDir = dirname(config.dbFile);
mkdirSync(dbDir, { recursive: true });
const temp = `${config.dbFile}.restore-tmp`;
const removeTemp = () => ['', '-wal', '-shm', '-journal'].forEach((s) => rmSync(temp + s, { force: true }));
removeTemp();
copyFileSync(source, temp);

let summary: { orders: number; lastDate: string | null };
try {
  const check = new Database(temp, { fileMustExist: true });
  try {
    const integrity = check.pragma('integrity_check', { simple: true });
    if (integrity !== 'ok') throw new Error(`berkas rusak (${integrity})`);
    for (const table of ['menus', 'orders', 'order_items', 'settings', 'sessions', 'users']) {
      const found = check.prepare("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = ?").get(table);
      if (!found) throw new Error(`tabel ${table} tidak ada`);
    }
    summary = check.prepare('SELECT count(*) AS orders, max(business_date) AS lastDate FROM orders').get() as typeof summary;
    // Jadikan satu berkas mandiri (gabungkan -wal bila ada) sebelum dipindah.
    check.pragma('journal_mode = DELETE');
  } finally {
    check.close();
  }
} catch (err) {
  removeTemp();
  fail(`berkas ini bukan backup kasir yang bisa dipakai: ${(err as Error).message}`);
}

console.log(`Berkas backup : ${source}`);
console.log(`Isi           : ${summary.orders} pesanan, tanggal terakhir ${summary.lastDate ?? '-'}`);
console.log(`Akan menimpa  : ${config.dbFile}`);
const rl = createInterface({ input: process.stdin, output: process.stdout });
const answer = await rl.question('Data di database sekarang akan diganti isi backup. Ketik YA untuk melanjutkan: ');
rl.close();
if (answer.trim().toUpperCase() !== 'YA') {
  removeTemp();
  fail('dibatalkan, tidak ada yang diubah.');
}

// 3. Singkirkan database lama bersama -wal/-shm-nya (ketiganya satu kesatuan); dipindah, tidak dihapus.
const stamp = backupFileName(new Date()).replace(/^kasir-backup-|\.sqlite$/g, ''); // 20261217-2015 (WIB)
const asideDir = join(config.backupDir, `sebelum-restore-${stamp}`);
const moved: string[] = [];
for (const suffix of ['', '-wal', '-shm']) {
  const file = config.dbFile + suffix;
  if (!existsSync(file)) continue;
  mkdirSync(asideDir, { recursive: true });
  renameSync(file, join(asideDir, basename(file)));
  moved.push(basename(file));
}
renameSync(temp, config.dbFile);

// 4. Buka dengan pengaturan aplikasi (WAL), perbarui struktur bila backup dari versi lama, dan pastikan tanpa sesi.
const db = openDb(config.dbFile);
try {
  await migrateLatest(db);
  await db('sessions').delete();
} finally {
  await db.destroy();
}

console.log('Selesai. Database sudah dipulihkan dari backup. Semua perangkat perlu login ulang.');
if (moved.length) console.log(`Database lama disimpan di: ${asideDir} (${moved.join(', ')})`);

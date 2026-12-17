// Fase 0 (README bagian 4): uji apakah lingkungan ini sanggup menjalankan server.
// Dipakai di laptop sekarang dan di tablet Android pada Fase T. Tidak menyentuh database aplikasi.
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import bcrypt from 'bcryptjs';
import { openDb } from '../src/db/connection.js';

const dir = mkdtempSync(join(tmpdir(), 'kasir-spike-'));
const results: { step: string; ok: boolean; info?: string }[] = [];

async function step(name: string, fn: () => Promise<string | void>) {
  try {
    const info = await fn();
    results.push({ step: name, ok: true, info: info ?? undefined });
  } catch (err) {
    results.push({ step: name, ok: false, info: (err as Error).message });
  }
}

const dbFile = join(dir, 'spike.sqlite');
const backupFile = join(dir, 'spike-backup.sqlite');
const db = openDb(dbFile);
let sqliteVersion = '?';

await step('Buka database + mode WAL', async () => {
  const [row] = await db.raw('PRAGMA journal_mode');
  if (row.journal_mode !== 'wal') throw new Error(`journal_mode = ${row.journal_mode}`);
  const [v] = await db.raw('select sqlite_version() as v');
  sqliteVersion = v.v;
  return `SQLite ${sqliteVersion}`;
});

await step('Tulis dan baca', async () => {
  await db.raw('CREATE TABLE t (id INTEGER PRIMARY KEY, name TEXT NOT NULL CHECK (length(name) > 0))');
  await db('t').insert([{ name: 'satu' }, { name: 'dua' }]);
  const rows = await db('t').select('name').orderBy('id');
  if (rows.map((r) => r.name).join(',') !== 'satu,dua') throw new Error('isi tidak sesuai');
});

await step('CHECK menolak data tidak valid', async () => {
  try {
    await db('t').insert({ name: '' });
  } catch {
    return;
  }
  throw new Error('data kosong ikut tersimpan');
});

await step('VACUUM INTO (salinan backup saat WAL)', async () => {
  await db('t').insert({ name: 'tiga' }); // masih di berkas WAL, belum di-checkpoint
  await db.raw('VACUUM INTO ?', [backupFile]);
  const copy = openDb(backupFile);
  try {
    const [{ n }] = await copy('t').count({ n: '*' });
    if (Number(n) !== 3) throw new Error(`salinan berisi ${n} baris, seharusnya 3`);
  } finally {
    await copy.destroy();
  }
});

await step('bcryptjs: buat dan periksa hash', async () => {
  const start = Date.now();
  const hash = await bcrypt.hash('contoh-sandi-123', 10);
  const ms = Date.now() - start;
  if (!(await bcrypt.compare('contoh-sandi-123', hash))) throw new Error('hash tidak cocok');
  if (await bcrypt.compare('sandi-salah', hash)) throw new Error('sandi salah dianggap benar');
  return `${ms} ms per hash (cost 10)`;
});

await db.destroy();
rmSync(dir, { recursive: true, force: true });

console.log(`Node ${process.version} · ${process.platform}/${process.arch} · SQLite ${sqliteVersion}`);
for (const r of results) {
  console.log(`${r.ok ? 'LULUS' : 'GAGAL'}  ${r.step}${r.info ? ` — ${r.info}` : ''}`);
}
process.exitCode = results.every((r) => r.ok) ? 0 : 1;

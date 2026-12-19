import { randomUUID } from 'node:crypto';
import { mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import Database from 'better-sqlite3';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import type { Knex } from 'knex';
import { createApp } from '../src/app.js';
import { setNowForTests } from '../src/clock.js';
import { backupFileName } from '../src/services/backup.js';
import { createUser } from '../src/services/users.js';
import { freshDb } from './helpers.js';

let db: Knex;
let cleanup: () => Promise<void>;
let app: ReturnType<typeof createApp>;
let cookie: string;
let backupDir: string;
let clock: number;
const setClock = (iso: string) => (clock = Date.parse(iso));

/** supertest: kumpulkan badan respons biner sebagai Buffer. */
const binary = (res: any, cb: (err: Error | null, body: Buffer) => void) => {
  const chunks: Buffer[] = [];
  res.on('data', (c: Buffer) => chunks.push(c));
  res.on('end', () => cb(null, Buffer.concat(chunks)));
};

beforeEach(async () => {
  ({ db, cleanup } = await freshDb());
  backupDir = mkdtempSync(join(tmpdir(), 'kasir-backup-'));
  setClock('2026-12-17T13:15:00.000Z'); // 20:15 WIB
  setNowForTests(() => new Date(clock));
  await createUser(db, { username: 'sari', displayName: 'Bu Sari', password: 'rahasia123' });
  app = createApp({ db, backupDir });
  const res = await request(app).post('/api/auth/login').send({ username: 'sari', password: 'rahasia123' });
  cookie = ([] as string[]).concat(res.headers['set-cookie']).find((c) => c.startsWith('sid='))!.split(';')[0];
});
afterEach(async () => {
  setNowForTests();
  await cleanup();
  rmSync(backupDir, { recursive: true, force: true });
});

describe('GET /api/backup (API.md 8 no. 10)', () => {
  it('mengunduh salinan berisi data terbaru, tanpa sesi, lalu mencatat waktu backup', async () => {
    const created = await request(app)
      .post('/api/orders')
      .set('Cookie', cookie)
      .send({ client_request_id: randomUUID(), items: [{ menu_id: 'M001', qty: 2 }], note: 'pedas' });
    expect(created.status).toBe(201);

    const res = await request(app).get('/api/backup').set('Cookie', cookie).buffer(true).parse(binary);
    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toBe('application/octet-stream');
    expect(res.headers['content-disposition']).toBe('attachment; filename=kasir-backup-20261217-2015.sqlite');

    const file = join(backupDir, 'unduhan.sqlite');
    writeFileSync(file, res.body as Buffer);
    const copy = new Database(file, { readonly: true });
    try {
      expect(copy.pragma('integrity_check', { simple: true })).toBe('ok');
      // Satu berkas mandiri, bukan WAL (bisa dibuka tanpa -wal).
      expect(copy.pragma('journal_mode', { simple: true })).toBe('delete');
      expect(copy.prepare('SELECT count(*) AS n FROM sessions').get()).toEqual({ n: 0 });
      expect(copy.prepare('SELECT total, note FROM orders').all()).toEqual([{ total: created.body.total, note: 'pedas' }]);
      expect(copy.prepare('SELECT count(*) AS n FROM menus').get()).toEqual({ n: 14 });
      expect(copy.prepare('SELECT count(*) AS n FROM users').get()).toEqual({ n: 1 });
    } finally {
      copy.close();
    }

    // Sesi di database aplikasi tetap ada (yang dikosongkan hanya salinannya).
    expect((await request(app).get('/api/auth/me').set('Cookie', cookie)).status).toBe(200);
    // Berkas sementara dihapus.
    expect(readdirSync(backupDir)).toEqual(['unduhan.sqlite']);
    // Token sesi tidak tersisa sebagai byte di berkas (secure_delete).
    const token = cookie.slice('sid='.length);
    const session = await db('sessions').first('id');
    expect((res.body as Buffer).includes(Buffer.from(session.id))).toBe(false);
    expect((res.body as Buffer).includes(Buffer.from(token))).toBe(false);

    const status = await request(app).get('/api/backup/status').set('Cookie', cookie);
    expect(status.body).toEqual({ last_backup_at: '2026-12-17T13:15:00.000Z', days_since: 0, reminder: false });
  });

  it('wajib login', async () => {
    expect((await request(app).get('/api/backup')).status).toBe(401);
    expect((await request(app).get('/api/backup/status')).status).toBe(401);
  });
});

describe('GET /api/backup/status', () => {
  const status = async () => (await request(app).get('/api/backup/status').set('Cookie', cookie)).body;
  const lastBackup = (iso: string) => db('settings').insert({ key: 'last_backup_at', value: iso });

  it('belum pernah backup → pengingat', async () => {
    expect(await status()).toEqual({ last_backup_at: null, days_since: null, reminder: true });
  });

  it('dihitung per tanggal WIB; pengingat hanya bila lebih dari 7 hari', async () => {
    await lastBackup('2026-12-10T16:30:00.000Z'); // 10 Des 23:30 WIB; sekarang 17 Des 20:15 WIB
    expect(await status()).toMatchObject({ days_since: 7, reminder: false });

    setClock('2026-12-17T17:30:00.000Z'); // 18 Des 00:30 WIB
    expect(await status()).toMatchObject({ days_since: 8, reminder: true });
  });

  it('jam mundur tidak menghasilkan angka negatif', async () => {
    await lastBackup('2026-12-20T03:00:00.000Z');
    expect(await status()).toMatchObject({ days_since: 0, reminder: false });
  });
});

describe('nama berkas', () => {
  it('memakai jam WIB, termasuk lewat tengah malam', () => {
    expect(backupFileName(new Date('2026-12-17T17:05:00.000Z'))).toBe('kasir-backup-20261218-0005.sqlite');
  });
});

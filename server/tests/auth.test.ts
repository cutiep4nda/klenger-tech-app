import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import type { Knex } from 'knex';
import { createApp } from '../src/app.js';
import { setNowForTests } from '../src/clock.js';
import { createUser } from '../src/services/users.js';
import { freshDb } from './helpers.js';

const DAY = 24 * 60 * 60 * 1000;
let db: Knex;
let cleanup: () => Promise<void>;
let clock: number;

function setClock(iso: string) {
  clock = Date.parse(iso);
}
const advance = (ms: number) => (clock += ms);

beforeEach(async () => {
  ({ db, cleanup } = await freshDb());
  setClock('2026-12-17T03:00:00.000Z'); // 10:00 WIB
  setNowForTests(() => new Date(clock));
  await createUser(db, { username: 'sari', displayName: 'Bu Sari', password: 'rahasia123' });
});
afterEach(async () => {
  setNowForTests();
  await cleanup();
});

const login = (app: ReturnType<typeof createApp>, username = 'sari', password = 'rahasia123') =>
  request(app).post('/api/auth/login').send({ username, password });

/** Mengambil "sid=…" dari Set-Cookie untuk dipakai di permintaan berikutnya. */
function sidCookie(res: request.Response): string {
  const header = ([] as string[]).concat(res.headers['set-cookie'] ?? []).find((c) => c.startsWith('sid='));
  if (!header) throw new Error('Set-Cookie sid tidak ada');
  return header.split(';')[0];
}

describe('GET /api/health', () => {
  it('tanpa login, mengembalikan jam dan tanggal WIB dari jam server', async () => {
    setClock('2026-12-17T17:30:00.000Z'); // 00:30 WIB tanggal 18
    const res = await request(createApp({ db })).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      status: 'ok',
      server_time: '2026-12-17T17:30:00.000Z',
      today: '2026-12-18',
      app_name: 'Ayam Klenger',
      support_contact: '',
    });
  });

  it('nama lapak dan kontak dukungan dari konfigurasi (UI-LOGIN.md 3–4)', async () => {
    const res = await request(createApp({ db, appName: 'Nasi Ayam Bu Sari', supportContact: 'WA 0812-0000-0000' })).get('/api/health');
    expect(res.body.app_name).toBe('Nasi Ayam Bu Sari');
    expect(res.body.support_contact).toBe('WA 0812-0000-0000');
  });
});

describe('POST /api/auth/login', () => {
  it('berhasil: mengembalikan pengguna dan cookie sesi sesuai API.md bagian 1', async () => {
    const res = await login(createApp({ db }));
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ user: { id: 1, username: 'sari', display_name: 'Bu Sari' } });

    const cookie = ([] as string[]).concat(res.headers['set-cookie']).find((c) => c.startsWith('sid='))!;
    expect(cookie).toMatch(/HttpOnly/i);
    expect(cookie).toMatch(/SameSite=Lax/i);
    expect(cookie).toMatch(/Path=\//);
    expect(cookie).toMatch(/Max-Age=2592000/);
    expect(cookie).not.toMatch(/Secure/i);
  });

  it('database hanya menyimpan hash token, bukan token aslinya', async () => {
    const token = sidCookie(await login(createApp({ db }))).slice('sid='.length);
    const rows = await db('sessions').select('id', 'expires_at');
    expect(rows).toHaveLength(1);
    expect(rows[0].id).toMatch(/^[0-9a-f]{64}$/);
    expect(rows[0].id).not.toBe(token);
    expect(rows[0].expires_at).toBe('2027-01-16T03:00:00.000Z');
  });

  it('kata sandi salah dan nama pengguna tidak ada memberi jawaban yang sama', async () => {
    const app = createApp({ db });
    const wrongPass = await login(app, 'sari', 'salahsalah');
    const wrongUser = await login(app, 'budi', 'rahasia123');
    for (const res of [wrongPass, wrongUser]) {
      expect(res.status).toBe(401);
      expect(res.body.error.code).toBe('INVALID_CREDENTIALS');
      expect(res.headers['set-cookie']).toBeUndefined();
    }
    expect(wrongPass.body).toEqual(wrongUser.body);
  });

  it('isian kosong atau bukan teks → 400 VALIDATION_ERROR per kolom', async () => {
    const res = await request(createApp({ db })).post('/api/auth/login').send({ username: ' ', password: 123 });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
    expect(Object.keys(res.body.error.details).sort()).toEqual(['password', 'username']);
  });

  it('JSON rusak → 400, bukan 500', async () => {
    const res = await request(createApp({ db }))
      .post('/api/auth/login')
      .set('Content-Type', 'application/json')
      .send('{"username":');
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('5 kali gagal dalam 15 menit → percobaan berikutnya 429, walau kata sandi benar', async () => {
    const app = createApp({ db });
    for (let i = 0; i < 5; i++) expect((await login(app, 'sari', 'salahsalah')).status).toBe(401);
    const blocked = await login(app);
    expect(blocked.status).toBe(429);
    expect(blocked.body.error.code).toBe('TOO_MANY_ATTEMPTS');

    advance(15 * 60 * 1000 + 1);
    expect((await login(app)).status).toBe(200);
  });

  it('di balik proxy (trustProxy): pembatas memakai IP asli dari X-Forwarded-For, bukan IP proxy', async () => {
    const app = createApp({ db, trustProxy: 2 });
    const from = (ip: string, password = 'salahsalah') =>
      request(app).post('/api/auth/login').set('X-Forwarded-For', `${ip}, 172.18.0.1`).send({ username: 'sari', password });
    for (let i = 0; i < 5; i++) expect((await from('203.0.113.9')).status).toBe(401);
    expect((await from('203.0.113.9', 'rahasia123')).status).toBe(429);
    expect((await from('198.51.100.7', 'rahasia123')).status).toBe(200);
  });

  it('login berhasil menghapus hitungan gagal sebelumnya', async () => {
    const app = createApp({ db });
    for (let i = 0; i < 4; i++) await login(app, 'sari', 'salahsalah');
    expect((await login(app)).status).toBe(200);
    for (let i = 0; i < 4; i++) expect((await login(app, 'sari', 'salahsalah')).status).toBe(401);
  });
});

describe('sesi', () => {
  it('tanpa sesi: /api/auth/me dan endpoint /api lain → 401 UNAUTHENTICATED', async () => {
    const app = createApp({ db });
    for (const path of ['/api/auth/me', '/api/orders', '/api/tidak-ada']) {
      const res = await request(app).get(path);
      expect(res.status, path).toBe(401);
      expect(res.body.error.code).toBe('UNAUTHENTICATED');
    }
    const bogus = await request(app).get('/api/auth/me').set('Cookie', 'sid=palsu');
    expect(bogus.status).toBe(401);
  });

  it('/api/auth/me dengan sesi mengembalikan pengguna, server_time, dan today', async () => {
    const app = createApp({ db });
    const cookie = sidCookie(await login(app));
    const res = await request(app).get('/api/auth/me').set('Cookie', cookie);
    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      user: { id: 1, username: 'sari', display_name: 'Bu Sari' },
      server_time: '2026-12-17T03:00:00.000Z',
      today: '2026-12-17',
    });
  });

  it('dengan sesi, rute /api yang tidak ada → 404 NOT_FOUND', async () => {
    const app = createApp({ db });
    const res = await request(app).get('/api/tidak-ada').set('Cookie', sidCookie(await login(app)));
    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('NOT_FOUND');
  });

  it('tetap berlaku setelah aplikasi dibuat ulang dengan database yang sama (server restart)', async () => {
    const cookie = sidCookie(await login(createApp({ db })));
    const res = await request(createApp({ db })).get('/api/auth/me').set('Cookie', cookie);
    expect(res.status).toBe(200);
  });

  it('logout menghapus sesi dan cookie; cookie lama lalu ditolak', async () => {
    const app = createApp({ db });
    const cookie = sidCookie(await login(app));
    const out = await request(app).post('/api/auth/logout').set('Cookie', cookie);
    expect(out.status).toBe(204);
    expect(String(out.headers['set-cookie'])).toMatch(/sid=;.*Expires=Thu, 01 Jan 1970/);
    expect(await db('sessions').count({ n: '*' })).toEqual([{ n: 0 }]);
    expect((await request(app).get('/api/auth/me').set('Cookie', cookie)).status).toBe(401);
  });

  it('logout tanpa sesi tetap 204', async () => {
    expect((await request(createApp({ db })).post('/api/auth/logout')).status).toBe(204);
  });

  it('sesi kedaluwarsa (30 hari tanpa dipakai) ditolak dan barisnya dihapus', async () => {
    const app = createApp({ db });
    const cookie = sidCookie(await login(app));
    advance(30 * DAY);
    const res = await request(app).get('/api/auth/me').set('Cookie', cookie);
    expect(res.status).toBe(401);
    expect(await db('sessions').count({ n: '*' })).toEqual([{ n: 0 }]);
  });

  it('diperpanjang paling banyak sekali sehari (tidak menulis tiap polling)', async () => {
    const app = createApp({ db });
    const cookie = sidCookie(await login(app));
    const expiry = async () => (await db('sessions').first()).expires_at;

    advance(12 * 60 * 60 * 1000); // 12 jam: belum diperpanjang
    const early = await request(app).get('/api/auth/me').set('Cookie', cookie);
    expect(early.headers['set-cookie']).toBeUndefined();
    expect(await expiry()).toBe('2027-01-16T03:00:00.000Z');

    advance(12 * 60 * 60 * 1000 + 1); // lewat 1 hari: diperpanjang 30 hari dari sekarang
    const later = await request(app).get('/api/auth/me').set('Cookie', cookie);
    expect(sidCookie(later)).toBe(cookie);
    expect(await expiry()).toBe('2027-01-17T03:00:00.001Z');
  });

  it('dipakai rutin, sesi bertahan lebih dari 30 hari', async () => {
    const app = createApp({ db });
    const cookie = sidCookie(await login(app));
    for (let day = 0; day < 40; day++) {
      advance(DAY);
      expect((await request(app).get('/api/auth/me').set('Cookie', cookie)).status).toBe(200);
    }
  });
});

import { randomUUID } from 'node:crypto';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import type { Knex } from 'knex';
import { createApp } from '../src/app.js';
import { setNowForTests } from '../src/clock.js';
import { createUser } from '../src/services/users.js';
import { freshDb } from './helpers.js';

let db: Knex;
let cleanup: () => Promise<void>;
let app: ReturnType<typeof createApp>;
let cookie: string;
let clock: number;
const setClock = (iso: string) => (clock = Date.parse(iso));

beforeEach(async () => {
  ({ db, cleanup } = await freshDb());
  setClock('2026-12-17T03:00:00.000Z'); // 10:00 WIB
  setNowForTests(() => new Date(clock));
  await createUser(db, { username: 'sari', displayName: 'Bu Sari', password: 'rahasia123' });
  app = createApp({ db });
  const res = await request(app).post('/api/auth/login').send({ username: 'sari', password: 'rahasia123' });
  cookie = ([] as string[]).concat(res.headers['set-cookie']).find((c) => c.startsWith('sid='))!.split(';')[0];
});
afterEach(async () => {
  setNowForTests();
  await cleanup();
});

const get = (url: string) => request(app).get(url).set('Cookie', cookie);
const post = (body: unknown) => request(app).post('/api/orders').set('Cookie', cookie).send(body as object);
const order = (items: unknown, extra: Record<string, unknown> = {}) =>
  post({ client_request_id: randomUUID(), items, ...extra });
const simple = () => order([{ menu_id: 'M005', qty: 1 }]);

describe('GET /api/menus', () => {
  it('mengelompokkan menu aktif per kategori, terurut, tanpa HPP', async () => {
    await db('menus').where({ id: 'M014' }).update({ is_active: 0 });
    const res = await get('/api/menus');
    expect(res.status).toBe(200);
    const cats = res.body.categories;
    expect(cats.map((c: any) => c.name)).toEqual(['Paket Hemat', 'Paket Jumbo', 'Lauk & Tambahan']);
    expect(cats[0].menus.map((m: any) => m.id)).toEqual(['M004', 'M005', 'M006']);
    expect(cats[0].menus[0]).toEqual({ id: 'M004', name: 'Ayam + Nasi + Lalap + Sambal + Tahu dan Tempe', price: 15000 });
    expect(cats[2].menus.map((m: any) => m.id)).not.toContain('M014');
    expect(JSON.stringify(res.body)).not.toContain('hpp');
  });

  it('menolak tanpa login', async () => {
    expect((await request(app).get('/api/menus')).status).toBe(401);
  });
});

describe('POST /api/orders', () => {
  it('membuat pesanan dengan total, nomor antrean, dan kode yang benar', async () => {
    const res = await order([{ menu_id: 'M005', qty: 2 }, { menu_id: 'M013', qty: 1 }], { note: 'Sambal dipisah' });
    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({
      order_code: 'TRX202612170001',
      business_date: '2026-12-17',
      queue_number: 1,
      status: 'cooking',
      payment_method: null,
      note: 'Sambal dipisah',
      total: 29000,
      created_at: '2026-12-17T03:00:00.000Z',
      ready_at: null,
      completed_at: null,
      cancelled_at: null,
    });
    expect(res.body.items).toEqual([
      { menu_id: 'M005', menu_name: 'Ayam + Nasi + Lalap + Sambal', category: 'Paket Hemat', qty: 2, unit_price: 13000, line_total: 26000 },
      { menu_id: 'M013', menu_name: 'Sambal', category: 'Lauk & Tambahan', qty: 1, unit_price: 3000, line_total: 3000 },
    ]);
    expect(res.body).not.toHaveProperty('total_hpp');
    expect(res.body).not.toHaveProperty('client_request_id');
    const row = await db('orders').where({ id: res.body.id }).first();
    expect(row.total_hpp).toBe(2 * 7300 + 1500);
    expect(row.created_by).toBe(1);

    const second = await simple();
    expect(second.body).toMatchObject({ queue_number: 2, order_code: 'TRX202612170002' });
  });

  it('memakai harga dari database, bukan dari klien', async () => {
    const res = await order([{ menu_id: 'M005', qty: 1, unit_price: 1, price: 1 }], { total: 1 });
    expect(res.status).toBe(201);
    expect(res.body.total).toBe(13000);
  });

  it('menggabungkan menu yang sama', async () => {
    const res = await order([{ menu_id: 'M005', qty: 1 }, { menu_id: 'M013', qty: 1 }, { menu_id: 'M005', qty: 2 }]);
    expect(res.status).toBe(201);
    expect(res.body.items.map((i: any) => [i.menu_id, i.qty])).toEqual([['M005', 3], ['M013', 1]]);
    expect(res.body.total).toBe(3 * 13000 + 3000);
  });

  it.each([
    ['items kosong', []],
    ['items bukan array', 'M005'],
    ['menu tidak ada', [{ menu_id: 'M999', qty: 1 }]],
    ['menu_id hilang', [{ qty: 1 }]],
    ['qty 0', [{ menu_id: 'M005', qty: 0 }]],
    ['qty 100', [{ menu_id: 'M005', qty: 100 }]],
    ['qty pecahan', [{ menu_id: 'M005', qty: 1.5 }]],
    ['qty teks', [{ menu_id: 'M005', qty: '2' }]],
    ['gabungan melebihi 99', [{ menu_id: 'M005', qty: 60 }, { menu_id: 'M005', qty: 40 }]],
  ])('menolak %s (400)', async (_name, items) => {
    const res = await order(items);
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
    expect(await db('orders').count({ n: '*' })).toEqual([{ n: 0 }]);
  });

  it('menolak menu nonaktif', async () => {
    await db('menus').where({ id: 'M013' }).update({ is_active: 0 });
    const res = await order([{ menu_id: 'M013', qty: 1 }]);
    expect(res.status).toBe(400);
    expect(res.body.error.details).toHaveProperty(['items.M013']);
  });

  it.each([
    ['tanpa client_request_id', undefined],
    ['bukan UUID', 'abc'],
    ['UUID bukan versi 4', '3f2b8c1e-9d4a-1c7b-8e21-6a0f5d9b7c34'],
  ])('menolak %s', async (_name, id) => {
    const res = await post({ client_request_id: id, items: [{ menu_id: 'M005', qty: 1 }] });
    expect(res.status).toBe(400);
    expect(res.body.error.details).toHaveProperty('client_request_id');
  });

  it('kiriman ulang dengan client_request_id yang sama menghasilkan satu pesanan', async () => {
    const body = { client_request_id: randomUUID(), items: [{ menu_id: 'M005', qty: 2 }] };
    const first = await post(body);
    const again = await post(body);
    expect(first.status).toBe(201);
    expect(again.status).toBe(200);
    expect(again.body).toEqual(first.body);
    // Isi berbeda pun tetap mengembalikan pesanan yang sudah tersimpan.
    const changed = await post({ ...body, items: [{ menu_id: 'M001', qty: 1 }] });
    expect(changed.status).toBe(200);
    expect(changed.body.id).toBe(first.body.id);
    expect(await db('orders').count({ n: '*' })).toEqual([{ n: 1 }]);
  });

  it('kiriman bersamaan dengan ID yang sama tetap satu pesanan', async () => {
    const body = { client_request_id: randomUUID(), items: [{ menu_id: 'M005', qty: 1 }] };
    const results = await Promise.all(Array.from({ length: 5 }, () => post(body)));
    expect(results.map((r) => r.status).sort()).toEqual([200, 200, 200, 200, 201]);
    expect(new Set(results.map((r) => r.body.id)).size).toBe(1);
    expect(await db('orders').count({ n: '*' })).toEqual([{ n: 1 }]);
  });

  it('pesanan bersamaan dari dua perangkat mendapat nomor antrean berbeda', async () => {
    const results = await Promise.all(Array.from({ length: 8 }, () => simple()));
    expect(results.every((r) => r.status === 201)).toBe(true);
    expect(results.map((r) => r.body.queue_number).sort((a, b) => a - b)).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
  });

  it('nomor pesanan batal tidak dipakai ulang', async () => {
    const a = await simple();
    await db('orders').where({ id: a.body.id }).update({ status: 'cancelled', cancel_reason: 'input_mistake', cancelled_at: '2026-12-17T03:01:00.000Z' });
    expect((await simple()).body.queue_number).toBe(2);
  });

  it('catatan dipangkas, kosong menjadi null, panjang dihitung per karakter', async () => {
    expect((await order([{ menu_id: 'M005', qty: 1 }], { note: '  pedas  ' })).body.note).toBe('pedas');
    expect((await order([{ menu_id: 'M005', qty: 1 }], { note: '   ' })).body.note).toBeNull();
    expect((await order([{ menu_id: 'M005', qty: 1 }], { note: '🌶'.repeat(200) })).status).toBe(201);
    const tooLong = await order([{ menu_id: 'M005', qty: 1 }], { note: 'a'.repeat(201) });
    expect(tooLong.status).toBe(400);
    expect(tooLong.body.error.details).toHaveProperty('note');
    expect((await order([{ menu_id: 'M005', qty: 1 }], { note: 5 })).status).toBe(400);
  });

  it('tanggal dan nomor antrean mengikuti WIB (API.md 8 no. 9)', async () => {
    setClock('2026-12-17T16:30:00.000Z'); // 23:30 WIB
    const late = await simple();
    expect(late.body).toMatchObject({ business_date: '2026-12-17', queue_number: 1 });
    setClock('2026-12-17T17:10:00.000Z'); // 00:10 WIB tanggal 18
    const next = await simple();
    expect(next.body).toMatchObject({ business_date: '2026-12-18', queue_number: 1, order_code: 'TRX202612180001' });
  });

  it('menolak tanpa login', async () => {
    const res = await request(app).post('/api/orders').send({ client_request_id: randomUUID(), items: [{ menu_id: 'M005', qty: 1 }] });
    expect(res.status).toBe(401);
  });
});

describe('GET /api/orders', () => {
  async function finish(id: number, status: 'done' | 'cancelled') {
    const at = new Date(clock).toISOString();
    await db('orders').where({ id }).update(
      status === 'done'
        ? { status, payment_method: 'cash', completed_at: at }
        : { status, cancel_reason: 'not_picked_up', cancelled_at: at },
    );
  }

  it('active=true: hanya cooking/ready hari ini, paling lama di atas', async () => {
    setClock('2026-12-16T05:00:00.000Z'); // kemarin
    await simple();
    setClock('2026-12-17T03:00:00.000Z');
    const a = await simple();
    setClock('2026-12-17T03:05:00.000Z');
    const b = await simple();
    const c = await simple(); // created_at sama dengan b: id jadi pemecah seri
    const d = await simple();
    await db('orders').where({ id: b.body.id }).update({ status: 'ready', ready_at: '2026-12-17T03:06:00.000Z' });
    await finish(d.body.id, 'done');

    const res = await get('/api/orders?active=true');
    expect(res.status).toBe(200);
    expect(res.body.orders.map((o: any) => o.id)).toEqual([a.body.id, b.body.id, c.body.id]);
    expect(res.body.orders[0].items).toHaveLength(1);
  });

  it('riwayat hari ini: date=today&status=done,cancelled, terbaru di atas', async () => {
    const a = await simple();
    await simple();
    setClock('2026-12-17T04:00:00.000Z');
    const c = await simple();
    await finish(a.body.id, 'done');
    await finish(c.body.id, 'cancelled');

    const res = await get('/api/orders?date=today&status=done,cancelled');
    expect(res.body.orders.map((o: any) => o.id)).toEqual([c.body.id, a.body.id]);
    expect(res.body.orders[1]).toMatchObject({ status: 'done', payment_method: 'cash' });
    expect(res.body.orders[0]).toMatchObject({ status: 'cancelled', cancel_reason: 'not_picked_up' });
  });

  it('date memfilter business_date; tanpa filter mengembalikan semua', async () => {
    setClock('2026-12-16T05:00:00.000Z');
    const old = await simple();
    setClock('2026-12-17T03:00:00.000Z');
    const today = await simple();
    expect((await get('/api/orders?date=2026-12-16')).body.orders.map((o: any) => o.id)).toEqual([old.body.id]);
    expect((await get('/api/orders?date=today')).body.orders.map((o: any) => o.id)).toEqual([today.body.id]);
    expect((await get('/api/orders')).body.orders.map((o: any) => o.id)).toEqual([today.body.id, old.body.id]);
  });

  it.each([
    'status=selesai',
    'status=done,',
    'date=17-12-2026',
    'date=2026-02-30',
    'active=false',
    'active=true&status=cooking',
    'active=true&date=today',
    'status=done&status=cooking',
  ])('menolak query tidak valid: %s', async (q) => {
    const res = await get(`/api/orders?${q}`);
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });
});

describe('GET /api/orders/:id', () => {
  it('mengembalikan pesanan, atau 404', async () => {
    const a = await simple();
    const res = await get(`/api/orders/${a.body.id}`);
    expect(res.status).toBe(200);
    expect(res.body).toEqual(a.body);
    expect((await get('/api/orders/999')).status).toBe(404);
    expect((await get('/api/orders/abc')).body.error.code).toBe('NOT_FOUND');
  });
});

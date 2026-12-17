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
const tick = (ms = 60_000) => (clock += ms);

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

const act = (id: number, action: string, body: object = {}) =>
  request(app).post(`/api/orders/${id}/${action}`).set('Cookie', cookie).send(body);
const patch = (id: number, body: object) => request(app).patch(`/api/orders/${id}`).set('Cookie', cookie).send(body);

async function newOrder(items = [{ menu_id: 'M005', qty: 1 }], note?: string): Promise<number> {
  const res = await request(app)
    .post('/api/orders')
    .set('Cookie', cookie)
    .send({ client_request_id: randomUUID(), items, note });
  expect(res.status).toBe(201);
  return res.body.id;
}

/** Membuat pesanan lalu membawanya ke status tertentu lewat API. */
async function orderIn(status: 'cooking' | 'ready' | 'done' | 'cancelled'): Promise<number> {
  const id = await newOrder();
  if (status === 'ready' || status === 'done') expect((await act(id, 'ready')).status).toBe(200);
  if (status === 'done') expect((await act(id, 'complete', { payment_method: 'cash' })).status).toBe(200);
  if (status === 'cancelled') expect((await act(id, 'cancel', { reason: 'input_mistake' })).status).toBe(200);
  return id;
}

const BODIES: Record<string, object> = {
  ready: {},
  'back-to-cooking': {},
  complete: { payment_method: 'qris' },
  reopen: {},
  cancel: { reason: 'customer_cancelled' },
  restore: {},
};

// SCHEMA.md bagian 3: status asal → aksi → status tujuan. Kombinasi yang tidak ada di sini wajib 409.
const VALID: Record<string, Record<string, string>> = {
  cooking: { ready: 'ready', cancel: 'cancelled' },
  ready: { 'back-to-cooking': 'cooking', complete: 'done', cancel: 'cancelled' },
  done: { reopen: 'ready' },
  cancelled: { restore: 'cooking' },
};

describe('tabel transisi (API.md 8 no. 4)', () => {
  for (const from of Object.keys(VALID) as (keyof typeof VALID)[]) {
    for (const action of Object.keys(BODIES)) {
      const to = VALID[from][action];
      it(`${from} + ${action} → ${to ?? '409'}`, async () => {
        const id = await orderIn(from as any);
        const res = await act(id, action, BODIES[action]);
        if (to) {
          expect(res.status).toBe(200);
          expect(res.body.status).toBe(to);
        } else {
          expect(res.status).toBe(409);
          expect(res.body.error.code).toBe('INVALID_TRANSITION');
          expect((await db('orders').where({ id }).first()).status).toBe(from);
        }
      });
    }
  }
});

describe('isi kolom pada setiap transisi', () => {
  it('ready / back-to-cooking mengisi dan mengosongkan ready_at', async () => {
    const id = await newOrder();
    tick();
    const ready = await act(id, 'ready');
    expect(ready.body.ready_at).toBe('2026-12-17T03:01:00.000Z');
    const back = await act(id, 'back-to-cooking');
    expect(back.body).toMatchObject({ status: 'cooking', ready_at: null });
  });

  it('complete mengisi pembayaran; reopen mengosongkannya', async () => {
    const id = await orderIn('ready');
    tick();
    const done = await act(id, 'complete', { payment_method: 'qris' });
    expect(done.body).toMatchObject({ status: 'done', payment_method: 'qris', completed_at: '2026-12-17T03:01:00.000Z' });
    const reopened = await act(id, 'reopen');
    expect(reopened.body).toMatchObject({ status: 'ready', payment_method: null, completed_at: null });
    expect(reopened.body.ready_at).not.toBeNull();
  });

  it('cancel menyimpan alasan; restore mengosongkan data pembatalan', async () => {
    const id = await orderIn('ready');
    const cancelled = await act(id, 'cancel', { reason: 'other', note: '  ayam habis ' });
    expect(cancelled.body).toMatchObject({ status: 'cancelled', cancel_reason: 'other', cancel_note: 'ayam habis' });
    expect(cancelled.body.cancelled_at).not.toBeNull();
    const restored = await act(id, 'restore');
    expect(restored.body).toMatchObject({
      status: 'cooking',
      cancel_reason: null,
      cancel_note: null,
      cancelled_at: null,
      ready_at: null,
    });
  });

  it('memperbarui updated_at', async () => {
    const id = await newOrder();
    tick(5 * 60_000);
    await act(id, 'ready');
    expect((await db('orders').where({ id }).first()).updated_at).toBe('2026-12-17T03:05:00.000Z');
  });
});

describe('validasi body', () => {
  it.each([[{}], [{ payment_method: 'transfer' }], [{ payment_method: 'CASH' }]])(
    'complete tanpa metode bayar yang valid → 400 (%j)',
    async (body) => {
      const id = await orderIn('ready');
      const res = await act(id, 'complete', body);
      expect(res.status).toBe(400);
      expect(res.body.error.details).toHaveProperty('payment_method');
      expect((await db('orders').where({ id }).first()).status).toBe('ready');
    },
  );

  it.each([
    ['tanpa alasan', {}, 'reason'],
    ['alasan tidak dikenal', { reason: 'habis' }, 'reason'],
    ['Lainnya tanpa keterangan', { reason: 'other' }, 'note'],
    ['Lainnya dengan keterangan spasi', { reason: 'other', note: '   ' }, 'note'],
    ['keterangan terlalu panjang', { reason: 'not_picked_up', note: 'x'.repeat(201) }, 'note'],
  ])('cancel %s → 400', async (_name, body, field) => {
    const id = await newOrder();
    const res = await act(id, 'cancel', body);
    expect(res.status).toBe(400);
    expect(res.body.error.details).toHaveProperty(field);
  });

  it('keterangan opsional untuk alasan selain Lainnya', async () => {
    const id = await newOrder();
    const res = await act(id, 'cancel', { reason: 'not_picked_up' });
    expect(res.body).toMatchObject({ status: 'cancelled', cancel_note: null });
  });
});

describe('tutup buku (API.md 8 no. 6)', () => {
  const ENDPOINTS: [string, (id: number) => request.Test][] = [
    ['PATCH', (id) => patch(id, { note: 'x' })],
    ...Object.entries(BODIES).map(([a, b]) => [a, (id: number) => act(id, a, b)] as [string, (id: number) => request.Test]),
  ];

  for (const status of ['cooking', 'ready', 'done', 'cancelled'] as const) {
    it(`pesanan ${status} kemarin: semua endpoint perubahan → 409 ORDER_LOCKED`, async () => {
      setClock('2026-12-16T16:50:00.000Z'); // 23:50 WIB tanggal 16
      const id = await orderIn(status);
      setClock('2026-12-16T17:00:00.000Z'); // 00:00 WIB tanggal 17
      for (const [name, call] of ENDPOINTS) {
        const res = await call(id);
        expect(res.status, name).toBe(409);
        expect(res.body.error.code, name).toBe('ORDER_LOCKED');
      }
      expect((await db('orders').where({ id }).first()).status).toBe(status);
    });
  }

  it('pesanan aktif kemarin tidak muncul di antrean hari ini', async () => {
    setClock('2026-12-16T16:50:00.000Z');
    await orderIn('cooking');
    await orderIn('ready');
    setClock('2026-12-16T17:00:00.000Z');
    const today = await newOrder();
    const res = await request(app).get('/api/orders?active=true').set('Cookie', cookie);
    expect(res.body.orders.map((o: any) => o.id)).toEqual([today]);
  });
});

describe('konkurensi dua perangkat', () => {
  it('dua ketukan SIAP DIAMBIL bersamaan: satu berhasil, satu 409', async () => {
    const id = await newOrder();
    const [a, b] = await Promise.all([act(id, 'ready'), act(id, 'ready')]);
    expect([a.status, b.status].sort()).toEqual([200, 409]);
    const loser = a.status === 409 ? a : b;
    expect(loser.body.error).toEqual({
      code: 'INVALID_TRANSITION',
      message: 'Pesanan ini baru saja diubah di perangkat lain. Layar akan diperbarui.',
    });
  });

  it('selesai di tablet dan batal di HP bersamaan: hanya satu yang berlaku', async () => {
    const id = await orderIn('ready');
    const [done, cancel] = await Promise.all([
      act(id, 'complete', { payment_method: 'cash' }),
      act(id, 'cancel', { reason: 'not_picked_up' }),
    ]);
    expect([done.status, cancel.status].sort()).toEqual([200, 409]);
    const row = await db('orders').where({ id }).first();
    expect(row.status).toBe(done.status === 200 ? 'done' : 'cancelled');
  });
});

describe('PATCH /api/orders/:id (API.md 8 no. 7)', () => {
  it('cooking: mengganti seluruh item, menghitung ulang total dan HPP', async () => {
    const id = await newOrder([{ menu_id: 'M005', qty: 2 }, { menu_id: 'M013', qty: 1 }], 'pedas');
    const res = await patch(id, { items: [{ menu_id: 'M001', qty: 1 }, { menu_id: 'M001', qty: 1 }] });
    expect(res.status).toBe(200);
    expect(res.body.items.map((i: any) => [i.menu_id, i.qty])).toEqual([['M001', 2]]);
    expect(res.body.total).toBe(40000);
    expect(res.body.note).toBe('pedas');
    const row = await db('orders').where({ id }).first();
    expect(row.total_hpp).toBe(2 * 11600);
    expect(await db('order_items').where({ order_id: id }).count({ n: '*' })).toEqual([{ n: 1 }]);
    expect(row.queue_number).toBe(1);
  });

  it('catatan bisa diubah saat cooking dan ready, dan bisa dihapus', async () => {
    const id = await newOrder();
    expect((await patch(id, { note: 'sambal dipisah' })).body.note).toBe('sambal dipisah');
    await act(id, 'ready');
    expect((await patch(id, { note: 'tanpa kol' })).body.note).toBe('tanpa kol');
    expect((await patch(id, { note: '' })).body.note).toBeNull();
    expect((await patch(id, { note: 'lagi' })).body.note).toBe('lagi');
    expect((await patch(id, { note: null })).body.note).toBeNull();
  });

  it('items saat ready → 409 ORDER_NOT_EDITABLE, isi tidak berubah', async () => {
    const id = await orderIn('ready');
    const res = await patch(id, { items: [{ menu_id: 'M001', qty: 1 }], note: 'x' });
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('ORDER_NOT_EDITABLE');
    const row = await db('orders').where({ id }).first();
    expect(row.total).toBe(13000);
    expect(row.note).toBeNull();
  });

  it.each(['done', 'cancelled'] as const)('pesanan %s → 409 ORDER_NOT_EDITABLE', async (status) => {
    const id = await orderIn(status);
    const res = await patch(id, { note: 'x' });
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('ORDER_NOT_EDITABLE');
  });

  it.each([
    ['body kosong', {}],
    ['items kosong', { items: [] }],
    ['qty 0', { items: [{ menu_id: 'M005', qty: 0 }] }],
    ['menu tidak ada', { items: [{ menu_id: 'M999', qty: 1 }] }],
    ['catatan terlalu panjang', { note: 'x'.repeat(201) }],
  ])('menolak %s → 400', async (_name, body) => {
    const id = await newOrder();
    const res = await patch(id, body);
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });
});

describe('pesanan tidak ada', () => {
  it.each(['ready', 'complete', 'cancel', 'restore'])('%s → 404', async (action) => {
    const res = await act(999, action, BODIES[action]);
    expect(res.status).toBe(404);
  });

  it('PATCH id bukan angka → 404', async () => {
    expect((await patch(Number.NaN, { note: 'x' })).status).toBe(404);
  });
});

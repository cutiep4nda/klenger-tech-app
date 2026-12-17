import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { Knex } from 'knex';
import { migrateLatest } from '../src/db/migrate.js';
import { seedMenu } from '../seeds/menu.js';
import { freshDb } from './helpers.js';

let db: Knex;
let cleanup: () => Promise<void>;

beforeEach(async () => {
  ({ db, cleanup } = await freshDb());
  await db('users').insert({
    id: 1, username: 'u', display_name: 'U', password_hash: 'x', created_at: '2026-12-17T03:00:00.000Z',
  });
});
afterEach(() => cleanup());

const T = '2026-12-17T03:00:00.000Z';
let seq = 0;

/** Pesanan `cooking` yang valid; uji menimpa kolom tertentu agar melanggar satu aturan. */
function order(overrides: Record<string, unknown> = {}) {
  seq += 1;
  return {
    order_code: `TRX2026121700${String(seq).padStart(2, '0')}`,
    client_request_id: `req-${seq}`,
    business_date: '2026-12-17',
    queue_number: seq,
    status: 'cooking',
    total: 13000,
    total_hpp: 7300,
    created_at: T,
    updated_at: T,
    created_by: 1,
    ...overrides,
  };
}

describe('migrasi dan seed', () => {
  it('membuat semua tabel', async () => {
    const rows = await db.raw("SELECT name FROM sqlite_master WHERE type = 'table'");
    const names = rows.map((r: { name: string }) => r.name);
    for (const t of ['users', 'categories', 'menus', 'orders', 'order_items', 'settings', 'sessions']) {
      expect(names).toContain(t);
    }
  });

  it('menjalankan ulang migrasi dan seed tanpa efek ganda', async () => {
    expect(await migrateLatest(db)).toEqual([]);
    await seedMenu(db);
    const [{ n }] = await db('menus').count({ n: '*' });
    expect(Number(n)).toBe(14);
  });

  it('mengisi 3 kategori dan 14 menu sesuai SCHEMA.md 6', async () => {
    const cats = await db('categories').orderBy('sort_order');
    expect(cats.map((c) => c.name)).toEqual(['Paket Hemat', 'Paket Jumbo', 'Lauk & Tambahan']);

    const menus = await db('menus').orderBy('id');
    expect(menus).toHaveLength(14);
    expect(menus.every((m) => m.is_active === 1)).toBe(true);
    expect(await db('menus').where({ id: 'M004' }).first()).toMatchObject({
      category_id: 1, price: 15000, hpp: 8700, sort_order: 1,
    });
    expect(await db('menus').where({ id: 'M003' }).first()).toMatchObject({
      category_id: 2, price: 15000, hpp: 8200, sort_order: 3,
    });
    expect(await db('menus').where({ id: 'M014' }).first()).toMatchObject({
      category_id: 3, name: 'Kol Goreng Ekstra', price: 3000, hpp: 1600, sort_order: 8,
    });
  });

  it('mengaktifkan pragma per koneksi', async () => {
    expect((await db.raw('PRAGMA foreign_keys'))[0].foreign_keys).toBe(1);
    expect((await db.raw('PRAGMA journal_mode'))[0].journal_mode).toBe('wal');
    expect((await db.raw('PRAGMA busy_timeout'))[0].timeout).toBe(5000);
  });
});

describe('constraint orders menerima data valid', () => {
  it('cooking, done, dan cancelled yang lengkap', async () => {
    await db('orders').insert(order());
    await db('orders').insert(order({ status: 'done', payment_method: 'qris', completed_at: T }));
    await db('orders').insert(order({ status: 'cancelled', cancel_reason: 'not_picked_up', cancelled_at: T }));
    await db('orders').insert(
      order({ status: 'cancelled', cancel_reason: 'other', cancel_note: 'kompor mati', cancelled_at: T }),
    );
  });
});

describe('constraint orders menolak data tidak valid', () => {
  const cases: [string, Record<string, unknown>][] = [
    ['status tidak dikenal', { status: 'paid' }],
    ['done tanpa payment_method', { status: 'done', completed_at: T }],
    ['payment_method tanpa done', { payment_method: 'cash' }],
    ['payment_method tidak dikenal', { status: 'done', payment_method: 'debit', completed_at: T }],
    ['done tanpa completed_at', { status: 'done', payment_method: 'cash' }],
    ['completed_at tanpa done', { completed_at: T }],
    ['cancelled tanpa alasan', { status: 'cancelled', cancelled_at: T }],
    ['alasan tanpa cancelled', { cancel_reason: 'other', cancel_note: 'x' }],
    ['alasan tidak dikenal', { status: 'cancelled', cancel_reason: 'lupa', cancelled_at: T }],
    ['cancelled tanpa cancelled_at', { status: 'cancelled', cancel_reason: 'input_mistake' }],
    ['alasan other tanpa catatan', { status: 'cancelled', cancel_reason: 'other', cancelled_at: T }],
    ['alasan other dengan catatan spasi', { status: 'cancelled', cancel_reason: 'other', cancel_note: '   ', cancelled_at: T }],
    ['total negatif', { total: -1 }],
    ['total pecahan', { total: 1000.5 }],
    ['catatan lebih dari 200 karakter', { note: 'a'.repeat(201) }],
    ['business_date bukan YYYY-MM-DD', { business_date: '2026-1-7' }],
  ];
  for (const [name, overrides] of cases) {
    it(name, async () => {
      await expect(db('orders').insert(order(overrides))).rejects.toThrow();
    });
  }

  it('nomor antrean ganda di tanggal yang sama', async () => {
    await db('orders').insert(order({ queue_number: 1, business_date: '2026-12-16' }));
    await expect(db('orders').insert(order({ queue_number: 1, business_date: '2026-12-16' }))).rejects.toThrow();
  });

  it('client_request_id ganda', async () => {
    await db('orders').insert(order({ client_request_id: 'sama' }));
    await expect(db('orders').insert(order({ client_request_id: 'sama' }))).rejects.toThrow();
  });

  it('created_by yang tidak ada (foreign key)', async () => {
    await expect(db('orders').insert(order({ created_by: 99 }))).rejects.toThrow();
  });
});

describe('constraint tabel lain', () => {
  it('menus menolak id kosong, format salah, harga 0, dan is_active selain 0/1', async () => {
    const base = { category_id: 3, name: 'X', price: 1000, hpp: 500, sort_order: 99 };
    await expect(db('menus').insert({ ...base, id: null })).rejects.toThrow();
    await expect(db('menus').insert({ ...base, id: 'X015' })).rejects.toThrow();
    await expect(db('menus').insert({ ...base, id: 'M015', price: 0 })).rejects.toThrow();
    await expect(db('menus').insert({ ...base, id: 'M015', is_active: 2 })).rejects.toThrow();
    await expect(db('menus').insert({ ...base, id: 'M015', category_id: 9 })).rejects.toThrow();
  });

  it('order_items menolak qty di luar 1–99, baris turunan salah, dan menu ganda', async () => {
    const [orderId] = await db('orders').insert(order());
    const item = {
      order_id: orderId, menu_id: 'M005', menu_name: 'Ayam + Nasi + Lalap + Sambal',
      qty: 2, unit_price: 13000, unit_hpp: 7300, line_total: 26000, line_hpp: 14600,
    };
    await expect(db('order_items').insert({ ...item, qty: 0, line_total: 0, line_hpp: 0 })).rejects.toThrow();
    await expect(
      db('order_items').insert({ ...item, qty: 100, line_total: 1300000, line_hpp: 730000 }),
    ).rejects.toThrow();
    await expect(db('order_items').insert({ ...item, line_total: 1 })).rejects.toThrow();
    await db('order_items').insert(item);
    await expect(db('order_items').insert(item)).rejects.toThrow();
  });

  it('menghapus pesanan ikut menghapus itemnya', async () => {
    const [orderId] = await db('orders').insert(order());
    await db('order_items').insert({
      order_id: orderId, menu_id: 'M011', menu_name: 'Nasi',
      qty: 1, unit_price: 5000, unit_hpp: 2500, line_total: 5000, line_hpp: 2500,
    });
    await db('orders').where({ id: orderId }).delete();
    const [{ n }] = await db('order_items').count({ n: '*' });
    expect(Number(n)).toBe(0);
  });
});

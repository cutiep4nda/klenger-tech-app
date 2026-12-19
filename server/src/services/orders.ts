import type { Knex } from 'knex';
import { now, todayWib, wibDate } from '../clock.js';
import { validationError } from '../errors.js';
import { findMenusByIds } from '../db/menus.js';
import {
  findOrderById,
  findOrderIdByClientRequestId,
  insertOrder,
  listOrders,
  nextQueueNumber,
  ORDER_STATUSES,
  type NewOrderItemRow,
  type Order,
  type OrderStatus,
} from '../db/orders.js';

const UUID_V4 = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const MAX_QTY = 99;
const MAX_ITEM_LINES = 50;
const MAX_NOTE_CHARS = 200;
const LIST_LIMIT = 500;

type Details = Record<string, string>;

/**
 * `note` opsional: dipangkas; kosong → null. Panjang dihitung per karakter Unicode
 * (sama dengan `length()` SQLite), bukan per unit UTF-16.
 */
export function parseNote(raw: unknown, details: Details): string | null {
  if (raw === undefined || raw === null) return null;
  if (typeof raw !== 'string') {
    details.note = 'Catatan harus berupa teks.';
    return null;
  }
  const note = raw.trim();
  if ([...note].length > MAX_NOTE_CHARS) details.note = `Catatan paling banyak ${MAX_NOTE_CHARS} huruf.`;
  return note || null;
}

/**
 * Memeriksa `items` dan menggabungkan menu yang sama (qty dijumlah), lalu mengambil harga dan HPP
 * dari tabel menus. Angka harga dari klien tidak pernah dipakai (SCHEMA.md 7).
 */
export async function resolveItems(db: Knex, raw: unknown, details: Details): Promise<NewOrderItemRow[]> {
  if (!Array.isArray(raw) || raw.length === 0) {
    details.items = 'Pilih minimal satu menu.';
    return [];
  }
  if (raw.length > MAX_ITEM_LINES) {
    details.items = 'Terlalu banyak baris pesanan.';
    return [];
  }
  const merged = new Map<string, number>();
  raw.forEach((item, i) => {
    const menuId = item?.menu_id;
    const qty = item?.qty;
    if (typeof menuId !== 'string' || !menuId) details[`items[${i}].menu_id`] = 'Menu belum dipilih.';
    if (!Number.isInteger(qty) || qty < 1 || qty > MAX_QTY) details[`items[${i}].qty`] = `Jumlah harus 1 sampai ${MAX_QTY}.`;
    if (typeof menuId === 'string' && menuId && Number.isInteger(qty)) merged.set(menuId, (merged.get(menuId) ?? 0) + qty);
  });
  if (Object.keys(details).some((k) => k.startsWith('items'))) return [];

  const menus = new Map((await findMenusByIds(db, [...merged.keys()])).map((m) => [m.id, m]));
  const rows: NewOrderItemRow[] = [];
  for (const [menuId, qty] of merged) {
    const menu = menus.get(menuId);
    if (!menu || !menu.is_active) {
      details[`items.${menuId}`] = 'Menu ini tidak tersedia.';
      continue;
    }
    if (qty > MAX_QTY) {
      details[`items.${menuId}`] = `Jumlah ${menu.name} paling banyak ${MAX_QTY}.`;
      continue;
    }
    rows.push({
      menu_id: menuId,
      menu_name: menu.name,
      qty,
      unit_price: menu.price,
      unit_hpp: menu.hpp,
      line_total: qty * menu.price,
      line_hpp: qty * menu.hpp,
    });
  }
  return rows;
}

export const orderCode = (businessDate: string, queueNumber: number) =>
  `TRX${businessDate.replaceAll('-', '')}${String(queueNumber).padStart(4, '0')}`;

const isUniqueViolation = (err: unknown, column: string) =>
  (err as { code?: string })?.code === 'SQLITE_CONSTRAINT_UNIQUE' && String((err as Error).message).includes(column);

/**
 * POST /api/orders. Mengembalikan `created: false` bila `client_request_id` sudah pernah tersimpan:
 * pesanan lama dikembalikan apa adanya, tidak ada pesanan baru (API.md 5).
 */
export async function createOrder(db: Knex, body: any, userId: number): Promise<{ order: Order; created: boolean }> {
  const details: Details = {};
  const clientRequestId = body?.client_request_id;
  if (typeof clientRequestId !== 'string' || !UUID_V4.test(clientRequestId)) {
    details.client_request_id = 'ID permintaan tidak valid.';
  }
  const note = parseNote(body?.note, details);

  // Kiriman ulang dikenali sebelum validasi item, agar percobaan ulang selalu mendapat pesanan yang sama.
  if (!details.client_request_id) {
    const existingId = await findOrderIdByClientRequestId(db, clientRequestId.toLowerCase());
    if (existingId) return { order: (await findOrderById(db, existingId))!, created: false };
  }

  const items = await resolveItems(db, body?.items, details);
  if (Object.keys(details).length) throw validationError(details);

  const createdAt = now();
  const businessDate = wibDate(createdAt);
  const requestId = clientRequestId.toLowerCase();
  try {
    const { id, created } = await db.transaction(async (trx) => {
      const existingId = await findOrderIdByClientRequestId(trx, requestId);
      if (existingId) return { id: existingId, created: false };
      const queueNumber = await nextQueueNumber(trx, businessDate);
      const newId = await insertOrder(
        trx,
        {
          order_code: orderCode(businessDate, queueNumber),
          client_request_id: requestId,
          business_date: businessDate,
          queue_number: queueNumber,
          note,
          total: items.reduce((s, i) => s + i.line_total, 0),
          total_hpp: items.reduce((s, i) => s + i.line_hpp, 0),
          created_at: createdAt.toISOString(),
          created_by: userId,
        },
        items,
      );
      return { id: newId, created: true };
    });
    return { order: (await findOrderById(db, id))!, created };
  } catch (err) {
    // Pengaman terakhir: constraint UNIQUE (API.md 5).
    if (isUniqueViolation(err, 'client_request_id')) {
      const existingId = await findOrderIdByClientRequestId(db, requestId);
      if (existingId) return { order: (await findOrderById(db, existingId))!, created: false };
    }
    throw err;
  }
}

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const isRealDate = (s: string) => DATE_RE.test(s) && new Date(`${s}T00:00:00Z`).toISOString().startsWith(s);

/** GET /api/orders: memeriksa query lalu mengambil daftar (API.md 5). */
export async function queryOrders(db: Knex, query: Record<string, unknown>): Promise<Order[]> {
  const details: Details = {};
  const { status, date, active } = query;
  for (const [key, value] of Object.entries({ status, date, active })) {
    if (value !== undefined && typeof value !== 'string') details[key] = 'Nilai tidak valid.';
  }
  if (Object.keys(details).length) throw validationError(details);

  if (active !== undefined) {
    if (active !== 'true') details.active = 'Nilai yang diterima hanya "true".';
    if (status !== undefined || date !== undefined) details.active = 'Tidak boleh digabung dengan status atau date.';
    if (Object.keys(details).length) throw validationError(details);
    // Pesanan aktif dari hari sebelumnya tidak ikut (tutup buku, SCHEMA.md 3.1).
    return listOrders(db, { statuses: ['cooking', 'ready'], businessDate: todayWib(), direction: 'asc', limit: LIST_LIMIT });
  }

  let statuses: OrderStatus[] | undefined;
  if (status !== undefined) {
    const parts = (status as string).split(',').map((s) => s.trim());
    if (!parts.every((s): s is OrderStatus => (ORDER_STATUSES as string[]).includes(s))) {
      details.status = 'Status tidak dikenal.';
    } else {
      statuses = [...new Set(parts)];
    }
  }
  let businessDate: string | undefined;
  if (date !== undefined) {
    if (date === 'today') businessDate = todayWib();
    else if (isRealDate(date as string)) businessDate = date as string;
    else details.date = 'Tanggal harus berformat YYYY-MM-DD atau "today".';
  }
  if (Object.keys(details).length) throw validationError(details);
  return listOrders(db, { statuses, businessDate, direction: 'desc', limit: LIST_LIMIT });
}

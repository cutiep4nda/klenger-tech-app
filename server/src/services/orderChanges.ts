import type { Knex } from 'knex';
import { now, todayWib } from '../clock.js';
import { AppError, validationError } from '../errors.js';
import {
  findOrderById,
  findOrderState,
  replaceOrderItems,
  updateOrderIf,
  type Order,
  type OrderStatus,
} from '../db/orders.js';
import { parseNote, resolveItems } from './orders.js';

// Semua perubahan pesanan setelah dibuat (API.md 5; SCHEMA.md 3 dan 3.1).

const CANCEL_REASONS = ['not_picked_up', 'customer_cancelled', 'input_mistake', 'other'] as const;
const PAYMENT_METHODS = ['cash', 'qris'] as const;

type Changes = Record<string, string | number | null>;
type ConflictCode = 'INVALID_TRANSITION' | 'ORDER_NOT_EDITABLE';

const conflictMessages: Record<ConflictCode, string> = {
  INVALID_TRANSITION: 'Pesanan ini baru saja diubah di perangkat lain. Layar akan diperbarui.',
  ORDER_NOT_EDITABLE: 'Pesanan ini sudah tidak bisa diubah.',
};

/**
 * Menjalankan perubahan dengan penjaga di dalam satu transaksi:
 * `UPDATE … WHERE id AND status IN from AND business_date = hari ini`.
 * Bila tidak ada baris yang berubah, alasannya dicari dengan urutan: tidak ada (404) →
 * hari sebelumnya (ORDER_LOCKED, diperiksa sebelum status) → status tidak cocok (409).
 */
async function applyGuarded(
  db: Knex,
  id: number,
  from: readonly OrderStatus[],
  changes: Changes,
  conflict: ConflictCode,
  afterUpdate?: (trx: Knex.Transaction) => Promise<void>,
): Promise<Order> {
  const at = now().toISOString();
  const today = todayWib();
  await db.transaction(async (trx) => {
    const changed = await updateOrderIf(trx, id, { from, today }, { ...changes, updated_at: at });
    if (!changed) {
      const state = await findOrderState(trx, id);
      if (!state) throw new AppError(404, 'NOT_FOUND', 'Pesanan tidak ditemukan.');
      if (state.business_date !== today) {
        throw new AppError(409, 'ORDER_LOCKED', 'Pesanan dari hari sebelumnya sudah ditutup dan tidak bisa diubah lagi.');
      }
      throw new AppError(409, conflict, conflictMessages[conflict]);
    }
    await afterUpdate?.(trx);
  });
  return (await findOrderById(db, id))!;
}

const transition = (from: readonly OrderStatus[], changes: () => Changes) => (db: Knex, id: number) =>
  applyGuarded(db, id, from, changes(), 'INVALID_TRANSITION');

export const markReady = transition(['cooking'], () => ({ status: 'ready', ready_at: now().toISOString() }));

export const backToCooking = transition(['ready'], () => ({ status: 'cooking', ready_at: null }));

export const reopenOrder = transition(['done'], () => ({ status: 'ready', payment_method: null, completed_at: null }));

export const restoreOrder = transition(['cancelled'], () => ({
  status: 'cooking',
  cancel_reason: null,
  cancel_note: null,
  cancelled_at: null,
  ready_at: null,
}));

export async function completeOrder(db: Knex, id: number, body: any): Promise<Order> {
  const method = body?.payment_method;
  if (!PAYMENT_METHODS.includes(method)) {
    throw validationError({ payment_method: 'Pilih cara bayar: Tunai (Cash) atau QRIS.' });
  }
  return applyGuarded(
    db,
    id,
    ['ready'],
    { status: 'done', payment_method: method, completed_at: now().toISOString() },
    'INVALID_TRANSITION',
  );
}

export async function cancelOrder(db: Knex, id: number, body: any): Promise<Order> {
  const details: Record<string, string> = {};
  const reason = body?.reason;
  if (!CANCEL_REASONS.includes(reason)) details.reason = 'Pilih alasan pembatalan.';
  const note = parseNote(body?.note, details);
  if (reason === 'other' && !note && !details.note) details.note = 'Tulis keterangan untuk alasan "Lainnya".';
  if (Object.keys(details).length) throw validationError(details);
  return applyGuarded(
    db,
    id,
    ['cooking', 'ready'],
    { status: 'cancelled', cancel_reason: reason, cancel_note: note, cancelled_at: now().toISOString() },
    'INVALID_TRANSITION',
  );
}

/**
 * PATCH /api/orders/:id. `items` menggantikan seluruh isi (hanya saat `cooking`);
 * `note` boleh saat `cooking` atau `ready`. `note` kosong/null menghapus catatan.
 */
export async function editOrder(db: Knex, id: number, body: any): Promise<Order> {
  const details: Record<string, string> = {};
  const hasItems = body?.items !== undefined;
  const hasNote = body !== null && typeof body === 'object' && 'note' in body;
  if (!hasItems && !hasNote) throw validationError({ body: 'Tidak ada perubahan yang dikirim.' });

  const changes: Changes = {};
  if (hasNote) changes.note = parseNote(body.note, details);
  const items = hasItems ? await resolveItems(db, body.items, details) : undefined;
  if (Object.keys(details).length) throw validationError(details);
  if (items) {
    changes.total = items.reduce((s, i) => s + i.line_total, 0);
    changes.total_hpp = items.reduce((s, i) => s + i.line_hpp, 0);
  }

  return applyGuarded(
    db,
    id,
    items ? ['cooking'] : ['cooking', 'ready'],
    changes,
    'ORDER_NOT_EDITABLE',
    items && ((trx) => replaceOrderItems(trx, id, items)),
  );
}

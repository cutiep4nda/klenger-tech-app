import type { Knex } from 'knex';

export type OrderStatus = 'cooking' | 'ready' | 'done' | 'cancelled';
export const ORDER_STATUSES: readonly OrderStatus[] = ['cooking', 'ready', 'done', 'cancelled'];

/** Kolom pesanan yang dikirim ke klien. `total_hpp` sengaja tidak ikut (API.md 5). */
const ORDER_COLUMNS = [
  'id', 'order_code', 'business_date', 'queue_number', 'status', 'payment_method', 'note', 'total',
  'cancel_reason', 'cancel_note', 'created_at', 'ready_at', 'completed_at', 'cancelled_at',
] as const;

export interface OrderItem {
  menu_id: string;
  menu_name: string;
  category: string;
  qty: number;
  unit_price: number;
  line_total: number;
}

export type Order = {
  id: number;
  order_code: string;
  business_date: string;
  queue_number: number;
  status: OrderStatus;
  payment_method: 'cash' | 'qris' | null;
  note: string | null;
  total: number;
  cancel_reason: string | null;
  cancel_note: string | null;
  created_at: string;
  ready_at: string | null;
  completed_at: string | null;
  cancelled_at: string | null;
  items: OrderItem[];
};

export interface NewOrderItemRow {
  menu_id: string;
  menu_name: string;
  qty: number;
  unit_price: number;
  unit_hpp: number;
  line_total: number;
  line_hpp: number;
}

export interface NewOrderRow {
  order_code: string;
  client_request_id: string;
  business_date: string;
  queue_number: number;
  note: string | null;
  total: number;
  total_hpp: number;
  created_at: string;
  created_by: number;
}

/** Melengkapi baris pesanan dengan item-itemnya (satu kueri untuk semua pesanan). */
async function attachItems(db: Knex, rows: Omit<Order, 'items'>[]): Promise<Order[]> {
  if (!rows.length) return [];
  const items = await db('order_items as i')
    .join('menus as m', 'm.id', 'i.menu_id')
    .join('categories as c', 'c.id', 'm.category_id')
    .whereIn('i.order_id', rows.map((r) => r.id))
    .orderBy('i.id')
    .select('i.order_id', 'i.menu_id', 'i.menu_name', 'c.name as category', 'i.qty', 'i.unit_price', 'i.line_total');
  const byOrder = new Map<number, OrderItem[]>();
  for (const { order_id, ...item } of items) {
    if (!byOrder.has(order_id)) byOrder.set(order_id, []);
    byOrder.get(order_id)!.push(item);
  }
  return rows.map((r) => ({ ...r, items: byOrder.get(r.id) ?? [] }));
}

export async function findOrderById(db: Knex, id: number): Promise<Order | undefined> {
  const row = await db('orders').select(ORDER_COLUMNS).where({ id }).first();
  return row ? (await attachItems(db, [row]))[0] : undefined;
}

export async function findOrderIdByClientRequestId(db: Knex, clientRequestId: string): Promise<number | undefined> {
  const row = await db('orders').select('id').where({ client_request_id: clientRequestId }).first();
  return row?.id;
}

export interface OrderFilter {
  statuses?: OrderStatus[];
  businessDate?: string;
  direction: 'asc' | 'desc';
  limit: number;
}

export async function listOrders(db: Knex, f: OrderFilter): Promise<Order[]> {
  const q = db('orders').select(ORDER_COLUMNS);
  if (f.statuses) q.whereIn('status', f.statuses);
  if (f.businessDate) q.where('business_date', f.businessDate);
  q.orderBy([{ column: 'created_at', order: f.direction }, { column: 'id', order: f.direction }]).limit(f.limit);
  return attachItems(db, await q);
}

/** Nomor antrean berikutnya untuk satu tanggal. Wajib dipanggil di dalam transaksi yang sama dengan insert. */
export async function nextQueueNumber(trx: Knex.Transaction, businessDate: string): Promise<number> {
  const row = await trx('orders').where({ business_date: businessDate }).max({ n: 'queue_number' }).first();
  return Number(row?.n ?? 0) + 1;
}

export async function insertOrder(trx: Knex.Transaction, order: NewOrderRow, items: NewOrderItemRow[]): Promise<number> {
  const [id] = await trx('orders').insert({ ...order, status: 'cooking', updated_at: order.created_at });
  await trx('order_items').insert(items.map((i) => ({ ...i, order_id: id })));
  return id;
}

export async function findOrderState(
  db: Knex,
  id: number,
): Promise<{ status: OrderStatus; business_date: string } | undefined> {
  return db('orders').select('status', 'business_date').where({ id }).first();
}

/**
 * Mengubah kolom pesanan hanya bila status masih salah satu `from` dan pesanan milik `today`
 * (API.md 5, aturan konkurensi dan tutup buku). Mengembalikan jumlah baris yang berubah (0 atau 1).
 */
export async function updateOrderIf(
  db: Knex,
  id: number,
  guard: { from: readonly OrderStatus[]; today: string },
  changes: Record<string, string | number | null>,
): Promise<number> {
  return db('orders')
    .where({ id, business_date: guard.today })
    .whereIn('status', guard.from)
    .update(changes);
}

/** Mengganti seluruh item pesanan. Wajib di dalam transaksi bersama `updateOrderIf`. */
export async function replaceOrderItems(trx: Knex.Transaction, orderId: number, items: NewOrderItemRow[]): Promise<void> {
  await trx('order_items').where({ order_id: orderId }).delete();
  await trx('order_items').insert(items.map((i) => ({ ...i, order_id: orderId })));
}

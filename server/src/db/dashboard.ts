import type { Knex } from 'knex';

// Kueri dashboard (SCHEMA.md 5). Hanya lapisan ini yang tahu nama kolom.
// Rentang tanggal inklusif terhadap business_date (WIB).

export interface Totals {
  revenue: number;
  transactions: number;
  profit: number;
}

export async function doneTotals(db: Knex, from: string, to: string): Promise<Totals> {
  const row = await db('orders')
    .where('status', 'done')
    .whereBetween('business_date', [from, to])
    .first(
      db.raw('coalesce(sum(total), 0) as revenue'),
      db.raw('count(*) as transactions'),
      db.raw('coalesce(sum(total - total_hpp), 0) as profit'),
    );
  return { revenue: Number(row.revenue), transactions: Number(row.transactions), profit: Number(row.profit) };
}

export async function cancelledCounts(db: Knex, from: string, to: string) {
  const row = await db('orders')
    .where('status', 'cancelled')
    .whereBetween('business_date', [from, to])
    .first(
      db.raw("coalesce(sum(cancel_reason = 'not_picked_up'), 0) as npu_count"),
      db.raw("coalesce(sum(case when cancel_reason = 'not_picked_up' then total else 0 end), 0) as npu_value"),
      db.raw("coalesce(sum(cancel_reason <> 'not_picked_up'), 0) as other_count"),
    );
  return { npuCount: Number(row.npu_count), npuValue: Number(row.npu_value), otherCount: Number(row.other_count) };
}

export async function dailyTotals(db: Knex, from: string, to: string): Promise<(Totals & { date: string })[]> {
  const rows = await db('orders')
    .where('status', 'done')
    .whereBetween('business_date', [from, to])
    .groupBy('business_date')
    .select(
      'business_date as date',
      db.raw('sum(total) as revenue'),
      db.raw('count(*) as transactions'),
      db.raw('sum(total - total_hpp) as profit'),
    );
  return rows.map((r: any) => ({ date: r.date, revenue: Number(r.revenue), transactions: Number(r.transactions), profit: Number(r.profit) }));
}

/** Jumlah porsi terjual (pesanan selesai). */
export async function itemsSold(db: Knex, from: string, to: string): Promise<number> {
  const row = await db('order_items as i')
    .join('orders as o', 'o.id', 'i.order_id')
    .where('o.status', 'done')
    .whereBetween('o.business_date', [from, to])
    .first(db.raw('coalesce(sum(i.qty), 0) as qty'));
  return Number(row.qty);
}

/** Modal harian yang sudah diisi dalam rentang. Tanggal tanpa baris = belum diisi. */
export async function capitalByDate(db: Knex, from: string, to: string): Promise<Map<string, number>> {
  const rows = await db('daily_capital').whereBetween('business_date', [from, to]).select('business_date', 'amount');
  return new Map(rows.map((r: any) => [r.business_date as string, Number(r.amount)]));
}

export async function upsertCapital(db: Knex, date: string, amount: number, at: string): Promise<void> {
  await db('daily_capital')
    .insert({ business_date: date, amount, updated_at: at })
    .onConflict('business_date')
    .merge(['amount', 'updated_at']);
}

export interface TopMenuRow {
  menu_id: string;
  name: string;
  category: string;
  qty: number;
  revenue: number;
  profit: number;
}

export async function topMenus(db: Knex, from: string, to: string, limit: number): Promise<TopMenuRow[]> {
  const rows = await db('order_items as i')
    .join('orders as o', 'o.id', 'i.order_id')
    .join('menus as m', 'm.id', 'i.menu_id')
    .join('categories as c', 'c.id', 'm.category_id')
    .where('o.status', 'done')
    .whereBetween('o.business_date', [from, to])
    .groupBy('i.menu_id', 'm.name', 'c.name')
    .select(
      'i.menu_id',
      'm.name',
      'c.name as category',
      db.raw('sum(i.qty) as qty'),
      db.raw('sum(i.line_total) as revenue'),
      db.raw('sum(i.line_total - i.line_hpp) as profit'),
    )
    .orderBy([{ column: 'qty', order: 'desc' }, { column: 'revenue', order: 'desc' }, { column: 'i.menu_id' }])
    .limit(limit);
  return rows.map((r: any) => ({ ...r, qty: Number(r.qty), revenue: Number(r.revenue), profit: Number(r.profit) }));
}

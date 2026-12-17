import type { Knex } from 'knex';
import { validationError } from '../errors.js';
import { cancelledCounts, dailyTotals, doneTotals, topMenus } from '../db/dashboard.js';

const DAY_MS = 86_400_000;
const MAX_SPAN_DAYS = 366;

/** Tanggal YYYY-MM-DD yang benar-benar ada (menolak 2026-02-30). */
function isRealDate(s: unknown): s is string {
  if (typeof s !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  return new Date(`${s}T00:00:00Z`).toISOString().slice(0, 10) === s;
}

/** Parameter `from`/`to` (API.md 6): wajib, inklusif, from ≤ to, selisih ≤ 366 hari. */
export function parseRange(query: Record<string, unknown>): { from: string; to: string } {
  const { from, to } = query;
  const details: Record<string, string> = {};
  if (!isRealDate(from)) details.from = 'Tanggal awal wajib, format YYYY-MM-DD.';
  if (!isRealDate(to)) details.to = 'Tanggal akhir wajib, format YYYY-MM-DD.';
  if (isRealDate(from) && isRealDate(to)) {
    const span = (Date.parse(to) - Date.parse(from)) / DAY_MS;
    if (span < 0) details.to = 'Tanggal akhir tidak boleh sebelum tanggal awal.';
    else if (span > MAX_SPAN_DAYS) details.to = `Rentang paling lama ${MAX_SPAN_DAYS} hari.`;
  }
  if (Object.keys(details).length) throw validationError(details);
  return { from: from as string, to: to as string };
}

/** SCHEMA.md 5: rata-rata dibulatkan ke Rupiah; margin 1 desimal; 0 bila tidak ada data. Tanpa floating point untuk uang. */
export function averageOrder(revenue: number, transactions: number): number {
  return transactions === 0 ? 0 : Math.round(revenue / transactions);
}

export function marginPercent(profit: number, revenue: number): number {
  return revenue === 0 ? 0 : Math.round((profit * 1000) / revenue) / 10;
}

export async function summary(db: Knex, query: Record<string, unknown>) {
  const { from, to } = parseRange(query);
  const [t, c] = await Promise.all([doneTotals(db, from, to), cancelledCounts(db, from, to)]);
  return {
    from,
    to,
    revenue: t.revenue,
    transactions: t.transactions,
    average_order: averageOrder(t.revenue, t.transactions),
    profit: t.profit,
    margin_percent: marginPercent(t.profit, t.revenue),
    not_picked_up: { count: c.npuCount, value: c.npuValue },
    cancelled_other: { count: c.otherCount },
  };
}

/** Satu entri per tanggal, termasuk hari tanpa penjualan (bernilai 0). */
export async function daily(db: Knex, query: Record<string, unknown>) {
  const { from, to } = parseRange(query);
  const byDate = new Map((await dailyTotals(db, from, to)).map((d) => [d.date, d]));
  const days = [];
  for (let t = Date.parse(from); t <= Date.parse(to); t += DAY_MS) {
    const date = new Date(t).toISOString().slice(0, 10);
    const d = byDate.get(date);
    days.push({ date, revenue: d?.revenue ?? 0, transactions: d?.transactions ?? 0, profit: d?.profit ?? 0 });
  }
  return { days };
}

export async function topMenusReport(db: Knex, query: Record<string, unknown>) {
  const { from, to } = parseRange(query);
  let limit = 10;
  if (query.limit !== undefined) {
    const n = Number(query.limit);
    if (typeof query.limit !== 'string' || !/^\d+$/.test(query.limit) || n < 1 || n > 20) {
      throw validationError({ limit: 'Batas 1–20.' });
    }
    limit = n;
  }
  return { menus: await topMenus(db, from, to, limit) };
}

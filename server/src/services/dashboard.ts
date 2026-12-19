import type { Knex } from 'knex';
import { config } from '../config.js';
import { AppError, validationError } from '../errors.js';
import { now, todayWib, wibDate } from '../clock.js';
import { cancelledCounts, capitalByDate, dailyTotals, doneTotals, itemsSold, topMenus, upsertCapital } from '../db/dashboard.js';

const DAY_MS = 86_400_000;
const MAX_SPAN_DAYS = 366;

/** Tanggal YYYY-MM-DD yang benar-benar ada (menolak 2026-02-30). */
export function isRealDate(s: unknown): s is string {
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
  const [t, c, sold, cap] = await Promise.all([
    doneTotals(db, from, to),
    cancelledCounts(db, from, to),
    itemsSold(db, from, to),
    capitalByDate(db, from, to),
  ]);
  const capital = [...cap.values()].reduce((a, b) => a + b, 0);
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
    items_sold: sold,
    // Modal diisi pemilik. `capital_days` = jumlah tanggal yang modalnya sudah diisi (0 = belum ada isian).
    capital,
    capital_days: cap.size,
    net_profit: t.revenue - capital,
  };
}

/** Satu entri per tanggal, termasuk hari tanpa penjualan (bernilai 0). */
export async function daily(db: Knex, query: Record<string, unknown>) {
  const { from, to } = parseRange(query);
  const [totals, cap] = await Promise.all([dailyTotals(db, from, to), capitalByDate(db, from, to)]);
  const byDate = new Map(totals.map((d) => [d.date, d]));
  const days = [];
  for (let t = Date.parse(from); t <= Date.parse(to); t += DAY_MS) {
    const date = new Date(t).toISOString().slice(0, 10);
    const d = byDate.get(date);
    const revenue = d?.revenue ?? 0;
    const capital = cap.get(date) ?? null; // null = modal belum diisi
    days.push({
      date,
      revenue,
      transactions: d?.transactions ?? 0,
      profit: d?.profit ?? 0,
      capital,
      net_profit: revenue - (capital ?? 0),
    });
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

export const MAX_CAPITAL = 1_000_000_000;

/** `PUT /api/dashboard/capital/:date` — isi/ubah modal satu tanggal (hari ini atau sebelumnya). */
export async function setCapital(db: Knex, date: unknown, body: unknown) {
  const details: Record<string, string> = {};
  if (!isRealDate(date)) details.date = 'Tanggal tidak valid, format YYYY-MM-DD.';
  else if (date > todayWib()) details.date = 'Modal tidak bisa diisi untuk tanggal yang belum terjadi.';
  const amount = (body as { amount?: unknown } | null)?.amount;
  if (typeof amount !== 'number' || !Number.isInteger(amount) || amount < 0 || amount > MAX_CAPITAL) {
    details.amount = 'Modal harus angka bulat Rupiah, 0 sampai 1.000.000.000.';
  }
  if (Object.keys(details).length) throw validationError(details);
  await upsertCapital(db, date as string, amount as number, now().toISOString());
  return { date, amount };
}

/** Batas minimum riwayat dari AI Service (umkm_ai/api.py `_forecast`): 28 hari berisi omzet. */
export const FORECAST_MIN_DAYS = 28;
const FORECAST_TIMEOUT_MS = 20_000;

const insufficientData = () =>
  new AppError(422, 'INSUFFICIENT_DATA', `Riwayat penjualan belum cukup untuk prediksi (minimal ${FORECAST_MIN_DAYS} hari berjualan).`);
const forecastUnavailable = () =>
  new AppError(503, 'FORECAST_UNAVAILABLE', 'Layanan prediksi sedang tidak tersedia. Coba lagi nanti.');

/**
 * `GET /api/dashboard/forecast` — prediksi omzet 7 hari dari AI Service (model Ridge milik AI Service).
 * Riwayat: semua tanggal sampai kemarin (hari ini belum selesai) yang punya pesanan `done`, satu baris per
 * tanggal. Tanggal tanpa pesanan sengaja TIDAK dikirim sebagai 0: AI Service mengenali hari tutup dari
 * tanggal yang tidak ada, dan omzet 0 akan terbaca sebagai hari anomali, bukan hari libur.
 */
export async function forecast(db: Knex) {
  const yesterday = wibDate(new Date(now().getTime() - DAY_MS));
  const history = await dailyTotals(db, '0000-01-01', yesterday);
  if (history.length < FORECAST_MIN_DAYS) throw insufficientData();
  if (!config.aiServiceUrl) throw forecastUnavailable();

  let res: Response;
  try {
    res = await fetch(`${config.aiServiceUrl}/forecast`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...(config.aiServiceApiKey && { 'X-API-Key': config.aiServiceApiKey }) },
      body: JSON.stringify({
        omzet_harian: history.map((d) => ({ tanggal: d.date, omzet: d.revenue, jumlah_transaksi: d.transactions })),
      }),
      signal: AbortSignal.timeout(FORECAST_TIMEOUT_MS),
    });
  } catch (err) {
    console.error('AI Service tidak terjangkau:', (err as Error).message);
    throw forecastUnavailable();
  }
  // 422 = riwayat bersih (tanpa hari anomali/libur) masih < 28 hari menurut AI Service.
  if (res.status === 422) throw insufficientData();
  if (!res.ok) {
    console.error(`AI Service membalas HTTP ${res.status}`);
    throw forecastUnavailable();
  }

  const body = (await res.json().catch(() => null)) as { forecast?: unknown } | null;
  if (!body || !Array.isArray(body.forecast)) throw forecastUnavailable();
  const days = body.forecast.map((f: any) => {
    const value = Number(f?.prediksi);
    if (!isRealDate(f?.tanggal) || !Number.isFinite(value)) throw forecastUnavailable();
    return { date: f.tanggal as string, predicted_revenue: Math.max(0, Math.round(value)) };
  });
  return { days };
}

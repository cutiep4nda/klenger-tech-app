// npm run seed:dummy — 100 hari penjualan contoh (pesanan selesai + modal harian) untuk kebutuhan
// prediksi AI. Aman dijalankan ulang: tanggal yang sudah berisi data contoh dilewati.
//
// - Rentang: 100 hari berturut-turut yang berakhir sehari sebelum pesanan asli pertama (atau kemarin
//   bila belum ada pesanan asli), jadi tidak pernah menyentuh tanggal yang berisi data asli.
// - Penanda data contoh: `client_request_id` = "dummy-YYYY-MM-DD-NNNN" (kolom UNIQUE).
// - Menu, harga, dan HPP diambil dari tabel `menus`; omzet harian = jumlah `orders.total` yang tersimpan.
// - Omzet harian Rp100.000–Rp500.000; modal harian (tabel daily_capital) Rp200.000–Rp400.000.
//   Modal yang sudah diisi pemilik tidak ditimpa.
// - Angka acak berbenih per tanggal: hasilnya sama setiap kali dibuat ulang.
import type { Knex } from 'knex';
import { todayWib } from '../src/clock.js';
import { config } from '../src/config.js';
import { openDb } from '../src/db/connection.js';
import { migrateLatest } from '../src/db/migrate.js';
import { orderCode } from '../src/services/orders.js';

const DAYS = 100;
const REVENUE_MIN = 100_000;
const REVENUE_MAX = 500_000;
const CAPITAL_MIN = 200_000;
const CAPITAL_MAX = 400_000;
const MARK = 'dummy-';
const DAY_MS = 86_400_000;

interface Menu {
  id: string;
  name: string;
  price: number;
  hpp: number;
  category_id: number;
}

const addDays = (ymd: string, n: number) =>
  new Date(Date.parse(`${ymd}T00:00:00Z`) + n * DAY_MS).toISOString().slice(0, 10);

/** PRNG mulberry32, benih dari tanggal. */
function rng(seed: string) {
  let a = [...seed].reduce((h, c) => Math.imul(h ^ c.charCodeAt(0), 2654435761), 1779033703) >>> 0;
  const next = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), a | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const int = (lo: number, hi: number) => lo + Math.floor(next() * (hi - lo + 1));
  const pick = <T>(xs: T[]) => xs[Math.floor(next() * xs.length)];
  return { next, int, pick };
}

/** Jam WIB (desimal) pada tanggal bisnis → ISO UTC. */
const wibIso = (date: string, hour: number) => new Date(Date.parse(`${date}T00:00:00Z`) + (hour - 7) * 3_600_000).toISOString();

type Line = { menu: Menu; qty: number };

/** Satu pesanan: satu menu utama (kategori dengan ayam) ditambah 0–2 lauk/tambahan berbeda. */
function makeOrder(r: ReturnType<typeof rng>, mains: Menu[], extras: Menu[]): Line[] {
  const lines: Line[] = [{ menu: r.pick(mains), qty: r.pick([1, 1, 1, 1, 2, 2, 3]) }];
  const extraCount = r.next() < 0.45 ? (r.next() < 0.3 ? 2 : 1) : 0;
  while (lines.length < 1 + extraCount) {
    const m = r.pick(extras);
    if (!lines.some((l) => l.menu.id === m.id)) lines.push({ menu: m, qty: r.pick([1, 1, 2]) });
  }
  return lines;
}

const sumTotal = (lines: Line[]) => lines.reduce((s, l) => s + l.qty * l.menu.price, 0);

async function seedDay(db: Knex, date: string, menus: Menu[], userId: number): Promise<{ revenue: number; orders: number; capital: number | null }> {
  const r = rng(date);
  const mains = menus.filter((m) => m.category_id !== 3);
  const extras = menus.filter((m) => m.category_id === 3);
  const mainPool = mains.length ? mains : menus;
  const extraPool = extras.length ? extras : menus;

  // Target omzet: Sabtu/Minggu sedikit lebih ramai, tetap dalam rentang dengan ruang 20 rb.
  const weekday = new Date(`${date}T00:00:00Z`).getUTCDay();
  const base = r.int(150_000, 400_000) + (weekday === 0 || weekday === 6 ? 60_000 : 0);
  const target = Math.min(Math.max(base, REVENUE_MIN + 20_000), REVENUE_MAX - 20_000);

  const orders: Line[][] = [];
  let revenue = 0;
  for (let tries = 0; target - revenue >= 15_000 && tries < 200; tries++) {
    const o = makeOrder(r, mainPool, extraPool);
    if (revenue + sumTotal(o) > target) continue;
    orders.push(o);
    revenue += sumTotal(o);
  }
  if (revenue < REVENUE_MIN || revenue > REVENUE_MAX) throw new Error(`Omzet ${date} di luar rentang: ${revenue}`);

  const capital = Math.round(r.int(CAPITAL_MIN, CAPITAL_MAX) / 5_000) * 5_000;

  return db.transaction(async (trx) => {
    const row = await trx('orders').where({ business_date: date }).max({ n: 'queue_number' }).first();
    let queue = Number(row?.n ?? 0);
    // Jam pesan tersebar 10.00–20.30 WIB, urut sesuai nomor antrean.
    const hours = orders.map(() => 10 + r.next() * 10.5).sort((a, b) => a - b);
    for (const [i, lines] of orders.entries()) {
      queue += 1;
      const created = hours[i];
      const ready = created + r.int(5, 15) / 60;
      const done = ready + r.int(1, 10) / 60;
      const [id] = await trx('orders').insert({
        order_code: orderCode(date, queue),
        client_request_id: `${MARK}${date}-${String(queue).padStart(4, '0')}`,
        business_date: date,
        queue_number: queue,
        status: 'done',
        payment_method: r.next() < 0.6 ? 'cash' : 'qris',
        total: sumTotal(lines),
        total_hpp: lines.reduce((s, l) => s + l.qty * l.menu.hpp, 0),
        created_at: wibIso(date, created),
        ready_at: wibIso(date, ready),
        completed_at: wibIso(date, done),
        updated_at: wibIso(date, done),
        created_by: userId,
      });
      await trx('order_items').insert(
        lines.map((l) => ({
          order_id: id,
          menu_id: l.menu.id,
          menu_name: l.menu.name,
          qty: l.qty,
          unit_price: l.menu.price,
          unit_hpp: l.menu.hpp,
          line_total: l.qty * l.menu.price,
          line_hpp: l.qty * l.menu.hpp,
        })),
      );
    }
    if (await trx('daily_capital').where({ business_date: date }).first()) return { revenue, orders: orders.length, capital: null };
    await trx('daily_capital').insert({ business_date: date, amount: capital, updated_at: wibIso(date, 21) });
    return { revenue, orders: orders.length, capital };
  });
}

const db = openDb(config.dbFile);
try {
  await migrateLatest(db);
  const menus: Menu[] = await db('menus').where({ is_active: 1 }).select('id', 'name', 'price', 'hpp', 'category_id');
  if (menus.length === 0) throw new Error('Belum ada menu. Jalankan `npm run seed` dulu.');
  const user = await db('users').orderBy('id').first('id');
  if (!user) throw new Error('Belum ada pengguna. Jalankan `npm run create-user` dulu.');

  const firstReal = await db('orders').whereNot('client_request_id', 'like', `${MARK}%`).min({ d: 'business_date' }).first();
  const end = firstReal?.d ? addDays(firstReal.d, -1) : addDays(todayWib(), -1);
  const start = addDays(end, -(DAYS - 1));

  const seeded = new Set(
    (await db('orders').where('client_request_id', 'like', `${MARK}%`).distinct('business_date')).map((r: any) => r.business_date),
  );

  let added = 0;
  for (let i = 0; i < DAYS; i++) {
    const date = addDays(start, i);
    if (seeded.has(date)) continue;
    const res = await seedDay(db, date, menus, user.id);
    added += 1;
    if (res.capital === null) console.log(`${date}: modal sudah diisi sebelumnya, tidak ditimpa.`);
  }

  console.log(`Database: ${config.dbFile}`);
  console.log(`Rentang data contoh: ${start} s.d. ${end}`);
  console.log(`Hari baru dibuat: ${added}; sudah ada sebelumnya: ${DAYS - added}`);
} finally {
  await db.destroy();
}

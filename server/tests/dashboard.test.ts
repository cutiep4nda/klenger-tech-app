import { randomUUID } from 'node:crypto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import request from 'supertest';
import type { Knex } from 'knex';
import { createApp } from '../src/app.js';
import { setNowForTests } from '../src/clock.js';
import { config } from '../src/config.js';
import { createUser } from '../src/services/users.js';
import { averageOrder, marginPercent } from '../src/services/dashboard.js';
import { freshDb } from './helpers.js';

// API.md 8 no. 8: angka dashboard sama dengan hitungan manual di bawah (harga & HPP dari SCHEMA.md 6.2).
//
// 15 Des:  A  2×M005 + 1×M013  selesai cash  total 29.000  HPP 16.100  untung 12.900
//          B  1×M001           selesai qris  total 20.000  HPP 11.600  untung  8.400
//          C  1×M002           batal "Tidak diambil"         18.000
// 16 Des:  (tidak ada penjualan)
// 17 Des:  D  1×M005           selesai qris  total 13.000  HPP  7.300  untung  5.700
//          E  1×M004 + 2×M012  selesai cash  total 17.000  HPP  9.700  untung  7.300
//          F  1×M006           masih dimasak   (tidak dihitung)
//          G  1×M003           batal "Konsumen batal"        (cancelled_other)
//          H  1×M009           siap diambil    (tidak dihitung)
//
// 15–17 Des: omzet 79.000, 4 transaksi, rata-rata 19.750, untung 34.300, margin 34.300/79.000 = 43,4%.

let db: Knex;
let cleanup: () => Promise<void>;
let app: ReturnType<typeof createApp>;
let cookie: string;
let clock: number;
const setClock = (iso: string) => (clock = Date.parse(iso));

const get = (path: string) => request(app).get(path).set('Cookie', cookie);

async function order(items: { menu_id: string; qty: number }[]) {
  const res = await request(app).post('/api/orders').set('Cookie', cookie).send({ client_request_id: randomUUID(), items });
  expect(res.status).toBe(201);
  return res.body.id as number;
}
const act = async (id: number, action: string, body: object = {}) => {
  const res = await request(app).post(`/api/orders/${id}/${action}`).set('Cookie', cookie).send(body);
  expect(res.status).toBe(200);
};
const finish = async (id: number, payment_method: string) => {
  await act(id, 'ready');
  await act(id, 'complete', { payment_method });
};

beforeEach(async () => {
  ({ db, cleanup } = await freshDb());
  setClock('2026-12-15T03:00:00.000Z'); // 10:00 WIB
  setNowForTests(() => new Date(clock));
  await createUser(db, { username: 'sari', displayName: 'Bu Sari', password: 'rahasia123' });
  app = createApp({ db });
  const res = await request(app).post('/api/auth/login').send({ username: 'sari', password: 'rahasia123' });
  cookie = ([] as string[]).concat(res.headers['set-cookie']).find((c) => c.startsWith('sid='))!.split(';')[0];

  await finish(await order([{ menu_id: 'M005', qty: 2 }, { menu_id: 'M013', qty: 1 }]), 'cash'); // A
  await finish(await order([{ menu_id: 'M001', qty: 1 }]), 'qris'); // B
  await act(await order([{ menu_id: 'M002', qty: 1 }]), 'cancel', { reason: 'not_picked_up' }); // C

  setClock('2026-12-17T05:00:00.000Z'); // 12:00 WIB
  await finish(await order([{ menu_id: 'M005', qty: 1 }]), 'qris'); // D
  await finish(await order([{ menu_id: 'M004', qty: 1 }, { menu_id: 'M012', qty: 2 }]), 'cash'); // E
  await order([{ menu_id: 'M006', qty: 1 }]); // F
  await act(await order([{ menu_id: 'M003', qty: 1 }]), 'cancel', { reason: 'customer_cancelled' }); // G
  await act(await order([{ menu_id: 'M009', qty: 1 }]), 'ready'); // H
});
afterEach(async () => {
  setNowForTests();
  await cleanup();
});

describe('GET /api/dashboard/summary', () => {
  it('15–17 Des sesuai hitungan manual; non-selesai tidak masuk omzet', async () => {
    const res = await get('/api/dashboard/summary?from=2026-12-15&to=2026-12-17');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      from: '2026-12-15',
      to: '2026-12-17',
      revenue: 79000,
      transactions: 4,
      average_order: 19750,
      profit: 34300,
      margin_percent: 43.4,
      not_picked_up: { count: 1, value: 18000 },
      cancelled_other: { count: 1 },
      items_sold: 8, // A 3 + B 1 + D 1 + E 3
      capital: 0,
      capital_days: 0,
      net_profit: 79000,
    });
  });

  it('hanya 17 Des: omzet 30.000, margin 13.000/30.000 = 43,3%', async () => {
    const res = await get('/api/dashboard/summary?from=2026-12-17&to=2026-12-17');
    expect(res.body).toMatchObject({
      revenue: 30000,
      transactions: 2,
      average_order: 15000,
      profit: 13000,
      margin_percent: 43.3,
      not_picked_up: { count: 0, value: 0 },
      cancelled_other: { count: 1 },
    });
  });

  it('rentang tanpa penjualan: semua 0, tanpa pembagian dengan nol', async () => {
    const res = await get('/api/dashboard/summary?from=2026-12-16&to=2026-12-16');
    expect(res.body).toMatchObject({ revenue: 0, transactions: 0, average_order: 0, profit: 0, margin_percent: 0 });
  });
});

describe('GET /api/dashboard/daily', () => {
  it('satu entri per tanggal, termasuk hari kosong bernilai 0', async () => {
    const res = await get('/api/dashboard/daily?from=2026-12-14&to=2026-12-17');
    expect(res.body).toEqual({
      days: [
        { date: '2026-12-14', revenue: 0, transactions: 0, profit: 0, capital: null, net_profit: 0 },
        { date: '2026-12-15', revenue: 49000, transactions: 2, profit: 21300, capital: null, net_profit: 49000 },
        { date: '2026-12-16', revenue: 0, transactions: 0, profit: 0, capital: null, net_profit: 0 },
        { date: '2026-12-17', revenue: 30000, transactions: 2, profit: 13000, capital: null, net_profit: 30000 },
      ],
    });
  });

  it('jumlah harian sama dengan ringkasan', async () => {
    const d = (await get('/api/dashboard/daily?from=2026-12-15&to=2026-12-17')).body.days;
    const s = (await get('/api/dashboard/summary?from=2026-12-15&to=2026-12-17')).body;
    expect(d.reduce((a: number, x: any) => a + x.revenue, 0)).toBe(s.revenue);
    expect(d.reduce((a: number, x: any) => a + x.profit, 0)).toBe(s.profit);
  });

  it('rentang melewati pergantian bulan/tahun', async () => {
    const res = await get('/api/dashboard/daily?from=2026-12-30&to=2027-01-02');
    expect(res.body.days.map((d: any) => d.date)).toEqual(['2026-12-30', '2026-12-31', '2027-01-01', '2027-01-02']);
  });
});

describe('GET /api/dashboard/top-menus', () => {
  it('urut qty menurun, seri: omzet menurun; hanya pesanan selesai', async () => {
    const res = await get('/api/dashboard/top-menus?from=2026-12-15&to=2026-12-17');
    expect(res.body.menus).toEqual([
      { menu_id: 'M005', name: 'Ayam + Nasi + Lalap + Sambal', category: 'Paket Hemat', qty: 3, revenue: 39000, profit: 17100 },
      { menu_id: 'M012', name: 'Tahu/Tempe', category: 'Lauk & Tambahan', qty: 2, revenue: 2000, profit: 1000 },
      { menu_id: 'M001', name: 'Ayam + Nasi + Lalap + Sambal + Tahu dan Tempe', category: 'Paket Jumbo', qty: 1, revenue: 20000, profit: 8400 },
      { menu_id: 'M004', name: 'Ayam + Nasi + Lalap + Sambal + Tahu dan Tempe', category: 'Paket Hemat', qty: 1, revenue: 15000, profit: 6300 },
      { menu_id: 'M013', name: 'Sambal', category: 'Lauk & Tambahan', qty: 1, revenue: 3000, profit: 1500 },
    ]);
  });

  it('omzet dan untung per menu berjumlah sama dengan ringkasan', async () => {
    const m = (await get('/api/dashboard/top-menus?from=2026-12-15&to=2026-12-17&limit=20')).body.menus;
    expect(m.reduce((a: number, x: any) => a + x.revenue, 0)).toBe(79000);
    expect(m.reduce((a: number, x: any) => a + x.profit, 0)).toBe(34300);
  });

  it('limit membatasi jumlah; di luar 1–20 ditolak', async () => {
    expect((await get('/api/dashboard/top-menus?from=2026-12-15&to=2026-12-17&limit=2')).body.menus).toHaveLength(2);
    for (const bad of ['0', '21', 'abc', '2.5']) {
      expect((await get(`/api/dashboard/top-menus?from=2026-12-15&to=2026-12-17&limit=${bad}`)).status).toBe(400);
    }
  });
});

describe('parameter tanggal (API.md 6)', () => {
  it.each([
    ['', 'tanpa from/to'],
    ['?from=2026-12-15', 'tanpa to'],
    ['?from=2026-12-17&to=2026-12-15', 'to sebelum from'],
    ['?from=2026-02-30&to=2026-03-01', 'tanggal tidak ada'],
    ['?from=17-12-2026&to=2026-12-17', 'format salah'],
    ['?from=2025-01-01&to=2026-01-03', 'lebih dari 366 hari'],
  ])('%s → 400 (%s)', async (qs) => {
    for (const ep of ['summary', 'daily', 'top-menus']) {
      const res = await get(`/api/dashboard/${ep}${qs}`);
      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    }
  });

  it('tepat 366 hari diterima', async () => {
    expect((await get('/api/dashboard/daily?from=2025-12-17&to=2026-12-18')).status).toBe(200);
  });

  it('wajib login', async () => {
    expect((await request(app).get('/api/dashboard/summary?from=2026-12-15&to=2026-12-17')).status).toBe(401);
  });
});

describe('pembulatan (SCHEMA.md 5)', () => {
  it('rata-rata ke Rupiah terdekat', () => {
    expect(averageOrder(10000, 3)).toBe(3333);
    expect(averageOrder(20000, 3)).toBe(6667);
    expect(averageOrder(0, 0)).toBe(0);
  });
  it('margin 1 desimal', () => {
    expect(marginPercent(1, 8)).toBe(12.5);
    expect(marginPercent(520000, 1250000)).toBe(41.6);
    expect(marginPercent(1, 3)).toBe(33.3);
    expect(marginPercent(0, 0)).toBe(0);
  });
});

describe('PUT /api/dashboard/capital/:date — modal harian', () => {
  const put = (date: string, body: unknown) => request(app).put(`/api/dashboard/capital/${date}`).set('Cookie', cookie).send(body as object);

  it('mengisi dan mengubah modal; keuntungan = uang masuk − modal', async () => {
    expect((await put('2026-12-15', { amount: 30000 })).body).toEqual({ date: '2026-12-15', amount: 30000 });
    expect((await put('2026-12-15', { amount: 25000 })).status).toBe(200); // diubah, bukan ditambah
    expect((await put('2026-12-16', { amount: 0 })).status).toBe(200); // Rp0 berbeda dari belum diisi

    const s = (await get('/api/dashboard/summary?from=2026-12-15&to=2026-12-17')).body;
    expect(s).toMatchObject({ revenue: 79000, capital: 25000, capital_days: 2, net_profit: 54000 });

    const d = (await get('/api/dashboard/daily?from=2026-12-15&to=2026-12-17')).body.days;
    expect(d.map((x: any) => [x.date, x.capital, x.net_profit])).toEqual([
      ['2026-12-15', 25000, 24000],
      ['2026-12-16', 0, 0],
      ['2026-12-17', null, 30000],
    ]);
  });

  it('keuntungan boleh negatif bila modal lebih besar', async () => {
    await put('2026-12-17', { amount: 100000 });
    const s = (await get('/api/dashboard/summary?from=2026-12-17&to=2026-12-17')).body;
    expect(s.net_profit).toBe(30000 - 100000);
  });

  it('menolak tanggal masa depan, tanggal tidak ada, dan jumlah tidak valid', async () => {
    for (const [date, body] of [
      ['2026-12-18', { amount: 1000 }], // besok (jam uji 17 Des)
      ['2026-02-30', { amount: 1000 }],
      ['2026-12-15', { amount: -1 }],
      ['2026-12-15', { amount: 1.5 }],
      ['2026-12-15', { amount: '1000' }],
      ['2026-12-15', { amount: 1_000_000_001 }],
      ['2026-12-15', {}],
    ] as const) {
      const res = await put(date, body);
      expect(res.status, `${date} ${JSON.stringify(body)}`).toBe(400);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    }
  });

  it('wajib login', async () => {
    const res = await request(app).put('/api/dashboard/capital/2026-12-15').send({ amount: 1000 });
    expect(res.status).toBe(401);
  });
});

describe('GET /api/dashboard/forecast', () => {
  const ai = { url: config.aiServiceUrl, key: config.aiServiceApiKey };
  const sample = {
    model: 'Ridge',
    total_7_hari: 228000,
    forecast: [
      { tanggal: '2026-12-17', hari: 'Kamis', prediksi: 0, batas_bawah: 0, batas_atas: 0, status: 'libur' },
      { tanggal: '2026-12-18', hari: 'Jumat', prediksi: 228000.4, batas_bawah: 180000, batas_atas: 285000, status: 'buka' },
    ],
  };
  const stubAi = (impl: () => Promise<Response>) => {
    const fn = vi.fn(impl);
    vi.stubGlobal('fetch', fn);
    return fn;
  };

  /** Salin pesanan selesai 15 Des ke `n` tanggal lain (1 Nov dst.) agar riwayat cukup panjang. */
  async function addHistory(n: number) {
    const base = await db('orders').where({ status: 'done', business_date: '2026-12-15' }).first();
    for (let i = 0; i < n; i++) {
      const date = new Date(Date.UTC(2026, 10, 1 + i)).toISOString().slice(0, 10);
      const { id: _id, ...row } = base;
      await db('orders').insert({ ...row, business_date: date, order_code: `X${i}`, client_request_id: randomUUID() });
    }
  }

  beforeEach(() => {
    config.aiServiceUrl = 'http://ai.test';
    config.aiServiceApiKey = 'rahasia';
  });
  afterEach(() => {
    config.aiServiceUrl = ai.url;
    config.aiServiceApiKey = ai.key;
    vi.unstubAllGlobals();
  });

  it('riwayat < 28 hari: INSUFFICIENT_DATA tanpa memanggil AI Service', async () => {
    const fetchFn = stubAi(async () => Response.json(sample));
    const res = await get('/api/dashboard/forecast');
    expect(res.status).toBe(422);
    expect(res.body.error.code).toBe('INSUFFICIENT_DATA');
    expect(fetchFn).not.toHaveBeenCalled();
  });

  it('mengirim omzet per tanggal (tanpa hari kosong & hari ini) lalu meneruskan tanggal + prediksi', async () => {
    await addHistory(30);
    const fetchFn = stubAi(async () => Response.json(sample));
    const res = await get('/api/dashboard/forecast');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      days: [
        { date: '2026-12-17', predicted_revenue: 0 },
        { date: '2026-12-18', predicted_revenue: 228000 },
      ],
    });

    const [url, init] = fetchFn.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe('http://ai.test/forecast');
    expect((init.headers as Record<string, string>)['X-API-Key']).toBe('rahasia');
    const sent = JSON.parse(init.body as string).omzet_harian as { tanggal: string; omzet: number }[];
    expect(sent).toHaveLength(31); // 30 salinan + 15 Des; 16 Des (tutup) dan 17 Des (hari ini) tidak dikirim
    expect(new Set(sent.map((d) => d.tanggal)).size).toBe(31);
    expect(sent.at(-1)).toEqual({ tanggal: '2026-12-15', omzet: 49000, jumlah_transaksi: 2 }); // A + B, tidak ganda
    expect(sent.every((d) => d.omzet === (d.tanggal === '2026-12-15' ? 49000 : 29000))).toBe(true);
  });

  it('AI Service mati, error, atau balasan rusak: FORECAST_UNAVAILABLE tanpa detail internal', async () => {
    await addHistory(30);
    for (const impl of [
      async () => { throw new TypeError('fetch failed: ECONNREFUSED 127.0.0.1:8001'); },
      async () => new Response('Internal Server Error\nTraceback ...', { status: 500 }),
      async () => new Response('{"detail":"X-API-Key salah"}', { status: 401 }),
      async () => Response.json({ forecast: [{ tanggal: 'kemarin', prediksi: 1 }] }),
    ]) {
      stubAi(impl);
      const res = await get('/api/dashboard/forecast');
      expect(res.status).toBe(503);
      expect(res.body.error.code).toBe('FORECAST_UNAVAILABLE');
      expect(JSON.stringify(res.body)).not.toMatch(/Traceback|ECONNREFUSED|X-API-Key/);
    }
  });

  it('AI Service menolak karena riwayat bersih < 28 hari (422): INSUFFICIENT_DATA', async () => {
    await addHistory(30);
    stubAi(async () => new Response('{"detail":"Riwayat omzet terlalu pendek"}', { status: 422 }));
    const res = await get('/api/dashboard/forecast');
    expect(res.status).toBe(422);
    expect(res.body.error.code).toBe('INSUFFICIENT_DATA');
  });

  it('URL AI Service belum diatur: FORECAST_UNAVAILABLE', async () => {
    await addHistory(30);
    config.aiServiceUrl = '';
    const res = await get('/api/dashboard/forecast');
    expect(res.status).toBe(503);
  });
});

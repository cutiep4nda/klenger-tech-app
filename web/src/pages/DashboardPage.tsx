import { useCallback, useEffect, useState } from 'react';
import { api, ApiError } from '../api/client';
import type { DailyEntry, DashboardSummary, TopMenu } from '../api/types';
import { DailyChart } from '../dashboard/DailyChart';
import { TopMenus } from '../dashboard/TopMenus';
import { todayWib } from '../lib/clock';
import { formatDateRange, formatPercent, formatRupiah } from '../lib/format';
import { presetRange, validateCustomRange, type Preset, type Range } from '../lib/period';

interface Data {
  summary: DashboardSummary;
  days: DailyEntry[];
  menus: TopMenu[];
}

const LOAD_ERROR = 'Data tidak bisa dimuat. Pastikan terhubung ke Wi-Fi yang sama dengan tablet kasir.';
const PRESETS: [Exclude<Preset, 'custom'>, string][] = [
  ['today', 'Hari ini'],
  ['week', '7 hari terakhir'],
  ['month', 'Bulan ini'],
];

/** Dashboard (UI-DASHBOARD.md). Dibaca, bukan dioperasikan: dimuat saat dibuka dan saat periode diganti. */
export function DashboardPage() {
  const [preset, setPreset] = useState<Preset>('today');
  const [range, setRange] = useState<Range>(() => presetRange('today', todayWib()));
  const [custom, setCustom] = useState<Range>({ from: '', to: '' });
  const [customError, setCustomError] = useState('');
  const [data, setData] = useState<Data | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [showHelp, setShowHelp] = useState(false);

  const load = useCallback(async (r: Range) => {
    setLoading(true);
    setError('');
    const q = `from=${r.from}&to=${r.to}`;
    try {
      const [summary, daily, top] = await Promise.all([
        api<DashboardSummary>('GET', `/dashboard/summary?${q}`),
        api<{ days: DailyEntry[] }>('GET', `/dashboard/daily?${q}`),
        api<{ menus: TopMenu[] }>('GET', `/dashboard/top-menus?${q}&limit=20`),
      ]);
      setData({ summary, days: daily.days, menus: top.menus });
    } catch (err) {
      setData(null);
      setError(err instanceof ApiError ? err.userMessage({ NETWORK: LOAD_ERROR, INTERNAL: LOAD_ERROR }) : LOAD_ERROR);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load(range);
  }, [load, range]);

  function choose(p: Exclude<Preset, 'custom'>) {
    setPreset(p);
    setCustomError('');
    setRange(presetRange(p, todayWib())); // "hari ini" dihitung ulang dari jam server setiap memilih
  }

  function applyCustom() {
    const msg = validateCustomRange(custom.from, custom.to, todayWib());
    setCustomError(msg ?? '');
    if (!msg) setRange({ ...custom });
  }

  const s = data?.summary;
  const empty = s !== undefined && s.transactions === 0;

  return (
    <div className="page dashboard">
      <div className="dash-head">
        <h1>Dashboard</h1>
        <button type="button" className="btn" onClick={() => void load(range)} disabled={loading}>
          ↻ Muat ulang
        </button>
      </div>

      <div className="segmented period-picker" role="group" aria-label="Pilih periode">
        {PRESETS.map(([p, label]) => (
          <button key={p} type="button" className="btn" aria-pressed={preset === p} onClick={() => choose(p)}>
            {label}
          </button>
        ))}
        <button
          type="button"
          className="btn"
          aria-pressed={preset === 'custom'}
          onClick={() => {
            setPreset('custom');
            setCustom((c) => (c.from ? c : { ...range }));
          }}
        >
          Pilih tanggal
        </button>
      </div>

      {preset === 'custom' && (
        <div className="custom-range">
          <div className="field">
            <label className="field-label" htmlFor="range-from">Dari</label>
            <input id="range-from" type="date" className="field-input" max={todayWib()} value={custom.from}
              onChange={(e) => setCustom({ ...custom, from: e.target.value })} />
          </div>
          <div className="field">
            <label className="field-label" htmlFor="range-to">Sampai</label>
            <input id="range-to" type="date" className="field-input" max={todayWib()} value={custom.to}
              onChange={(e) => setCustom({ ...custom, to: e.target.value })} />
          </div>
          <button type="button" className="btn btn-primary" onClick={applyCustom}>
            Tampilkan
          </button>
          {customError && <p className="field-error" role="alert">{customError}</p>}
        </div>
      )}

      <p className="period-label">
        Menampilkan: <strong>{formatDateRange(range.from, range.to)}</strong>
      </p>

      {error ? (
        <div className="notice notice-error" role="alert">
          <span className="notice-text">{error}</span>
          <button type="button" className="btn" onClick={() => void load(range)}>
            Coba lagi
          </button>
        </div>
      ) : (
        <>
          {empty && !loading && <p className="dash-empty">Belum ada pesanan selesai pada periode ini.</p>}
          <div className="stat-cards" aria-busy={loading}>
            <article className="stat-card">
              <h2 className="stat-label">Uang masuk <span className="stat-aside">(omzet)</span></h2>
              <p className="stat-value">{s && !loading ? formatRupiah(s.revenue) : 'Memuat…'}</p>
              <p className="stat-note">dari pesanan yang sudah selesai</p>
            </article>
            <article className="stat-card">
              <h2 className="stat-label">Pesanan selesai</h2>
              <p className="stat-value">{s && !loading ? s.transactions : 'Memuat…'}</p>
              <p className="stat-note">{s && !loading ? `rata-rata ${formatRupiah(s.average_order)} per pesanan` : '\u00a0'}</p>
            </article>
            <article className="stat-card">
              <h2 className="stat-label">
                Perkiraan keuntungan{' '}
                <button type="button" className="help-btn" aria-expanded={showHelp} onClick={() => setShowHelp(!showHelp)}>
                  ? Apa ini?
                </button>
              </h2>
              <p className="stat-value">{s && !loading ? formatRupiah(s.profit) : 'Memuat…'}</p>
              <p className="stat-note">{s && !loading ? `sekitar ${formatPercent(s.margin_percent)} dari uang masuk` : '\u00a0'}</p>
              {showHelp && (
                <p className="help-text">Perkiraan keuntungan = uang masuk dikurangi modal bahan menurut harga modal tiap menu.</p>
              )}
            </article>
            <article className="stat-card stat-card-warn">
              <h2 className="stat-label">Tidak diambil</h2>
              {s && !loading && s.not_picked_up.count === 0 ? (
                <p className="stat-value">Tidak ada. Bagus!</p>
              ) : (
                <>
                  <p className="stat-value">{s && !loading ? `${s.not_picked_up.count} pesanan` : 'Memuat…'}</p>
                  <p className="stat-note">
                    {s && !loading ? `senilai ${formatRupiah(s.not_picked_up.value)} (tidak dihitung sebagai uang masuk)` : '\u00a0'}
                  </p>
                </>
              )}
            </article>
          </div>

          {data && !loading && (
            <div className="dash-lower">
              {range.from !== range.to && <DailyChart days={data.days} />}
              <TopMenus menus={data.menus} />
            </div>
          )}
        </>
      )}
    </div>
  );
}

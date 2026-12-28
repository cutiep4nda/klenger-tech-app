import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { api, ApiError } from '../api/client';
import type { DailyEntry, DashboardSummary, TopMenu } from '../api/types';
import { BackupBox } from '../backup/BackupBox';
import { BackupReminder } from '../backup/BackupReminder';
import { useBackup } from '../backup/useBackup';
import { CashArt } from '../components/Art';
import { Icon } from '../components/Icon';
import { Modal } from '../components/Modal';
import { CapitalForm } from '../dashboard/CapitalForm';
import { ForecastChart } from '../dashboard/ForecastChart';
import { ProfitChart } from '../dashboard/ProfitChart';
import { TopMenus } from '../dashboard/TopMenus';
import { todayWib } from '../lib/clock';
import { formatDateLong, formatDateRange, formatNumber, formatRupiah } from '../lib/format';
import { profitSplit } from '../lib/profit';
import { presetRange, validateCustomRange, type Range } from '../lib/period';

const LOAD_ERROR = 'Data tidak bisa dimuat. Pastikan terhubung ke Wi-Fi yang sama dengan tablet kasir.';
const loadMessage = (err: unknown) =>
  err instanceof ApiError ? err.userMessage({ NETWORK: LOAD_ERROR, INTERNAL: LOAD_ERROR }) : LOAD_ERROR;

interface Report {
  days: DailyEntry[];
  menus: TopMenu[];
}

/**
 * Dashboard: ringkasan hari ini (uang masuk, modal, keuntungan) di atas, lalu laporan rentang tanggal
 * (grafik keuntungan + 3 menu terlaris), lalu cadangan data.
 * Tanpa tombol muat ulang: data dimuat saat halaman dibuka (termasuk tarik-ke-bawah di HP) dan saat
 * jendela aktif lagi.
 */
export function DashboardPage() {
  const backup = useBackup();
  const [today, setToday] = useState(todayWib);
  const [todaySum, setTodaySum] = useState<DashboardSummary | null>(null);
  const [todayError, setTodayError] = useState('');

  const [range, setRange] = useState<Range>(() => presetRange('week', todayWib()));
  const [draft, setDraft] = useState<Range>(range);
  const [rangeError, setRangeError] = useState('');
  const [report, setReport] = useState<Report | null>(null);
  const [reportLoading, setReportLoading] = useState(true);
  const [reportError, setReportError] = useState('');

  const [editing, setEditing] = useState<DailyEntry | null>(null);
  const reportReq = useRef(0);

  const loadToday = useCallback(async () => {
    const t = todayWib();
    setToday(t);
    try {
      setTodaySum(await api<DashboardSummary>('GET', `/dashboard/summary?from=${t}&to=${t}`));
      setTodayError('');
    } catch (err) {
      setTodayError(loadMessage(err));
    }
  }, []);

  const loadReport = useCallback(async (r: Range) => {
    const req = ++reportReq.current; // abaikan jawaban permintaan lama bila filter diganti cepat
    setReportLoading(true);
    const q = `from=${r.from}&to=${r.to}`;
    try {
      const [daily, top] = await Promise.all([
        api<{ days: DailyEntry[] }>('GET', `/dashboard/daily?${q}`),
        api<{ menus: TopMenu[] }>('GET', `/dashboard/top-menus?${q}&limit=3`),
      ]);
      if (req !== reportReq.current) return;
      setReport({ days: daily.days, menus: top.menus });
      setReportError('');
    } catch (err) {
      if (req === reportReq.current) setReportError(loadMessage(err));
    } finally {
      if (req === reportReq.current) setReportLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadToday();
  }, [loadToday]);

  useEffect(() => {
    void loadReport(range);
  }, [loadReport, range]);

  // Tablet bisa dibiarkan terbuka berhari-hari: segarkan saat kembali ke halaman ini.
  useEffect(() => {
    const onVisible = () => {
      if (document.visibilityState !== 'visible') return;
      void loadToday();
      void loadReport(range);
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => document.removeEventListener('visibilitychange', onVisible);
  }, [loadToday, loadReport, range]);

  function applyFilter(e: FormEvent) {
    e.preventDefault();
    const msg = validateCustomRange(draft.from, draft.to, todayWib());
    setRangeError(msg ?? '');
    if (!msg) setRange({ ...draft });
  }

  /** Modal berubah: angka hari ini dan laporan ikut diperbarui. */
  function capitalSaved() {
    void loadToday();
    void loadReport(range);
  }

  const s = todaySum;
  const capitalToday = s && s.capital_days > 0 ? s.capital : null;
  const split = s && profitSplit(s.revenue, capitalToday);

  return (
    <div className="page dashboard">
      <header className="page-head dash-head">
        <div>
          <h1>Dashboard</h1>
          <p className="page-subtitle">Hari ini, {formatDateLong(today)}</p>
        </div>
      </header>

      <BackupReminder backup={backup} />

      {todayError && (
        <p className="alert-error" role="alert">
          {todayError}
        </p>
      )}

      {/* ---------- Hari ini ---------- */}
      <div className="money-cards" aria-busy={!s}>
        <article className="money-card money-card-in">
          <h2 className="money-label">
            <Icon name="trendUp" />
            Pemasukan
          </h2>
          <p className="money-value">{s ? formatRupiah(s.revenue) : '—'}</p>
          <p className="money-caption">
            {s ? `${formatNumber(s.items_sold)} menu terjual dari ${formatNumber(s.transactions)} pesanan` : 'Memuat…'}
          </p>
          <CashArt />
        </article>

        <article className="money-card money-card-out">
          <h2 className="money-label">
            <Icon name="wallet" />
            Modal
          </h2>
          <p className={`money-value${capitalToday === null ? ' money-value-empty' : ''}`}>
            {capitalToday === null ? (s ? 'Belum diisi' : '—') : formatRupiah(capitalToday)}
          </p>
          {s && <CapitalForm key={today} date={today} current={capitalToday} onSaved={capitalSaved} />}
        </article>
      </div>

      <article className={`profit-card${s && s.net_profit < 0 ? ' profit-card-neg' : ''}`}>
        <div>
          <h2 className="money-label">Keuntungan hari ini</h2>
          <p className="profit-value">{s ? formatRupiah(s.net_profit) : '—'}</p>
        </div>
        {s && capitalToday === null && (
          <p className="profit-note">
            <Icon name="alert" />
            <span>
              <strong>Modal belum diisi.</strong> Angka ini masih sama dengan pemasukan. Isi modal agar keuntungannya benar.
            </span>
          </p>
        )}
        {s && split && (
          <div className="profit-split">
            <div className="profit-bar" aria-hidden="true">
              <span className="profit-bar-capital" style={{ width: `${split.coveredPercent}%` }} />
              <span className={split.loss ? 'profit-bar-loss' : 'profit-bar-gain'} />
            </div>
            <p className="profit-legend">
              <span>{split.loss ? `Modal kembali ${formatRupiah(s.revenue)}` : `Modal ${formatRupiah(capitalToday!)}`}</span>
              <span className={split.loss ? 'num-neg' : 'num-pos'}>
                {split.loss ? 'Belum kembali' : 'Untung'} {formatRupiah(split.rest)}
              </span>
            </p>
          </div>
        )}
      </article>

      {/* ---------- Prediksi omzet AI (di atas filter laporan) ---------- */}
      <ForecastChart />

      {/* ---------- Laporan rentang tanggal ---------- */}
      <section className="report" aria-labelledby="report-title">
        <div className="section-head">
          <h2 id="report-title" className="report-title">
            Laporan
          </h2>
          <span className="page-subtitle">{formatDateRange(range.from, range.to)}</span>
        </div>

        <form className="range-filter" onSubmit={applyFilter} noValidate>
          <div className="field">
            <label className="field-label" htmlFor="range-from">
              Dari
            </label>
            <input
              id="range-from"
              type="date"
              className="field-input"
              max={today}
              value={draft.from}
              onChange={(e) => setDraft({ ...draft, from: e.target.value })}
            />
          </div>
          <div className="field">
            <label className="field-label" htmlFor="range-to">
              Sampai
            </label>
            <input
              id="range-to"
              type="date"
              className="field-input"
              max={today}
              value={draft.to}
              onChange={(e) => setDraft({ ...draft, to: e.target.value })}
            />
          </div>
          <button type="submit" className="btn" disabled={reportLoading}>
            <Icon name="calendar" />
            Filter
          </button>
          {rangeError && (
            <p className="field-error range-error" role="alert">
              {rangeError}
            </p>
          )}
        </form>

        {reportError ? (
          <div className="alert-error" role="alert">
            <p>{reportError}</p>
            <button type="button" className="btn btn-sm" onClick={() => void loadReport(range)}>
              Coba lagi
            </button>
          </div>
        ) : !report ? (
          <p className="center-message">Memuat laporan…</p>
        ) : (
          <div className="report-grid" aria-busy={reportLoading}>
            <ProfitChart days={report.days} onEditCapital={setEditing} />
            <TopMenus menus={report.menus} />
          </div>
        )}
      </section>

      <BackupBox backup={backup} />

      {editing && (
        <Modal title={`Modal ${formatDateLong(editing.date)}`} onClose={() => setEditing(null)}>
          <CapitalForm
            date={editing.date}
            current={editing.capital}
            autoFocus
            onSaved={(amount) => {
              setEditing({ ...editing, capital: amount });
              capitalSaved();
            }}
          />
          <div className="btn-row dialog-actions">
            <button type="button" className="btn" onClick={() => setEditing(null)}>
              Tutup
            </button>
          </div>
        </Modal>
      )}
    </div>
  );
}

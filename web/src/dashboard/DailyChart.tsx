import { useState } from 'react';
import type { DailyEntry } from '../api/types';
import { formatDayShort, formatNumber, formatRupiah } from '../lib/format';

const describe = (d: DailyEntry) => `${formatDayShort(d.date)} — ${formatRupiah(d.revenue)} — ${d.transactions} pesanan`;

/**
 * Grafik batang uang masuk per hari (UI-DASHBOARD.md 4.2). Dibuat dari elemen HTML biasa, tanpa pustaka
 * dan tanpa CDN. Tiap batang adalah tombol: ketuk untuk melihat keterangan (tidak bergantung hover).
 * Batang menyempit mengikuti jumlah hari, jadi tidak pernah ada gulir horizontal.
 */
export function DailyChart({ days }: { days: DailyEntry[] }) {
  const [selected, setSelected] = useState<string | null>(null);
  const [asTable, setAsTable] = useState(false);
  const max = Math.max(1, ...days.map((d) => d.revenue));
  // Label tanggal berselang agar tidak bertumpuk (± 7 label).
  const step = Math.max(1, Math.ceil(days.length / 7));
  const picked = days.find((d) => d.date === selected);

  return (
    <section className="dash-section" aria-labelledby="chart-title">
      <h2 id="chart-title">Uang masuk per hari</h2>
      {asTable ? (
        <div className="table-wrap">
          <table className="dash-table">
            <thead>
              <tr>
                <th scope="col">Tanggal</th>
                <th scope="col">Pesanan</th>
                <th scope="col">Uang masuk</th>
                <th scope="col">Perkiraan keuntungan</th>
              </tr>
            </thead>
            <tbody>
              {days.map((d) => (
                <tr key={d.date}>
                  <td>{formatDayShort(d.date)}</td>
                  <td>{formatNumber(d.transactions)}</td>
                  <td>{formatRupiah(d.revenue)}</td>
                  <td>{formatRupiah(d.profit)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <>
          <p className="chart-detail" aria-live="polite">
            {picked ? describe(picked) : 'Ketuk batang untuk melihat rinciannya.'}
          </p>
          <div className="chart">
            <div className="chart-max">{formatRupiah(max)}</div>
            <div className="chart-bars">
              {days.map((d, i) => (
                <div key={d.date} className="chart-col">
                  <button
                    type="button"
                    className={`chart-bar-hit${selected === d.date ? ' chart-bar-selected' : ''}`}
                    aria-label={describe(d)}
                    aria-pressed={selected === d.date}
                    onClick={() => setSelected(selected === d.date ? null : d.date)}
                  >
                    <span className="chart-bar" style={{ height: `${(d.revenue / max) * 100}%` }} />
                  </button>
                  <span className="chart-label" aria-hidden="true">
                    {i % step === 0 ? Number(d.date.slice(8)) : ''}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </>
      )}
      <button type="button" className="btn btn-link" onClick={() => setAsTable(!asTable)}>
        {asTable ? 'Lihat sebagai grafik' : 'Lihat sebagai tabel'}
      </button>
    </section>
  );
}

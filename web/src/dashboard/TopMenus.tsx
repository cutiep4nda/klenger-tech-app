import { useState } from 'react';
import type { TopMenu } from '../api/types';
import { formatRupiah } from '../lib/format';

type SortBy = 'qty' | 'profit';

const TAG: Record<string, string> = { 'Paket Hemat': 'Hemat', 'Paket Jumbo': 'Jumbo', 'Lauk & Tambahan': 'Tambahan' };

/** Menu terlaris 1–10 (UI-DASHBOARD.md 4.3). `menus` berisi hingga 20 baris urut jumlah terjual dari server. */
export function TopMenus({ menus }: { menus: TopMenu[] }) {
  const [sortBy, setSortBy] = useState<SortBy>('qty');
  const rows = (sortBy === 'qty' ? menus : [...menus].sort((a, b) => b.profit - a.profit || b.qty - a.qty)).slice(0, 10);
  const maxQty = Math.max(1, ...rows.map((m) => m.qty));

  return (
    <section className="dash-section" aria-labelledby="top-title">
      <h2 id="top-title">Menu terlaris</h2>
      <div className="segmented" role="group" aria-label="Urutkan menu">
        <button type="button" className="btn" aria-pressed={sortBy === 'qty'} onClick={() => setSortBy('qty')}>
          Paling banyak terjual
        </button>
        <button type="button" className="btn" aria-pressed={sortBy === 'profit'} onClick={() => setSortBy('profit')}>
          Keuntungan terbesar
        </button>
      </div>
      {rows.length === 0 ? (
        <p>Belum ada penjualan pada periode ini.</p>
      ) : (
        <ol className="top-list">
          {rows.map((m, i) => (
            <li key={m.menu_id} className="top-row">
              <span className="top-rank">{i + 1}</span>
              <div className="top-body">
                <span className="order-item-tag">{TAG[m.category] ?? m.category}</span>
                <span className="top-name">{m.name}</span>
                <div className="top-bar-line">
                  <span className="top-bar" style={{ width: `${(m.qty / maxQty) * 100}%` }} />
                  <span className="top-qty">{m.qty} porsi</span>
                </div>
                <span className="top-money">
                  Uang masuk {formatRupiah(m.revenue)} · Perkiraan keuntungan {formatRupiah(m.profit)}
                </span>
              </div>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}

import type { TopMenu } from '../api/types';
import { MenuArt } from '../components/MenuArt';
import { formatRupiah } from '../lib/format';

const TAG: Record<string, string> = { 'Paket Hemat': 'Hemat', 'Paket Jumbo': 'Jumbo', 'Lauk & Tambahan': 'Tambahan' };

/** 3 menu paling sering dibeli pada rentang terpilih: jumlah porsi dan uang masuk. Urutan dari server (qty). */
export function TopMenus({ menus }: { menus: TopMenu[] }) {
  const rows = menus.slice(0, 3);
  const maxQty = Math.max(1, ...rows.map((m) => m.qty));

  return (
    <section className="dash-section" aria-labelledby="top-title">
      <h2 id="top-title">3 menu terlaris</h2>
      {rows.length === 0 ? (
        <p className="dash-muted">Belum ada penjualan pada rentang ini.</p>
      ) : (
        <ol className="top-list">
          {rows.map((m, i) => (
            <li key={m.menu_id} className="top-row">
              <div className={`top-art menu-section-${(TAG[m.category] ?? 'other').toLowerCase()}`}>
                <MenuArt name={m.name} />
                <span className="top-rank">{i + 1}</span>
              </div>
              <div className="top-body">
                <span className="order-item-tag">{TAG[m.category] ?? m.category}</span>
                <span className="top-name">{m.name}</span>
                <div className="top-bar-line">
                  <span className="top-bar-track">
                    <span className="top-bar" style={{ width: `${(m.qty / maxQty) * 100}%` }} />
                  </span>
                  <span className="top-qty">{m.qty} porsi</span>
                </div>
                <span className="top-money">Uang masuk {formatRupiah(m.revenue)}</span>
              </div>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}

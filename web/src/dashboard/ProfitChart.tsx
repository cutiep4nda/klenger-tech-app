import { useMemo } from "react";
import type { DailyEntry } from "../api/types";
import { formatDateLong, formatRupiah } from "../lib/format";
import { LineChart } from "./LineChart";

const describe = (d: DailyEntry) =>
  `${formatDateLong(d.date)}: keuntungan ${formatRupiah(d.net_profit)}, uang masuk ${formatRupiah(d.revenue)}, modal ${
    d.capital === null ? "belum diisi" : formatRupiah(d.capital)
  }`;

interface Props {
  days: DailyEntry[];
  /** Membuka isian modal untuk satu tanggal. */
  onEditCapital: (day: DailyEntry) => void;
}

/**
 * Grafik garis keuntungan harian (uang masuk − modal). Rincian titik yang diketuk/diklik berisi
 * tombol ubah modal.
 */
export function ProfitChart({ days, onEditCapital }: Props) {
  const points = useMemo(
    () => days.map((d) => ({ date: d.date, value: d.net_profit })),
    [days],
  );

  return (
    <section className="dash-section" aria-labelledby="chart-title">
      <h2 id="chart-title">Keuntungan per hari</h2>

      <LineChart
        points={points}
        ariaLabel="Grafik keuntungan per hari. Gunakan panah kiri dan kanan untuk melihat rincian tiap hari."
        describe={(i) => describe(days[i])}
        dotClass={(i) =>
          `${days[i].capital === null ? "lc-dot-empty" : ""} ${days[i].net_profit < 0 ? "lc-dot-neg" : ""}`.trim()
        }
        renderTip={(i, pinned) => {
          const a = days[i];
          return (
            <>
              <strong className="lc-tip-date">{formatDateLong(a.date)}</strong>
              <dl>
                <div>
                  <dt>Keuntungan</dt>
                  <dd className={a.net_profit < 0 ? "num-neg" : "num-pos"}>
                    {formatRupiah(a.net_profit)}
                  </dd>
                </div>
                <div>
                  <dt>Uang masuk</dt>
                  <dd>{formatRupiah(a.revenue)}</dd>
                </div>
                <div>
                  <dt>Modal</dt>
                  <dd>
                    {a.capital === null ? "Belum diisi" : formatRupiah(a.capital)}
                  </dd>
                </div>
              </dl>
              {pinned && (
                <button
                  type="button"
                  className="btn btn-sm btn-block"
                  onClick={() => onEditCapital(a)}
                >
                  {a.capital === null ? "Isi modal" : "Ubah modal"}
                </button>
              )}
            </>
          );
        }}
      />

      <p className="chart-legend">
        <span className="legend-dot" aria-hidden="true" /> Modal sudah diisi
        <span className="legend-dot legend-dot-empty" aria-hidden="true" />{" "}
        Modal belum diisi (dihitung Rp0)
      </p>
    </section>
  );
}

import { useEffect, useMemo, useState } from "react";
import { api, ApiError } from "../api/client";
import type { ForecastDay } from "../api/types";
import { formatDayShort, formatRupiah } from "../lib/format";
import { LineChart } from "./LineChart";

type State =
  | { kind: "loading" }
  | { kind: "ready"; days: ForecastDay[] }
  | { kind: "message"; text: string };

const LOAD_ERROR = "Prediksi pemasukan belum bisa dimuat. Coba muat ulang halaman.";
const MESSAGES = {
  INSUFFICIENT_DATA:
    "Riwayat penjualan belum mencukupi untuk membuat prediksi. Prediksi muncul setelah ada minimal 28 hari berjualan.",
  FORECAST_UNAVAILABLE:
    "Layanan prediksi sedang tidak tersedia. Coba lagi nanti.",
  NETWORK: LOAD_ERROR,
  INTERNAL: LOAD_ERROR,
};

/**
 * Prediksi omzet 7 hari dari AI Service (lewat `GET /api/dashboard/forecast`). Hanya tanggal dan
 * nilai prediksi yang digambar; prediksi Rp0 (hari libur) tetap titik yang sah.
 * Model hanya memprediksi omzet (uang masuk), bukan keuntungan: modal hari depan tidak diketahui,
 * jadi di layar disebut "pemasukan" seperti kartu Pemasukan, dengan keterangan belum dikurangi modal.
 * Gagal = pesan, tidak pernah angka cadangan.
 */
export function ForecastChart() {
  const [state, setState] = useState<State>({ kind: "loading" });

  useEffect(() => {
    let alive = true;
    api<{ days: ForecastDay[] }>("GET", "/dashboard/forecast")
      .then((r) => alive && setState({ kind: "ready", days: r.days }))
      .catch((err) => {
        if (!alive) return;
        const text =
          err instanceof ApiError ? err.userMessage(MESSAGES) : LOAD_ERROR;
        setState({ kind: "message", text });
      });
    return () => {
      alive = false;
    };
  }, []);

  const days = state.kind === "ready" ? state.days : [];
  const points = useMemo(
    () => days.map((d) => ({ date: d.date, value: d.predicted_revenue })),
    [days],
  );

  return (
    <section
      className="dash-section forecast"
      aria-labelledby="forecast-title"
      aria-busy={state.kind === "loading"}
    >
      <h2 id="forecast-title">Prediksi Pemasukan 7 Hari ke Depan</h2>
      <p className="section-subtitle">
        Estimasi uang masuk dari penjualan berdasarkan pola transaksi historis.
        Belum dikurangi modal, jadi bukan prediksi keuntungan.
      </p>

      {state.kind === "loading" ? (
        <div className="chart-skeleton" aria-hidden="true" />
      ) : state.kind === "message" ? (
        <p className="chart-message" role="status">
          {state.text}
        </p>
      ) : days.length === 0 ? (
        <p className="chart-message" role="status">
          Belum ada hasil prediksi untuk ditampilkan.
        </p>
      ) : (
        <LineChart
          points={points}
          ariaLabel="Grafik prediksi pemasukan 7 hari ke depan. Gunakan panah kiri dan kanan untuk melihat tiap tanggal."
          describe={(i) =>
            `${formatDayShort(days[i].date)}: prediksi pemasukan ${formatRupiah(days[i].predicted_revenue)}`
          }
          renderTip={(i) => (
            <>
              <strong className="lc-tip-date">
                {formatDayShort(days[i].date)}
              </strong>
              <dl>
                <div>
                  <dt>Prediksi pemasukan</dt>
                  <dd>{formatRupiah(days[i].predicted_revenue)}</dd>
                </div>
              </dl>
            </>
          )}
        />
      )}
    </section>
  );
}

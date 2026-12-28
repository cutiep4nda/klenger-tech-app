import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router';
import { api, ApiError } from '../api/client';
import type { Order, OrdersResponse } from '../api/types';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { EmptyPlate } from '../components/Art';
import { Icon } from '../components/Icon';
import { NoticeBanner, type Notice } from '../components/NoticeBanner';
import { formatDateLong, formatRupiah, formatTime } from '../lib/format';
import { todayWib } from '../lib/clock';
import { CANCEL_REASON_LABEL, PAYMENT_LABEL, summarizeDone } from '../lib/orders';
import { OrderItems } from '../kasir/OrderItems';

type Pending = { order: Order; action: 'reopen' | 'restore' };

/** Riwayat hari ini (UI-KASIR.md 5): Selesai dan Dibatalkan, terbaru di atas, dengan koreksi. */
export function HistoryPage() {
  const [orders, setOrders] = useState<Order[] | null>(null);
  const [loadError, setLoadError] = useState('');
  const [pending, setPending] = useState<Pending | null>(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<Notice | null>(null);
  const dismissNotice = useCallback(() => setNotice(null), []);

  const load = useCallback(async () => {
    try {
      const res = await api<OrdersResponse>('GET', '/orders?date=today&status=done,cancelled');
      setOrders(res.orders);
      setLoadError('');
    } catch (err) {
      setLoadError(err instanceof ApiError ? err.userMessage({ NETWORK: 'Tidak bisa memuat riwayat. Periksa koneksi ke tablet kasir.' }) : String(err));
    }
  }, []);

  // Muat saat dibuka, saat jendela aktif lagi, dan tiap 30 detik: pesanan dari HP lain ikut tampil
  // dan tanggal berganti sendiri setelah pukul 24.00 (UI-KASIR.md 8).
  const [, setTick] = useState(0);
  useEffect(() => {
    void load();
    const refresh = () => {
      if (document.visibilityState !== 'visible') return;
      setTick((t) => t + 1);
      void load();
    };
    const timer = setInterval(refresh, 30_000);
    document.addEventListener('visibilitychange', refresh);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, [load]);

  async function confirm() {
    if (!pending) return;
    const { order, action } = pending;
    setBusy(true);
    try {
      await api<Order>('POST', `/orders/${order.id}/${action}`);
      setNotice({
        key: Date.now(),
        tone: 'success',
        text:
          action === 'reopen'
            ? `Pesanan #${order.queue_number} dibuka kembali dan masuk Siap diambil.`
            : `Pesanan #${order.queue_number} dipulihkan dan masuk Sedang dimasak.`,
      });
    } catch (err) {
      setNotice({ key: Date.now(), tone: 'error', text: err instanceof ApiError ? err.userMessage() : String(err) });
    } finally {
      setBusy(false);
      setPending(null);
      void load();
    }
  }

  const summary = summarizeDone(orders ?? []);

  return (
    <div className="page">
      <Link to="/kasir" className="btn btn-link back-link">
        <Icon name="back" />
        Kembali ke antrean
      </Link>
      <header className="page-head">
        <div>
          <h1>Riwayat hari ini</h1>
          <p className="page-subtitle">{formatDateLong(todayWib())}</p>
        </div>
      </header>

      {notice && <NoticeBanner notice={notice} onDismiss={dismissNotice} />}
      {loadError && (
        <div className="notice notice-error" role="alert">
          <span className="notice-text">{loadError}</span>
          <button type="button" className="btn" onClick={() => void load()}>
            Coba lagi
          </button>
        </div>
      )}

      <section className="history-summary" aria-label="Ringkasan hari ini">
        <div className="history-stat">
          <span className="history-stat-label">Jumlah pesanan selesai</span>
          <span className="history-stat-value">{summary.count}</span>
        </div>
        <div className="history-stat">
          <span className="history-stat-label">Total uang masuk</span>
          <span className="history-stat-value">{formatRupiah(summary.total)}</span>
        </div>
        <div className="history-stat">
          <span className="history-stat-label">Tunai (Cash)</span>
          <span className="history-stat-value">{formatRupiah(summary.cash)}</span>
        </div>
        <div className="history-stat">
          <span className="history-stat-label">QRIS</span>
          <span className="history-stat-value">{formatRupiah(summary.qris)}</span>
        </div>
      </section>

      {orders === null && !loadError && <p>Memuat…</p>}
      {orders?.length === 0 && (
        <div className="empty-state">
          <EmptyPlate />
          <p>Belum ada pesanan selesai atau dibatalkan hari ini.</p>
        </div>
      )}
      {orders && orders.length > 0 && (
        <ul className="history-list">
          {orders.map((o) => (
            <li key={o.id} className={`history-row history-row-${o.status}`}>
              <div className="history-row-head">
                <span className="order-number">#{o.queue_number}</span>
                <span className="order-time">{formatTime(o.created_at)}</span>
                <span className="history-row-total">{formatRupiah(o.total)}</span>
              </div>
              <OrderItems items={o.items} />
              {o.status === 'done' ? (
                <p className="history-status history-status-done">
                  <Icon name="check" />
                  Dibayar {PAYMENT_LABEL[o.payment_method!]}
                </p>
              ) : (
                <p className="history-status history-status-cancelled">
                  <Icon name="alert" />
                  Dibatalkan: {CANCEL_REASON_LABEL[o.cancel_reason!]}
                  {o.cancel_note ? ` (${o.cancel_note})` : ''}
                </p>
              )}
              <button
                type="button"
                className="btn"
                onClick={() => setPending({ order: o, action: o.status === 'done' ? 'reopen' : 'restore' })}
              >
                {o.status === 'done' ? 'Buka kembali' : 'Pulihkan'}
              </button>
            </li>
          ))}
        </ul>
      )}

      <ConfirmDialog
        open={pending !== null}
        title={
          pending?.action === 'reopen'
            ? `Buka kembali pesanan #${pending.order.queue_number}?`
            : `Pulihkan pesanan #${pending?.order.queue_number}?`
        }
        confirmLabel={pending?.action === 'reopen' ? 'Ya, buka kembali' : 'Ya, pulihkan'}
        busy={busy}
        onConfirm={() => void confirm()}
        onCancel={() => setPending(null)}
      >
        <p>
          {pending?.action === 'reopen'
            ? 'Pembayaran pesanan ini dihapus dan pesanan kembali ke Siap diambil.'
            : 'Pesanan ini kembali ke Sedang dimasak.'}
        </p>
      </ConfirmDialog>
    </div>
  );
}

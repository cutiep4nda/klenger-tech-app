import type { Order } from '../api/types';
import { Icon } from '../components/Icon';
import { formatRupiah, formatTime, formatWaiting, minutesSince } from '../lib/format';
import { waitLevel } from '../lib/orders';
import { OrderItems } from './OrderItems';

interface Props {
  order: Order;
  nowMs: number;
  busy: boolean;
  onReady: () => void;
  onPay: () => void;
  onBackToCooking: () => void;
  onEdit: () => void;
  onEditNote: () => void;
  onCancel: () => void;
}

/** Kartu pesanan di antrean (UI-KASIR.md 3.2–3.3). */
export function OrderCard({ order, nowMs, busy, onReady, onPay, onBackToCooking, onEdit, onEditNote, onCancel }: Props) {
  const minutes = minutesSince(order.created_at, nowMs);
  const level = waitLevel(order.status, minutes);
  const cooking = order.status === 'cooking';

  return (
    <article className={`order-card order-card-${order.status}`} aria-label={`Pesanan #${order.queue_number}`} aria-busy={busy}>
      <header className="order-card-head">
        <span className="order-number">#{order.queue_number}</span>
        <span className="order-meta">
          <span className="order-time">
            <Icon name="clock" size={18} />
            {formatTime(order.created_at)}
          </span>
          <span className={`order-wait order-wait-${level}`}>
            {level !== 'normal' && <Icon name="alert" size={18} />}
            {formatWaiting(minutes)}
          </span>
        </span>
      </header>

      <OrderItems items={order.items} />

      {order.note && (
        <p className="order-note">
          <Icon name="note" size={20} />
          <span>
            <strong>Catatan:</strong> {order.note}
          </span>
        </p>
      )}

      <p className="order-total">
        <span className="order-total-label">Total</span>
        <span className="order-total-value">{formatRupiah(order.total)}</span>
      </p>

      <div className="order-actions">
        {cooking ? (
          <button type="button" className="btn btn-primary btn-huge btn-block" onClick={onReady} disabled={busy}>
            <Icon name="check" />
            Siap diambil
          </button>
        ) : (
          <button type="button" className="btn btn-primary btn-huge btn-block" onClick={onPay} disabled={busy}>
            Selesai &amp; bayar
          </button>
        )}
        <div className="btn-row order-secondary">
          {cooking ? (
            <button type="button" className="btn" onClick={onEdit} disabled={busy}>
              Ubah
            </button>
          ) : (
            <>
              <button type="button" className="btn" onClick={onBackToCooking} disabled={busy}>
                Kembali ke dimasak
              </button>
              <button type="button" className="btn" onClick={onEditNote} disabled={busy}>
                Ubah catatan
              </button>
            </>
          )}
          <button type="button" className="btn btn-outline-danger" onClick={onCancel} disabled={busy}>
            Batalkan
          </button>
        </div>
      </div>
    </article>
  );
}

import type { Order, PaymentMethod } from '../api/types';
import { Modal } from '../components/Modal';
import { formatRupiah } from '../lib/format';
import { OrderItems } from './OrderItems';

interface Props {
  order: Order;
  onPay: (method: PaymentMethod) => void;
  onClose: () => void;
}

/** Kotak "Selesai & Bayar" (UI-KASIR.md 3.4). Tidak ada pilihan bawaan; fokus awal di "Kembali". */
export function PayDialog({ order, onPay, onClose }: Props) {
  return (
    <Modal title={`Pesanan #${order.queue_number} — ${formatRupiah(order.total)}`} onClose={onClose}>
      <OrderItems items={order.items} />
      <p className="dialog-question">Pembayaran diterima dengan:</p>
      <div className="pay-options">
        <button type="button" className="btn btn-primary btn-huge" onClick={() => onPay('cash')}>
          Tunai (Cash)
        </button>
        <button type="button" className="btn btn-primary btn-huge" onClick={() => onPay('qris')}>
          QRIS
        </button>
      </div>
      <div className="btn-row">
        <button type="button" className="btn" onClick={onClose} data-autofocus>
          Kembali
        </button>
      </div>
    </Modal>
  );
}

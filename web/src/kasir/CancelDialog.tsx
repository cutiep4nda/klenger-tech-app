import { useState } from 'react';
import type { CancelReason, Order } from '../api/types';
import { Modal } from '../components/Modal';
import { CANCEL_REASON_LABEL } from '../lib/orders';

const REASONS = Object.keys(CANCEL_REASON_LABEL) as CancelReason[];
const NOTE_MAX = 200;

interface Props {
  order: Order;
  onConfirm: (reason: CancelReason, note: string | null) => void;
  onClose: () => void;
}

/** Dialog pembatalan (UI-KASIR.md 3.5). Alasan wajib; "Lainnya" wajib keterangan; fokus awal "Kembali". */
export function CancelDialog({ order, onConfirm, onClose }: Props) {
  const [reason, setReason] = useState<CancelReason | null>(null);
  const [note, setNote] = useState('');
  const noteOk = reason !== 'other' || note.trim().length > 0;
  const valid = reason !== null && noteOk && [...note].length <= NOTE_MAX;

  return (
    <Modal title={`Batalkan pesanan #${order.queue_number}?`} onClose={onClose}>
      <fieldset className="choice-group">
        <legend className="dialog-question">Pilih alasannya:</legend>
        {REASONS.map((r) => (
          <label key={r} className={`choice ${reason === r ? 'choice-selected' : ''}`}>
            <input type="radio" name="cancel-reason" value={r} checked={reason === r} onChange={() => setReason(r)} />
            {CANCEL_REASON_LABEL[r]}
          </label>
        ))}
      </fieldset>

      {reason === 'other' && (
        <div className="field">
          <label htmlFor="cancel-note" className="field-label">
            Keterangan (wajib)
          </label>
          <input
            id="cancel-note"
            className="field-input"
            value={note}
            maxLength={NOTE_MAX}
            onChange={(e) => setNote(e.target.value)}
            autoFocus
          />
        </div>
      )}

      <div className="btn-row">
        <button type="button" className="btn" onClick={onClose} data-autofocus>
          Kembali
        </button>
        <button
          type="button"
          className="btn btn-danger"
          disabled={!valid}
          onClick={() => reason && onConfirm(reason, reason === 'other' ? note.trim() : null)}
        >
          YA, BATALKAN
        </button>
      </div>
    </Modal>
  );
}

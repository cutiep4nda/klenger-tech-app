import { useState } from 'react';
import type { Order } from '../api/types';
import { Modal } from '../components/Modal';

const NOTE_MAX = 200;

interface Props {
  order: Order;
  onSave: (note: string) => void;
  onClose: () => void;
}

/** "Ubah catatan" untuk pesanan Siap diambil (UI-KASIR.md 3.3): satu kolom teks. */
export function NoteDialog({ order, onSave, onClose }: Props) {
  const [note, setNote] = useState(order.note ?? '');
  const tooLong = [...note].length > NOTE_MAX;

  return (
    <Modal title={`Catatan pesanan #${order.queue_number}`} onClose={onClose}>
      <div className="field">
        <label htmlFor="edit-note" className="field-label">
          Catatan (boleh dikosongkan)
        </label>
        <textarea
          id="edit-note"
          className="field-input"
          rows={3}
          value={note}
          maxLength={NOTE_MAX}
          placeholder="mis. sambal dipisah"
          onChange={(e) => setNote(e.target.value)}
          data-autofocus
        />
      </div>
      <div className="btn-row">
        <button type="button" className="btn" onClick={onClose}>
          Batal
        </button>
        <button type="button" className="btn btn-primary" disabled={tooLong} onClick={() => onSave(note.trim())}>
          Simpan catatan
        </button>
      </div>
    </Modal>
  );
}

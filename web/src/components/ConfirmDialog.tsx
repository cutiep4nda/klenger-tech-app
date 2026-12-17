import type { ReactNode } from 'react';
import { Modal } from './Modal';

interface Props {
  open: boolean;
  title: string;
  children?: ReactNode;
  confirmLabel: string;
  cancelLabel?: string;
  danger?: boolean;
  busy?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

/** Dialog konfirmasi untuk tindakan merusak (README bagian 5 prinsip 4). Tombol batal jadi fokus awal. */
export function ConfirmDialog({ open, title, children, confirmLabel, cancelLabel = 'Batal', danger, busy, onConfirm, onCancel }: Props) {
  if (!open) return null;
  return (
    <Modal title={title} onClose={onCancel} busy={busy}>
      {children}
      <div className="btn-row">
        <button type="button" className="btn" onClick={onCancel} disabled={busy} data-autofocus>
          {cancelLabel}
        </button>
        <button type="button" className={`btn ${danger ? 'btn-danger' : 'btn-primary'}`} onClick={onConfirm} disabled={busy}>
          {confirmLabel}
        </button>
      </div>
    </Modal>
  );
}

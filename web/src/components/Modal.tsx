import { useEffect, useId, useRef, type ReactNode } from 'react';

interface Props {
  title: string;
  children: ReactNode;
  /** Dipanggil saat Esc ditekan. Tidak dipanggil selama `busy`. */
  onClose: () => void;
  busy?: boolean;
}

/**
 * Dialog modal dengan <dialog> bawaan browser: fokus terkunci di dalam, Esc = tutup.
 * Dirender hanya saat dibuka, jadi isi (mis. pilihan formulir) selalu mulai dari awal.
 * Fokus awal: elemen bertanda `data-autofocus`, bila ada (README 5: tombol aman jadi fokus bawaan).
 * Di HP tampil layar penuh (base.css).
 */
export function Modal({ title, children, onClose, busy }: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    dialog.showModal();
    dialog.querySelector<HTMLElement>('[data-autofocus]')?.focus();
    return () => dialog.close();
  }, []);

  return (
    <dialog
      ref={ref}
      className="dialog"
      aria-labelledby={titleId}
      onCancel={(e) => {
        e.preventDefault();
        if (!busy) onClose();
      }}
    >
      <h2 id={titleId}>{title}</h2>
      {children}
    </dialog>
  );
}

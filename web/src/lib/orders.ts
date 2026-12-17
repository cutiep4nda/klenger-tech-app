import type { CancelReason, OrderStatus, PaymentMethod } from '../api/types';

// Istilah UI baku (UI-KASIR.md bagian 6; README bagian 11).
export const STATUS_LABEL: Record<OrderStatus, string> = {
  cooking: 'Sedang dimasak',
  ready: 'Siap diambil',
  done: 'Selesai',
  cancelled: 'Dibatalkan',
};

export const PAYMENT_LABEL: Record<PaymentMethod, string> = {
  cash: 'Tunai (Cash)',
  qris: 'QRIS',
};

export const CANCEL_REASON_LABEL: Record<CancelReason, string> = {
  not_picked_up: 'Tidak diambil',
  customer_cancelled: 'Konsumen batal',
  input_mistake: 'Salah input',
  other: 'Lainnya',
};

/**
 * Label kategori kecil di atas nama menu. Paket Hemat dan Paket Jumbo memakai nama menu yang sama
 * (SCHEMA.md 6.2), jadi labelnya selalu tampil untuk keduanya (UI-KASIR.md 3.2). Lauk tidak perlu.
 */
export function categoryTag(category: string): string | null {
  if (category === 'Paket Hemat') return 'Hemat';
  if (category === 'Paket Jumbo') return 'Jumbo';
  return null;
}

/** Tingkat peringatan lama menunggu, hanya untuk "Sedang dimasak" (UI-KASIR.md 3.2). */
export function waitLevel(status: OrderStatus, minutes: number): 'normal' | 'warn' | 'late' {
  if (status !== 'cooking') return 'normal';
  if (minutes > 30) return 'late';
  if (minutes > 15) return 'warn';
  return 'normal';
}

/** Ringkasan riwayat hari ini (UI-KASIR.md 5): hanya pesanan Selesai yang dihitung. */
export function summarizeDone(orders: { status: OrderStatus; total: number; payment_method: PaymentMethod | null }[]) {
  const done = orders.filter((o) => o.status === 'done');
  const sum = (m: PaymentMethod) => done.filter((o) => o.payment_method === m).reduce((s, o) => s + o.total, 0);
  const cash = sum('cash');
  const qris = sum('qris');
  return { count: done.length, cash, qris, total: cash + qris };
}

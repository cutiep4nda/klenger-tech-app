import { describe, expect, it } from 'vitest';
import { summarizeDone } from '../src/lib/orders';

describe('summarizeDone (UI-KASIR.md 5)', () => {
  it('hanya Selesai dihitung; dipisah Tunai (Cash) dan QRIS', () => {
    const s = summarizeDone([
      { status: 'done', total: 13000, payment_method: 'cash' },
      { status: 'done', total: 29000, payment_method: 'qris' },
      { status: 'done', total: 15000, payment_method: 'cash' },
      { status: 'cancelled', total: 18000, payment_method: null },
    ]);
    expect(s).toEqual({ count: 3, cash: 28000, qris: 29000, total: 57000 });
  });
  it('kosong → semua 0', () => {
    expect(summarizeDone([])).toEqual({ count: 0, cash: 0, qris: 0, total: 0 });
  });
});

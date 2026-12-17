import { describe, expect, it } from 'vitest';
import { addOne, cartTotal, itemCount, QTY_MAX, removeLine, removeOne, type CartLine } from '../src/lib/cart';
import { newRequestId } from '../src/lib/draft';

describe('keranjang (UI-KASIR.md 4.2–4.3)', () => {
  it('ketukan cepat berulang: setiap ketukan menambah tepat 1', () => {
    let cart: CartLine[] = [];
    for (let i = 0; i < 7; i++) cart = addOne(cart, 'M005');
    expect(cart).toEqual([{ menu_id: 'M005', qty: 7 }]);
  });
  it('menu baru ditaruh paling bawah; urutan tetap', () => {
    const cart = addOne(addOne(addOne([], 'M005'), 'M013'), 'M005');
    expect(cart.map((l) => l.menu_id)).toEqual(['M005', 'M013']);
  });
  it('tidak melewati 99', () => {
    let cart: CartLine[] = [{ menu_id: 'M001', qty: QTY_MAX }];
    cart = addOne(cart, 'M001');
    expect(cart[0].qty).toBe(99);
  });
  it('kurangi sampai 0 menghapus baris; Hapus menghapus langsung', () => {
    let cart: CartLine[] = [{ menu_id: 'M001', qty: 2 }, { menu_id: 'M002', qty: 1 }];
    cart = removeOne(removeOne(cart, 'M001'), 'M001');
    expect(cart).toEqual([{ menu_id: 'M002', qty: 1 }]);
    expect(removeLine(cart, 'M002')).toEqual([]);
  });
  it('total dan jumlah item', () => {
    const cart = [{ menu_id: 'M005', qty: 2 }, { menu_id: 'M013', qty: 1 }];
    const price: Record<string, number> = { M005: 13000, M013: 3000 };
    expect(cartTotal(cart, (id) => price[id])).toBe(29000);
    expect(itemCount(cart)).toBe(3);
  });
});

describe('newRequestId (API.md 5)', () => {
  it('UUID versi 4 yang sah dan unik', () => {
    const a = newRequestId();
    expect(a).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
    expect(newRequestId()).not.toBe(a);
  });
});

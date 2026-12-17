// Logika keranjang (UI-KASIR.md 4.2–4.3). Fungsi murni: mudah diuji, aman untuk ketukan cepat
// karena selalu dipakai lewat setState(fungsi).

export interface CartLine {
  menu_id: string;
  qty: number;
}

export const QTY_MAX = 99;

/** Tambah 1 (ketukan kartu menu atau tombol +). Baris baru ditaruh paling bawah. Tidak melewati 99. */
export function addOne(cart: CartLine[], menuId: string): CartLine[] {
  const line = cart.find((l) => l.menu_id === menuId);
  if (!line) return [...cart, { menu_id: menuId, qty: 1 }];
  if (line.qty >= QTY_MAX) return cart;
  return cart.map((l) => (l.menu_id === menuId ? { ...l, qty: l.qty + 1 } : l));
}

/** Kurangi 1; sampai 0 menghapus baris tanpa konfirmasi. */
export function removeOne(cart: CartLine[], menuId: string): CartLine[] {
  return cart.flatMap((l) => (l.menu_id !== menuId ? [l] : l.qty > 1 ? [{ ...l, qty: l.qty - 1 }] : []));
}

export function removeLine(cart: CartLine[], menuId: string): CartLine[] {
  return cart.filter((l) => l.menu_id !== menuId);
}

export function cartTotal(cart: CartLine[], priceOf: (menuId: string) => number): number {
  return cart.reduce((sum, l) => sum + l.qty * priceOf(l.menu_id), 0);
}

export function itemCount(cart: CartLine[]): number {
  return cart.reduce((sum, l) => sum + l.qty, 0);
}

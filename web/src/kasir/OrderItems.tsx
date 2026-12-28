import type { OrderItem } from '../api/types';
import { menuLabel } from '../lib/menu';

/** Daftar item: jumlah, nama pendek, lalu isi paket di baris kedua (UI-KASIR.md 3.2). */
export function OrderItems({ items }: { items: OrderItem[] }) {
  return (
    <ul className="order-items">
      {items.map((item) => {
        const label = menuLabel(item.category, item.menu_name);
        return (
          <li key={item.menu_id}>
            <strong className="order-item-qty">{item.qty}×</strong>
            <span className="order-item-name">
              {label.tag && <span className="order-item-tag">{label.tag}</span>}
              {label.name}
              {label.contents && <span className="order-item-contents">{label.contents}</span>}
            </span>
          </li>
        );
      })}
    </ul>
  );
}

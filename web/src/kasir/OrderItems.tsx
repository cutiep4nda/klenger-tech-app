import type { OrderItem } from '../api/types';
import { categoryTag } from '../lib/orders';

/** Daftar item: "2× Ayam + Nasi + …" dengan label kategori kecil untuk paket (UI-KASIR.md 3.2). */
export function OrderItems({ items }: { items: OrderItem[] }) {
  return (
    <ul className="order-items">
      {items.map((item) => {
        const tag = categoryTag(item.category);
        return (
          <li key={item.menu_id}>
            {tag && <span className="order-item-tag">{tag}</span>}
            <span className="order-item-name">
              <strong>{item.qty}×</strong> {item.menu_name}
            </span>
          </li>
        );
      })}
    </ul>
  );
}

import type { OrderItem } from '../api/types';
import { categoryTag } from '../lib/orders';

/** Daftar item: jumlah, label Hemat/Jumbo, nama menu (UI-KASIR.md 3.2). */
export function OrderItems({ items }: { items: OrderItem[] }) {
  return (
    <ul className="order-items">
      {items.map((item) => {
        const tag = categoryTag(item.category);
        return (
          <li key={item.menu_id}>
            <strong className="order-item-qty">{item.qty}×</strong>
            <span className="order-item-name">
              {tag && <span className="order-item-tag">{tag}</span>}
              {item.menu_name}
            </span>
          </li>
        );
      })}
    </ul>
  );
}

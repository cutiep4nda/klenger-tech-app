// Bentuk data dari API.md. Ditambah seiring fase.

export interface User {
  id: number;
  username: string;
  display_name: string;
}

export interface MeResponse {
  user: User;
  server_time: string;
  today: string;
}

export interface HealthResponse {
  status: 'ok';
  server_time: string;
  today: string;
  app_name: string;
  support_contact: string;
}

export interface LoginResponse {
  user: User;
}

export type OrderStatus = 'cooking' | 'ready' | 'done' | 'cancelled';
export type PaymentMethod = 'cash' | 'qris';
export type CancelReason = 'not_picked_up' | 'customer_cancelled' | 'input_mistake' | 'other';

export interface OrderItem {
  menu_id: string;
  menu_name: string;
  category: string;
  qty: number;
  unit_price: number;
  line_total: number;
}

export interface Order {
  id: number;
  order_code: string;
  business_date: string;
  queue_number: number;
  status: OrderStatus;
  payment_method: PaymentMethod | null;
  note: string | null;
  total: number;
  cancel_reason: CancelReason | null;
  cancel_note: string | null;
  created_at: string;
  ready_at: string | null;
  completed_at: string | null;
  cancelled_at: string | null;
  items: OrderItem[];
}

export interface OrdersResponse {
  orders: Order[];
}

export interface MenuItem {
  id: string;
  name: string;
  price: number;
}

export interface MenuCategory {
  id: number;
  name: string;
  menus: MenuItem[];
}

export interface MenusResponse {
  categories: MenuCategory[];
}

export interface DashboardSummary {
  from: string;
  to: string;
  revenue: number;
  transactions: number;
  average_order: number;
  profit: number;
  margin_percent: number;
  not_picked_up: { count: number; value: number };
  cancelled_other: { count: number };
  items_sold: number;
  /** Jumlah modal yang diisi pemilik pada rentang. */
  capital: number;
  /** Jumlah tanggal yang modalnya sudah diisi (0 = belum ada isian). */
  capital_days: number;
  /** Uang masuk − modal. */
  net_profit: number;
}

export interface DailyEntry {
  date: string;
  revenue: number;
  transactions: number;
  profit: number;
  /** null = modal hari itu belum diisi. */
  capital: number | null;
  net_profit: number;
}

export interface TopMenu {
  menu_id: string;
  name: string;
  category: string;
  qty: number;
  revenue: number;
  profit: number;
}

/** `GET /api/dashboard/forecast` (API.md 6): prediksi omzet AI Service per tanggal. */
export interface ForecastDay {
  date: string;
  predicted_revenue: number;
}

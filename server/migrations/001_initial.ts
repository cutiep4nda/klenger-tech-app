import type { Knex } from 'knex';

// Semua tabel ditulis dengan SQL mentah (SCHEMA.md bagian 2.4): schema builder Knex membuat ulang tabel
// SQLite saat ALTER dan CHECK tingkat tabel bisa hilang. STRICT membuat SQLite menolak tipe yang salah
// (mis. uang berupa pecahan atau teks), sesuai aturan "uang selalu bilangan bulat Rupiah".

export async function up(knex: Knex): Promise<void> {
  await knex.raw(`
    CREATE TABLE users (
      id            INTEGER PRIMARY KEY AUTOINCREMENT,
      username      TEXT NOT NULL UNIQUE,
      display_name  TEXT NOT NULL,
      password_hash TEXT NOT NULL,
      created_at    TEXT NOT NULL
    ) STRICT`);

  await knex.raw(`
    CREATE TABLE categories (
      id         INTEGER PRIMARY KEY,
      name       TEXT NOT NULL UNIQUE,
      sort_order INTEGER NOT NULL
    ) STRICT`);

  await knex.raw(`
    CREATE TABLE menus (
      id          TEXT PRIMARY KEY NOT NULL CHECK (id GLOB 'M[0-9][0-9][0-9]'),
      category_id INTEGER NOT NULL REFERENCES categories(id),
      name        TEXT NOT NULL,
      price       INTEGER NOT NULL CHECK (price > 0),
      hpp         INTEGER NOT NULL CHECK (hpp >= 0),
      is_active   INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0, 1)),
      sort_order  INTEGER NOT NULL
    ) STRICT`);

  await knex.raw(`
    CREATE TABLE orders (
      id                INTEGER PRIMARY KEY AUTOINCREMENT,
      order_code        TEXT NOT NULL UNIQUE,
      client_request_id TEXT NOT NULL UNIQUE,
      business_date     TEXT NOT NULL,
      queue_number      INTEGER NOT NULL,
      status            TEXT NOT NULL,
      payment_method    TEXT,
      note              TEXT,
      total             INTEGER NOT NULL,
      total_hpp         INTEGER NOT NULL,
      cancel_reason     TEXT,
      cancel_note       TEXT,
      created_at        TEXT NOT NULL,
      ready_at          TEXT,
      completed_at      TEXT,
      cancelled_at      TEXT,
      updated_at        TEXT NOT NULL,
      created_by        INTEGER NOT NULL REFERENCES users(id),
      UNIQUE (business_date, queue_number),
      CHECK (status IN ('cooking', 'ready', 'done', 'cancelled')),
      CHECK (payment_method IS NULL OR payment_method IN ('cash', 'qris')),
      CHECK ((status = 'done') = (payment_method IS NOT NULL)),
      CHECK ((status = 'cancelled') = (cancel_reason IS NOT NULL)),
      CHECK (cancel_reason IS NULL OR cancel_reason IN ('not_picked_up', 'customer_cancelled', 'input_mistake', 'other')),
      CHECK (total >= 0 AND total_hpp >= 0),
      -- coalesce wajib: tanpa itu, cancel_note NULL membuat ekspresi bernilai NULL dan SQLite meloloskannya.
      CHECK (cancel_reason IS NOT 'other' OR coalesce(length(trim(cancel_note)), 0) > 0),
      CHECK ((status = 'done') = (completed_at IS NOT NULL)),
      CHECK ((status = 'cancelled') = (cancelled_at IS NOT NULL)),
      CHECK (note IS NULL OR length(note) <= 200),
      CHECK (length(business_date) = 10)
    ) STRICT`);
  await knex.raw('CREATE INDEX orders_business_date_status ON orders (business_date, status)');
  await knex.raw('CREATE INDEX orders_status_created_at ON orders (status, created_at)');
  await knex.raw('CREATE INDEX orders_completed_at ON orders (completed_at)');

  await knex.raw(`
    CREATE TABLE order_items (
      id         INTEGER PRIMARY KEY AUTOINCREMENT,
      order_id   INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
      menu_id    TEXT NOT NULL REFERENCES menus(id),
      menu_name  TEXT NOT NULL,
      qty        INTEGER NOT NULL CHECK (qty BETWEEN 1 AND 99),
      unit_price INTEGER NOT NULL,
      unit_hpp   INTEGER NOT NULL,
      line_total INTEGER NOT NULL,
      line_hpp   INTEGER NOT NULL,
      UNIQUE (order_id, menu_id),
      CHECK (line_total = qty * unit_price AND line_hpp = qty * unit_hpp)
    ) STRICT`);

  await knex.raw(`
    CREATE TABLE settings (
      key   TEXT PRIMARY KEY NOT NULL,
      value TEXT NOT NULL
    ) STRICT`);

  await knex.raw(`
    CREATE TABLE sessions (
      id         TEXT PRIMARY KEY NOT NULL,
      user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      created_at TEXT NOT NULL,
      expires_at TEXT NOT NULL
    ) STRICT`);
  await knex.raw('CREATE INDEX sessions_expires_at ON sessions (expires_at)');
}

export async function down(knex: Knex): Promise<void> {
  for (const table of ['sessions', 'settings', 'order_items', 'orders', 'menus', 'categories', 'users']) {
    await knex.raw(`DROP TABLE IF EXISTS ${table}`);
  }
}

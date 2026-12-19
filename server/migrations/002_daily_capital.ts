import type { Knex } from 'knex';

// Modal (uang keluar) harian yang diisi pemilik: satu angka per tanggal bisnis WIB, bisa diubah.
// Keuntungan dashboard = uang masuk − modal ini (docs/DECISIONS.md, revisi dashboard 2026-12-18).
// Tanpa baris = modal belum diisi (berbeda dari Rp0).

export async function up(knex: Knex): Promise<void> {
  await knex.raw(`
    CREATE TABLE daily_capital (
      business_date TEXT PRIMARY KEY NOT NULL
                    CHECK (business_date GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]'),
      amount        INTEGER NOT NULL CHECK (amount >= 0 AND amount <= 1000000000),
      updated_at    TEXT NOT NULL
    ) STRICT`);
}

export async function down(knex: Knex): Promise<void> {
  await knex.raw('DROP TABLE IF EXISTS daily_capital');
}

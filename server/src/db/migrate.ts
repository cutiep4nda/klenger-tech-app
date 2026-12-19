import type { Knex } from 'knex';
import * as m001 from '../../migrations/001_initial.js';
import * as m002 from '../../migrations/002_daily_capital.js';

// Daftar migrasi ditulis eksplisit (bukan dipindai dari folder) agar berjalan sama
// lewat tsx (.ts) maupun dari hasil build (.js). Migrasi baru: tambahkan di sini, urut nama.
const migrations: Record<string, Knex.Migration> = {
  '001_initial': m001,
  '002_daily_capital': m002,
};

const migrationSource: Knex.MigrationSource<string> = {
  getMigrations: async () => Object.keys(migrations).sort(),
  getMigrationName: (name) => name,
  getMigration: async (name) => migrations[name],
};

/** Menjalankan semua migrasi yang belum dijalankan. Mengembalikan nama migrasi yang baru dijalankan. */
export async function migrateLatest(db: Knex): Promise<string[]> {
  const [, applied] = await db.migrate.latest({ migrationSource });
  return applied;
}

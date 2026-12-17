import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { Knex } from 'knex';
import { openDb } from '../src/db/connection.js';
import { migrateLatest } from '../src/db/migrate.js';
import { seedMenu } from '../seeds/menu.js';

/** Database berkas baru di folder sementara (berkas, bukan :memory:, agar WAL ikut teruji). */
export async function freshDb(): Promise<{ db: Knex; cleanup: () => Promise<void> }> {
  const dir = mkdtempSync(join(tmpdir(), 'kasir-test-'));
  const db = openDb(join(dir, 'test.sqlite'));
  await migrateLatest(db);
  await seedMenu(db);
  return {
    db,
    cleanup: async () => {
      await db.destroy();
      rmSync(dir, { recursive: true, force: true });
    },
  };
}

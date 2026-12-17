// npm run migrate — membuat/memperbarui struktur database aplikasi (DB_FILE).
import { config } from '../src/config.js';
import { openDb } from '../src/db/connection.js';
import { migrateLatest } from '../src/db/migrate.js';

const db = openDb(config.dbFile);
try {
  const applied = await migrateLatest(db);
  console.log(`Database: ${config.dbFile}`);
  console.log(applied.length ? `Migrasi dijalankan: ${applied.join(', ')}` : 'Struktur database sudah terbaru.');
} finally {
  await db.destroy();
}

// npm run seed — mengisi kategori dan 14 menu (SCHEMA.md bagian 6). Aman dijalankan ulang.
import { config } from '../src/config.js';
import { openDb } from '../src/db/connection.js';
import { migrateLatest } from '../src/db/migrate.js';
import { seedMenu } from '../seeds/menu.js';

const db = openDb(config.dbFile);
try {
  await migrateLatest(db);
  await seedMenu(db);
  const [{ n }] = await db('menus').count({ n: '*' });
  console.log(`Database: ${config.dbFile}`);
  console.log(`Menu tersedia: ${n}`);
} finally {
  await db.destroy();
}

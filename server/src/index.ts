import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { now } from './clock.js';
import { config } from './config.js';
import { createApp } from './app.js';
import { openDb } from './db/connection.js';
import { migrateLatest } from './db/migrate.js';
import { deleteExpiredSessions } from './db/sessions.js';

const db = openDb(config.dbFile);
// Migrasi idempoten; dijalankan saat start agar server tidak pernah berjalan di atas struktur lama.
await migrateLatest(db);
// SCHEMA.md 2.7: sesi kedaluwarsa dihapus saat server dinyalakan.
await deleteExpiredSessions(db, now().toISOString());

// Express 5 memanggil callback ini juga saat gagal (mis. port sudah dipakai), dengan argumen error.
createApp({ db, webDist: config.webDist, backupDir: config.backupDir, appName: config.appName, supportContact: config.supportContact, trustProxy: config.trustProxy }).listen(config.port, config.host, async (err?: Error) => {
  if (err) {
    const inUse = (err as NodeJS.ErrnoException).code === 'EADDRINUSE';
    console.error(
      inUse
        ? `Gagal: port ${config.port} sudah dipakai program lain (mungkin server ini sudah berjalan).`
        : `Gagal menyalakan server: ${err.message}`,
    );
    await db.destroy();
    process.exit(1);
  }
  console.log(`Server berjalan di http://${config.host}:${config.port} (database: ${config.dbFile})`);
  if (!existsSync(join(config.webDist, 'index.html'))) {
    console.log(`Tampilan belum di-build (${config.webDist} tidak ada). Jalankan "npm run build" dari folder akar.`);
  }
});

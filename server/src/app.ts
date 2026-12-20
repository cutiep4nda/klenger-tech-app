import { tmpdir } from 'node:os';
import express from 'express';
import type { Knex } from 'knex';
import { now, todayWib } from './clock.js';
import { errorHandler, notFoundApi } from './errors.js';
import { requireAuth } from './middleware/auth.js';
import { authRouter } from './routes/auth.js';
import { backupRouter } from './routes/backup.js';
import { dashboardRouter } from './routes/dashboard.js';
import { menusRouter } from './routes/menus.js';
import { ordersRouter } from './routes/orders.js';
import { webRouter } from './web.js';

export interface AppOptions {
  db: Knex;
  webDist?: string;
  /** Folder berkas backup sementara (BACKUP_DIR). */
  backupDir?: string;
  appName?: string;
  supportContact?: string;
  trustProxy?: number;
}

export function createApp({ db, webDist, backupDir = tmpdir(), appName = 'Ayam Klenger', supportContact = '', trustProxy = 0 }: AppOptions) {
  const app = express();
  if (trustProxy > 0) app.set('trust proxy', trustProxy);
  app.use(express.json({ limit: '100kb' }));

  // Tanpa login (API.md bagian 1).
  app.get('/api/health', (_req, res) => {
    res.json({
      status: 'ok',
      server_time: now().toISOString(),
      today: todayWib(),
      // Untuk layar login, yang dibuka sebelum ada sesi (UI-LOGIN.md 3–4).
      app_name: appName,
      support_contact: supportContact,
    });
  });
  app.use('/api/auth', authRouter(db));

  // Semua endpoint /api lain wajib login. Rute fase berikutnya dipasang di bawah baris ini.
  app.use('/api', requireAuth(db));
  app.use('/api/menus', menusRouter(db));
  app.use('/api/orders', ordersRouter(db));
  app.use('/api/dashboard', dashboardRouter(db));
  app.use('/api/backup', backupRouter(db, backupDir));

  app.use('/api', notFoundApi);

  // Tampilan (hasil build web/). Dipasang setelah /api agar tidak pernah menutupi API.
  const web = webDist ? webRouter(webDist) : null;
  if (web) app.use(web);

  app.use(errorHandler);
  return app;
}

import { rmSync } from 'node:fs';
import { Router } from 'express';
import type { Knex } from 'knex';
import { now } from '../clock.js';
import { backupFileName, backupStatus, createBackupFile, markBackupDone } from '../services/backup.js';

// API.md bagian 7.
export function backupRouter(db: Knex, backupDir: string): Router {
  const router = Router();

  router.get('/', async (_req, res, next) => {
    const file = await createBackupFile(db, backupDir);
    const headers = { 'Content-Type': 'application/octet-stream', 'Cache-Control': 'no-store' };
    res.download(file, backupFileName(now()), { headers }, async (err) => {
      try {
        // Hanya dicatat bila berkas benar-benar terkirim utuh (bukan terputus di tengah).
        if (!err) await markBackupDone(db);
      } catch (e) {
        console.error('Gagal mencatat waktu backup:', e);
      } finally {
        rmSync(file, { force: true });
      }
      if (err && !res.headersSent) next(err);
    });
  });

  router.get('/status', async (_req, res) => res.json(await backupStatus(db)));
  return router;
}

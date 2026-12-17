import { Router } from 'express';
import type { Knex } from 'knex';
import { daily, summary, topMenusReport } from '../services/dashboard.js';

// API.md bagian 6.
export function dashboardRouter(db: Knex): Router {
  const router = Router();
  router.get('/summary', async (req, res) => res.json(await summary(db, req.query)));
  router.get('/daily', async (req, res) => res.json(await daily(db, req.query)));
  router.get('/top-menus', async (req, res) => res.json(await topMenusReport(db, req.query)));
  return router;
}

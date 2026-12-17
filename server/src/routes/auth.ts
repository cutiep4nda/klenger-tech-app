import { Router } from 'express';
import type { Knex } from 'knex';
import { now, todayWib } from '../clock.js';
import { AppError, validationError } from '../errors.js';
import {
  clearSessionCookie,
  currentUser,
  readSessionToken,
  requireAuth,
  setSessionCookie,
} from '../middleware/auth.js';
import { createSession, destroySession, verifyCredentials } from '../services/auth.js';
import { LoginLimiter } from '../services/loginLimiter.js';

export function authRouter(db: Knex): Router {
  const router = Router();
  const limiter = new LoginLimiter();

  router.post('/login', async (req, res) => {
    const ip = req.ip ?? 'unknown';
    if (limiter.isBlocked(ip)) {
      throw new AppError(429, 'TOO_MANY_ATTEMPTS', 'Terlalu banyak percobaan. Coba lagi beberapa menit lagi.');
    }

    const { username, password } = req.body ?? {};
    const details: Record<string, string> = {};
    if (typeof username !== 'string' || !username.trim()) details.username = 'Isi nama pengguna dulu.';
    if (typeof password !== 'string' || !password) details.password = 'Isi kata sandi dulu.';
    if (Object.keys(details).length) throw validationError(details);

    const user = await verifyCredentials(db, username, password);
    if (!user) {
      limiter.recordFailure(ip);
      throw new AppError(401, 'INVALID_CREDENTIALS', 'Nama pengguna atau kata sandi salah.');
    }
    limiter.reset(ip);
    setSessionCookie(res, await createSession(db, user.id));
    res.json({ user });
  });

  router.post('/logout', async (req, res) => {
    const token = readSessionToken(req);
    if (token) await destroySession(db, token);
    clearSessionCookie(res);
    res.status(204).end();
  });

  router.get('/me', requireAuth(db), (_req, res) => {
    res.json({ user: currentUser(res), server_time: now().toISOString(), today: todayWib() });
  });

  return router;
}

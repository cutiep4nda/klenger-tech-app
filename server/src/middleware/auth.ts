import type { CookieOptions, Request, RequestHandler, Response } from 'express';
import type { Knex } from 'knex';
import { AppError } from '../errors.js';
import { resolveSession, SESSION_TTL_MS, type PublicUser } from '../services/auth.js';

export const SESSION_COOKIE = 'sid';

// API.md bagian 1. Tanpa `secure`: aplikasi diakses lewat HTTP di jaringan lokal.
const COOKIE_OPTIONS: CookieOptions = { httpOnly: true, sameSite: 'lax', path: '/' };

export function setSessionCookie(res: Response, token: string): void {
  res.cookie(SESSION_COOKIE, token, { ...COOKIE_OPTIONS, maxAge: SESSION_TTL_MS });
}

export function clearSessionCookie(res: Response): void {
  res.clearCookie(SESSION_COOKIE, COOKIE_OPTIONS);
}

/** Membaca token sesi dari header Cookie (tanpa paket cookie-parser). */
export function readSessionToken(req: Request): string | undefined {
  for (const part of (req.headers.cookie ?? '').split(';')) {
    const eq = part.indexOf('=');
    if (eq > 0 && part.slice(0, eq).trim() === SESSION_COOKIE) {
      const value = part.slice(eq + 1).trim();
      return value || undefined;
    }
  }
  return undefined;
}

export function currentUser(res: Response): PublicUser {
  return res.locals.user as PublicUser;
}

/** Menolak permintaan tanpa sesi yang berlaku (401) dan memperpanjang sesi bila perlu. */
export function requireAuth(db: Knex): RequestHandler {
  return async (req, res, next) => {
    const token = readSessionToken(req);
    const session = token ? await resolveSession(db, token) : undefined;
    if (!session) {
      if (token) clearSessionCookie(res);
      throw new AppError(401, 'UNAUTHENTICATED', 'Sesi Anda sudah berakhir, silakan masuk lagi.');
    }
    if (session.extended) setSessionCookie(res, token!);
    res.locals.user = session.user;
    next();
  };
}

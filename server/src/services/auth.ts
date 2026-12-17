import { createHash, randomBytes } from 'node:crypto';
import bcrypt from 'bcryptjs';
import type { Knex } from 'knex';
import { now } from '../clock.js';
import { findUserByUsername } from '../db/users.js';
import {
  deleteSession,
  findSessionWithUser,
  insertSession,
  updateSessionExpiry,
} from '../db/sessions.js';

// API.md bagian 1.
const DAY_MS = 24 * 60 * 60 * 1000;
export const SESSION_TTL_MS = 30 * DAY_MS;
const EXTEND_WHEN_REMAINING_BELOW_MS = 29 * DAY_MS;

export interface PublicUser {
  id: number;
  username: string;
  display_name: string;
}

export interface ResolvedSession {
  user: PublicUser;
  /** true bila masa berlaku baru saja diperpanjang; cookie perlu dikirim ulang. */
  extended: boolean;
}

const hashToken = (token: string) => createHash('sha256').update(token).digest('hex');

// Hash tiruan agar waktu respons untuk nama pengguna yang tidak ada sama dengan kata sandi salah.
let dummyHash: string | undefined;
const getDummyHash = async () => (dummyHash ??= await bcrypt.hash('bukan-kata-sandi-sungguhan', 10));

/** Memeriksa kredensial. Mengembalikan pengguna, atau undefined bila salah (tanpa membedakan mana yang salah). */
export async function verifyCredentials(
  db: Knex,
  username: string,
  password: string,
): Promise<PublicUser | undefined> {
  const user = await findUserByUsername(db, username.trim());
  const ok = await bcrypt.compare(password, user?.password_hash ?? (await getDummyHash()));
  if (!user || !ok) return undefined;
  return { id: user.id, username: user.username, display_name: user.display_name };
}

/** Membuat sesi baru. Mengembalikan token asli untuk cookie; database hanya menyimpan hash-nya. */
export async function createSession(db: Knex, userId: number): Promise<string> {
  const token = randomBytes(32).toString('base64url');
  const t = now();
  await insertSession(db, {
    id: hashToken(token),
    userId,
    createdAt: t.toISOString(),
    expiresAt: new Date(t.getTime() + SESSION_TTL_MS).toISOString(),
  });
  return token;
}

/** Mencari sesi dari token cookie. Sesi kedaluwarsa dihapus dan dianggap tidak ada. */
export async function resolveSession(db: Knex, token: string): Promise<ResolvedSession | undefined> {
  const id = hashToken(token);
  const session = await findSessionWithUser(db, id);
  if (!session) return undefined;

  const t = now().getTime();
  const expiresAt = Date.parse(session.expires_at);
  if (expiresAt <= t) {
    await deleteSession(db, id);
    return undefined;
  }

  const extended = expiresAt - t < EXTEND_WHEN_REMAINING_BELOW_MS;
  if (extended) await updateSessionExpiry(db, id, new Date(t + SESSION_TTL_MS).toISOString());

  return {
    user: { id: session.user_id, username: session.username, display_name: session.display_name },
    extended,
  };
}

export async function destroySession(db: Knex, token: string): Promise<void> {
  await deleteSession(db, hashToken(token));
}

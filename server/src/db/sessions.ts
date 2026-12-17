import type { Knex } from 'knex';

export interface SessionWithUser {
  id: string;
  expires_at: string;
  user_id: number;
  username: string;
  display_name: string;
}

export async function insertSession(
  db: Knex,
  row: { id: string; userId: number; createdAt: string; expiresAt: string },
): Promise<void> {
  await db('sessions').insert({
    id: row.id,
    user_id: row.userId,
    created_at: row.createdAt,
    expires_at: row.expiresAt,
  });
}

export async function findSessionWithUser(db: Knex, id: string): Promise<SessionWithUser | undefined> {
  return db('sessions')
    .join('users', 'users.id', 'sessions.user_id')
    .select('sessions.id', 'sessions.expires_at', 'users.id as user_id', 'users.username', 'users.display_name')
    .where('sessions.id', id)
    .first();
}

export async function updateSessionExpiry(db: Knex, id: string, expiresAt: string): Promise<void> {
  await db('sessions').where({ id }).update({ expires_at: expiresAt });
}

export async function deleteSession(db: Knex, id: string): Promise<void> {
  await db('sessions').where({ id }).delete();
}

/** Menghapus sesi yang sudah lewat masa berlakunya. Mengembalikan jumlah yang dihapus. */
export async function deleteExpiredSessions(db: Knex, nowIso: string): Promise<number> {
  return db('sessions').where('expires_at', '<=', nowIso).delete();
}

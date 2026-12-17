import type { Knex } from 'knex';

export interface NewUserRow {
  username: string;
  displayName: string;
  passwordHash: string;
  createdAt: string;
}

export interface UserRow {
  id: number;
  username: string;
  display_name: string;
  password_hash: string;
}

export async function countUsers(db: Knex): Promise<number> {
  const [{ n }] = await db('users').count({ n: '*' });
  return Number(n);
}

export async function insertUser(db: Knex, user: NewUserRow): Promise<number> {
  const [id] = await db('users').insert({
    username: user.username,
    display_name: user.displayName,
    password_hash: user.passwordHash,
    created_at: user.createdAt,
  });
  return id;
}

export async function findUserByUsername(db: Knex, username: string): Promise<UserRow | undefined> {
  return db('users').select('id', 'username', 'display_name', 'password_hash').where({ username }).first();
}

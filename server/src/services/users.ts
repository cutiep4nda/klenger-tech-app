import bcrypt from 'bcryptjs';
import type { Knex } from 'knex';
import { now } from '../clock.js';
import { countUsers, insertUser } from '../db/users.js';

const BCRYPT_COST = 10;
const MIN_PASSWORD_CHARS = 8;
const MAX_PASSWORD_BYTES = 72; // bcrypt mengabaikan byte setelah 72 tanpa memberi tahu

export interface NewUserInput {
  username: string;
  displayName: string;
  password: string;
}

/** Aturan kata sandi SCHEMA.md 6.3. Mengembalikan alasan penolakan, atau null bila valid. */
export function passwordProblem(password: string): string | null {
  if ([...password].length < MIN_PASSWORD_CHARS) {
    return `Kata sandi minimal ${MIN_PASSWORD_CHARS} karakter.`;
  }
  if (Buffer.byteLength(password, 'utf8') > MAX_PASSWORD_BYTES) {
    return `Kata sandi terlalu panjang (maksimal ${MAX_PASSWORD_BYTES} byte; huruf biasa = 1 byte).`;
  }
  return null;
}

export class UserInputError extends Error {}

/** Membuat akun. Tahap 1 hanya punya satu akun (SCHEMA.md 2.1), jadi akun kedua ditolak. */
export async function createUser(db: Knex, input: NewUserInput): Promise<number> {
  const username = input.username.trim();
  const displayName = input.displayName.trim();
  if (!username) throw new UserInputError('Nama pengguna wajib diisi.');
  if (!displayName) throw new UserInputError('Nama tampilan wajib diisi.');
  const problem = passwordProblem(input.password);
  if (problem) throw new UserInputError(problem);

  const passwordHash = await bcrypt.hash(input.password, BCRYPT_COST);
  return db.transaction(async (trx) => {
    if ((await countUsers(trx)) > 0) {
      throw new UserInputError('Akun sudah ada. Tahap 1 hanya memakai satu akun.');
    }
    return insertUser(trx, { username, displayName, passwordHash, createdAt: now().toISOString() });
  });
}

import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import bcrypt from 'bcryptjs';
import type { Knex } from 'knex';
import { createUser, passwordProblem } from '../src/services/users.js';
import { freshDb } from './helpers.js';

let db: Knex;
let cleanup: () => Promise<void>;
beforeEach(async () => ({ db, cleanup } = await freshDb()));
afterEach(() => cleanup());

describe('aturan kata sandi (SCHEMA.md 6.3)', () => {
  it('menolak kurang dari 8 karakter', () => {
    expect(passwordProblem('1234567')).toMatch(/minimal 8/);
  });
  it('menerima tepat 8 karakter dan kata sandi biasa', () => {
    expect(passwordProblem('12345678')).toBeNull();
    expect(passwordProblem('ayam goreng!')).toBeNull();
  });
  it('menolak lebih dari 72 byte', () => {
    expect(passwordProblem('a'.repeat(72))).toBeNull();
    expect(passwordProblem('a'.repeat(73))).toMatch(/terlalu panjang/);
    expect(passwordProblem('é'.repeat(37))).toMatch(/terlalu panjang/); // 74 byte
  });
});

describe('createUser', () => {
  it('menyimpan hash bcrypt, bukan kata sandi asli', async () => {
    await createUser(db, { username: ' sari ', displayName: 'Bu Sari', password: 'rahasia123' });
    const row = await db('users').first();
    expect(row.username).toBe('sari');
    expect(row.password_hash).not.toContain('rahasia123');
    expect(await bcrypt.compare('rahasia123', row.password_hash)).toBe(true);
  });

  it('menolak kata sandi pendek dan nama kosong tanpa menulis apa pun', async () => {
    await expect(createUser(db, { username: 'sari', displayName: 'Bu Sari', password: 'pendek' })).rejects.toThrow(
      /minimal 8/,
    );
    await expect(createUser(db, { username: '  ', displayName: 'Bu Sari', password: 'rahasia123' })).rejects.toThrow(
      /Nama pengguna/,
    );
    const [{ n }] = await db('users').count({ n: '*' });
    expect(Number(n)).toBe(0);
  });

  it('menolak akun kedua (Tahap 1 hanya satu akun)', async () => {
    await createUser(db, { username: 'sari', displayName: 'Bu Sari', password: 'rahasia123' });
    await expect(
      createUser(db, { username: 'budi', displayName: 'Pak Budi', password: 'rahasia456' }),
    ).rejects.toThrow(/sudah ada/);
  });
});

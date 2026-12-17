import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import type { Knex } from 'knex';
import { createApp } from '../src/app.js';
import { freshDb } from './helpers.js';

let db: Knex;
let cleanup: () => Promise<void>;
let dist: string;

beforeEach(async () => {
  ({ db, cleanup } = await freshDb());
  dist = mkdtempSync(join(tmpdir(), 'kasir-web-'));
  mkdirSync(join(dist, 'assets'));
  writeFileSync(join(dist, 'index.html'), '<!doctype html><title>Kasir</title>');
  writeFileSync(join(dist, 'assets', 'app-abc123.js'), 'console.log(1)');
});
afterEach(async () => {
  await cleanup();
  rmSync(dist, { recursive: true, force: true });
});

describe('menyajikan tampilan (web/dist)', () => {
  it('rute tampilan dijawab index.html tanpa cache', async () => {
    const app = createApp({ db, webDist: dist });
    for (const path of ['/', '/kasir', '/dashboard', '/login']) {
      const res = await request(app).get(path);
      expect(res.status, path).toBe(200);
      expect(res.text).toContain('<title>Kasir</title>');
      expect(res.headers['cache-control']).toBe('no-cache');
    }
  });

  it('berkas assets disimpan lama oleh browser', async () => {
    const res = await request(createApp({ db, webDist: dist })).get('/assets/app-abc123.js');
    expect(res.status).toBe(200);
    expect(res.headers['cache-control']).toContain('immutable');
  });

  it('berkas yang tidak ada tetap 404', async () => {
    expect((await request(createApp({ db, webDist: dist })).get('/assets/lama.js')).status).toBe(404);
  });

  it('/api tidak pernah tertutup tampilan', async () => {
    const app = createApp({ db, webDist: dist });
    expect((await request(app).get('/api/tidak-ada')).status).toBe(401);
    expect((await request(app).get('/api/health')).body.status).toBe('ok');
  });

  it('tanpa hasil build, server tetap melayani /api', async () => {
    const app = createApp({ db, webDist: join(dist, 'tidak-ada') });
    expect((await request(app).get('/api/health')).status).toBe(200);
    expect((await request(app).get('/kasir')).status).toBe(404);
  });
});

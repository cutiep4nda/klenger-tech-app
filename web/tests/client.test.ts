import { afterEach, describe, expect, it, vi } from 'vitest';
import { api, ApiError, onSessionExpired } from '../src/api/client';

const json = (status: number, body: unknown, headers: Record<string, string> = {}) =>
  new Response(body === undefined ? null : JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json', ...headers },
  });

afterEach(() => vi.unstubAllGlobals());

async function caught(p: Promise<unknown>): Promise<ApiError> {
  try {
    await p;
  } catch (e) {
    return e as ApiError;
  }
  throw new Error('tidak melempar');
}

describe('klien API', () => {
  it('mengirim JSON ke /api dan mengembalikan isi respons', async () => {
    const fetchMock = vi.fn(async () => json(200, { ok: 1 }));
    vi.stubGlobal('fetch', fetchMock);
    expect(await api('POST', '/orders', { a: 1 })).toEqual({ ok: 1 });
    expect(fetchMock).toHaveBeenCalledWith('/api/orders', expect.objectContaining({ method: 'POST', body: '{"a":1}' }));
  });

  it('204 → undefined', async () => {
    vi.stubGlobal('fetch', async () => new Response(null, { status: 204 }));
    expect(await api('POST', '/auth/logout')).toBeUndefined();
  });

  it('teks pesan dipilih dari error.code, bukan dari message server', async () => {
    vi.stubGlobal('fetch', async () => json(409, { error: { code: 'ORDER_LOCKED', message: 'teks server' } }));
    const err = await caught(api('POST', '/orders/1/ready'));
    expect(err.code).toBe('ORDER_LOCKED');
    expect(err.userMessage()).toBe('Pesanan dari hari sebelumnya sudah ditutup dan tidak bisa diubah lagi.');
  });

  it('kode tak dikenal memakai message server sebagai cadangan', async () => {
    vi.stubGlobal('fetch', async () => json(418, { error: { code: 'ANEH', message: 'Pesan cadangan.' } }));
    expect((await caught(api('GET', '/x'))).userMessage()).toBe('Pesan cadangan.');
  });

  it('respons bukan JSON → pesan generik', async () => {
    vi.stubGlobal('fetch', async () => new Response('<html>', { status: 502 }));
    const err = await caught(api('GET', '/x'));
    expect(err.code).toBe('INTERNAL');
    expect(err.userMessage()).toBe('Ada masalah di tablet kasir. Coba lagi sebentar lagi.');
  });

  it('gangguan jaringan → kode NETWORK, teks bisa diganti per halaman', async () => {
    vi.stubGlobal('fetch', async () => {
      throw new TypeError('Failed to fetch');
    });
    const err = await caught(api('POST', '/orders', {}));
    expect(err.code).toBe('NETWORK');
    expect(err.userMessage()).toBe('Gagal menyimpan. Periksa koneksi ke tablet kasir, lalu coba lagi.');
    expect(err.userMessage({ NETWORK: 'teks login' })).toBe('teks login');
  });

  it('details validasi diteruskan', async () => {
    vi.stubGlobal('fetch', async () => json(400, { error: { code: 'VALIDATION_ERROR', message: 'x', details: { note: 'terlalu panjang' } } }));
    expect((await caught(api('PATCH', '/orders/1', {}))).details).toEqual({ note: 'terlalu panjang' });
  });

  it('401 di tengah pemakaian memicu event sesi habis; 401 dari login dan me tidak', async () => {
    const handler = vi.fn();
    const off = onSessionExpired(handler);
    vi.stubGlobal('fetch', async () => json(401, { error: { code: 'UNAUTHENTICATED', message: '' } }));
    await caught(api('GET', '/auth/me'));
    await caught(api('POST', '/auth/login', {}));
    expect(handler).not.toHaveBeenCalled();
    await caught(api('GET', '/orders?active=true'));
    expect(handler).toHaveBeenCalledTimes(1);
    off();
  });
});

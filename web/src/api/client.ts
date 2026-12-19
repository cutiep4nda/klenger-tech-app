import { syncFromDateHeader } from '../lib/clock';
import { messageFor, NETWORK_ERROR } from './messages';

/** Kesalahan dari API dalam bentuk yang siap ditampilkan (`userMessage`). */
export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    readonly serverMessage?: string,
    readonly details?: Record<string, string>,
  ) {
    super(`${status} ${code}`);
  }

  /** Teks untuk pengguna; lihat `messageFor`. */
  userMessage(overrides?: Record<string, string>): string {
    return messageFor(this.code, this.serverMessage, overrides);
  }
}

// Sesi habis di tengah pemakaian: AuthProvider mendengarkan event ini dan menampilkan layar login.
const sessionEvents = new EventTarget();
const SESSION_EXPIRED = 'session-expired';

export function onSessionExpired(handler: () => void): () => void {
  sessionEvents.addEventListener(SESSION_EXPIRED, handler);
  return () => sessionEvents.removeEventListener(SESSION_EXPIRED, handler);
}

// 401 dari endpoint ini bukan "sesi habis": login yang salah, atau memang belum login saat aplikasi dibuka.
const NO_EXPIRY_EVENT = ['/auth/login', '/auth/me'];

/**
 * Mengirim permintaan ke `/api{path}`. Respons gagal dan gangguan jaringan menjadi `ApiError`;
 * respons berhasil dikembalikan apa adanya untuk dibaca pemanggil.
 */
async function request(method: 'GET' | 'POST' | 'PATCH' | 'PUT', path: string, body?: unknown, accept = 'application/json'): Promise<Response> {
  let res: Response;
  try {
    res = await fetch(`/api${path}`, {
      method,
      credentials: 'same-origin',
      headers: body === undefined ? { Accept: accept } : { 'Content-Type': 'application/json', Accept: accept },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new ApiError(0, NETWORK_ERROR);
  }

  syncFromDateHeader(res.headers.get('Date'));
  if (res.ok) return res;

  const err = (await res.json().catch(() => null))?.error;
  const apiError = new ApiError(res.status, err?.code ?? 'INTERNAL', err?.message, err?.details);
  if (res.status === 401 && !NO_EXPIRY_EVENT.includes(path)) {
    sessionEvents.dispatchEvent(new Event(SESSION_EXPIRED));
  }
  throw apiError;
}

/** Memanggil `/api{path}` dan mengembalikan isi JSON-nya. Melempar `ApiError` untuk respons gagal maupun gangguan jaringan. */
export async function api<T>(method: 'GET' | 'POST' | 'PATCH' | 'PUT', path: string, body?: unknown): Promise<T> {
  const res = await request(method, path, body);
  if (res.status === 204) return undefined as T;
  return (await res.json().catch(() => null)) as T;
}

/**
 * Mengunduh berkas dari `/api{path}` sebagai Blob, beserta nama berkas dari header `Content-Disposition`.
 * Terputus di tengah unduhan juga dianggap gangguan jaringan.
 */
export async function apiDownload(path: string): Promise<{ blob: Blob; filename: string | null }> {
  const res = await request('GET', path, undefined, 'application/octet-stream');
  let blob: Blob;
  try {
    blob = await res.blob();
  } catch {
    throw new ApiError(0, NETWORK_ERROR);
  }
  const match = /filename\*?=(?:UTF-8'')?"?([^";]+)"?/i.exec(res.headers.get('Content-Disposition') ?? '');
  return { blob, filename: match ? decodeURIComponent(match[1]) : null };
}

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

/** Memanggil `/api{path}`. Melempar `ApiError` untuk respons gagal maupun gangguan jaringan. */
export async function api<T>(method: 'GET' | 'POST' | 'PATCH', path: string, body?: unknown): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`/api${path}`, {
      method,
      credentials: 'same-origin',
      headers: body === undefined ? { Accept: 'application/json' } : { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new ApiError(0, NETWORK_ERROR);
  }

  syncFromDateHeader(res.headers.get('Date'));

  if (res.status === 204) return undefined as T;
  const data = await res.json().catch(() => null);
  if (res.ok) return data as T;

  const err = data?.error;
  const apiError = new ApiError(res.status, err?.code ?? 'INTERNAL', err?.message, err?.details);
  if (res.status === 401 && !NO_EXPIRY_EVENT.includes(path)) {
    sessionEvents.dispatchEvent(new Event(SESSION_EXPIRED));
  }
  throw apiError;
}

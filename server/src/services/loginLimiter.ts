import { now } from '../clock.js';

// API.md bagian 3: maksimal 5 percobaan gagal per 15 menit per alamat IP.
// Disimpan di memori: hilang saat server dimulai ulang, dan itu cukup untuk satu lapak di jaringan lokal.
const MAX_FAILURES = 5;
const WINDOW_MS = 15 * 60 * 1000;

export class LoginLimiter {
  private failures = new Map<string, number[]>();

  private recent(ip: string): number[] {
    const cutoff = now().getTime() - WINDOW_MS;
    const list = (this.failures.get(ip) ?? []).filter((t) => t > cutoff);
    if (list.length) this.failures.set(ip, list);
    else this.failures.delete(ip);
    return list;
  }

  isBlocked(ip: string): boolean {
    return this.recent(ip).length >= MAX_FAILURES;
  }

  recordFailure(ip: string): void {
    this.failures.set(ip, [...this.recent(ip), now().getTime()]);
  }

  /** Login berhasil menghapus catatan gagal dari alamat itu. */
  reset(ip: string): void {
    this.failures.delete(ip);
  }
}

// Jam server di sisi klien (API.md bagian 1). Jam HP/tablet bisa salah, jadi "sekarang" dan
// "hari ini" selalu dihitung dari jam perangkat + selisih terhadap jam server.

const WIB_OFFSET_MS = 7 * 60 * 60 * 1000;

let offsetMs = 0;
let deviceNow: () => number = () => Date.now();

/** Dipanggil dengan `server_time` dari /api/health atau /api/auth/me (presisi milidetik). */
export function syncFromServerTime(iso: string, receivedAt = deviceNow()): void {
  const t = Date.parse(iso);
  if (!Number.isNaN(t)) offsetMs = t - receivedAt;
}

/**
 * Dipanggil dengan header `Date` dari setiap respons API (presisi detik), termasuk polling antrean.
 * Hanya dipakai bila selisihnya lebih dari 2 detik, agar presisi milidetik dari `server_time` tidak hilang.
 */
export function syncFromDateHeader(header: string | null, receivedAt = deviceNow()): void {
  if (!header) return;
  const t = Date.parse(header);
  if (Number.isNaN(t)) return;
  const candidate = t - receivedAt;
  if (Math.abs(candidate - offsetMs) > 2000) offsetMs = candidate;
}

export function serverNowMs(): number {
  return deviceNow() + offsetMs;
}

/** Tanggal WIB hari ini menurut jam server: "2026-12-17". */
export function todayWib(): string {
  return new Date(serverNowMs() + WIB_OFFSET_MS).toISOString().slice(0, 10);
}

/** Tanggal WIB `days` hari dari `ymd` (boleh negatif). */
export function addDays(ymd: string, days: number): string {
  const [y, m, d] = ymd.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d + days)).toISOString().slice(0, 10);
}

/** Hanya untuk uji. */
export function setDeviceNowForTests(fn?: () => number): void {
  deviceNow = fn ?? (() => Date.now());
  offsetMs = 0;
}

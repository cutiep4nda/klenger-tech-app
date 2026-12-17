// Satu-satunya sumber "waktu sekarang" dan "tanggal hari ini WIB" di server (API.md bagian 1).
// WIB = UTC + 7 jam tetap; Indonesia tidak memakai jam musim panas, jadi tidak bergantung pada data zona waktu OS.

const WIB_OFFSET_MS = 7 * 60 * 60 * 1000;

let nowFn: () => Date = () => new Date();

export function now(): Date {
  return nowFn();
}

/** Hanya untuk uji: ganti sumber waktu. Panggil tanpa argumen untuk kembali ke jam sistem. */
export function setNowForTests(fn?: () => Date): void {
  nowFn = fn ?? (() => new Date());
}

/** Tanggal WIB (`YYYY-MM-DD`) dari sebuah waktu. */
export function wibDate(date: Date): string {
  return new Date(date.getTime() + WIB_OFFSET_MS).toISOString().slice(0, 10);
}

export function todayWib(): string {
  return wibDate(now());
}

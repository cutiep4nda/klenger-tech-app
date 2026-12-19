// Format angka dan tanggal untuk tampilan (UI-DASHBOARD.md bagian 5). Semua waktu ditampilkan dalam WIB.
// Ditulis manual (tanpa Intl) agar hasilnya sama persis di semua browser dan perangkat.

const MONTHS = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
const MONTHS_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
const DAYS = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
const WIB_OFFSET_MS = 7 * 60 * 60 * 1000;

/** Pemisah ribuan titik: 1250000 → "1.250.000". */
export function formatNumber(n: number): string {
  const sign = n < 0 ? '-' : '';
  // BigInt agar angka sangat besar tetap ditulis lengkap, tidak pernah "1e+21".
  const digits = Number.isFinite(n) ? BigInt(Math.round(Math.abs(n))).toString() : '0';
  return sign + digits.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
}

/** 1250000 → "Rp1.250.000"; -5000 → "-Rp5.000". */
export function formatRupiah(n: number): string {
  return (n < 0 ? '-' : '') + 'Rp' + formatNumber(Math.abs(n));
}

/** Label sumbu ringkas: 1250000 → "Rp1,3 jt"; 350000 → "Rp350 rb"; -5000 → "-Rp5 rb". */
export function formatRupiahShort(n: number): string {
  const a = Math.abs(n);
  const sign = n < 0 ? '-' : '';
  if (a >= 1_000_000) return `${sign}Rp${(Math.round(a / 100_000) / 10).toString().replace('.', ',')} jt`;
  if (a >= 1_000) return `${sign}Rp${Math.round(a / 1_000)} rb`;
  return `${sign}Rp${a}`;
}

/**
 * Isian Rupiah dari pengguna ("150.000", "Rp 150000", "150 000") → 150000.
 * Hanya angka yang dihitung; null bila kosong atau tidak berisi angka.
 */
export function parseRupiahInput(text: string): number | null {
  const digits = text.replace(/\D/g, '');
  if (!digits) return null;
  return Number(digits.replace(/^0+(?=\d)/, ''));
}

/** 41.6 → "41,6%"; 40 → "40%". */
export function formatPercent(n: number): string {
  const rounded = Math.round(n * 10) / 10;
  return (Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(1)).replace('.', ',') + '%';
}

/** Bagian tanggal/jam WIB dari waktu ISO UTC. */
function wibParts(iso: string) {
  const d = new Date(Date.parse(iso) + WIB_OFFSET_MS);
  return { y: d.getUTCFullYear(), m: d.getUTCMonth(), d: d.getUTCDate(), h: d.getUTCHours(), min: d.getUTCMinutes() };
}

function dateParts(ymd: string) {
  const [y, m, d] = ymd.split('-').map(Number);
  return { y, m: m - 1, d, weekday: new Date(Date.UTC(y, m - 1, d)).getUTCDay() };
}

const pad = (n: number) => String(n).padStart(2, '0');

/** Jam WIB dari waktu ISO UTC: "10:12". */
export function formatTime(iso: string): string {
  const p = wibParts(iso);
  return `${pad(p.h)}:${pad(p.min)}`;
}

/** "2026-12-17" → "17 Desember 2026". */
export function formatDateLong(ymd: string): string {
  const p = dateParts(ymd);
  return `${p.d} ${MONTHS[p.m]} ${p.y}`;
}

/** "2026-12-16" → "Rabu, 16 Des". */
/** "2026-12-12" → "12 Des" (label sumbu grafik). */
export function formatDayMonth(ymd: string): string {
  const p = dateParts(ymd);
  return `${p.d} ${MONTHS_SHORT[p.m]}`;
}

export function formatDayShort(ymd: string): string {
  const p = dateParts(ymd);
  return `${DAYS[p.weekday]}, ${p.d} ${MONTHS_SHORT[p.m]}`;
}

/** Waktu ISO UTC → "14 Des 2026, 20:15" (WIB). */
export function formatDateTimeShort(iso: string): string {
  const p = wibParts(iso);
  return `${p.d} ${MONTHS_SHORT[p.m]} ${p.y}, ${pad(p.h)}:${pad(p.min)}`;
}

/** Rentang periode: "11–17 Desember 2026", "28 November – 4 Desember 2026", "17 Desember 2026". */
export function formatDateRange(from: string, to: string): string {
  if (from === to) return formatDateLong(from);
  const a = dateParts(from);
  const b = dateParts(to);
  if (a.y === b.y && a.m === b.m) return `${a.d}–${b.d} ${MONTHS[b.m]} ${b.y}`;
  if (a.y === b.y) return `${a.d} ${MONTHS[a.m]} – ${b.d} ${MONTHS[b.m]} ${b.y}`;
  return `${formatDateLong(from)} – ${formatDateLong(to)}`;
}

/** Lama menunggu dalam menit penuh, tidak pernah negatif. */
export function minutesSince(iso: string, nowMs: number): number {
  return Math.max(0, Math.floor((nowMs - Date.parse(iso)) / 60_000));
}

/** 0 → "baru saja", 4 → "4 menit lalu", 75 → "1 jam 15 menit lalu". */
export function formatWaiting(minutes: number): string {
  if (minutes < 1) return 'baru saja';
  if (minutes < 60) return `${minutes} menit lalu`;
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return m ? `${h} jam ${m} menit lalu` : `${h} jam lalu`;
}

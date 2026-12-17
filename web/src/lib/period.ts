import { addDays } from './clock';

// Pemilih periode dashboard (UI-DASHBOARD.md 3). `today` selalu dari jam server.

export type Preset = 'today' | 'week' | 'month' | 'custom';

export interface Range {
  from: string;
  to: string;
}

export function presetRange(preset: Exclude<Preset, 'custom'>, today: string): Range {
  if (preset === 'week') return { from: addDays(today, -6), to: today };
  if (preset === 'month') return { from: `${today.slice(0, 8)}01`, to: today };
  return { from: today, to: today };
}

const DAY_MS = 86_400_000;
const isDate = (s: string) => /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(s));

/** Pesan kesalahan bahasa awam untuk "Pilih tanggal", atau null bila sah. */
export function validateCustomRange(from: string, to: string, today: string): string | null {
  if (!isDate(from) || !isDate(to)) return 'Isi kedua tanggal dulu.';
  if (to < from) return 'Tanggal "sampai" tidak boleh sebelum tanggal "dari".';
  if (to > today) return 'Tanggal tidak boleh melewati hari ini.';
  if ((Date.parse(to) - Date.parse(from)) / DAY_MS > 366) return 'Rentang paling lama 366 hari.';
  return null;
}

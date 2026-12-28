import { categoryTag } from './orders';

/**
 * Nama pendek untuk paket, usulan PRD Fase 1 (menunggu persetujuan pemilik lapak). Hanya tampilan: data tetap
 * memakai nama asli. Kunci = kategori + nama asli, jadi menu yang diganti namanya kembali ke nama asli.
 */
const SHORT_NAMES: Record<string, { name: string; contents: string }> = {
  'Paket Hemat|Ayam + Nasi + Lalap + Sambal + Tahu dan Tempe': { name: 'Komplit Hemat', contents: 'Ayam, nasi, lalap, sambal, tahu dan tempe' },
  'Paket Hemat|Ayam + Nasi + Lalap + Sambal': { name: 'Nasi Ayam Hemat', contents: 'Ayam, nasi, lalap, sambal' },
  'Paket Hemat|Ayam': { name: 'Ayam Hemat', contents: 'Ayam saja' },
  'Paket Jumbo|Ayam + Nasi + Lalap + Sambal + Tahu dan Tempe': { name: 'Komplit Jumbo', contents: 'Ayam, nasi, lalap, sambal, tahu dan tempe' },
  'Paket Jumbo|Ayam + Nasi + Lalap + Sambal': { name: 'Nasi Ayam Jumbo', contents: 'Ayam, nasi, lalap, sambal' },
  'Paket Jumbo|Ayam': { name: 'Ayam Jumbo', contents: 'Ayam saja' },
};

export interface MenuLabel {
  name: string;
  contents: string | null;
  /** "Hemat"/"Jumbo" bila nama yang tampil belum menyebutkannya. */
  tag: string | null;
}

export function menuLabel(category: string, name: string): MenuLabel {
  const short = SHORT_NAMES[`${category}|${name}`];
  return short ? { ...short, tag: null } : { name, contents: null, tag: categoryTag(category) };
}

export type MenuPart = 'rice' | 'greens' | 'chicken' | 'egg' | 'offal' | 'tofu' | 'sambal' | 'cabbage';

/** Isi gambar menu, dibaca dari nama asli. "Komplit" berarti dengan nasi, lalap, dan sambal. */
const PART_WORDS: [MenuPart, RegExp][] = [
  ['rice', /\b(nasi|komplit)\b/i],
  ['greens', /\b(lalap|komplit)\b/i],
  ['cabbage', /\bkol\b/i],
  ['chicken', /\bayam\b/i],
  ['egg', /\btelur\b/i],
  ['offal', /\b(ati|ampela)\b/i],
  ['tofu', /\b(tahu|tempe)\b/i],
  ['sambal', /\b(sambal|komplit)\b/i],
];

export function menuParts(name: string): MenuPart[] {
  return PART_WORDS.filter(([, word]) => word.test(name)).map(([part]) => part);
}

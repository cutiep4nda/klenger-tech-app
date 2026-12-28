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

import { describe, expect, it } from 'vitest';
import { MENUS, CATEGORIES } from '../../server/seeds/menu';
import { menuLabel, menuParts } from '../src/lib/menu';

const all = MENUS.map((m) => ({ ...m, category: CATEGORIES.find((c) => c.id === m.category_id)!.name }));

describe('menuLabel', () => {
  it('memberi setiap menu nama tampil yang berbeda, tanpa label ganda', () => {
    const names = all.map((m) => menuLabel(m.category, m.name).name);
    expect(new Set(names).size).toBe(all.length);
    for (const m of all) expect(menuLabel(m.category, m.name).tag).toBeNull();
  });

  it('kembali ke nama asli dan label kategori untuk menu yang tidak dikenal', () => {
    expect(menuLabel('Paket Jumbo', 'Bebek')).toEqual({ name: 'Bebek', contents: null, tag: 'Jumbo' });
  });
});

describe('menuParts', () => {
  it('menggambar isi sesuai nama', () => {
    expect(menuParts('Ayam + Nasi + Lalap + Sambal')).toEqual(['rice', 'greens', 'chicken', 'sambal']);
    expect(menuParts('Ati Ampela Komplit')).toEqual(['rice', 'greens', 'offal', 'sambal']);
    expect(menuParts('Kol Goreng Ekstra')).toEqual(['cabbage']);
  });

  it('setiap menu punya gambar', () => {
    for (const m of all) expect(menuParts(m.name), m.name).not.toEqual([]);
  });
});

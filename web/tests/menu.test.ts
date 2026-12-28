import { describe, expect, it } from 'vitest';
import { MENUS } from '../../server/seeds/menu';
import { menuParts } from '../src/lib/menu';

describe('menuParts', () => {
  it('menggambar isi sesuai nama', () => {
    expect(menuParts('Ayam + Nasi + Lalap + Sambal')).toEqual(['rice', 'greens', 'chicken', 'sambal']);
    expect(menuParts('Ati Ampela Komplit')).toEqual(['rice', 'greens', 'offal', 'sambal']);
    expect(menuParts('Kol Goreng Ekstra')).toEqual(['cabbage']);
  });

  it('setiap menu punya gambar', () => {
    for (const m of MENUS) expect(menuParts(m.name), m.name).not.toEqual([]);
  });
});

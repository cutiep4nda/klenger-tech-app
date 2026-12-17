import { describe, expect, it } from 'vitest';
import { categoryTag, waitLevel } from '../src/lib/orders';

describe('waitLevel (UI-KASIR.md 3.2)', () => {
  it('Sedang dimasak: normal ≤ 15 menit, oranye > 15, merah > 30', () => {
    expect(waitLevel('cooking', 15)).toBe('normal');
    expect(waitLevel('cooking', 16)).toBe('warn');
    expect(waitLevel('cooking', 30)).toBe('warn');
    expect(waitLevel('cooking', 31)).toBe('late');
  });
  it('Siap diambil tidak pernah diberi warna peringatan', () => {
    expect(waitLevel('ready', 90)).toBe('normal');
  });
});

describe('categoryTag', () => {
  it('Hemat/Jumbo selalu diberi label; lauk tidak', () => {
    expect(categoryTag('Paket Hemat')).toBe('Hemat');
    expect(categoryTag('Paket Jumbo')).toBe('Jumbo');
    expect(categoryTag('Lauk & Tambahan')).toBeNull();
  });
});

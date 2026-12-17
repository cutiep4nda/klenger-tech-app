import { describe, expect, it } from 'vitest';
import { presetRange, validateCustomRange } from '../src/lib/period';

describe('presetRange (UI-DASHBOARD.md 3)', () => {
  it('Hari ini', () => expect(presetRange('today', '2026-12-17')).toEqual({ from: '2026-12-17', to: '2026-12-17' }));
  it('7 hari terakhir = 6 hari sebelumnya + hari ini, lintas bulan', () => {
    expect(presetRange('week', '2026-12-17')).toEqual({ from: '2026-12-11', to: '2026-12-17' });
    expect(presetRange('week', '2027-01-03')).toEqual({ from: '2026-12-28', to: '2027-01-03' });
  });
  it('Bulan ini = tanggal 1 sampai hari ini', () => expect(presetRange('month', '2026-12-17')).toEqual({ from: '2026-12-01', to: '2026-12-17' }));
});

describe('validateCustomRange', () => {
  const today = '2026-12-17';
  it('sah', () => expect(validateCustomRange('2026-12-01', '2026-12-17', today)).toBeNull());
  it('kosong', () => expect(validateCustomRange('', '2026-12-17', today)).toMatch(/Isi kedua tanggal/));
  it('sampai sebelum dari', () => expect(validateCustomRange('2026-12-10', '2026-12-01', today)).toMatch(/tidak boleh sebelum/));
  it('masa depan', () => expect(validateCustomRange('2026-12-10', '2026-12-18', today)).toMatch(/melewati hari ini/));
  it('lebih dari 366 hari', () => {
    expect(validateCustomRange('2025-12-15', '2026-12-17', today)).toMatch(/366 hari/);
    expect(validateCustomRange('2025-12-16', '2026-12-17', today)).toBeNull();
  });
});

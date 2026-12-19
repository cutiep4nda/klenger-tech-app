import { describe, expect, it } from 'vitest';
import {
  formatDateLong,
  formatDateRange,
  formatDateTimeShort,
  formatDayShort,
  formatNumber,
  formatPercent,
  formatRupiah,
  formatTime,
  formatWaiting,
  minutesSince,
} from '../src/lib/format';

describe('angka (UI-DASHBOARD.md 5)', () => {
  it.each([
    [0, 'Rp0'],
    [500, 'Rp500'],
    [15000, 'Rp15.000'],
    [1250000, 'Rp1.250.000'],
    [123456789, 'Rp123.456.789'],
    [-5000, '-Rp5.000'],
  ])('formatRupiah(%d) = %s', (n, s) => expect(formatRupiah(n)).toBe(s));

  it('tidak pernah notasi ilmiah', () => expect(formatNumber(1e21)).toBe('1.000.000.000.000.000.000.000'));

  it.each([
    [41.6, '41,6%'],
    [41.649, '41,6%'],
    [40, '40%'],
    [0, '0%'],
    [99.96, '100%'],
  ])('formatPercent(%d) = %s', (n, s) => expect(formatPercent(n)).toBe(s));
});

describe('tanggal dan jam WIB', () => {
  it('jam ditampilkan dalam WIB', () => {
    expect(formatTime('2026-12-17T03:12:00.000Z')).toBe('10:12');
    expect(formatTime('2026-12-17T16:59:00.000Z')).toBe('23:59');
    expect(formatTime('2026-12-17T17:00:00.000Z')).toBe('00:00');
  });

  it('tanggal panjang dan pendek', () => {
    expect(formatDateLong('2026-12-17')).toBe('17 Desember 2026');
    expect(formatDayShort('2026-12-16')).toBe('Rabu, 16 Des');
    expect(formatDayShort('2026-12-20')).toBe('Minggu, 20 Des');
    expect(formatDateTimeShort('2026-12-14T13:15:00.000Z')).toBe('14 Des 2026, 20:15');
  });

  it.each([
    ['2026-12-17', '2026-12-17', '17 Desember 2026'],
    ['2026-12-11', '2026-12-17', '11–17 Desember 2026'],
    ['2026-11-28', '2026-12-04', '28 November – 4 Desember 2026'],
    ['2026-12-28', '2027-01-03', '28 Desember 2026 – 3 Januari 2027'],
  ])('rentang %s..%s', (a, b, s) => expect(formatDateRange(a, b)).toBe(s));
});

describe('lama menunggu', () => {
  const t0 = Date.parse('2026-12-17T03:00:00.000Z');
  it('dihitung menit penuh dan tidak pernah negatif', () => {
    expect(minutesSince('2026-12-17T03:00:00.000Z', t0 + 59_999)).toBe(0);
    expect(minutesSince('2026-12-17T03:00:00.000Z', t0 + 4 * 60_000)).toBe(4);
    expect(minutesSince('2026-12-17T03:00:00.000Z', t0 - 120_000)).toBe(0);
  });

  it.each([
    [0, 'baru saja'],
    [4, '4 menit lalu'],
    [60, '1 jam lalu'],
    [75, '1 jam 15 menit lalu'],
  ])('formatWaiting(%d) = %s', (m, s) => expect(formatWaiting(m)).toBe(s));
});

import { formatRupiahShort, parseRupiahInput } from '../src/lib/format';

describe('formatRupiahShort (label sumbu grafik)', () => {
  it('jt / rb / satuan, termasuk negatif', () => {
    expect(formatRupiahShort(1_250_000)).toBe('Rp1,3 jt');
    expect(formatRupiahShort(2_000_000)).toBe('Rp2 jt');
    expect(formatRupiahShort(350_000)).toBe('Rp350 rb');
    expect(formatRupiahShort(-5_000)).toBe('-Rp5 rb');
    expect(formatRupiahShort(0)).toBe('Rp0');
  });
});

describe('parseRupiahInput (isian modal)', () => {
  it('mengambil angka saja', () => {
    expect(parseRupiahInput('150.000')).toBe(150000);
    expect(parseRupiahInput('Rp 150000')).toBe(150000);
    expect(parseRupiahInput('0')).toBe(0);
    expect(parseRupiahInput('007')).toBe(7);
  });
  it('kosong / tanpa angka → null', () => {
    expect(parseRupiahInput('')).toBeNull();
    expect(parseRupiahInput('Rp')).toBeNull();
  });
});

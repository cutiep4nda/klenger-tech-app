import { describe, expect, it } from 'vitest';
import { profitSplit } from '../src/lib/profit';

describe('profitSplit', () => {
  it('untung: modal lalu sisanya', () => {
    expect(profitSplit(200_000, 150_000)).toEqual({ coveredPercent: 75, rest: 50_000, loss: false });
  });
  it('rugi: modal yang tertutup lalu kekurangannya', () => {
    expect(profitSplit(50_000, 200_000)).toEqual({ coveredPercent: 25, rest: 150_000, loss: true });
  });
  it('impas bukan rugi', () => {
    expect(profitSplit(100, 100)).toEqual({ coveredPercent: 100, rest: 0, loss: false });
  });
  it('modal belum diisi atau semuanya nol: tidak digambar; modal 0 yang diisi tetap digambar', () => {
    expect(profitSplit(45_000, null)).toBeNull();
    expect(profitSplit(0, 0)).toBeNull();
    expect(profitSplit(45_000, 0)).toEqual({ coveredPercent: 0, rest: 45_000, loss: false });
  });
});

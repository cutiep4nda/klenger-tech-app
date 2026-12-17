import { afterEach, describe, expect, it } from 'vitest';
import { addDays, serverNowMs, setDeviceNowForTests, syncFromDateHeader, syncFromServerTime, todayWib } from '../src/lib/clock';

afterEach(() => setDeviceNowForTests());

describe('jam server di klien (API.md 1)', () => {
  it('"hari ini" mengikuti jam server walau jam perangkat salah setahun', () => {
    setDeviceNowForTests(() => Date.parse('2025-12-17T03:00:00.000Z'));
    syncFromServerTime('2026-12-17T16:59:00.000Z'); // 23:59 WIB
    expect(todayWib()).toBe('2026-12-17');
    setDeviceNowForTests(() => Date.parse('2025-12-17T03:00:00.000Z'));
    syncFromServerTime('2026-12-17T17:00:00.000Z'); // 00:00 WIB
    expect(todayWib()).toBe('2026-12-18');
  });

  it('selisih tetap berlaku saat jam perangkat berjalan', () => {
    let device = Date.parse('2026-01-01T00:00:00.000Z');
    setDeviceNowForTests(() => device);
    syncFromServerTime('2026-12-17T03:00:00.000Z');
    device += 90_000;
    expect(new Date(serverNowMs()).toISOString()).toBe('2026-12-17T03:01:30.000Z');
  });

  it('header Date memperbarui selisih hanya bila melenceng > 2 detik', () => {
    setDeviceNowForTests(() => Date.parse('2026-12-17T03:00:00.000Z'));
    syncFromServerTime('2026-12-17T03:00:00.400Z');
    syncFromDateHeader('Thu, 17 Dec 2026 03:00:01 GMT');
    expect(serverNowMs()).toBe(Date.parse('2026-12-17T03:00:00.400Z'));
    syncFromDateHeader('Thu, 17 Dec 2026 03:10:00 GMT');
    expect(serverNowMs()).toBe(Date.parse('2026-12-17T03:10:00.000Z'));
    syncFromDateHeader('bukan tanggal');
    syncFromDateHeader(null);
    expect(serverNowMs()).toBe(Date.parse('2026-12-17T03:10:00.000Z'));
  });

  it('addDays melewati batas bulan dan tahun', () => {
    expect(addDays('2026-12-17', -6)).toBe('2026-12-11');
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28');
  });
});

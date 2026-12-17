import { useCallback, useEffect, useRef, useState } from 'react';
import { api } from '../api/client';
import type { Order, OrdersResponse } from '../api/types';

const POLL_MS = 5000;
const FAILURES_BEFORE_OFFLINE = 3;

/**
 * Antrean aktif dengan pembaruan otomatis (UI-KASIR.md 3.6):
 * - muat tiap 5 detik dan saat jendela kembali aktif; tidak memuat saat tab tersembunyi;
 * - data lama tetap tampil saat memuat; diganti diam-diam;
 * - 3 kali gagal berturut-turut → `offline = true` sampai berhasil lagi;
 * - respons yang datang terlambat (lebih lama dari permintaan terbaru) diabaikan.
 */
export function useActiveOrders() {
  const [orders, setOrders] = useState<Order[] | null>(null);
  const [offline, setOffline] = useState(false);
  const failures = useRef(0);
  const latest = useRef(0);

  const reload = useCallback(async () => {
    const seq = ++latest.current;
    try {
      const res = await api<OrdersResponse>('GET', '/orders?active=true');
      if (seq !== latest.current) return;
      setOrders(res.orders);
      failures.current = 0;
      setOffline(false);
    } catch {
      if (seq !== latest.current) return;
      failures.current += 1;
      if (failures.current >= FAILURES_BEFORE_OFFLINE) setOffline(true);
    }
  }, []);

  useEffect(() => {
    void reload();
    const timer = window.setInterval(() => {
      if (!document.hidden) void reload();
    }, POLL_MS);
    const onVisible = () => {
      if (!document.hidden) void reload();
    };
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('focus', onVisible);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener('focus', onVisible);
    };
  }, [reload]);

  return { orders, offline, reload };
}

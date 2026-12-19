import { useEffect, useState } from 'react';
import { api } from '../api/client';
import type { HealthResponse } from '../api/types';

export const DEFAULT_APP_NAME = 'Ayam Klenger';

export interface AppInfo {
  appName: string;
  supportContact: string;
}

// Nama lapak dan kontak dari `GET /api/health` (tanpa login). Diambil sekali per pemuatan halaman,
// dipakai layar login dan bilah navigasi.
let cached: Promise<AppInfo> | null = null;

function loadAppInfo(): Promise<AppInfo> {
  cached ??= api<HealthResponse>('GET', '/health').then(
    (h) => ({ appName: h.app_name || DEFAULT_APP_NAME, supportContact: h.support_contact }),
    (err) => {
      cached = null; // server tidak terjangkau: coba lagi lain kali
      throw err;
    },
  );
  return cached;
}

export function useAppInfo(): AppInfo {
  const [info, setInfo] = useState<AppInfo>({ appName: DEFAULT_APP_NAME, supportContact: '' });
  useEffect(() => {
    let alive = true;
    loadAppInfo()
      .then((i) => {
        if (!alive) return;
        setInfo(i);
        document.title = i.appName;
      })
      // Server tidak terjangkau: tetap pakai nama bawaan; pesan muncul saat mencoba masuk.
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, []);
  return info;
}

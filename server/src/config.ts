import { existsSync } from 'node:fs';
import { resolve } from 'node:path';

// Muat .env bila ada (fitur bawaan Node, tanpa paket tambahan). Skrip npm workspace berjalan dari folder server/.
if (existsSync('.env')) process.loadEnvFile('.env');

const port = Number(process.env.PORT ?? 3000);
if (!Number.isInteger(port) || port < 1 || port > 65535) {
  throw new Error(`PORT tidak valid: ${process.env.PORT}`);
}

export const config = {
  port,
  // Wajib 0.0.0.0 agar HP di Wi-Fi yang sama bisa mengakses (README bagian 4).
  host: '0.0.0.0',
  // Jalur relatif dihitung dari folder server/.
  dbFile: resolve(process.env.DB_FILE ?? 'data/kasir.sqlite'),
  // Tempat berkas backup sementara sebelum dikirim ke perangkat (API.md 7).
  backupDir: resolve(process.env.BACKUP_DIR ?? 'backups'),
  // Hasil build tampilan (npm run build). Bila folder belum ada, server hanya melayani /api.
  webDist: resolve(process.env.WEB_DIST ?? '../web/dist'),
  // Ditampilkan di layar login (UI-LOGIN.md 3–4).
  appName: process.env.APP_NAME?.trim() || 'Ayam Klenger',
  supportContact: process.env.SUPPORT_CONTACT?.trim() || '',
  // AI Service (FastAPI) untuk prediksi omzet 7 hari (API.md 6). URL kosong = fitur prediksi tidak tersedia.
  aiServiceUrl: (process.env.AI_SERVICE_URL?.trim() || '').replace(/\/+$/, ''),
  aiServiceApiKey: process.env.AI_SERVICE_API_KEY?.trim() || '',
  // Jumlah reverse proxy di depan server (mis. Cloudflare Tunnel + nginx = 2) agar `req.ip` = IP asli
  // pengunjung untuk pembatas login. 0 (bawaan) = diakses langsung di jaringan lokal.
  trustProxy: Number.parseInt(process.env.TRUST_PROXY ?? '', 10) || 0,
};

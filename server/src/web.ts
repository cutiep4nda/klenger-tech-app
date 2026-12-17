import { existsSync } from 'node:fs';
import { join, sep } from 'node:path';
import express, { type RequestHandler, type Router } from 'express';

/**
 * Melayani hasil build tampilan (web/dist). Berkas di assets/ bernama ber-hash sehingga boleh
 * disimpan lama oleh browser; index.html selalu diperiksa ulang agar versi baru langsung terpakai.
 * Rute tampilan (/kasir, /dashboard, …) dijawab dengan index.html; React Router yang menentukan halaman.
 */
export function webRouter(webDist: string): Router | null {
  const indexHtml = join(webDist, 'index.html');
  if (!existsSync(indexHtml)) return null;

  const assetsDir = join(webDist, 'assets') + sep;
  const router = express.Router();
  router.use(
    express.static(webDist, {
      index: false,
      setHeaders: (res, path) => {
        res.setHeader('Cache-Control', path.startsWith(assetsDir) ? 'public, max-age=31536000, immutable' : 'no-cache');
      },
    }),
  );
  const spaFallback: RequestHandler = (req, res, next) => {
    // Berkas yang tidak ada (mis. /assets/lama.js) tetap 404, bukan index.html.
    if ((req.method !== 'GET' && req.method !== 'HEAD') || /\.[a-z0-9]+$/i.test(req.path)) return next();
    res.setHeader('Cache-Control', 'no-cache');
    res.sendFile(indexHtml);
  };
  router.use(spaFallback);
  return router;
}

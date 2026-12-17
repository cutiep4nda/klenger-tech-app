import type { ErrorRequestHandler, RequestHandler } from 'express';

/** Kesalahan yang sengaja dikirim ke klien dengan format seragam API.md bagian 1. */
export class AppError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    readonly details?: Record<string, string>,
  ) {
    super(message);
  }
}

export const validationError = (details: Record<string, string>) =>
  new AppError(400, 'VALIDATION_ERROR', 'Data yang dikirim belum lengkap atau tidak sesuai.', details);

export const notFoundApi: RequestHandler = (_req, _res, next) => {
  next(new AppError(404, 'NOT_FOUND', 'Data tidak ditemukan.'));
};

export const errorHandler: ErrorRequestHandler = (err, _req, res, _next) => {
  if (err instanceof AppError) {
    res.status(err.status).json({
      error: { code: err.code, message: err.message, ...(err.details && { details: err.details }) },
    });
    return;
  }
  // JSON rusak dari express.json()
  if (err?.type === 'entity.parse.failed') {
    res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'Format data tidak dikenali.' } });
    return;
  }
  console.error(err);
  res.status(500).json({ error: { code: 'INTERNAL', message: 'Ada masalah di server. Coba lagi sebentar lagi.' } });
};

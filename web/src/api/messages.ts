// Teks pesan kesalahan untuk pengguna, dipilih berdasarkan `error.code` (API.md bagian 1).
// Sumber teks: UI-LOGIN.md bagian 4 dan UI-KASIR.md bagian 7. `message` dari server hanya cadangan.

export const NETWORK_ERROR = 'NETWORK';

const DEFAULT_MESSAGES: Record<string, string> = {
  INVALID_CREDENTIALS: 'Nama pengguna atau kata sandi salah. Coba lagi.',
  TOO_MANY_ATTEMPTS: 'Terlalu banyak percobaan. Tunggu beberapa menit, lalu coba lagi.',
  UNAUTHENTICATED: 'Sesi Anda sudah berakhir, silakan masuk lagi.',
  INVALID_TRANSITION: 'Pesanan ini baru saja diubah di perangkat lain. Layar akan diperbarui.',
  ORDER_NOT_EDITABLE: 'Pesanan ini sudah tidak bisa diubah.',
  ORDER_LOCKED: 'Pesanan dari hari sebelumnya sudah ditutup dan tidak bisa diubah lagi.',
  NOT_FOUND: 'Data tidak ditemukan. Layar akan diperbarui.',
  INTERNAL: 'Ada masalah di tablet kasir. Coba lagi sebentar lagi.',
  [NETWORK_ERROR]: 'Gagal menyimpan. Periksa koneksi ke tablet kasir, lalu coba lagi.',
};

const FALLBACK = 'Ada masalah di tablet kasir. Coba lagi sebentar lagi.';

/**
 * Teks untuk ditampilkan. `overrides` dipakai halaman yang butuh teks berbeda untuk kode yang sama
 * (mis. layar login memakai teks lain untuk gangguan jaringan).
 */
export function messageFor(code: string, serverMessage?: string, overrides?: Record<string, string>): string {
  return overrides?.[code] ?? DEFAULT_MESSAGES[code] ?? serverMessage ?? FALLBACK;
}

import type { CartLine } from './cart';

// Draf keranjang di sessionStorage (UI-KASIR.md 4.5): selamat bila halaman dimuat ulang atau sesi habis.
// Kunci terpisah untuk pesanan baru dan untuk tiap pesanan yang diubah.

export interface Draft {
  items: CartLine[];
  note: string;
  /** Hanya untuk pesanan baru: ID yang sama dipakai untuk setiap percobaan ulang (API.md 5). */
  client_request_id?: string;
}

export const draftKey = (editId: number | null) => (editId === null ? 'draft:new' : `draft:edit:${editId}`);

export function loadDraft(key: string): Draft | null {
  try {
    const raw = sessionStorage.getItem(key);
    if (!raw) return null;
    const d = JSON.parse(raw) as Draft;
    return Array.isArray(d.items) && typeof d.note === 'string' ? d : null;
  } catch {
    return null;
  }
}

export function saveDraft(key: string, draft: Draft): void {
  try {
    sessionStorage.setItem(key, JSON.stringify(draft));
  } catch {
    // Penyimpanan penuh/diblokir: keranjang tetap ada di memori.
  }
}

export function clearDraft(key: string): void {
  sessionStorage.removeItem(key);
}

/**
 * UUID versi 4 dari crypto.getRandomValues. Sengaja tidak memakai crypto.randomUUID():
 * fungsi itu tidak tersedia di halaman HTTP biasa (http://192.168.x.x), API.md 5.
 */
export function newRequestId(): string {
  const b = crypto.getRandomValues(new Uint8Array(16));
  b[6] = (b[6] & 0x0f) | 0x40;
  b[8] = (b[8] & 0x3f) | 0x80;
  const h = [...b].map((x) => x.toString(16).padStart(2, '0')).join('');
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}

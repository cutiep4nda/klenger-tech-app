import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useBlocker, useNavigate, useSearchParams } from 'react-router';
import { api, ApiError } from '../api/client';
import type { MenuCategory, MenusResponse, Order } from '../api/types';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { Icon } from '../components/Icon';
import { MenuArt } from '../components/MenuArt';
import { addOne, cartTotal, itemCount, removeLine, removeOne, type CartLine } from '../lib/cart';
import { clearDraft, draftKey, loadDraft, newRequestId, saveDraft } from '../lib/draft';
import { formatRupiah } from '../lib/format';
import { categoryTag } from '../lib/orders';

const NOTE_MAX = 200;
/** Kode yang berarti pesanan tidak bisa diubah lagi: hapus draf dan kembali ke antrean (UI-KASIR.md 4.4). */
const GONE_CODES = new Set(['ORDER_NOT_EDITABLE', 'ORDER_LOCKED', 'NOT_FOUND', 'INVALID_TRANSITION']);
const NOT_EDITABLE_TEXT = 'Pesanan ini sudah tidak bisa diubah.';

interface MenuInfo {
  name: string;
  price: number;
  category: string;
}

/** Layar Pesanan Baru / Ubah Pesanan (UI-KASIR.md bagian 4). */
export function OrderFormPage() {
  const [params] = useSearchParams();
  const editParam = params.get('edit');
  const editId = editParam && /^\d+$/.test(editParam) ? Number(editParam) : null;
  const key = draftKey(editId);
  const navigate = useNavigate();

  const [categories, setCategories] = useState<MenuCategory[] | null>(null);
  const [extraInfo, setExtraInfo] = useState<Record<string, MenuInfo>>({});
  const [cart, setCart] = useState<CartLine[]>([]);
  const [note, setNote] = useState('');
  const [requestId, setRequestId] = useState<string | undefined>(undefined);
  const [ready, setReady] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [confirmLeave, setConfirmLeave] = useState(false);
  const [showSummary, setShowSummary] = useState(false);
  const leaving = useRef(false);

  const backToQueue = useCallback(
    (notice?: { tone: 'success' | 'error'; text: string }) => {
      leaving.current = true;
      clearDraft(key);
      navigate('/kasir', { state: notice ? { notice } : null });
    },
    [key, navigate],
  );

  // Muat menu, isi pesanan (mode ubah), dan draf.
  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const menus = await api<MenusResponse>('GET', '/menus');
        let initial: { items: CartLine[]; note: string } = { items: [], note: '' };
        const extra: Record<string, MenuInfo> = {};
        if (editId !== null) {
          const order = await api<Order>('GET', `/orders/${editId}`);
          if (order.status !== 'cooking') {
            if (alive) backToQueue({ tone: 'error', text: NOT_EDITABLE_TEXT });
            return;
          }
          initial = { items: order.items.map((i) => ({ menu_id: i.menu_id, qty: i.qty })), note: order.note ?? '' };
          // Nama/harga untuk menu yang sudah tidak aktif tetapi masih ada di pesanan.
          for (const i of order.items) extra[i.menu_id] = { name: i.menu_name, price: i.unit_price, category: i.category };
        }
        const draft = loadDraft(key);
        if (!alive) return;
        setCategories(menus.categories);
        setExtraInfo(extra);
        setCart(draft?.items ?? initial.items);
        setNote(draft?.note ?? initial.note);
        setRequestId(editId === null ? (draft?.client_request_id ?? newRequestId()) : undefined);
        setReady(true);
      } catch (err) {
        if (!alive) return;
        if (err instanceof ApiError && GONE_CODES.has(err.code)) backToQueue({ tone: 'error', text: NOT_EDITABLE_TEXT });
        else setLoadError(err instanceof ApiError ? err.userMessage() : String(err));
      }
    })();
    return () => {
      alive = false;
    };
  }, [editId, key, backToQueue]);

  // Simpan draf setiap kali keranjang/catatan berubah (UI-KASIR.md 4.5).
  useEffect(() => {
    if (!ready || leaving.current) return;
    saveDraft(key, { items: cart, note, client_request_id: requestId });
  }, [ready, key, cart, note, requestId]);

  const info = useMemo(() => {
    const map: Record<string, MenuInfo> = { ...extraInfo };
    for (const c of categories ?? []) for (const m of c.menus) map[m.id] = { name: m.name, price: m.price, category: c.name };
    return map;
  }, [categories, extraInfo]);

  const priceOf = (id: string) => info[id]?.price ?? 0;
  const total = cartTotal(cart, priceOf);
  const count = itemCount(cart);
  const qtyOf = (id: string) => cart.find((l) => l.menu_id === id)?.qty ?? 0;
  const noteTooLong = [...note].length > NOTE_MAX;
  const dirty = cart.length > 0;

  // Konfirmasi saat meninggalkan layar dengan keranjang berisi, termasuk tombol kembali (UI-KASIR.md 4.3).
  // Pindah ke /login (sesi habis) tidak dihalangi: draf sudah tersimpan dan dipulihkan setelah login.
  const blocker = useBlocker(
    ({ currentLocation, nextLocation }) =>
      dirty && !leaving.current && nextLocation.pathname !== '/login' && currentLocation.pathname !== nextLocation.pathname,
  );

  async function save() {
    if (saving || !dirty || noteTooLong) return;
    setSaving(true);
    setSaveError(null);
    const body = { items: cart, note: note.trim() };
    try {
      if (editId === null) {
        const order = await api<Order>('POST', '/orders', { ...body, client_request_id: requestId });
        backToQueue({ tone: 'success', text: `Pesanan #${order.queue_number} masuk antrean.` });
      } else {
        const order = await api<Order>('PATCH', `/orders/${editId}`, body);
        backToQueue({ tone: 'success', text: `Perubahan pesanan #${order.queue_number} disimpan.` });
      }
    } catch (err) {
      setSaving(false);
      if (err instanceof ApiError && editId !== null && GONE_CODES.has(err.code)) {
        backToQueue({ tone: 'error', text: NOT_EDITABLE_TEXT });
        return;
      }
      // Data di layar tetap; tombol aktif lagi (UI-KASIR.md 7).
      setSaveError(err instanceof ApiError ? err.userMessage() : String(err));
    }
  }

  function cancel() {
    if (dirty) setConfirmLeave(true);
    else backToQueue();
  }

  if (loadError) {
    return (
      <div className="page">
        <p className="alert-error" role="alert">
          {loadError}
        </p>
        <button type="button" className="btn" onClick={() => backToQueue()}>
          Kembali ke antrean
        </button>
      </div>
    );
  }
  if (!ready || !categories) return <p className="center-message">Memuat menu…</p>;

  const title = editId === null ? 'Pesanan baru' : 'Ubah pesanan';
  const saveLabel = editId === null ? 'Masukkan ke antrean' : 'Simpan perubahan';

  const summary = (
    <section className="cart" aria-label="Ringkasan pesanan">
      <h2 className="cart-title">
        Ringkasan pesanan
        {count > 0 && <span className="cart-count">{count} item</span>}
      </h2>
      {cart.length === 0 ? (
        <p className="cart-empty">Belum ada menu dipilih. Ketuk menu untuk menambah.</p>
      ) : (
        <ul className="cart-lines">
          {cart.map((l) => {
            const m = info[l.menu_id];
            const tag = categoryTag(m?.category ?? '');
            const name = m?.name ?? l.menu_id;
            const spoken = tag ? `${tag} ${name}` : name;
            return (
              <li key={l.menu_id} className="cart-line">
                <div className="cart-line-name">
                  <span>
                    {tag && <span className="order-item-tag">{tag}</span>}
                    {name}
                  </span>
                  <button type="button" className="btn btn-link" onClick={() => setCart((c) => removeLine(c, l.menu_id))}>
                    Hapus
                  </button>
                </div>
                <div className="cart-line-controls">
                  <button type="button" className="btn qty-btn" aria-label={`Kurangi ${spoken}`} onClick={() => setCart((c) => removeOne(c, l.menu_id))}>
                    −
                  </button>
                  <span className="qty-value" aria-label="Jumlah">
                    {l.qty}
                  </span>
                  <button type="button" className="btn qty-btn" aria-label={`Tambah ${spoken}`} onClick={() => setCart((c) => addOne(c, l.menu_id))}>
                    +
                  </button>
                  <span className="cart-line-subtotal">{formatRupiah(l.qty * priceOf(l.menu_id))}</span>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      <div className="field">
        <label htmlFor="order-note" className="field-label">
          Catatan (boleh dikosongkan)
        </label>
        <textarea
          id="order-note"
          className="field-input"
          rows={2}
          maxLength={NOTE_MAX}
          placeholder="mis. sambal dipisah"
          value={note}
          onChange={(e) => setNote(e.target.value)}
        />
      </div>

      <p className="cart-total">
        Total <span>{formatRupiah(total)}</span>
      </p>

      {saveError && (
        <p className="alert-error" role="alert">
          {saveError}
        </p>
      )}

      <div className="btn-row cart-actions">
        <button type="button" className="btn btn-primary btn-huge" disabled={!dirty || saving || noteTooLong} onClick={() => void save()}>
          {saving ? 'Menyimpan…' : saveLabel}
        </button>
        <button type="button" className="btn" onClick={cancel} disabled={saving}>
          Batal
        </button>
      </div>
    </section>
  );

  return (
    <div className={`page order-form ${showSummary ? 'order-form-summary-open' : ''}`}>
      <header className="page-head">
        <h1>{title}</h1>
      </header>
      <div className="order-form-columns">
        <div className="menu-panel">
          {/* Database tanpa menu (seed belum dijalankan): jelaskan, jangan tampilkan layar kosong. */}
          {categories.length === 0 && (
            <p className="notice notice-error" role="alert">
              Belum ada menu yang bisa dipilih. Hubungi tim pengembang untuk mengisi daftar menu.
            </p>
          )}
          {/* Melompat, bukan menyaring: semua menu tetap di satu halaman, jadi ganti kategori tidak wajib diketuk. */}
          {categories.length > 1 && (
            <nav className="menu-jump" aria-label="Kategori menu">
              {categories.map((c) => (
                <button key={c.id} type="button" className="btn" onClick={() => document.getElementById(`cat-${c.id}`)?.scrollIntoView()}>
                  {categoryTag(c.name) ?? c.name.split(' ')[0]}
                </button>
              ))}
            </nav>
          )}
          {categories.map((c) => (
            <section key={c.id} className={`menu-section menu-section-${categoryTag(c.name)?.toLowerCase() ?? 'other'}`} aria-labelledby={`cat-${c.id}`}>
              <h2 id={`cat-${c.id}`} className="menu-category">
                {c.name}
              </h2>
              <div className="menu-grid">
                {c.menus.map((m) => {
                  const qty = qtyOf(m.id);
                  const spoken = `${categoryTag(c.name) ?? ''} ${m.name}`.trim(); // Hemat dan Jumbo memakai nama yang sama
                  const add = () => setCart((cur) => addOne(cur, m.id));
                  return (
                    <div key={m.id} className={`menu-card ${qty ? 'menu-card-selected' : ''}`}>
                      <button type="button" className="menu-card-main" onClick={add}>
                        <MenuArt name={m.name} />
                        <span className="menu-card-name">{m.name}</span>
                        <span className="menu-card-price">{formatRupiah(m.price)}</span>
                      </button>
                      {qty === 0 ? (
                        <button type="button" className="btn menu-card-add" aria-label={`Tambah ${spoken}`} onClick={add}>
                          <Icon name="plus" />
                          Tambah
                        </button>
                      ) : (
                        <div className="menu-card-qty">
                          <button type="button" className="btn qty-btn" aria-label={`Kurangi ${spoken}`} onClick={() => setCart((cur) => removeOne(cur, m.id))}>
                            <Icon name="minus" />
                          </button>
                          <span className="qty-value" aria-label={`${qty} di keranjang`}>
                            {qty}
                          </span>
                          <button type="button" className="btn qty-btn" aria-label={`Tambah ${spoken}`} onClick={add}>
                            <Icon name="plus" />
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </section>
          ))}
        </div>
        <div className="cart-panel">{summary}</div>
      </div>

      {/* HP: bilah ringkas tetap di bawah (UI-KASIR.md 4.1). */}
      <div className="cart-bar">
        {showSummary ? (
          <button type="button" className="btn btn-block" onClick={() => setShowSummary(false)}>
            <Icon name="back" />
            Kembali ke menu
          </button>
        ) : (
          <button type="button" className="btn btn-primary btn-block" onClick={() => setShowSummary(true)}>
            <span className="cart-bar-count">{count} item</span>
            <span className="cart-bar-total">{formatRupiah(total)}</span>
            <span className="cart-bar-action">Lihat pesanan</span>
          </button>
        )}
      </div>

      <ConfirmDialog
        open={confirmLeave || blocker.state === 'blocked'}
        title="Pesanan yang sedang disusun akan dihapus. Lanjutkan?"
        confirmLabel="Hapus pesanan"
        cancelLabel="Lanjut menyusun"
        danger
        onConfirm={() => {
          setConfirmLeave(false);
          if (blocker.state === 'blocked') {
            leaving.current = true;
            clearDraft(key);
            blocker.proceed();
          } else {
            backToQueue();
          }
        }}
        onCancel={() => {
          setConfirmLeave(false);
          if (blocker.state === 'blocked') blocker.reset();
        }}
      />
    </div>
  );
}

import { useCallback, useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router';
import { api, ApiError } from '../api/client';
import type { CancelReason, Order, PaymentMethod } from '../api/types';
import { BackupReminder } from '../backup/BackupReminder';
import { useBackup } from '../backup/useBackup';
import { EmptyPlate } from '../components/Art';
import { Icon } from '../components/Icon';
import { NoticeBanner, type Notice } from '../components/NoticeBanner';
import { CancelDialog } from '../kasir/CancelDialog';
import { NoteDialog } from '../kasir/NoteDialog';
import { OrderCard } from '../kasir/OrderCard';
import { PayDialog } from '../kasir/PayDialog';
import { useActiveOrders } from '../kasir/useActiveOrders';
import { serverNowMs } from '../lib/clock';
import { PAYMENT_LABEL } from '../lib/orders';

type Tab = 'cooking' | 'ready';

const transition = (id: number, action: string, body?: unknown) => api<Order>('POST', `/orders/${id}/${action}`, body);
type DialogState = { kind: 'pay' | 'cancel' | 'note'; order: Order } | null;

const CLOCK_TICK_MS = 30_000;

/** Halaman antrean kasir (UI-KASIR.md bagian 3). */
export function KasirPage() {
  const { orders, offline, reload } = useActiveOrders();
  const backup = useBackup();
  const navigate = useNavigate();
  const location = useLocation();
  const [tab, setTab] = useState<Tab>('cooking');
  const [busyId, setBusyId] = useState<number | null>(null);
  const [dialog, setDialog] = useState<DialogState>(null);
  const [notice, setNotice] = useState<Notice | null>(null);
  const [nowMs, setNowMs] = useState(serverNowMs);

  // Lama menunggu diperbarui tiap menit atau lebih sering; juga setiap data antrean berganti.
  useEffect(() => {
    const t = window.setInterval(() => setNowMs(serverNowMs()), CLOCK_TICK_MS);
    return () => window.clearInterval(t);
  }, []);
  useEffect(() => setNowMs(serverNowMs()), [orders]);

  const dismissNotice = useCallback(() => setNotice(null), []);
  const show = (n: Omit<Notice, 'key'>) => setNotice({ ...n, key: Date.now() });

  // Pemberitahuan dari layar Pesanan Baru/Ubah ("Pesanan #8 masuk antrean.", UI-KASIR.md 4.4).
  useEffect(() => {
    const incoming = (location.state as { notice?: Omit<Notice, 'key'> } | null)?.notice;
    if (!incoming) return;
    setNotice({ ...incoming, key: Date.now() });
    navigate(location.pathname, { replace: true, state: null });
  }, [location, navigate]);

  /**
   * Menjalankan satu aksi pada pesanan. Tombol kartu nonaktif selama berjalan (cegah klik ganda).
   * Berhasil → pemberitahuan. Gagal → pesan bahasa awam (UI-KASIR.md 7). Antrean selalu dimuat ulang
   * sesudahnya, sehingga perubahan dari perangkat lain (INVALID_TRANSITION dsb.) langsung tampil.
   */
  async function run(order: Order, request: () => Promise<Order>, success: (o: Order) => Omit<Notice, 'key'>) {
    setBusyId(order.id);
    try {
      const updated = await request();
      show(success(updated));
    } catch (err) {
      const apiErr = err instanceof ApiError ? err : null;
      show({ tone: 'error', text: apiErr ? apiErr.userMessage() : 'Ada masalah di tablet kasir. Coba lagi sebentar lagi.' });
    } finally {
      setBusyId(null);
      void reload();
    }
  }

  const undone = (): Omit<Notice, 'key'> => ({ tone: 'success', text: 'Perubahan dibatalkan.' });

  const markReady = (o: Order) =>
    run(o, () => transition(o.id, 'ready'), (u) => ({
      tone: 'success',
      text: `Pesanan #${u.queue_number} siap diambil.`,
      actionLabel: 'Batalkan perubahan',
      onAction: () => run(u, () => transition(u.id, 'back-to-cooking'), undone),
    }));

  const backToCooking = (o: Order) =>
    run(o, () => transition(o.id, 'back-to-cooking'), (u) => ({ tone: 'success', text: `Pesanan #${u.queue_number} kembali ke Sedang dimasak.` }));

  const pay = (o: Order, method: PaymentMethod) => {
    setDialog(null);
    void run(o, () => transition(o.id, 'complete', { payment_method: method }), (u) => ({
      tone: 'success',
      text: `Pesanan #${u.queue_number} selesai, dibayar ${PAYMENT_LABEL[method]}.`,
      actionLabel: 'Batalkan perubahan',
      onAction: () => run(u, () => transition(u.id, 'reopen'), undone),
    }));
  };

  const cancel = (o: Order, reason: CancelReason, note: string | null) => {
    setDialog(null);
    void run(o, () => transition(o.id, 'cancel', { reason, note }), (u) => ({
      tone: 'success',
      text: `Pesanan #${u.queue_number} dibatalkan.`,
      actionLabel: 'Pulihkan',
      onAction: () => run(u, () => transition(u.id, 'restore'), undone),
    }));
  };

  const saveNote = (o: Order, note: string) => {
    setDialog(null);
    void run(o, () => api<Order>('PATCH', `/orders/${o.id}`, { note }), (u) => ({ tone: 'success', text: `Catatan pesanan #${u.queue_number} disimpan.` }));
  };

  const cooking = orders?.filter((o) => o.status === 'cooking') ?? [];
  const ready = orders?.filter((o) => o.status === 'ready') ?? [];

  const card = (o: Order) => (
    <li key={o.id}>
      <OrderCard
        order={o}
        nowMs={nowMs}
        busy={busyId === o.id}
        onReady={() => void markReady(o)}
        onPay={() => setDialog({ kind: 'pay', order: o })}
        onBackToCooking={() => void backToCooking(o)}
        onEdit={() => navigate(`/kasir/baru?edit=${o.id}`)}
        onEditNote={() => setDialog({ kind: 'note', order: o })}
        onCancel={() => setDialog({ kind: 'cancel', order: o })}
      />
    </li>
  );

  const column = (key: Tab, title: string, list: Order[], emptyText: string) => (
    <section className={`queue-column ${tab === key ? 'queue-column-active' : ''}`} aria-labelledby={`col-${key}`}>
      <h2 id={`col-${key}`} className={`queue-column-title queue-column-title-${key}`}>
        <span className="queue-dot" aria-hidden="true" />
        {title}
        <span className="queue-count">
          <span className="visually-hidden">(</span>
          {list.length}
          <span className="visually-hidden"> pesanan)</span>
        </span>
      </h2>
      {list.length ? <ul className="queue-list">{list.map(card)}</ul> : <p className="queue-empty-col">{emptyText}</p>}
    </section>
  );

  return (
    <div className="page kasir-page">
      <div className="kasir-top">
        <Link to="/kasir/baru" className="btn btn-primary btn-huge">
          <Icon name="plus" />
          Pesanan baru
        </Link>
        <Link to="/kasir/riwayat" className="btn kasir-history">
          <Icon name="history" />
          <span>
            Riwayat<span className="kasir-history-day"> hari ini</span>
          </span>
        </Link>
      </div>

      {offline && (
        <p className="notice notice-error" role="alert">
          Tidak terhubung ke tablet kasir. Mencoba lagi…
        </p>
      )}
      <NoticeBanner notice={notice} onDismiss={dismissNotice} />
      <BackupReminder backup={backup} compact />

      {orders === null ? (
        <p className="center-message">Memuat antrean…</p>
      ) : orders.length === 0 ? (
        <div className="empty-state">
          <EmptyPlate />
          <p>
            Belum ada pesanan. Tekan <strong>Pesanan baru</strong> untuk memulai.
          </p>
        </div>
      ) : (
        <>
          {/* Tab hanya tampil di HP (< 768px); di tablet kedua kolom berdampingan. */}
          <div className="queue-tabs" role="tablist" aria-label="Kelompok pesanan">
            <button type="button" role="tab" aria-selected={tab === 'cooking'} className="queue-tab" onClick={() => setTab('cooking')}>
              Sedang dimasak ({cooking.length})
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'ready'}
              className={`queue-tab ${tab !== 'ready' && ready.length > 0 ? 'queue-tab-alert' : ''}`}
              onClick={() => setTab('ready')}
            >
              Siap diambil ({ready.length})
            </button>
          </div>
          <div className="queue-columns">
            {column('cooking', 'Sedang dimasak', cooking, 'Tidak ada pesanan yang sedang dimasak.')}
            {column('ready', 'Siap diambil', ready, 'Belum ada pesanan yang siap diambil.')}
          </div>
        </>
      )}

      {dialog?.kind === 'pay' && <PayDialog order={dialog.order} onPay={(m) => pay(dialog.order, m)} onClose={() => setDialog(null)} />}
      {dialog?.kind === 'cancel' && (
        <CancelDialog order={dialog.order} onConfirm={(r, n) => cancel(dialog.order, r, n)} onClose={() => setDialog(null)} />
      )}
      {dialog?.kind === 'note' && <NoteDialog order={dialog.order} onSave={(n) => saveNote(dialog.order, n)} onClose={() => setDialog(null)} />}
    </div>
  );
}

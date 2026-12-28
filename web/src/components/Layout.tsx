import { useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router';
import { ApiError } from '../api/client';
import { useAuth } from '../auth/AuthContext';
import { useAppInfo } from '../lib/appInfo';
import { Logo } from './Art';
import { ConfirmDialog } from './ConfirmDialog';
import { Icon } from './Icon';

/** Bilah navigasi tetap dengan 3 tujuan (README bagian 5; UI-KASIR.md bagian 2; UI-LOGIN.md bagian 5). */
export function Layout() {
  const { logout } = useAuth();
  const { appName } = useAppInfo();
  const navigate = useNavigate();
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function doLogout() {
    setBusy(true);
    setError(null);
    try {
      await logout();
      setConfirming(false);
      navigate('/login', { replace: true });
    } catch (err) {
      setError(err instanceof ApiError ? err.userMessage({ NETWORK: 'Gagal keluar. Periksa koneksi ke tablet kasir, lalu coba lagi.' }) : String(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <nav className="nav" aria-label="Navigasi utama">
        <div className="nav-inner">
        <span className="nav-brand">
          <Logo size={40} />
          {appName}
        </span>
        <ul>
          <li>
            <NavLink to="/kasir" className="nav-link">
              <Icon name="receipt" />
              Kasir
            </NavLink>
          </li>
          <li>
            <NavLink to="/dashboard" className="nav-link">
              <Icon name="trendUp" />
              Dashboard
            </NavLink>
          </li>
          <li>
            <button type="button" className="nav-link" onClick={() => setConfirming(true)}>
              <Icon name="logout" />
              Keluar
            </button>
          </li>
        </ul>
        </div>
      </nav>
      <main className="app-main">
        <Outlet />
      </main>
      <ConfirmDialog
        open={confirming}
        title="Keluar dari aplikasi?"
        confirmLabel="Ya, keluar"
        busy={busy}
        onConfirm={() => void doLogout()}
        onCancel={() => {
          setConfirming(false);
          setError(null);
        }}
      >
        <p>Pesanan yang sudah masuk tetap tersimpan.</p>
        {error && (
          <p className="alert-error" role="alert">
            {error}
          </p>
        )}
      </ConfirmDialog>
    </>
  );
}

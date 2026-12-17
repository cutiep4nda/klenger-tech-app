import type { ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router';
import { useAuth } from './AuthContext';

const UNREACHABLE =
  'Tidak bisa terhubung ke tablet kasir. Pastikan tablet menyala dan HP terhubung ke Wi-Fi yang sama.';

/** Rute yang wajib login. Tanpa sesi → /login, lalu kembali ke halaman semula (UI-LOGIN.md bagian 2). */
export function RequireAuth({ children }: { children: ReactNode }) {
  const { status, refresh } = useAuth();
  const location = useLocation();

  if (status === 'loading') return <p className="center-message">Memuat…</p>;
  if (status === 'unreachable') {
    return (
      <div className="center-message">
        <p role="alert">{UNREACHABLE}</p>
        <button type="button" className="btn btn-primary" onClick={() => void refresh()}>
          Coba lagi
        </button>
      </div>
    );
  }
  if (status === 'signed-out') return <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />;
  return children;
}

import { createBrowserRouter, createRoutesFromElements, Navigate, Route } from 'react-router';
import { RequireAuth } from './auth/RequireAuth';
import { Layout } from './components/Layout';
import { HistoryPage } from './pages/HistoryPage';
import { DashboardPage } from './pages/DashboardPage';
import { KasirPage } from './pages/KasirPage';
import { LoginPage } from './pages/LoginPage';
import { OrderFormPage } from './pages/OrderFormPage';

// Rute: UI-LOGIN.md bagian 2 dan UI-KASIR.md bagian 2.
// Memakai "data router" agar `useBlocker` tersedia (konfirmasi saat meninggalkan pesanan yang sedang disusun).
export const router = createBrowserRouter(
  createRoutesFromElements(
    <>
      <Route path="/login" element={<LoginPage />} />
      <Route
        element={
          <RequireAuth>
            <Layout />
          </RequireAuth>
        }
      >
        <Route path="/kasir" element={<KasirPage />} />
        <Route path="/kasir/baru" element={<OrderFormPage />} />
        <Route path="/kasir/riwayat" element={<HistoryPage />} />
        <Route path="/dashboard" element={<DashboardPage />} />
      </Route>
      <Route path="*" element={<Navigate to="/kasir" replace />} />
    </>,
  ),
);

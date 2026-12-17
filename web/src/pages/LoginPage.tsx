import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router';
import { api, ApiError } from '../api/client';
import type { HealthResponse, LoginResponse } from '../api/types';
import { useAuth } from '../auth/AuthContext';

// UI-LOGIN.md. Teks pesan persis dari bagian 4.
const UNREACHABLE =
  'Tidak bisa terhubung ke tablet kasir. Pastikan tablet menyala dan HP terhubung ke Wi-Fi yang sama.';
const DEFAULT_APP_NAME = 'Kasir Lapak';

interface FieldErrors {
  username?: string;
  password?: string;
}

/** Hanya izinkan kembali ke rute aplikasi sendiri (bukan /login, bukan alamat luar). */
function safeReturnPath(from: unknown): string {
  if (typeof from !== 'string' || !from.startsWith('/') || from.startsWith('//') || from.startsWith('/login')) {
    return '/kasir';
  }
  return from;
}

export function LoginPage() {
  const { status, expired, signedIn } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const returnTo = safeReturnPath((location.state as { from?: unknown } | null)?.from);

  const [appName, setAppName] = useState(DEFAULT_APP_NAME);
  const [supportContact, setSupportContact] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const submitRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    api<HealthResponse>('GET', '/health')
      .then((h) => {
        setAppName(h.app_name || DEFAULT_APP_NAME);
        setSupportContact(h.support_contact);
        document.title = h.app_name || DEFAULT_APP_NAME;
      })
      // Server tidak terjangkau: tetap pakai nama bawaan; pesan muncul saat mencoba masuk.
      .catch(() => undefined);
  }, []);

  if (status === 'signed-in') return <Navigate to={returnTo} replace />;

  /** Papan ketik di layar sentuh tidak boleh menutupi tombol Masuk (UI-LOGIN.md 3). */
  const keepSubmitVisible = () => {
    window.setTimeout(() => submitRef.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }), 300);
  };

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (submitting) return;
    const errors: FieldErrors = {};
    if (!username.trim()) errors.username = 'Isi nama pengguna dulu.';
    if (!password) errors.password = 'Isi kata sandi dulu.';
    setFieldErrors(errors);
    setFormError('');
    if (errors.username || errors.password) return;

    setSubmitting(true);
    try {
      const res = await api<LoginResponse>('POST', '/auth/login', { username: username.trim(), password });
      setPassword('');
      signedIn(res.user);
      navigate(returnTo, { replace: true });
    } catch (err) {
      const apiErr = err instanceof ApiError ? err : new ApiError(0, 'INTERNAL');
      setFormError(apiErr.userMessage({ NETWORK: UNREACHABLE }));
      setSubmitting(false);
    }
  }

  return (
    <main className="login-page">
      <div className="login-card">
        <header className="login-header">
          <h1 className="login-title">{appName}</h1>
          <p className="login-subtitle">Kasir &amp; Penjualan</p>
        </header>

        {expired && (
          <p className="alert-error" role="alert">
            Sesi Anda sudah berakhir, silakan masuk lagi.
          </p>
        )}

        <form onSubmit={onSubmit} noValidate>
          <div className="field">
            <label htmlFor="username" className="field-label">
              Nama pengguna
            </label>
            <input
              id="username"
              name="username"
              type="text"
              className="field-input"
              autoComplete="username"
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              autoFocus
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              onFocus={keepSubmitVisible}
              aria-invalid={!!fieldErrors.username}
              aria-describedby={fieldErrors.username ? 'username-error' : undefined}
            />
            {fieldErrors.username && (
              <p id="username-error" className="field-error">
                {fieldErrors.username}
              </p>
            )}
          </div>

          <div className="field">
            <label htmlFor="password" className="field-label">
              Kata sandi
            </label>
            <div className="field-with-button">
              <input
                id="password"
                name="password"
                type={showPassword ? 'text' : 'password'}
                className="field-input"
                autoComplete="current-password"
                autoCapitalize="none"
                autoCorrect="off"
                spellCheck={false}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                onFocus={keepSubmitVisible}
                aria-invalid={!!fieldErrors.password}
                aria-describedby={fieldErrors.password ? 'password-error' : undefined}
              />
              <button
                type="button"
                className="btn"
                onClick={() => setShowPassword((v) => !v)}
                aria-pressed={showPassword}
                aria-controls="password"
              >
                {showPassword ? 'Sembunyikan' : 'Lihat'}
              </button>
            </div>
            {fieldErrors.password && (
              <p id="password-error" className="field-error">
                {fieldErrors.password}
              </p>
            )}
          </div>

          {formError && (
            <p className="alert-error" role="alert">
              {formError}
            </p>
          )}

          <button ref={submitRef} type="submit" className="btn btn-primary btn-block" disabled={submitting}>
            {submitting ? 'Memeriksa…' : '✔ MASUK'}
          </button>
        </form>
      </div>

      {supportContact && <p className="login-support">Lupa kata sandi? Hubungi tim pengembang: {supportContact}</p>}
    </main>
  );
}

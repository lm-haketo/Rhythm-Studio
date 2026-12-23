import React, { useEffect, useMemo, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { ArrowLeft, Disc3 } from 'lucide-react';
import { ThemeRevealToggle } from '../components/layout/ThemeRevealToggle';
import { LucianTermsAgreement } from '../features/auth/LucianTermsAgreement';
import '../features/auth/lucianAuth.css';
import { useAuthStore } from '../state/useAuthStore';
import '../styles/index.css';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

function getPasswordStrength(pw: string): { score: 0 | 1 | 2 | 3 | 4; label: string } {
  if (!pw) return { score: 0, label: 'Nhập mật khẩu tối thiểu 6 ký tự' };
  let score = 0;
  if (pw.length >= 6) score++;
  if (pw.length >= 10) score++;
  if (/[A-Z]/.test(pw) && /[0-9]/.test(pw)) score++;
  if (/[^A-Za-z0-9]/.test(pw)) score++;
  const clamped = Math.max(1, Math.min(4, score)) as 1 | 2 | 3 | 4;
  const labels = ['', 'Yếu', 'Trung bình', 'Khá mạnh', 'Rất mạnh'];
  return { score: clamped, label: labels[clamped] };
}

const SignUpPage: React.FC = () => {
  const { status, user, error, clearError, signUp, initAuth } = useAuthStore();

  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPw, setShowPw] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    const unsub = initAuth();
    return () => unsub();
  }, [initAuth]);

  const strength = useMemo(() => getPasswordStrength(password), [password]);
  const displayError = localError || error;

  const handleAgreeSubmit = async (): Promise<boolean> => {
    setLocalError(null);
    clearError();

    const trimmedEmail = email.trim();
    if (!EMAIL_RE.test(trimmedEmail)) {
      setLocalError('Vui lòng nhập email hợp lệ.');
      document.getElementById('signup-email')?.focus();
      return false;
    }
    if (password.length < 6) {
      setLocalError('Mật khẩu cần tối thiểu 6 ký tự.');
      document.getElementById('signup-password')?.focus();
      return false;
    }

    setSubmitting(true);
    const ok = await signUp(trimmedEmail, password, displayName.trim() || undefined);
    setSubmitting(false);

    if (ok) {
      const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      window.setTimeout(
        () => {
          window.location.href = './index.html';
        },
        reduced ? 150 : 650,
      );
      return true;
    }
    return false;
  };

  return (
    <div
      className="min-h-screen flex flex-col justify-between px-4 py-6"
      style={{ background: 'var(--ux-page)', color: 'var(--ux-ink)' }}
    >
      <header className="w-full max-w-[440px] mx-auto flex items-center justify-between gap-3">
        <a
          href="./index.html"
          className="inline-flex items-center gap-1.5 text-xs font-medium px-2.5 py-1.5 rounded-lg transition-colors"
          style={{
            color: 'var(--ux-ink-2)',
            background: 'var(--ux-surface)',
            border: '1px solid var(--ux-line)',
          }}
        >
          <ArrowLeft size={14} />
          Quay lại Rhythm Studio
        </a>
        <ThemeRevealToggle />
      </header>

      <main className="w-full max-w-[440px] mx-auto my-auto py-6">
        <div
          className="w-full p-6 sm:p-7 rounded-[30px]"
          style={{
            background: 'var(--ux-surface)',
            boxShadow: '0 0 0 1px var(--ux-line), 0 30px 60px -36px var(--ux-shadow-strong)',
          }}
        >
          <div className="mb-5">
            <span className="u062-logo" aria-hidden="true">
              <Disc3 size={22} />
            </span>
            <h1
              className="mt-4 mb-1 text-2xl font-extrabold tracking-tight"
              style={{ color: 'var(--ux-ink)' }}
            >
              Tạo tài khoản
            </h1>
            <p className="text-[13.5px]" style={{ color: 'var(--ux-ink-3)' }}>
              Đồng bộ project sáng tác giữa các thiết bị với Rhythm Studio
            </p>
          </div>

          {status === 'authenticated' && user ? (
            <div className="space-y-4">
              <div
                className="p-4 rounded-2xl text-sm"
                style={{
                  background: 'var(--ux-surface-2)',
                  border: '1px solid var(--ux-line)',
                }}
              >
                Bạn đã đăng nhập với{' '}
                <strong style={{ color: 'var(--ux-ink)' }}>{user.email}</strong>.
              </div>
              <a href="./index.html" className="u062-hi-primary w-full">
                Vào Rhythm Studio
              </a>
            </div>
          ) : (
            <div className="space-y-3">
              <div className="u062-f" style={{ marginBottom: 0 }}>
                <label htmlFor="signup-name">Nghệ danh / Tên hiển thị (tùy chọn)</label>
                <div className="u062-box">
                  <input
                    id="signup-name"
                    type="text"
                    value={displayName}
                    onChange={(e) => {
                      setDisplayName(e.target.value);
                      setLocalError(null);
                      clearError();
                    }}
                    placeholder="VD: MC Phong"
                    autoComplete="name"
                  />
                </div>
              </div>

              <div className="u062-f" style={{ marginBottom: 0 }}>
                <label htmlFor="signup-email">Email</label>
                <div className="u062-box">
                  <input
                    id="signup-email"
                    type="email"
                    value={email}
                    onChange={(e) => {
                      setEmail(e.target.value);
                      setLocalError(null);
                      clearError();
                    }}
                    placeholder="rapper@example.com"
                    autoComplete="email"
                    spellCheck={false}
                    required
                  />
                </div>
              </div>

              <div className="u062-f" style={{ marginBottom: 0 }}>
                <label htmlFor="signup-password">Mật khẩu</label>
                <div className="u062-box">
                  <input
                    id="signup-password"
                    type={showPw ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => {
                      setPassword(e.target.value);
                      setLocalError(null);
                      clearError();
                    }}
                    placeholder="Tối thiểu 6 ký tự"
                    autoComplete="new-password"
                    required
                  />
                  <button
                    className="u062-eye"
                    type="button"
                    aria-pressed={showPw}
                    aria-label={showPw ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                    onClick={() => setShowPw((prev) => !prev)}
                  >
                    <svg viewBox="0 0 24 24" aria-hidden="true">
                      <g className="u062-lid">
                        <path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z" />
                        <circle cx="12" cy="12" r="3" />
                      </g>
                      <path className="u062-slash" d="M4 4l16 16" />
                    </svg>
                  </button>
                </div>

                {/* Lucian #404 Password strength meter */}
                <div className="u404-meter" aria-live="polite">
                  <div className="u404-bars" data-score={strength.score}>
                    <span className="u404-seg" />
                    <span className="u404-seg" />
                    <span className="u404-seg" />
                    <span className="u404-seg" />
                  </div>
                  <div className="u404-label">{strength.label}</div>
                </div>
              </div>

              {displayError && (
                <div
                  role="alert"
                  className="text-xs px-3 py-2 rounded-xl"
                  style={{
                    background: 'color-mix(in srgb, var(--ux-danger) 12%, transparent)',
                    border: '1px solid color-mix(in srgb, var(--ux-danger) 35%, transparent)',
                    color: 'var(--ux-danger)',
                  }}
                >
                  {displayError}
                </div>
              )}

              <div className="pt-1">
                <LucianTermsAgreement
                  loading={submitting || status === 'loading'}
                  onAgreeSubmit={handleAgreeSubmit}
                />
              </div>

              <div className="u062-foot">
                <span>Đã có tài khoản?</span>
                <a href="./signin.html">Đăng nhập</a>
              </div>
            </div>
          )}
        </div>
      </main>

      <footer
        className="w-full max-w-[440px] mx-auto text-center text-[11px]"
        style={{ color: 'var(--ux-ink-3)' }}
      >
        Rhythm Studio · Tuân thủ Luật Bảo vệ dữ liệu cá nhân 91/2025/QH15
      </footer>
    </div>
  );
};

createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <SignUpPage />
  </React.StrictMode>,
);

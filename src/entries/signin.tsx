import '../styles/index.css';
import { StrictMode, useEffect, useState, type FormEvent } from 'react';
import { createRoot } from 'react-dom/client';
import { ArrowLeft, Check, Disc3, Eye, EyeOff, LockKeyhole, Mail, RotateCcw } from 'lucide-react';
import { ThemeRevealToggle } from '../components/layout/ThemeRevealToggle';
import { Button } from '../components/ui/Button';
import { useAuthStore } from '../state/useAuthStore';

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function SignInPage() {
  const status = useAuthStore((s) => s.status);
  const user = useAuthStore((s) => s.user);
  const error = useAuthStore((s) => s.error);
  const clearError = useAuthStore((s) => s.clearError);
  const signIn = useAuthStore((s) => s.signIn);
  const resetPassword = useAuthStore((s) => s.resetPassword);
  const initAuth = useAuthStore((s) => s.initAuth);

  const [mode, setMode] = useState<'signin' | 'reset'>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitState, setSubmitState] = useState<'idle' | 'success'>('idle');
  const [shake, setShake] = useState(false);
  const [localError, setLocalError] = useState('');

  useEffect(() => initAuth(), [initAuth]);

  const loading = status === 'loading';
  const activeError = localError || error || '';

  const showError = (msg: string) => {
    setLocalError(msg);
    setShake(false);
    requestAnimationFrame(() => setShake(true));
    window.setTimeout(() => setShake(false), 380);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setLocalError('');
    clearError();
    if (!emailPattern.test(email.trim())) {
      return showError('Hãy nhập địa chỉ email hợp lệ.');
    }
    if (mode === 'reset') {
      const ok = await resetPassword(email.trim());
      if (ok) setSubmitState('success');
      else showError(useAuthStore.getState().error ?? 'Không gửi được liên kết khôi phục.');
      return;
    }
    if (!password) return showError('Hãy nhập mật khẩu.');
    const ok = await signIn(email.trim(), password);
    if (ok) {
      setSubmitState('success');
      window.setTimeout(() => {
        window.location.href = './index.html';
      }, 650);
    } else {
      showError(useAuthStore.getState().error ?? 'Email hoặc mật khẩu chưa đúng.');
    }
  };

  return (
    <div className="flex min-h-full flex-col bg-canvas text-ink">
      <header className="flex h-14 items-center justify-between border-b border-line bg-panel/85 px-4 backdrop-blur-md sm:px-6">
        <a
          href="./index.html"
          className="inline-flex items-center gap-2 text-sm font-semibold text-ink-2 transition-colors hover:text-ink"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Quay lại Rhythm Studio
        </a>
        <div className="flex items-center gap-2">
          <a
            href="./signup.html"
            className="rounded-lg border border-line px-3 py-1.5 text-xs font-medium text-ink-2 transition-colors hover:bg-hover hover:text-ink"
          >
            Đăng ký tài khoản
          </a>
          <ThemeRevealToggle />
        </div>
      </header>

      <main className="flex flex-1 items-center justify-center p-4 sm:p-8">
        <div className="w-full max-w-md rounded-2xl border border-line bg-panel p-6 shadow-studio sm:p-8">
          <div className="mb-6 flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-elevated text-ink">
              <Disc3 className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <p className="font-mono text-[11px] uppercase tracking-[0.12em] text-ink-3">
                Rhythm Studio
              </p>
              <h1 className="text-xl font-bold tracking-tight text-ink">
                {mode === 'reset' ? 'Khôi phục mật khẩu' : 'Đăng nhập'}
              </h1>
            </div>
          </div>

          {user && submitState === 'idle' && (
            <div className="mb-4 rounded-xl border border-ok/35 bg-ok/10 p-3 text-xs text-ink">
              Bạn đang đăng nhập với <strong>{user.email}</strong>.{' '}
              <a href="./index.html" className="underline">
                Mở phòng sáng tác →
              </a>
            </div>
          )}

          {submitState === 'success' && mode === 'reset' ? (
            <div className="space-y-4 rounded-xl border border-ok/35 bg-ok/10 p-4 text-sm text-ink">
              <p className="font-medium">Đã tiếp nhận yêu cầu khôi phục.</p>
              <p className="text-xs leading-relaxed text-ink-2">
                Nếu email tồn tại trong hệ thống, liên kết đặt lại mật khẩu đã được gửi tới hộp thư của bạn.
              </p>
              <Button
                variant="secondary"
                className="w-full"
                onClick={() => {
                  setSubmitState('idle');
                  setMode('signin');
                }}
              >
                <RotateCcw className="h-4 w-4" aria-hidden="true" />
                Quay lại đăng nhập
              </Button>
            </div>
          ) : (
            <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4" noValidate>
              {/* Lucian #403 floating field */}
              <div className={`u403-f ${activeError && shake ? 'u403-shake border-danger' : ''}`}>
                <Mail className="h-4 w-4 shrink-0 text-ink-3" aria-hidden="true" />
                <div className="min-w-0 flex-1">
                  <label htmlFor="signin-email" className="block text-[11px] font-medium text-ink-3">
                    Email
                  </label>
                  <input
                    id="signin-email"
                    type="email"
                    autoComplete="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="rapper@example.com"
                    className="w-full bg-transparent text-sm text-ink outline-none placeholder:text-ink-3/60"
                  />
                </div>
              </div>

              {mode === 'signin' && (
                <div className={`u403-f ${activeError && shake ? 'u403-shake border-danger' : ''}`}>
                  <LockKeyhole className="h-4 w-4 shrink-0 text-ink-3" aria-hidden="true" />
                  <div className="min-w-0 flex-1">
                    <label htmlFor="signin-password" className="block text-[11px] font-medium text-ink-3">
                      Mật khẩu
                    </label>
                    <input
                      id="signin-password"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete="current-password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="••••••••"
                      className="w-full bg-transparent text-sm text-ink outline-none placeholder:text-ink-3/60"
                    />
                  </div>
                  <button
                    type="button"
                    aria-label={showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                    onClick={() => setShowPassword((v) => !v)}
                    className="rounded-md p-1.5 text-ink-3 hover:bg-hover hover:text-ink"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              )}

              {activeError && (
                <p role="alert" className="text-xs font-medium text-danger">
                  {activeError}
                </p>
              )}

              <Button type="submit" variant="primary" disabled={loading} className="h-11 w-full">
                {submitState === 'success' ? (
                  <>
                    <Check className="h-4 w-4" aria-hidden="true" />
                    Đăng nhập thành công
                  </>
                ) : loading ? (
                  'Đang xử lý…'
                ) : mode === 'reset' ? (
                  'Gửi liên kết đặt lại mật khẩu'
                ) : (
                  'Đăng nhập'
                )}
              </Button>
            </form>
          )}

          <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-line pt-4 text-xs text-ink-2">
            {mode === 'signin' ? (
              <button
                type="button"
                onClick={() => {
                  setMode('reset');
                  setLocalError('');
                  clearError();
                }}
                className="hover:text-ink hover:underline"
              >
                Quên mật khẩu?
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setMode('signin');
                  setSubmitState('idle');
                  setLocalError('');
                  clearError();
                }}
                className="hover:text-ink hover:underline"
              >
                ← Quay lại đăng nhập
              </button>
            )}
            <a href="./signup.html" className="font-medium text-ink hover:underline">
              Chưa có tài khoản? Đăng ký
            </a>
          </div>
        </div>
      </main>
    </div>
  );
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <SignInPage />
  </StrictMode>,
);

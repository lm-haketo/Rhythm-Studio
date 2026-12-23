import '../styles/index.css';
import { StrictMode, useEffect, useMemo, useState, type FormEvent } from 'react';
import { createRoot } from 'react-dom/client';
import { ArrowLeft, Check, Disc3, Eye, EyeOff, LockKeyhole, Mail, UserRound } from 'lucide-react';
import { ThemeRevealToggle } from '../components/layout/ThemeRevealToggle';
import { Button } from '../components/ui/Button';
import { useAuthStore } from '../state/useAuthStore';

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function SignUpPage() {
  const status = useAuthStore((s) => s.status);
  const error = useAuthStore((s) => s.error);
  const clearError = useAuthStore((s) => s.clearError);
  const signUp = useAuthStore((s) => s.signUp);
  const initAuth = useAuthStore((s) => s.initAuth);

  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [consented, setConsented] = useState(false);
  const [submitState, setSubmitState] = useState<'idle' | 'success'>('idle');
  const [shake, setShake] = useState(false);
  const [localError, setLocalError] = useState('');

  useEffect(() => initAuth(), [initAuth]);

  const checks = useMemo(
    () => ({
      length: password.length >= 8,
      mixed: /[a-z]/.test(password) && /[A-Z]/.test(password),
      number: /\d/.test(password),
    }),
    [password],
  );
  const score = password
    ? Number(checks.length) +
      Number(checks.mixed) +
      Number(checks.number) +
      Number(/[!@#$%^&*(),.?":{}|<>_\-]/.test(password))
    : 0;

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
    if (!checks.length || !checks.mixed || !checks.number) {
      return showError('Mật khẩu cần tối thiểu 8 ký tự, gồm chữ hoa, chữ thường và số.');
    }
    if (!consented) {
      return showError('Vui lòng xác nhận đồng ý lưu tài khoản và đồng bộ dữ liệu trên Firebase.');
    }
    const ok = await signUp(email.trim(), password, displayName.trim() || undefined);
    if (ok) {
      setSubmitState('success');
      window.setTimeout(() => {
        window.location.href = './index.html';
      }, 700);
    } else {
      showError(useAuthStore.getState().error ?? 'Không thể tạo tài khoản.');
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
            href="./signin.html"
            className="rounded-lg border border-line px-3 py-1.5 text-xs font-medium text-ink-2 transition-colors hover:bg-hover hover:text-ink"
          >
            Đăng nhập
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
              <h1 className="text-xl font-bold tracking-tight text-ink">Tạo tài khoản mới</h1>
            </div>
          </div>

          <form onSubmit={(e) => void handleSubmit(e)} className="space-y-3.5" noValidate>
            <div className="u403-f">
              <UserRound className="h-4 w-4 shrink-0 text-ink-3" aria-hidden="true" />
              <div className="min-w-0 flex-1">
                <label htmlFor="signup-name" className="block text-[11px] font-medium text-ink-3">
                  Nghệ danh / Tên hiển thị (không bắt buộc)
                </label>
                <input
                  id="signup-name"
                  type="text"
                  autoComplete="nickname"
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  placeholder="MC / Rapper"
                  className="w-full bg-transparent text-sm text-ink outline-none placeholder:text-ink-3/60"
                />
              </div>
            </div>

            <div className={`u403-f ${activeError && shake ? 'u403-shake border-danger' : ''}`}>
              <Mail className="h-4 w-4 shrink-0 text-ink-3" aria-hidden="true" />
              <div className="min-w-0 flex-1">
                <label htmlFor="signup-email" className="block text-[11px] font-medium text-ink-3">
                  Email
                </label>
                <input
                  id="signup-email"
                  type="email"
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="rapper@example.com"
                  className="w-full bg-transparent text-sm text-ink outline-none placeholder:text-ink-3/60"
                />
              </div>
            </div>

            <div className={`u403-f ${activeError && shake ? 'u403-shake border-danger' : ''}`}>
              <LockKeyhole className="h-4 w-4 shrink-0 text-ink-3" aria-hidden="true" />
              <div className="min-w-0 flex-1">
                <label htmlFor="signup-password" className="block text-[11px] font-medium text-ink-3">
                  Mật khẩu
                </label>
                <input
                  id="signup-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="new-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Ít nhất 8 ký tự"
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

            {/* Lucian #404 4-segment password strength meter + 3 rules */}
            <div className="space-y-2 rounded-xl border border-line bg-well p-3">
              <div className="grid grid-cols-4 gap-1.5" aria-label="Độ mạnh mật khẩu">
                {[1, 2, 3, 4].map((seg) => (
                  <span
                    key={seg}
                    className={`u404-bar h-1.5 rounded-full transition-colors ${
                      score >= seg
                        ? score >= 3
                          ? 'bg-ok'
                          : 'bg-beat'
                        : 'bg-line'
                    }`}
                  />
                ))}
              </div>
              <ul className="space-y-1 text-xs text-ink-2">
                {[
                  [checks.length, 'Tối thiểu 8 ký tự'],
                  [checks.mixed, 'Gồm cả chữ hoa và chữ thường'],
                  [checks.number, 'Có ít nhất 1 chữ số'],
                ].map(([ok, label]) => (
                  <li key={String(label)} className="flex items-center gap-2">
                    <span
                      className={`inline-flex h-4 w-4 items-center justify-center rounded-full border ${
                        ok ? 'border-ok bg-ok/15 text-ok' : 'border-line text-ink-3'
                      }`}
                    >
                      <Check className="h-2.5 w-2.5" aria-hidden="true" />
                    </span>
                    <span className={ok ? 'text-ink' : 'text-ink-3'}>{label}</span>
                  </li>
                ))}
              </ul>
            </div>

            {/* Đồng ý rõ ràng theo Luật BVDLCN 91/2025/QH15 */}
            <label className="flex items-start gap-2.5 rounded-xl border border-line bg-well p-3 text-xs leading-relaxed text-ink-2">
              <input
                type="checkbox"
                checked={consented}
                onChange={(e) => setConsented(e.target.checked)}
                className="mt-0.5"
              />
              <span>
                Tôi đồng ý tạo tài khoản email và lưu trữ/đồng bộ dự án viết lời, kho vần, từ điển cá nhân lên Firebase Firestore (file beat vẫn chỉ lưu cục bộ trên máy).
              </span>
            </label>

            {activeError && (
              <p role="alert" className="text-xs font-medium text-danger">
                {activeError}
              </p>
            )}

            <Button
              type="submit"
              variant="primary"
              disabled={loading || !consented}
              className="h-11 w-full"
            >
              {submitState === 'success' ? (
                <>
                  <Check className="h-4 w-4" aria-hidden="true" />
                  Tạo tài khoản thành công
                </>
              ) : loading ? (
                'Đang tạo tài khoản…'
              ) : (
                'Tạo tài khoản'
              )}
            </Button>
          </form>

          <div className="mt-5 flex items-center justify-between border-t border-line pt-4 text-xs text-ink-2">
            <span>Hoặc tiếp tục dùng chế độ Khách cục bộ</span>
            <a href="./signin.html" className="font-medium text-ink hover:underline">
              Đã có tài khoản? Đăng nhập
            </a>
          </div>
        </div>
      </main>
    </div>
  );
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <SignUpPage />
  </StrictMode>,
);

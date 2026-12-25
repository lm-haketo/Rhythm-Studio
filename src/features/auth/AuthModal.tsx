import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { Check, Eye, EyeOff, LockKeyhole, Mail, RotateCcw, UserRound } from 'lucide-react';
import { Modal } from '../../components/ui/Modal';
import { Button } from '../../components/ui/Button';
import { useAuthStore } from '../../state/useAuthStore';
import { useUiStore } from '../../state/useUiStore';

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function AuthModal() {
  const open = useAuthStore((s) => s.authModalOpen);
  const mode = useAuthStore((s) => s.authModalMode);
  const status = useAuthStore((s) => s.status);
  const error = useAuthStore((s) => s.error);
  const setMode = useAuthStore((s) => s.setAuthModalMode);
  const close = useAuthStore((s) => s.closeAuthModal);
  const clearError = useAuthStore((s) => s.clearError);
  const signIn = useAuthStore((s) => s.signIn);
  const signUp = useAuthStore((s) => s.signUp);
  const resetPassword = useAuthStore((s) => s.resetPassword);
  const openLegal = useUiStore((s) => s.openLegalModal);

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [consented, setConsented] = useState(false);
  const [submitState, setSubmitState] = useState<'idle' | 'success'>('idle');
  const [shake, setShake] = useState(false);
  const [localError, setLocalError] = useState('');

  useEffect(() => {
    if (!open) return;
    setEmail('');
    setPassword('');
    setDisplayName('');
    setConsented(false);
    setSubmitState('idle');
    setLocalError('');
    clearError();
  }, [open, mode, clearError]);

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
  const title =
    mode === 'signup' ? 'Tạo tài khoản' : mode === 'reset' ? 'Khôi phục mật khẩu' : 'Đăng nhập';

  const showError = (message: string) => {
    setLocalError(message);
    setShake(false);
    requestAnimationFrame(() => setShake(true));
    window.setTimeout(() => setShake(false), 360);
  };

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setLocalError('');
    clearError();
    if (!emailPattern.test(email.trim())) return showError('Hãy nhập địa chỉ email hợp lệ.');
    if (mode === 'reset') {
      const ok = await resetPassword(email.trim());
      if (ok) setSubmitState('success');
      else showError(useAuthStore.getState().error ?? 'Không gửi được liên kết khôi phục.');
      return;
    }
    if (password.length < 8) return showError('Mật khẩu cần có ít nhất 8 ký tự.');
    if (mode === 'signup' && (!checks.length || !checks.mixed || !checks.number)) {
      return showError('Mật khẩu cần đủ 8 ký tự, có chữ hoa, chữ thường và số.');
    }
    if (mode === 'signup' && !consented) {
      return showError('Vui lòng xác nhận đã đọc thông tin về tài khoản và đồng bộ.');
    }
    const ok =
      mode === 'signup'
        ? await signUp(email.trim(), password, displayName.trim() || undefined)
        : await signIn(email.trim(), password);
    if (ok) setSubmitState('success');
    else showError(useAuthStore.getState().error ?? 'Không thể hoàn tất thao tác.');
  };

  return (
    <Modal
      open={open}
      onClose={close}
      title={title}
      subtitle="Rhythm Studio · Firebase Auth · Dữ liệu chỉ đồng bộ khi bạn đăng nhập"
      maxWidthClass="max-w-md"
    >
      {submitState === 'success' ? (
        <div role="status" className="flex flex-col items-center py-6 text-center">
          <span className="mb-3 flex h-11 w-11 items-center justify-center rounded-lg border border-ok/35 bg-ok/15 text-ok">
            <Check size={22} aria-hidden="true" />
          </span>
          <h3 className="text-base font-semibold text-ink">
            {mode === 'reset' ? 'Đã gửi hướng dẫn' : 'Đã xác thực phiên làm việc'}
          </h3>
          <p className="mt-1.5 max-w-xs text-xs leading-relaxed text-ink-2">
            {mode === 'reset'
              ? 'Nếu email đã đăng ký, bạn sẽ nhận được liên kết khôi phục mật khẩu.'
              : 'Tài khoản đã sẵn sàng đồng bộ dự án và kho vần cá nhân trong Rhythm Studio.'}
          </p>
          <Button className="mt-5" variant="primary" onClick={close}>
            Xong
          </Button>
        </div>
      ) : (
        <form
          className={`space-y-4 ${shake ? 'u403-shake' : ''}`}
          onSubmit={(e) => void submit(e)}
          noValidate
        >
          {localError || error ? (
            <p
              role="alert"
              className="rounded-lg border border-danger/40 bg-danger/10 px-3 py-2 text-xs font-medium text-danger"
            >
              {localError || error}
            </p>
          ) : null}

          {mode === 'signup' && (
            <label className="block text-xs font-medium text-ink-2">
              Tên hiển thị <span className="text-ink-3">(không bắt buộc)</span>
              <span className="studio-input mt-1 flex items-center gap-2 px-3 py-0">
                <UserRound size={15} className="shrink-0 text-ink-3" aria-hidden="true" />
                <input
                  autoComplete="name"
                  className="min-w-0 flex-1 bg-transparent py-2 text-sm text-ink outline-none"
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  placeholder="Nghệ danh hoặc tên của bạn"
                />
              </span>
            </label>
          )}

          <label className="block text-xs font-medium text-ink-2">
            Email
            <span className="studio-input mt-1 flex items-center gap-2 px-3 py-0">
              <Mail size={15} className="shrink-0 text-ink-3" aria-hidden="true" />
              <input
                required
                type="email"
                autoComplete="email"
                className="min-w-0 flex-1 bg-transparent py-2.5 text-sm text-ink outline-none"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="ten@email.com"
              />
            </span>
          </label>

          {mode !== 'reset' && (
            <label className="block text-xs font-medium text-ink-2">
              Mật khẩu
              <span className="studio-input mt-1 flex items-center gap-2 px-3 py-0">
                <LockKeyhole size={15} className="shrink-0 text-ink-3" aria-hidden="true" />
                <input
                  required
                  type={showPassword ? 'text' : 'password'}
                  autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
                  className="min-w-0 flex-1 bg-transparent py-2.5 text-sm text-ink outline-none"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Tối thiểu 8 ký tự"
                />
                <button
                  type="button"
                  className="rounded p-1 text-ink-3 hover:bg-hover hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-beat"
                  aria-label={showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                  onClick={() => setShowPassword((v) => !v)}
                >
                  {showPassword ? (
                    <EyeOff size={16} aria-hidden="true" />
                  ) : (
                    <Eye size={16} aria-hidden="true" />
                  )}
                </button>
              </span>
            </label>
          )}

          {mode === 'signup' && (
            <div className="space-y-2.5">
              <div
                aria-label={`Độ mạnh mật khẩu ${score} trên 4`}
                className="flex gap-1.5"
              >
                {[0, 1, 2, 3].map((i) => (
                  <span
                    key={i}
                    className={`h-1 flex-1 rounded-full transition-colors ${
                      i < score ? 'bg-ok' : 'bg-line'
                    }`}
                  />
                ))}
              </div>
              <ul className="grid gap-1 text-xs sm:grid-cols-2">
                <li className={checks.length ? 'text-ok' : 'text-ink-3'}>
                  <Check size={12} className="mr-1 inline" aria-hidden="true" />
                  Ít nhất 8 ký tự
                </li>
                <li className={checks.mixed ? 'text-ok' : 'text-ink-3'}>
                  <Check size={12} className="mr-1 inline" aria-hidden="true" />
                  Chữ hoa và chữ thường
                </li>
                <li className={checks.number ? 'text-ok' : 'text-ink-3'}>
                  <Check size={12} className="mr-1 inline" aria-hidden="true" />
                  Có ít nhất một số
                </li>
              </ul>
              <label className="studio-well flex items-start gap-2.5 rounded-lg p-3 text-xs leading-relaxed text-ink-2">
                <input
                  type="checkbox"
                  className="mt-0.5 accent-beat"
                  checked={consented}
                  onChange={(e) => setConsented(e.target.checked)}
                />
                <span>
                  Tôi đã đọc{' '}
                  <button
                    type="button"
                    className="font-semibold text-beat underline underline-offset-2"
                    onClick={() => openLegal('privacy')}
                  >
                    Chính sách quyền riêng tư (Luật 91/2025/QH15)
                  </button>
                  . Tôi hiểu tài khoản tùy chọn chỉ đồng bộ dự án, kho vần, từ điển cá nhân và thư
                  viện adlib lên Firebase; file audio beat không được tải lên.
                </span>
              </label>
            </div>
          )}

          {mode === 'reset' && (
            <p className="studio-well rounded-lg p-3 text-xs leading-relaxed text-ink-2">
              Nhập email tài khoản. Nếu email tồn tại, Firebase sẽ gửi liên kết đặt lại mật khẩu;
              ứng dụng không tiết lộ trạng thái đăng ký của địa chỉ đó.
            </p>
          )}

          <Button
            type="submit"
            variant="primary"
            className="w-full"
            disabled={loading || (mode === 'signup' && (!consented || score < 3))}
          >
            {loading
              ? 'Đang xử lý…'
              : mode === 'signup'
                ? 'Tạo tài khoản'
                : mode === 'reset'
                  ? 'Gửi liên kết khôi phục'
                  : 'Đăng nhập'}
          </Button>

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line pt-3 text-xs">
            {mode === 'signin' ? (
              <>
                <button
                  type="button"
                  className="text-ink-2 underline underline-offset-2 hover:text-ink"
                  onClick={() => setMode('reset')}
                >
                  <RotateCcw size={12} className="mr-1 inline" aria-hidden="true" />
                  Quên mật khẩu?
                </button>
                <button
                  type="button"
                  className="font-medium text-beat hover:underline"
                  onClick={() => setMode('signup')}
                >
                  Tạo tài khoản
                </button>
              </>
            ) : (
              <button
                type="button"
                className="text-ink-2 underline underline-offset-2 hover:text-ink"
                onClick={() => setMode('signin')}
              >
                Quay lại đăng nhập
              </button>
            )}
          </div>
        </form>
      )}
    </Modal>
  );
}

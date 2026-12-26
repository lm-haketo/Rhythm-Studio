/* Lucian UX/UI Prompt #062 · MIT License (c) 2026 Seokwoooo · https://lucianlabs.dev/uxui-prompt/#062 */
import React, { useEffect, useRef, useState } from 'react';
import { Disc3 } from 'lucide-react';
import './lucianAuth.css';

interface LucianSignInCardProps {
  initialEmail?: string;
  userEmail?: string | null;
  userDisplayName?: string | null;
  isAuthenticated?: boolean;
  authError?: string | null;
  onClearError?: () => void;
  onSignIn: (email: string, password: string) => Promise<boolean>;
  onSignOut?: () => Promise<void>;
  onForgotPassword: (email: string) => void;
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export const LucianSignInCard: React.FC<LucianSignInCardProps> = ({
  initialEmail = '',
  userEmail,
  userDisplayName,
  isAuthenticated = false,
  authError,
  onClearError,
  onSignIn,
  onSignOut,
  onForgotPassword,
}) => {
  const [email, setEmail] = useState(initialEmail);
  const [password, setPassword] = useState('');
  const [showPw, setShowPw] = useState(false);
  const [capsOn, setCapsOn] = useState(false);
  const [busy, setBusy] = useState(false);
  const [ok, setOk] = useState(false);
  const [isIn, setIsIn] = useState(isAuthenticated);
  const [shaking, setShaking] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);
  const [triesLeft, setTriesLeft] = useState(3);

  const rootRef = useRef<HTMLDivElement>(null);
  const pwRef = useRef<HTMLInputElement>(null);
  const backBtnRef = useRef<HTMLButtonElement>(null);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    if (isAuthenticated && !busy && !ok) {
      setIsIn(true);
    }
  }, [isAuthenticated, busy, ok]);

  useEffect(() => {
    return () => {
      if (timerRef.current) window.clearTimeout(timerRef.current);
    };
  }, []);

  const displayError = localError || authError;

  const triggerShake = () => {
    setShaking(false);
    window.requestAnimationFrame(() => {
      setShaking(true);
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy || ok) return;

    setLocalError(null);
    onClearError?.();

    const trimmedEmail = email.trim();
    if (!EMAIL_RE.test(trimmedEmail)) {
      setLocalError('Vui lòng nhập email hợp lệ.');
      triggerShake();
      return;
    }
    if (!password) {
      setLocalError('Vui lòng nhập mật khẩu.');
      triggerShake();
      pwRef.current?.focus();
      return;
    }

    setBusy(true);
    const success = await onSignIn(trimmedEmail, password);
    setBusy(false);

    if (success) {
      setOk(true);
      const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      timerRef.current = window.setTimeout(
        () => {
          setIsIn(true);
          window.setTimeout(() => backBtnRef.current?.focus({ preventScroll: true }), 50);
        },
        reduced ? 150 : 650,
      );
      return;
    }

    const nextLeft = Math.max(0, triesLeft - 1);
    setTriesLeft(nextLeft);
    if (!authError) {
      setLocalError(
        nextLeft > 0
          ? `Sai thông tin đăng nhập · còn ${nextLeft} lần thử`
          : 'Vui lòng thử lại sau hoặc đặt lại mật khẩu',
      );
    }
    triggerShake();
    pwRef.current?.select();
  };

  const handleUseAnother = async () => {
    if (timerRef.current) window.clearTimeout(timerRef.current);
    if (onSignOut && isAuthenticated) {
      await onSignOut();
    }
    setIsIn(false);
    setOk(false);
    setBusy(false);
    setTriesLeft(3);
    setPassword('');
    setLocalError(null);
    onClearError?.();
    window.setTimeout(() => pwRef.current?.focus({ preventScroll: true }), 50);
  };

  const greetingName = userDisplayName || (userEmail ? userEmail.split('@')[0] : 'Nghệ sĩ');

  return (
    <div
      ref={rootRef}
      className={`u062${shaking ? ' shake' : ''}${isIn ? ' is-in' : ''}`}
      onAnimationEnd={(e) => {
        if (e.target === rootRef.current) setShaking(false);
      }}
    >
      <form
        className="u062-pane u062-login"
        noValidate
        onSubmit={handleSubmit}
        aria-hidden={isIn}
      >
        <span className="u062-logo" aria-hidden="true">
          <Disc3 size={22} />
        </span>
        <h3>Đăng nhập</h3>
        <p>Tiếp tục phiên sáng tác với Rhythm Studio</p>

        <div className={`u062-f${displayError && !EMAIL_RE.test(email.trim()) ? ' bad' : ''}`}>
          <label htmlFor="signin-email">Email</label>
          <div className="u062-box">
            <input
              id="signin-email"
              type="email"
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                setLocalError(null);
                onClearError?.();
              }}
              placeholder="artist@example.com"
              autoComplete="username"
              spellCheck={false}
            />
          </div>
        </div>

        <div className={`u062-f u062-pw${displayError ? ' bad' : ''}`}>
          <label htmlFor="signin-password">Mật khẩu</label>
          <span className={`u062-caps${capsOn ? ' on' : ''}`} aria-live="polite">
            Đang bật Caps Lock
          </span>
          <div className="u062-box">
            <input
              ref={pwRef}
              id="signin-password"
              type={showPw ? 'text' : 'password'}
              value={password}
              onChange={(e) => {
                setPassword(e.target.value);
                setLocalError(null);
                onClearError?.();
              }}
              onKeyUp={(e) => {
                if (typeof e.getModifierState === 'function') {
                  setCapsOn(e.getModifierState('CapsLock'));
                }
              }}
              placeholder="Nhập mật khẩu"
              autoComplete="current-password"
              aria-invalid={displayError ? 'true' : undefined}
              aria-describedby="signin-error-msg"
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
          <div className="u062-err">
            <span id="signin-error-msg" role="alert">
              {displayError ?? ''}
            </span>
          </div>
        </div>

        <div className="u062-row">
          <button
            type="button"
            onClick={() => {
              onClearError?.();
              onForgotPassword(email.trim());
            }}
          >
            Quên mật khẩu?
          </button>
        </div>

        <button
          className={`u062-go${busy ? ' busy' : ''}${ok ? ' ok' : ''}`}
          type="submit"
          aria-label={busy ? 'Đang kiểm tra' : ok ? 'Đã đăng nhập' : undefined}
        >
          <span>Đăng nhập</span>
          <i aria-hidden="true" />
          <svg viewBox="0 0 26 26" aria-hidden="true">
            <path d="M6 13.5l4.5 4.5L20 8.5" />
          </svg>
        </button>

        <div className="u062-foot">
          <span>Chưa có tài khoản?</span>
          <a href="./signup.html">Đăng ký ngay</a>
        </div>
      </form>

      <div className="u062-pane u062-hi" aria-hidden={!isIn}>
        <span className="u062-av" aria-hidden="true" />
        <h3>Chào mừng, {greetingName}</h3>
        <p>{userEmail || email || 'Phiên đăng nhập đã sẵn sàng'}</p>
        <div className="u062-hi-actions">
          <a
            href="./index.html"
            className="u062-hi-primary"
            tabIndex={isIn ? 0 : -1}
          >
            Vào Rhythm Studio
          </a>
          <button
            ref={backBtnRef}
            type="button"
            className="u062-hi-secondary"
            tabIndex={isIn ? 0 : -1}
            onClick={handleUseAnother}
          >
            Dùng tài khoản khác
          </button>
        </div>
      </div>
    </div>
  );
};

/* Lucian UX/UI Prompt #405 · MIT License (c) 2026 Seokwoooo · https://lucianlabs.dev/uxui-prompt/#405 */
import React, { useEffect, useRef, useState } from 'react';
import { Disc3 } from 'lucide-react';
import './lucianAuth.css';

interface LucianPasswordResetProps {
  initialEmail?: string;
  authError?: string | null;
  onClearError?: () => void;
  onSendReset: (email: string) => Promise<boolean>;
  onBack: () => void;
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const COOL_SECONDS = 20;
const RING_CIRCUMFERENCE = 62.8;

export const LucianPasswordReset: React.FC<LucianPasswordResetProps> = ({
  initialEmail = '',
  authError,
  onClearError,
  onSendReset,
  onBack,
}) => {
  const [email, setEmail] = useState(initialEmail);
  const [focused, setFocused] = useState(false);
  const [hasError, setHasError] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);
  const [shaking, setShaking] = useState(false);
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [liveStatus, setLiveStatus] = useState('');

  const boxRef = useRef<HTMLDivElement>(null);
  const sendBtnRef = useRef<HTMLButtonElement>(null);
  const resendBtnRef = useRef<HTMLButtonElement>(null);
  const planeRef = useRef<HTMLSpanElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const tickRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (tickRef.current) window.clearInterval(tickRef.current);
    };
  }, []);

  const isUp = focused || email.length > 0;
  const displayError = localError || authError;

  const flyPlane = (fromEl: HTMLElement | null) => {
    const rm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const plane = planeRef.current;
    const box = boxRef.current;
    if (rm || !plane || !box || !fromEl || typeof plane.animate !== 'function') return;

    const r = fromEl.getBoundingClientRect();
    const bb = box.getBoundingClientRect();
    const k = box.offsetWidth / (bb.width || 1);
    const x = (r.left + r.width / 2 - bb.left - bb.width / 2) * k;
    const y = (r.top + r.height / 2 - bb.top - bb.height / 2) * k;

    plane.animate(
      [
        { opacity: 0, transform: `translate(${x}px,${y}px) rotate(10deg) scale(.6)` },
        {
          opacity: 1,
          transform: `translate(${x + 10}px,${y - 18}px) rotate(-6deg) scale(1.1)`,
          offset: 0.2,
        },
        {
          opacity: 1,
          transform: `translate(${x + 70}px,${y - 70}px) rotate(-18deg) scale(1)`,
          offset: 0.6,
        },
        { opacity: 0, transform: `translate(${x + 150}px,${y - 150}px) rotate(-30deg) scale(.55)` },
      ],
      { duration: 1000, easing: 'cubic-bezier(.3,.1,.4,1)' },
    );
  };

  const startCooldown = () => {
    if (tickRef.current) window.clearInterval(tickRef.current);
    setSecondsLeft(COOL_SECONDS);
    tickRef.current = window.setInterval(() => {
      setSecondsLeft((prev) => {
        const next = prev - 1;
        if (next <= 0) {
          if (tickRef.current) window.clearInterval(tickRef.current);
          tickRef.current = null;
          return 0;
        }
        return next;
      });
    }, 1000);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (sending) return;

    setLocalError(null);
    onClearError?.();

    const trimmed = email.trim();
    if (!EMAIL_RE.test(trimmed)) {
      setHasError(true);
      setLocalError('Vui lòng nhập email hợp lệ.');
      setShaking(false);
      window.requestAnimationFrame(() => setShaking(true));
      inputRef.current?.focus();
      return;
    }

    setSending(true);
    const ok = await onSendReset(trimmed);
    setSending(false);

    if (!ok) {
      setHasError(true);
      setShaking(false);
      window.requestAnimationFrame(() => setShaking(true));
      return;
    }

    flyPlane(sendBtnRef.current);
    const rm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    window.setTimeout(
      () => {
        setSent(true);
        setLiveStatus('Đã gửi liên kết đặt lại mật khẩu');
        startCooldown();
      },
      rm ? 40 : 280,
    );
  };

  const handleResend = async () => {
    if (secondsLeft > 0 || sending) return;
    setSending(true);
    const ok = await onSendReset(email.trim());
    setSending(false);
    if (ok) {
      flyPlane(resendBtnRef.current);
      setLiveStatus('Đã gửi lại email khôi phục');
      startCooldown();
    }
  };

  const handleChangeEmail = () => {
    if (tickRef.current) window.clearInterval(tickRef.current);
    setSent(false);
    setSecondsLeft(0);
    setHasError(false);
    setLocalError(null);
    onClearError?.();
    window.setTimeout(() => inputRef.current?.focus(), 60);
  };

  const ringOffset =
    secondsLeft > 0
      ? (RING_CIRCUMFERENCE * (1 - secondsLeft / COOL_SECONDS)).toFixed(1)
      : '0';

  return (
    <div className={`u405${sent ? ' is-sent' : ''}`}>
      <div className="u405-head">
        <span className="u062-logo" aria-hidden="true">
          <Disc3 size={22} />
        </span>
        <h3>Quên mật khẩu</h3>
        <p>Nhập email tài khoản để nhận liên kết đặt lại mật khẩu từ Rhythm Studio.</p>
      </div>

      <div ref={boxRef} className="u405-box">
        <form className="u405-a" noValidate onSubmit={handleSubmit}>
          <div
            className={`u405-f${focused ? ' is-f' : ''}${isUp ? ' is-up' : ''}${
              hasError || displayError ? ' is-err' : ''
            }${shaking ? ' is-shake' : ''}`}
            onAnimationEnd={() => setShaking(false)}
          >
            <input
              ref={inputRef}
              id="reset-email"
              className="u405-in"
              type="email"
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                setHasError(false);
                setLocalError(null);
                onClearError?.();
              }}
              onFocus={() => setFocused(true)}
              onBlur={() => setFocused(false)}
              autoComplete="email"
              spellCheck={false}
              aria-invalid={hasError || displayError ? 'true' : undefined}
            />
            <label htmlFor="reset-email">Email</label>
          </div>

          <p className="u405-err-msg" role="alert">
            {displayError ?? ''}
          </p>

          <button ref={sendBtnRef} type="submit" className="u405-send" disabled={sending}>
            {sending ? 'Đang gửi...' : 'Gửi liên kết đặt lại'}
          </button>
        </form>

        <div className="u405-b" aria-hidden={!sent}>
          <svg className="u405-env" viewBox="0 0 72 60" aria-hidden="true">
            <rect className="bk" x="6" y="16" width="60" height="40" rx="6" />
            <g className="letter">
              <rect className="lt" x="14" y="6" width="44" height="34" rx="4" />
              <path className="ln" d="M21 15h22M21 21h30M21 27h18" />
            </g>
            <path
              className="fr"
              d="M6 22v28a6 6 0 0 0 6 6h48a6 6 0 0 0 6-6V22L38.6 40.6a4.5 4.5 0 0 1-5.2 0z"
            />
            <path
              className="fl"
              d="M8 17.5c-1.2-.9-.6-1.5.9-1.5h54.2c1.5 0 2.1.6.9 1.5L38.4 37a4 4 0 0 1-4.8 0z"
            />
          </svg>
          <b>Kiểm tra email của bạn</b>
          <span className="u405-to">
            <span className="u405-em">{email.trim()}</span>
            <button
              type="button"
              className="u405-chg"
              aria-label="Đổi địa chỉ email"
              onClick={handleChangeEmail}
            >
              Đổi
            </button>
          </span>
          <button
            ref={resendBtnRef}
            type="button"
            className={`u405-re${secondsLeft <= 0 ? ' is-ready' : ''}`}
            disabled={secondsLeft > 0 || sending}
            aria-label={secondsLeft > 0 ? `Gửi lại sau ${secondsLeft} giây` : 'Gửi lại'}
            onClick={handleResend}
          >
            <span className="u405-ring" aria-hidden="true">
              <svg viewBox="0 0 26 26">
                <circle className="tr" cx="13" cy="13" r="10" />
                <circle
                  className="pr"
                  cx="13"
                  cy="13"
                  r="10"
                  style={{ strokeDashoffset: ringOffset }}
                />
              </svg>
              <em>{secondsLeft > 0 ? secondsLeft : ''}</em>
              <i />
            </span>
            <span className="u405-rl">Gửi lại</span>
          </button>
        </div>

        <span ref={planeRef} className="u405-plane" aria-hidden="true">
          <svg viewBox="0 0 30 30">
            <path className="p1" d="M3 14.2 27 4l-7.6 21.6-5.4-6.2z" />
            <path className="p2" d="M14 19.4 27 4 11.2 17.6l1.6 6.4z" />
          </svg>
        </span>
      </div>

      <button type="button" className="u405-back" onClick={onBack}>
        Quay lại đăng nhập
      </button>

      <p className="u405-live" role="status">
        {liveStatus}
      </p>
    </div>
  );
};

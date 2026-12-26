import { useEffect, useRef, useState } from 'react';
import '../../styles/lucianWidgets.css';

export interface MorphActionButtonProps {
  label: string;
  busyLabel?: string;
  okLabel?: string;
  onAction: () => void | Promise<boolean | void>;
  disabled?: boolean;
  className?: string;
}

type MorphState = 'idle' | 'busy' | 'ok';

const CIRCLE_PX = 44;

function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || !window.matchMedia) return false;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/**
 * Lucian #438 — Morphing pill action button.
 * Idle pill -> 44px circle spinner -> emerald checkmark + expanding ring -> idle pill.
 */
export function MorphActionButton({
  label,
  busyLabel = 'Đang xử lý…',
  okLabel = 'Đã hoàn tất',
  onAction,
  disabled = false,
  className = '',
}: MorphActionButtonProps) {
  const [state, setState] = useState<MorphState>('idle');
  const [widthPx, setWidthPx] = useState<number | undefined>(undefined);
  const [statusText, setStatusText] = useState('');

  const btnRef = useRef<HTMLButtonElement | null>(null);
  const idleWidthRef = useRef<number | undefined>(undefined);
  const timersRef = useRef<number[]>([]);
  const rafRef = useRef<number | null>(null);
  const mountedRef = useRef(true);

  const clearTimers = () => {
    for (const id of timersRef.current) {
      window.clearTimeout(id);
    }
    timersRef.current = [];
    if (rafRef.current !== null) {
      window.cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
  };

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      clearTimers();
    };
  }, []);

  const schedule = (fn: () => void, ms: number) => {
    const id = window.setTimeout(() => {
      if (mountedRef.current) fn();
    }, ms);
    timersRef.current.push(id);
  };

  const handleClick = async () => {
    if (disabled || state !== 'idle') return;
    clearTimers();

    const reduced = prefersReducedMotion();
    const measured = btnRef.current?.getBoundingClientRect().width;
    const startW = measured ? Math.ceil(measured) : undefined;
    idleWidthRef.current = startW;

    if (startW) {
      setWidthPx(startW);
    }

    setState('busy');
    setStatusText(busyLabel);

    const startTime = Date.now();
    if (!reduced) {
      rafRef.current = window.requestAnimationFrame(() => {
        if (!mountedRef.current) return;
        setWidthPx(CIRCLE_PX);
      });
    } else {
      setWidthPx(CIRCLE_PX);
    }

    let ok = true;
    try {
      const result = await onAction();
      if (result === false) ok = false;
    } catch {
      ok = false;
    }

    if (!mountedRef.current) return;

    const elapsed = Date.now() - startTime;
    const minBusyMs = reduced ? 0 : 380;
    const waitMs = Math.max(0, minBusyMs - elapsed);

    schedule(() => {
      if (!ok) {
        setState('idle');
        setStatusText('');
        if (idleWidthRef.current) setWidthPx(idleWidthRef.current);
        schedule(() => setWidthPx(undefined), reduced ? 0 : 380);
        return;
      }

      setState('ok');
      setStatusText(okLabel);

      schedule(() => {
        setState('idle');
        if (idleWidthRef.current) setWidthPx(idleWidthRef.current);
        schedule(() => {
          setWidthPx(undefined);
          setStatusText('');
        }, reduced ? 0 : 380);
      }, reduced ? 700 : 1150);
    }, waitMs);
  };

  return (
    <>
      <button
        ref={btnRef}
        type="button"
        data-s={state}
        disabled={disabled}
        aria-busy={state === 'busy'}
        onClick={() => void handleClick()}
        style={widthPx !== undefined ? { width: `${widthPx}px` } : undefined}
        className={`u438 ${className}`.trim()}
      >
        <span className="u438-lbl">{label}</span>
        <span className="u438-spin" aria-hidden="true" />
        <svg
          className="u438-ok"
          viewBox="0 0 24 24"
          aria-hidden="true"
        >
          <path d="M5 12.5l4.6 4.6L19 7.5" />
        </svg>
        <span className="u438-ring" aria-hidden="true" />
      </button>
      <span className="u438-sr" role="status" aria-live="polite">
        {statusText}
      </span>
    </>
  );
}

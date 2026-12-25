import { X } from 'lucide-react';
import { useUiStore } from '../../state/useUiStore';

const LED = {
  info: 'bg-info text-info',
  ok: 'bg-ok text-ok',
  warn: 'bg-warn text-warn',
  danger: 'bg-danger text-danger',
} as const;

const BORDER = {
  info: 'border-info/35',
  ok: 'border-ok/40',
  warn: 'border-warn/40',
  danger: 'border-danger/45',
} as const;

export function ToastBar() {
  const toast = useUiStore((s) => s.toast);
  const clearToast = useUiStore((s) => s.clearToast);

  if (!toast) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className={`studio-glass fixed bottom-16 right-4 z-50 flex max-w-sm items-center gap-3 rounded-lg px-3.5 py-2.5 text-xs text-ink md:bottom-4 ${BORDER[toast.kind]}`}
    >
      <span className={`studio-led ${LED[toast.kind]}`} aria-hidden="true" />
      <span className="leading-snug">{toast.text}</span>
      <button
        type="button"
        onClick={clearToast}
        aria-label="Đóng thông báo"
        className="ml-auto rounded p-0.5 text-ink-3 transition-colors hover:bg-hover hover:text-ink"
      >
        <X className="h-3.5 w-3.5" aria-hidden="true" />
      </button>
    </div>
  );
}

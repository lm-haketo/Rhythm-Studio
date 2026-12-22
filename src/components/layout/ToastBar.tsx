import { X } from 'lucide-react';
import { useUiStore } from '../../state';

const TONE = {
  info: 'border-info/40 bg-elevated text-ink',
  ok: 'border-ok/50 bg-elevated text-ink',
  warn: 'border-warn/50 bg-elevated text-ink',
  danger: 'border-danger/50 bg-elevated text-ink',
} as const;

export function ToastBar() {
  const toast = useUiStore((s) => s.toast);
  const clearToast = useUiStore((s) => s.clearToast);

  if (!toast) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className={`ux-toast-in ux-surface-glass fixed bottom-16 right-4 z-50 flex max-w-sm items-center gap-3 rounded-lg border px-3.5 py-2.5 text-xs md:bottom-4 ${TONE[toast.kind]}`}
    >
      <span className="leading-snug">{toast.text}</span>
      <button
        type="button"
        onClick={clearToast}
        aria-label="Đóng thông báo"
        className="text-ink-3 hover:text-ink"
      >
        <X className="h-3.5 w-3.5" />
      </button>
    </div>
  );
}

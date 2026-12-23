import { useEffect, useId, useRef, useState } from 'react';

export interface DeleteConfirmDialogProps {
  open: boolean;
  title: string;
  description: string;
  confirmLabel?: string;
  cancelLabel?: string;
  onConfirm: () => Promise<void> | void;
  onClose: () => void;
}

/**
 * Lucian UX/UI Prompt #436 — Animated Delete Confirmation Dialog (MIT License © Seokwoooo).
 * Nắp thùng rác mở ra -> tài liệu rơi vào thùng -> thùng rác nảy nhẹ trước khi xóa.
 */
export function DeleteConfirmDialog({
  open,
  title,
  description,
  confirmLabel = 'Xóa vĩnh viễn',
  cancelLabel = 'Hủy',
  onConfirm,
  onClose,
}: DeleteConfirmDialogProps) {
  const [deleting, setDeleting] = useState(false);
  const cancelRef = useRef<HTMLButtonElement>(null);
  const okRef = useRef<HTMLButtonElement>(null);
  const uid = useId().replace(/:/g, '');

  useEffect(() => {
    if (!open) {
      setDeleting(false);
      return;
    }
    cancelRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !deleting) {
        e.preventDefault();
        onClose();
      } else if (e.key === 'Tab') {
        if (e.shiftKey && document.activeElement === cancelRef.current) {
          e.preventDefault();
          okRef.current?.focus();
        } else if (!e.shiftKey && document.activeElement === okRef.current) {
          e.preventDefault();
          cancelRef.current?.focus();
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, deleting, onClose]);

  if (!open) return null;

  const handleConfirm = async () => {
    if (deleting) return;
    setDeleting(true);
    const rm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    await new Promise((r) => window.setTimeout(r, rm ? 120 : 1050));
    await onConfirm();
    setDeleting(false);
    onClose();
  };

  return (
    <div
      className={`u436 fixed inset-0 z-50 flex items-center justify-center bg-[var(--scrim-bg)] p-4 backdrop-blur-sm ${
        deleting ? 'is-del' : ''
      }`}
      onMouseDown={(e) => {
        if (e.target === e.currentTarget && !deleting) onClose();
      }}
    >
      <div
        className="u436-d"
        role="alertdialog"
        aria-modal="true"
        aria-labelledby={`${uid}-title`}
        aria-describedby={`${uid}-desc`}
      >
        <div className="u436-ic" aria-hidden="true">
          <svg viewBox="0 0 32 32">
            <defs>
              <clipPath id={`${uid}-c`}>
                <rect x="-10" y="-30" width="52" height="40.5" />
              </clipPath>
            </defs>
            <g clipPath={`url(#${uid}-c)`}>
              <g className="doc">
                <path d="M12.5 -1.5h5l3 3v8h-8z" />
                <path d="M14.5 3.5h3.5M14.5 6h3.5" strokeWidth="1.2" />
              </g>
            </g>
            <g className="lid">
              <path d="M5.5 9.5h21" />
              <path d="M12.5 9V7a1.5 1.5 0 0 1 1.5-1.5h4A1.5 1.5 0 0 1 19.5 7v2" />
            </g>
            <g className="bd">
              <path d="M8 10.5l1.3 14.6a2.4 2.4 0 0 0 2.4 2.2h8.6a2.4 2.4 0 0 0 2.4-2.2L24 10.5" />
              <path d="M13.5 15v7.5M18.5 15v7.5" />
            </g>
          </svg>
        </div>

        <h3 id={`${uid}-title`} className="m-0 text-[17px] font-bold tracking-tight">
          {title}
        </h3>
        <p id={`${uid}-desc`} className="mb-5 mt-1.5 text-[13px] leading-relaxed text-ink-2">
          {description}
        </p>

        <div className="u436-bs">
          <button
            ref={cancelRef}
            type="button"
            className="u436-no"
            disabled={deleting}
            onClick={onClose}
          >
            {cancelLabel}
          </button>
          <button
            ref={okRef}
            type="button"
            className="u436-ok"
            disabled={deleting}
            onClick={() => void handleConfirm()}
          >
            {deleting ? 'Đang xóa…' : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}

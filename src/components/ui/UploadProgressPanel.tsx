import { useId, useState } from 'react';
import { AlertCircle, Check, ChevronDown, RotateCw, X } from 'lucide-react';
import '../../styles/lucianWidgets.css';

export type UploadFileItem = {
  id: string;
  name: string;
  sizeMb: number;
  ext: string;
  color: string;
  progress: number;
  state: 'uploading' | 'ok' | 'error';
};

export interface UploadProgressPanelProps {
  items: UploadFileItem[];
  onRetry?: (id: string) => void;
  onClear?: () => void;
  className?: string;
}

const RING_RADIUS = 12;
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;

/**
 * Lucian #075 — Collapsible upload progress panel with circular SVG progress ring,
 * per-file colored extension badge, progress bar, checkmark, and retry button.
 */
export function UploadProgressPanel({
  items,
  onRetry,
  onClear,
  className = '',
}: UploadProgressPanelProps) {
  const [folded, setFolded] = useState(false);
  const bodyId = useId();

  if (items.length === 0) return null;

  const total = items.length;
  const doneCount = items.filter((item) => item.state === 'ok').length;
  const errorCount = items.filter((item) => item.state === 'error').length;
  const allDone = doneCount === total;
  const hasError = errorCount > 0;

  const overallPct = Math.round(
    items.reduce((sum, item) => {
      const p = item.state === 'ok' ? 100 : Math.max(0, Math.min(100, item.progress));
      return sum + p;
    }, 0) / total,
  );
  const dashOffset = RING_CIRCUMFERENCE * (1 - overallPct / 100);
  const totalMb = items.reduce((sum, item) => sum + item.sizeMb, 0);

  let title = `Đang xử lý ${doneCount}/${total} tệp`;
  if (allDone) {
    title = `Hoàn tất ${total} tệp`;
  } else if (hasError) {
    title = `${errorCount} tệp gặp lỗi`;
  }

  const rootClass = [
    'u075',
    folded ? 'is-fold' : '',
    allDone ? 'is-done' : '',
    hasError ? 'has-err' : '',
    className,
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <section className={rootClass} aria-label="Tiến trình tải tệp">
      <div className="u075-hd">
        <div className="u075-ring-wrap" aria-hidden="true">
          <svg className="u075-ring" viewBox="0 0 30 30">
            <circle className="u075-ring-bg" cx="15" cy="15" r={RING_RADIUS} />
            <circle
              className="u075-ring-fg"
              cx="15"
              cy="15"
              r={RING_RADIUS}
              strokeDasharray={RING_CIRCUMFERENCE}
              strokeDashoffset={dashOffset}
            />
          </svg>
          <span className="u075-ring-ic">
            {allDone ? (
              <Check className="h-3.5 w-3.5" strokeWidth={2.75} />
            ) : hasError ? (
              <AlertCircle className="h-3.5 w-3.5" strokeWidth={2.4} />
            ) : (
              `${overallPct}`
            )}
          </span>
        </div>

        <div className="u075-hd-meta">
          <p className="u075-title">{title}</p>
          <p className="u075-sub">
            {totalMb.toFixed(1)} MB · {overallPct}%
          </p>
        </div>

        <div className="u075-hd-acts">
          {onClear && (
            <button
              type="button"
              className="u075-icbtn"
              onClick={onClear}
              aria-label="Xóa danh sách tải tệp"
              title="Xóa danh sách"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          )}
          <button
            type="button"
            className="u075-icbtn"
            aria-expanded={!folded}
            aria-controls={bodyId}
            aria-label={folded ? 'Mở rộng danh sách tệp' : 'Thu gọn danh sách tệp'}
            title={folded ? 'Mở rộng' : 'Thu gọn'}
            onClick={() => setFolded((prev) => !prev)}
          >
            <ChevronDown className="u075-chev h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </div>

      <div className="u075-body" id={bodyId}>
        <div className="u075-list">
          {items.map((item) => {
            const pct = Math.round(Math.max(0, Math.min(100, item.progress)));
            return (
              <div key={item.id} className="u075-row" data-state={item.state}>
                <span
                  className="u075-ext"
                  style={{
                    color: item.color,
                    backgroundColor: `color-mix(in srgb, ${item.color} 14%, transparent)`,
                    borderColor: `color-mix(in srgb, ${item.color} 38%, transparent)`,
                  }}
                >
                  {item.ext.slice(0, 4)}
                </span>

                <div className="u075-file">
                  <div className="u075-fname-row">
                    <span className="u075-fname" title={item.name}>
                      {item.name}
                    </span>
                    <span className="u075-fsize">{item.sizeMb.toFixed(1)} MB</span>
                  </div>
                  <div className="u075-bar" aria-hidden="true">
                    <div
                      className="u075-fill"
                      style={{ width: `${item.state === 'ok' ? 100 : pct}%` }}
                    />
                  </div>
                </div>

                <div className="u075-st">
                  {item.state === 'ok' ? (
                    <span className="u075-ok" aria-label={`Hoàn tất ${item.name}`}>
                      <Check className="h-3.5 w-3.5" strokeWidth={2.75} aria-hidden="true" />
                    </span>
                  ) : item.state === 'error' ? (
                    <button
                      type="button"
                      className="u075-retry"
                      onClick={() => onRetry?.(item.id)}
                      aria-label={`Thử lại ${item.name}`}
                      title="Thử lại"
                      disabled={!onRetry}
                    >
                      <RotateCw className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  ) : (
                    <span className="u075-pct">{pct}%</span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}

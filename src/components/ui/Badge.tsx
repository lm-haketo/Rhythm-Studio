import type { ReactNode } from 'react';

export type BadgeTone = 'neutral' | 'beat' | 'ok' | 'warn' | 'danger' | 'info';

const TONE: Record<BadgeTone, string> = {
  neutral: 'bg-elevated text-ink-2 border-line',
  beat: 'bg-beat/15 text-beat border-beat/35',
  ok: 'bg-ok/15 text-ok border-ok/35',
  warn: 'bg-warn/15 text-warn border-warn/35',
  danger: 'bg-danger/15 text-danger border-danger/35',
  info: 'bg-info/15 text-info border-info/35',
};

export function Badge({
  tone = 'neutral',
  className = '',
  children,
}: {
  tone?: BadgeTone;
  className?: string;
  children: ReactNode;
}) {
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-xs font-medium leading-tight backdrop-blur-sm transition-colors ${TONE[tone]} ${className}`}
    >
      {children}
    </span>
  );
}

import type { ReactNode } from 'react';

export type BadgeTone = 'neutral' | 'beat' | 'ok' | 'warn' | 'danger' | 'info';

const TONE: Record<BadgeTone, string> = {
  neutral: 'bg-elevated/90 text-ink-2 border-white/10',
  beat: 'bg-beat/15 text-[#FCD34D] border-beat/35',
  ok: 'bg-ok/15 text-[#6EE7B7] border-ok/35',
  warn: 'bg-warn/15 text-[#FDBA74] border-warn/35',
  danger: 'bg-danger/15 text-[#FCA5A5] border-danger/40',
  info: 'bg-info/15 text-[#7DD3FC] border-info/35',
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
      className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-md border px-2 py-0.5 text-[11px] font-medium leading-tight ${TONE[tone]} ${className}`}
    >
      {children}
    </span>
  );
}

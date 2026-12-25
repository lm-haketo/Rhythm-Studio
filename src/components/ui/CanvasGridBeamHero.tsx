import type { ReactNode } from 'react';

const MEASURE_BARS = ['01', '02', '03', '04'] as const;

/**
 * Architectural Studio Masthead — Zero-JS-loop studio header surface.
 * Replaces continuous <canvas> beam animation with static 4/4 measure-bar rule marks
 * and warm studio lamp surface depth.
 */
export function CanvasGridBeamHero({
  className = '',
  children,
}: {
  className?: string;
  children: ReactNode;
}) {
  return (
    <section
      className={`relative overflow-hidden rounded-xl border border-line bg-panel px-5 py-6 sm:px-7 sm:py-7 ${className}`}
      style={{
        boxShadow: 'inset 0 1px 0 var(--surface-rim), var(--surface-shadow)',
        backgroundImage:
          'radial-gradient(75% 85% at 0% 0%, rgb(var(--c-beat) / 0.06), transparent 68%)',
      }}
    >
      {/* Static 4/4 measure-bar architectural ruler */}
      <div
        aria-hidden="true"
        className="pointer-events-none mb-5 flex items-center justify-between gap-3 border-b border-line/80 pb-2.5 select-none"
      >
        <div className="grid min-w-0 flex-1 grid-cols-4 gap-2 sm:gap-3">
          {MEASURE_BARS.map((bar) => (
            <div key={bar} className="flex items-end gap-1.5 min-w-0">
              <span className="h-2.5 w-px shrink-0 bg-beat/65" />
              <span className="font-mono text-[10px] leading-none tracking-wider text-ink-3 tabular-nums">
                {bar}
              </span>
              <div className="mb-0.5 hidden flex-1 items-end justify-evenly sm:flex">
                <span className="h-1.5 w-px bg-line" />
                <span className="h-1.5 w-px bg-line" />
                <span className="h-1.5 w-px bg-line" />
              </div>
            </div>
          ))}
        </div>
        <span className="shrink-0 font-mono text-[10px] leading-none tracking-[0.14em] text-ink-3 tabular-nums">
          4/4 · BAR RULE
        </span>
      </div>

      <div className="relative z-10 min-w-0">{children}</div>
    </section>
  );
}

import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';

/**
 * Lucian UX/UI #228 — Cursor-lit glowing card borders.
 * Một listener trên lưới cập nhật trực tiếp CSS vars (--cx, --cy, --o)
 * cho từng card con để ánh sáng lan qua khe hở giữa các card mà không re-render React.
 */
export function SpotlightGrid({
  className = '',
  children,
}: {
  className?: string;
  children: ReactNode;
}) {
  const gridRef = useRef<HTMLDivElement>(null);

  const handlePointerMove = useCallback((e: React.PointerEvent<HTMLDivElement>) => {
    const grid = gridRef.current;
    if (!grid) return;
    const cards = grid.querySelectorAll<HTMLElement>('[data-spotlight-card]');
    cards.forEach((card) => {
      const rect = card.getBoundingClientRect();
      card.style.setProperty('--cx', `${e.clientX - rect.left}px`);
      card.style.setProperty('--cy', `${e.clientY - rect.top}px`);
      card.style.setProperty('--o', '1');
    });
  }, []);

  const handlePointerLeave = useCallback(() => {
    const grid = gridRef.current;
    if (!grid) return;
    const cards = grid.querySelectorAll<HTMLElement>('[data-spotlight-card]');
    cards.forEach((card) => {
      card.style.setProperty('--o', '0');
    });
  }, []);

  return (
    <div
      ref={gridRef}
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      className={className}
    >
      {children}
    </div>
  );
}

export function SpotlightCard({
  onClick,
  className = '',
  innerClassName = '',
  delayMs = 0,
  children,
}: {
  onClick?: () => void;
  className?: string;
  innerClassName?: string;
  delayMs?: number;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      data-spotlight-card=""
      onClick={onClick}
      style={delayMs ? { animationDelay: `${delayMs}ms` } : undefined}
      className={`ux-spotlight-card ux-rise group w-full text-left ${className}`}
    >
      <div className={`ux-spotlight-inner flex h-full flex-col p-4 ${innerClassName}`}>
        {children}
      </div>
    </button>
  );
}

export interface SlidingTabItem<T extends string> {
  id: T;
  label: string;
  shortLabel?: string;
  title?: string;
  icon?: ReactNode;
}

/**
 * Lucian UX/UI #039 — Sliding pill tabs với spring indicator & điều hướng phím mũi tên.
 */
export function SlidingPillTabs<T extends string>({
  items,
  value,
  onChange,
  ariaLabel,
  role = 'tablist',
  size = 'md',
  className = '',
  pillClassName = '',
}: {
  items: ReadonlyArray<SlidingTabItem<T>>;
  value: T;
  onChange: (id: T) => void;
  ariaLabel?: string;
  role?: 'tablist' | 'group';
  size?: 'sm' | 'md';
  className?: string;
  pillClassName?: string;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const btnRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const [pill, setPill] = useState<{ left: number; width: number; ready: boolean }>({
    left: 0,
    width: 0,
    ready: false,
  });

  const measure = useCallback(() => {
    const el = btnRefs.current[value];
    if (!el) return;
    setPill({
      left: el.offsetLeft,
      width: el.offsetWidth,
      ready: true,
    });
  }, [value]);

  useLayoutEffect(() => {
    measure();
  }, [measure, items]);

  useEffect(() => {
    if (typeof ResizeObserver === 'undefined') return;
    const container = containerRef.current;
    if (!container) return;
    const ro = new ResizeObserver(() => measure());
    ro.observe(container);
    return () => ro.disconnect();
  }, [measure]);

  const handleKeyDown = (e: React.KeyboardEvent, idx: number) => {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    e.preventDefault();
    const nextIdx =
      e.key === 'ArrowRight'
        ? (idx + 1) % items.length
        : (idx - 1 + items.length) % items.length;
    const nextItem = items[nextIdx];
    if (!nextItem) return;
    onChange(nextItem.id);
    btnRefs.current[nextItem.id]?.focus();
  };

  return (
    <div
      ref={containerRef}
      role={role}
      aria-label={ariaLabel}
      className={`relative inline-flex items-center rounded-lg border border-line bg-canvas/85 p-0.5 ${className}`}
    >
      {pill.ready && pill.width > 0 && (
        <span
          aria-hidden="true"
          style={{
            width: `${pill.width}px`,
            transform: `translateX(${pill.left - 2}px)`,
            transition:
              'transform 0.42s var(--ux-spring), width 0.42s var(--ux-spring)',
          }}
          className={`pointer-events-none absolute bottom-0.5 left-0.5 top-0.5 rounded-md bg-elevated shadow-sm ring-1 ring-white/10 ${pillClassName}`}
        />
      )}

      {items.map((item, idx) => {
        const active = item.id === value;
        const tabRole = role === 'tablist' ? 'tab' : undefined;
        return (
          <button
            key={item.id}
            ref={(node) => {
              btnRefs.current[item.id] = node;
            }}
            type="button"
            role={tabRole}
            aria-selected={role === 'tablist' ? active : undefined}
            aria-pressed={role === 'group' ? active : undefined}
            title={item.title ?? item.label}
            onClick={() => onChange(item.id)}
            onKeyDown={(e) => handleKeyDown(e, idx)}
            className={`relative z-10 inline-flex shrink-0 items-center justify-center gap-1 rounded-md font-medium transition-colors duration-200 ${
              size === 'sm' ? 'px-2 py-0.5 text-[11px]' : 'px-2.5 py-1 text-xs'
            } ${active ? 'text-ink' : 'text-ink-3 hover:text-ink-2'}`}
          >
            {item.icon}
            <span>{item.shortLabel ?? item.label}</span>
          </button>
        );
      })}
    </div>
  );
}

/**
 * Lucian UX/UI #226 + #252 + #263 + #419 — Grid-beam Hero Background.
 * Lưới tối phản hồi theo con trỏ + các vệt beam ánh sáng ấm chạy dọc/ngang theo đường lưới.
 */
export function GridBeamHero({
  className = '',
  children,
}: {
  className?: string;
  children: ReactNode;
}) {
  const heroRef = useRef<HTMLElement>(null);

  const handlePointerMove = useCallback((e: React.PointerEvent<HTMLElement>) => {
    const el = heroRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    el.style.setProperty('--mx', `${e.clientX - rect.left}px`);
    el.style.setProperty('--my', `${e.clientY - rect.top}px`);
  }, []);

  const handlePointerLeave = useCallback(() => {
    const el = heroRef.current;
    if (!el) return;
    el.style.setProperty('--mx', '-260px');
    el.style.setProperty('--my', '-260px');
  }, []);

  return (
    <section
      ref={heroRef}
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      className={`ux-grid-hero ux-rise rounded-studio border border-line bg-panel/95 p-5 shadow-studio sm:p-7 ${className}`}
    >
      {/* Lớp lưới nền & lưới sáng theo con trỏ */}
      <div className="ux-grid-hero-dim" aria-hidden="true" />
      <div className="ux-grid-hero-lit" aria-hidden="true" />

      {/* Vệt sáng chạy theo đường lưới (ẩn khi prefers-reduced-motion) */}
      <div className="ux-beam-layer pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
        <span className="ux-beam-h" style={{ top: '36px', animationDelay: '0s' }} />
        <span className="ux-beam-h" style={{ top: '144px', animationDelay: '2.8s' }} />
        <span className="ux-beam-v" style={{ left: '180px', animationDelay: '1.1s' }} />
        <span className="ux-beam-v" style={{ left: '65%', animationDelay: '4.1s' }} />
      </div>

      {/* Hào quang ambient phía sau tiêu đề */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -left-16 -top-20 h-64 w-64 rounded-full bg-beat/15 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-24 right-10 h-56 w-56 rounded-full bg-info/10 blur-3xl"
      />

      <div className="relative z-10">{children}</div>
    </section>
  );
}

/**
 * 4 thanh Equalizer nhỏ phản ánh trạng thái phát trên TopStudioBar.
 */
export function LiveEqualizer({ active }: { active: boolean }) {
  const heights = ['45%', '90%', '62%', '80%'];
  const delays = ['0ms', '180ms', '90ms', '260ms'];
  return (
    <span
      aria-hidden="true"
      className="inline-flex h-3.5 items-end gap-[2px] px-0.5"
    >
      {heights.map((h, i) => (
        <span
          key={i}
          style={{
            height: active ? h : '30%',
            animationDelay: delays[i],
          }}
          className={`w-[2px] rounded-full transition-all duration-200 ${
            active ? 'ux-eq-bar bg-beat' : 'bg-ink-3/50'
          }`}
        />
      ))}
    </span>
  );
}

/**
 * Lucian UX/UI #002 — Magnetic Arrow CTA Button.
 * Hút nhẹ theo con trỏ bằng CSS transform trực tiếp, vòng tròn màu loang khi hover.
 */
export function MagneticArrowButton({
  onClick,
  children,
  className = '',
}: {
  onClick?: () => void;
  children: ReactNode;
  className?: string;
}) {
  const wrapRef = useRef<HTMLDivElement>(null);

  const handleMove = useCallback((e: React.PointerEvent<HTMLDivElement>) => {
    const el = wrapRef.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    const dx = ((e.clientX - (r.left + r.width / 2)) / r.width) * 10;
    const dy = ((e.clientY - (r.top + r.height / 2)) / r.height) * 6;
    el.style.transform = `translate3d(${dx.toFixed(1)}px, ${dy.toFixed(1)}px, 0)`;
  }, []);

  const handleLeave = useCallback(() => {
    if (wrapRef.current) {
      wrapRef.current.style.transform = 'translate3d(0, 0, 0)';
    }
  }, []);

  return (
    <div
      ref={wrapRef}
      onPointerMove={handleMove}
      onPointerLeave={handleLeave}
      style={{ transition: 'transform 0.55s var(--ux-spring, cubic-bezier(0.34,1.45,0.64,1))' }}
      className="inline-block"
    >
      <button type="button" onClick={onClick} className={`u002-btn ${className}`}>
        <span className="u002-fill" aria-hidden="true" />
        <span>{children}</span>
        <span className="u002-arrow" aria-hidden="true">
          <svg width="15" height="15" viewBox="0 0 16 16" fill="none">
            <path
              d="M3.5 8h9m0 0L9 4.5M12.5 8L9 11.5"
              stroke="currentColor"
              strokeWidth="1.75"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </span>
      </button>
    </div>
  );
}

/**
 * Lucian UX/UI #237 — Line-by-line Mask Reveal Headline.
 */
export function MaskRevealLine({
  delayMs = 0,
  className = '',
  children,
}: {
  delayMs?: number;
  className?: string;
  children: ReactNode;
}) {
  return (
    <span className={`u237-ln ${className}`}>
      <span className="u237-in" style={delayMs ? { animationDelay: `${delayMs}ms` } : undefined}>
        {children}
      </span>
    </span>
  );
}

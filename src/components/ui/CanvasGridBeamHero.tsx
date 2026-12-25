import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';

interface Beam {
  v: boolean;
  l: number;
  p: number;
  d: number;
  sp: number;
  len: number;
  c: string;
}

const COLORS = ['129,140,248', '45,212,191', '244,114,182'] as const;
const MEASURE_BARS = ['01', '02', '03', '04'] as const;

/**
 * Lucian UX/UI Prompt #226 — Interactive Grid-Beam Canvas Hero (MIT License © 2026 Seokwoooo).
 * Kết hợp lưới 34px sáng theo con trỏ (--mx/--my) và các tia beam chạy trên <canvas>,
 * hỗ trợ Dark/Light mode, tự tạm dừng khi ra khỏi viewport (IntersectionObserver) và
 * tôn trọng prefers-reduced-motion.
 */
export function CanvasGridBeamHero({
  className = '',
  children,
}: {
  className?: string;
  children: ReactNode;
}) {
  const rootRef = useRef<HTMLElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [size, setSize] = useState({ w: 800, h: 240 });

  useEffect(() => {
    const el = rootRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver((entries) => {
      const rect = entries[0]?.contentRect;
      if (rect && rect.width > 0 && rect.height > 0) {
        const w = Math.round(rect.width);
        const h = Math.round(rect.height);
        setSize((prev) => (prev.w === w && prev.h === h ? prev : { w, h }));
      }
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    const root = rootRef.current;
    const cv = canvasRef.current;
    if (!root || !cv) return;
    const cx = cv.getContext('2d');
    if (!cx) return;

    const rm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const W = size.w;
    const H = size.h;
    const C = 34;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    cv.width = W * dpr;
    cv.height = H * dpr;
    cx.setTransform(dpr, 0, 0, dpr, 0, 0);

    let beams: Beam[] = [];
    let acc = 0;

    const spawn = () => {
      const v = Math.random() < 0.5;
      const maxCols = Math.max(2, Math.floor((v ? W : H) / C));
      const line = (1 + Math.floor(Math.random() * (maxCols - 1))) * C - 1;
      const dir = Math.random() < 0.5 ? 1 : -1;
      beams.push({
        v,
        l: line,
        p: dir > 0 ? -60 : (v ? H : W) + 60,
        d: dir,
        sp: 110 + Math.random() * 90,
        len: 50 + Math.random() * 40,
        c: COLORS[Math.floor(Math.random() * COLORS.length)]!,
      });
    };

    const draw = () => {
      cx.clearRect(0, 0, W, H);
      for (const b of beams) {
        const x0 = b.v ? b.l : b.p - b.d * b.len;
        const y0 = b.v ? b.p - b.d * b.len : b.l;
        const x1 = b.v ? b.l : b.p;
        const y1 = b.v ? b.p : b.l;
        const g = cx.createLinearGradient(x0, y0, x1, y1);
        g.addColorStop(0, `rgba(${b.c},0)`);
        g.addColorStop(1, `rgba(${b.c},0.92)`);
        cx.strokeStyle = g;
        cx.lineWidth = 1.6;
        cx.beginPath();
        cx.moveTo(x0 + 0.5, y0 + 0.5);
        cx.lineTo(x1 + 0.5, y1 + 0.5);
        cx.stroke();
        cx.fillStyle = `rgba(${b.c},1)`;
        cx.shadowColor = `rgba(${b.c},1)`;
        cx.shadowBlur = 8;
        cx.beginPath();
        cx.arc(x1 + 0.5, y1 + 0.5, 1.8, 0, Math.PI * 2);
        cx.fill();
        cx.shadowBlur = 0;
      }
    };

    for (let i = 0; i < 4; i++) {
      spawn();
      beams[i]!.p = (beams[i]!.v ? H : W) * (0.2 + i * 0.18);
    }
    draw();
    if (rm) return;

    let raf = 0;
    let last = performance.now();
    let vis = true;

    const frame = (now: number) => {
      raf = 0;
      if (!root.isConnected || !vis) return;
      const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
      last = now;
      acc += dt;
      if (acc > 0.42 && beams.length < 9) {
        acc = 0;
        spawn();
      }
      for (const b of beams) {
        b.p += b.d * b.sp * dt;
      }
      beams = beams.filter((b) => {
        const lim = (b.v ? H : W) + 70;
        return b.d > 0 ? b.p < lim : b.p > -70;
      });
      draw();
      raf = requestAnimationFrame(frame);
    };

    const run = () => {
      if (!raf && vis) {
        last = performance.now();
        raf = requestAnimationFrame(frame);
      }
    };

    let io: IntersectionObserver | null = null;
    if ('IntersectionObserver' in window) {
      io = new IntersectionObserver((es) => {
        vis = es[0]?.isIntersecting ?? true;
        run();
      });
      io.observe(root);
    }
    run();

    return () => {
      if (raf) cancelAnimationFrame(raf);
      io?.disconnect();
    };
  }, [size.w, size.h]);

  const handlePointerMove = useCallback((e: React.PointerEvent<HTMLElement>) => {
    const el = rootRef.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    el.style.setProperty('--mx', `${(e.clientX - r.left).toFixed(0)}px`);
    el.style.setProperty('--my', `${(e.clientY - r.top).toFixed(0)}px`);
  }, []);

  const handlePointerLeave = useCallback(() => {
    const el = rootRef.current;
    if (!el) return;
    el.style.setProperty('--mx', '-260px');
    el.style.setProperty('--my', '-260px');
  }, []);

  return (
    <section
      ref={rootRef}
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      className={`u226-hero px-5 py-6 sm:px-7 sm:py-7 ${className}`}
    >
      <div className="u226-gd" aria-hidden="true" />
      <div className="u226-gl" aria-hidden="true" />
      <canvas ref={canvasRef} className="u226-cv" aria-hidden="true" />
      <div className="u226-glow" aria-hidden="true" />

      {/* Subtle 4/4 measure-bar architectural ruler */}
      <div
        aria-hidden="true"
        className="pointer-events-none relative z-10 mb-5 flex items-center justify-between gap-3 border-b border-line/80 pb-2.5 select-none"
      >
        <div className="grid min-w-0 flex-1 grid-cols-4 gap-2 sm:gap-3">
          {MEASURE_BARS.map((bar) => (
            <div key={bar} className="flex min-w-0 items-end gap-1.5">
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

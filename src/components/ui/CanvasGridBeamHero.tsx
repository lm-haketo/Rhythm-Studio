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

const COLORS = ['129,140,248', '45,212,191', '244,114,182'];

/**
 * Lucian UX/UI Prompt #226 — Grid-beam hero background (MIT License © Seokwoooo).
 * Vẽ các tia sáng lướt trên lưới 34px bằng <canvas>, tự thích ứng Light/Dark & reduced-motion.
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
  const [size, setSize] = useState({ w: 800, h: 220 });

  useEffect(() => {
    const el = rootRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver((entries) => {
      const rect = entries[0]?.contentRect;
      if (rect && rect.width > 0 && rect.height > 0) {
        setSize({ w: Math.round(rect.width), h: Math.round(rect.height) });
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
        sp: 95 + Math.random() * 85,
        len: 50 + Math.random() * 45,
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
        g.addColorStop(1, `rgba(${b.c},0.42)`);
        cx.strokeStyle = g;
        cx.lineWidth = 1.25;
        cx.beginPath();
        cx.moveTo(x0 + 0.5, y0 + 0.5);
        cx.lineTo(x1 + 0.5, y1 + 0.5);
        cx.stroke();
        cx.fillStyle = `rgba(${b.c},0.55)`;
        cx.shadowColor = `rgba(${b.c},0.4)`;
        cx.shadowBlur = 4;
        cx.beginPath();
        cx.arc(x1 + 0.5, y1 + 0.5, 1.7, 0, Math.PI * 2);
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
      if (!vis) return;
      const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
      last = now;
      acc += dt;
      if (acc > 0.48 && beams.length < 8) {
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
      className={`u226-hero px-6 py-7 sm:px-8 sm:py-9 ${className}`}
    >
      <div className="u226-gd" aria-hidden="true" />
      <div className="u226-gl" aria-hidden="true" />
      <canvas ref={canvasRef} className="u226-cv" aria-hidden="true" />
      <div className="u226-glow" aria-hidden="true" />
      <div className="relative z-10">{children}</div>
    </section>
  );
}

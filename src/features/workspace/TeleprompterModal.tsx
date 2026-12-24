import { useEffect, useRef, useState } from 'react';
import { Pause, Play, RotateCcw, X } from 'lucide-react';
import { Button } from '../../components/ui/Button';
import type { LyricSection } from '../../shared/types';

interface TeleprompterModalProps {
  title: string;
  bpm: number;
  sections: LyricSection[];
  sectionLabel: Record<string, string>;
  onClose: () => void;
}

export function TeleprompterModal({
  title,
  bpm,
  sections,
  sectionLabel,
  onClose,
}: TeleprompterModalProps) {
  const [fontSize, setFontSize] = useState(28);
  const [playing, setPlaying] = useState(false);
  const [scrollBpm, setScrollBpm] = useState(bpm || 90);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if (e.key === ' ' && e.target === document.body) {
        e.preventDefault();
        setPlaying((p) => !p);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  useEffect(() => {
    if (!playing) return;
    let rafId = 0;
    let lastTime = performance.now();

    const tick = (now: number) => {
      const dt = (now - lastTime) / 1000;
      lastTime = now;
      const el = scrollRef.current;
      if (el) {
        // Approximate 1 bar = 4 beats; scroll smoothly proportional to BPM
        const pxPerSec = (scrollBpm / 60) * (fontSize * 0.65);
        el.scrollTop += pxPerSec * dt;
        if (el.scrollTop + el.clientHeight >= el.scrollHeight - 2) {
          setPlaying(false);
          return;
        }
      }
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [playing, scrollBpm, fontSize]);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Chế độ Teleprompter"
      className="fixed inset-0 z-50 flex flex-col bg-canvas/98 text-ink backdrop-blur-sm"
    >
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-line bg-panel/80 px-5 py-3">
        <div className="flex items-center gap-3">
          <span className="rounded-md bg-amber-400/15 px-2 py-0.5 font-mono text-[11px] font-medium text-amber-300">
            TELEPROMPTER
          </span>
          <h2 className="text-sm font-semibold text-ink">{title}</h2>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <label className="flex items-center gap-2 text-xs text-ink-2">
            <span>Cỡ chữ</span>
            <input
              type="range"
              min={18}
              max={44}
              value={fontSize}
              onChange={(e) => setFontSize(Number(e.target.value))}
              className="w-24 accent-amber-400"
            />
            <span className="w-8 font-mono text-[11px] text-ink-3">{fontSize}px</span>
          </label>

          <label className="flex items-center gap-2 text-xs text-ink-2">
            <span>BPM</span>
            <input
              type="number"
              min={50}
              max={200}
              value={scrollBpm}
              onChange={(e) => setScrollBpm(Math.max(50, Math.min(200, Number(e.target.value) || 90)))}
              className="studio-input h-7 w-16 px-2 text-center font-mono text-xs"
            />
          </label>

          <Button
            size="sm"
            variant={playing ? 'secondary' : 'primary'}
            onClick={() => setPlaying((p) => !p)}
          >
            {playing ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
            {playing ? 'Tạm dừng' : 'Tự cuộn'}
          </Button>

          <Button
            size="sm"
            variant="ghost"
            aria-label="Về đầu bài"
            onClick={() => {
              setPlaying(false);
              if (scrollRef.current) scrollRef.current.scrollTop = 0;
            }}
          >
            <RotateCcw className="h-3.5 w-3.5" />
          </Button>

          <Button size="sm" variant="ghost" aria-label="Đóng Teleprompter" onClick={onClose}>
            <X className="h-4 w-4" />
          </Button>
        </div>
      </header>

      <div ref={scrollRef} className="flex-1 overflow-y-auto px-6 py-12 sm:px-12">
        <div className="mx-auto max-w-3xl space-y-10 pb-48">
          {sections.map((sec) => (
            <section key={sec.id} className="space-y-3">
              <div className="flex items-center gap-2 border-b border-line/60 pb-2">
                <span className="rounded bg-elevated px-2 py-0.5 font-mono text-[11px] uppercase text-ink-3">
                  {sectionLabel[sec.type] ?? sec.type}
                </span>
                <h3 className="text-sm font-semibold text-ink-2">{sec.title}</h3>
              </div>
              <div className="space-y-2.5" style={{ fontSize: `${fontSize}px`, lineHeight: 1.55 }}>
                {sec.lines.map((line) => (
                  <p key={line.id} className="font-medium tracking-tight text-ink">
                    {line.text.trim() ? (
                      line.text
                    ) : (
                      <span className="text-ink-3/40">…</span>
                    )}
                  </p>
                ))}
              </div>
            </section>
          ))}
        </div>
      </div>
    </div>
  );
}

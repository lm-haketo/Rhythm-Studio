import { useEffect, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Check,
  Columns2,
  Hand,
  Music,
  Pause,
  Play,
  RotateCcw,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { transposeKeySignature } from '../../engines/chord';
import { clampBpm, getBeatsPerBar, MAX_BPM, MIN_BPM } from '../../shared/timing';
import type { BeatGridConfig, LyricSection, TimeSignature } from '../../shared/types';
import { useFlowStore } from '../../state/useFlowStore';
import { useUiStore } from '../../state/useUiStore';
import { ChordInlineText } from './ChordInlineText';

export const DEFAULT_STAGE_FONT_SIZE = 24;
export const MIN_STAGE_FONT_SIZE = 14;
export const MAX_STAGE_FONT_SIZE = 48;

export function clampStageFontSize(size: number): number {
  if (!Number.isFinite(size)) return DEFAULT_STAGE_FONT_SIZE;
  return Math.min(MAX_STAGE_FONT_SIZE, Math.max(MIN_STAGE_FONT_SIZE, Math.round(size)));
}

export function getStageBeatCount(sig: TimeSignature): number {
  return Math.max(1, getBeatsPerBar(sig));
}

export interface TeleprompterModalProps {
  title: string;
  beatGrid: BeatGridConfig;
  musicalKey?: string;
  sections: LyricSection[];
  sectionLabel: Record<string, string>;
  onClose: () => void;
  onUpdateBpm?: (bpm: number) => void;
  onApplyTranspose?: (semitones: number) => void | Promise<void>;
  onOpenKeyPresets?: () => void;
  disableEscapeClose?: boolean;
}

export function TeleprompterModal({
  title,
  beatGrid,
  musicalKey,
  sections,
  sectionLabel,
  onClose,
  onUpdateBpm,
  onApplyTranspose,
  onOpenKeyPresets,
  disableEscapeClose = false,
}: TeleprompterModalProps) {
  const fontSize = useUiStore((s) => clampStageFontSize(s.prefs.stageFontSize ?? DEFAULT_STAGE_FONT_SIZE));
  const splitColumn = useUiStore((s) => s.prefs.stageSplitColumn ?? true);
  const metronomeEnabled = useUiStore((s) => s.prefs.metronomeEnabled);
  const updatePrefs = useUiStore((s) => s.updatePrefs);

  const transport = useFlowStore((s) => s.transport);
  const syncBeatGrid = useFlowStore((s) => s.syncBeatGrid);
  const toggleFlowPlay = useFlowStore((s) => s.togglePlay);
  const setMetronome = useFlowStore((s) => s.setMetronome);
  const tapTempo = useFlowStore((s) => s.tapTempo);

  const [playing, setPlaying] = useState(false);
  const [scrollBpm, setScrollBpm] = useState(() => clampBpm(beatGrid.bpm));
  const [previewSemitones, setPreviewSemitones] = useState(0);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setScrollBpm(clampBpm(beatGrid.bpm));
    syncBeatGrid(beatGrid);
  }, [beatGrid, syncBeatGrid]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !disableEscapeClose) onClose();
      if (e.key === ' ' && e.target === document.body) {
        e.preventDefault();
        setPlaying((p) => !p);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose, disableEscapeClose]);

  useEffect(() => {
    if (!playing) return;
    let rafId = 0;
    let lastTime = performance.now();

    const tick = (now: number) => {
      const dt = (now - lastTime) / 1000;
      lastTime = now;
      const el = scrollRef.current;
      if (el) {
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

  const beatCount = getStageBeatCount(beatGrid.timeSignature);
  const activeBeat = transport.isPlaying
    ? ((transport.position.beat - 1) % beatCount) + 1
    : 0;
  const timeSigLabel = `${beatGrid.timeSignature.numerator}/${beatGrid.timeSignature.denominator}`;

  const displayedKey =
    musicalKey && previewSemitones !== 0
      ? transposeKeySignature(musicalKey, previewSemitones)
      : musicalKey;

  const handleBpmChange = (raw: number) => {
    const next = clampBpm(raw);
    setScrollBpm(next);
    syncBeatGrid({ ...beatGrid, bpm: next });
    onUpdateBpm?.(next);
  };

  const handleTapTempo = () => {
    const res = tapTempo();
    if (res) {
      const next = clampBpm(res.bpm);
      setScrollBpm(next);
      onUpdateBpm?.(next);
    }
  };

  const handleApplyTranspose = async () => {
    if (previewSemitones === 0 || !onApplyTranspose) return;
    await onApplyTranspose(previewSemitones);
    setPreviewSemitones(0);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Chế độ sân khấu"
      className="fixed inset-0 z-50 flex flex-col bg-canvas/[0.92] text-ink backdrop-blur-xl"
    >
      {/* Subtle stage spotlight behind the teleprompter lyrics */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top,rgba(245,158,11,0.09),transparent_58%)]"
      />

      {/* Only the Close button stays pinned at top-right */}
      <Button
        size="sm"
        variant="secondary"
        aria-label="Đóng chế độ sân khấu"
        title="Đóng chế độ sân khấu (Esc)"
        onClick={onClose}
        className="absolute right-4 top-3 z-20 h-9 w-9 rounded-full border border-line bg-panel/90 p-0 shadow-lg backdrop-blur-md hover:border-beat/50 hover:bg-elevated"
      >
        <X className="h-4 w-4" aria-hidden="true" />
      </Button>

      {/* Prominent Teleprompter Lyrics Stage */}
      <div ref={scrollRef} className="relative z-10 flex-1 overflow-y-auto px-4 pb-32 pt-14 sm:px-8 sm:pt-12">
        <div
          data-testid="stage-lyrics-container"
          className={
            splitColumn
              ? 'mx-auto max-w-6xl space-y-8 rounded-2xl border border-line/70 bg-panel/65 px-5 py-6 shadow-[0_24px_64px_-28px_rgba(0,0,0,0.6)] backdrop-blur-sm sm:px-10 sm:py-9 md:columns-2 md:gap-12'
              : 'mx-auto max-w-3xl space-y-10 rounded-2xl border border-line/70 bg-panel/65 px-5 py-6 shadow-[0_24px_64px_-28px_rgba(0,0,0,0.6)] backdrop-blur-sm sm:px-10 sm:py-9'
          }
        >
          {sections.map((sec) => (
            <section key={sec.id} className="break-inside-avoid space-y-3.5">
              <div className="flex items-center gap-2.5 border-b border-line/60 border-l-2 border-l-beat pb-2 pl-3">
                <span className="rounded-md border border-beat/30 bg-beat/15 px-2 py-0.5 font-mono text-[11px] font-semibold uppercase text-amber-700 dark:text-amber-300">
                  {sectionLabel[sec.type] ?? sec.type}
                </span>
                <h3 className="text-sm font-semibold tracking-wide text-ink">{sec.title}</h3>
              </div>
              <div className="space-y-3" style={{ fontSize: `${fontSize}px`, lineHeight: 1.55 }}>
                {sec.lines.map((line) => (
                  <p key={line.id} className="font-semibold tracking-tight text-ink">
                    {line.text.trim() ? (
                      <ChordInlineText
                        text={line.text}
                        transposeSemitones={previewSemitones}
                      />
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

      {/* Bottom Stage Dock (all teleprompter & transport controls) */}
      <footer className="relative z-20 flex flex-wrap items-center justify-between gap-2.5 border-t border-line bg-panel/95 px-3 py-2.5 shadow-[0_-12px_36px_rgba(0,0,0,0.3)] backdrop-blur-md sm:px-5">
        {/* Left: Stage badge, title, clickable Key badge, live beat dots */}
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          <span className="rounded-md border border-amber-500/30 bg-amber-500/15 px-2 py-0.5 font-mono text-[11px] font-semibold text-amber-700 dark:text-amber-300">
            SÂN KHẤU
          </span>
          <h2 className="max-w-[160px] truncate text-sm font-semibold text-ink sm:max-w-[220px]">
            {title}
          </h2>

          {/* Clickable Key badge */}
          <button
            type="button"
            onClick={onOpenKeyPresets}
            title="Mở quản lý giọng & preset chuyển giọng"
            className="inline-flex items-center gap-1 rounded-lg border border-amber-500/35 bg-amber-500/15 px-2 py-1 font-mono text-xs font-semibold text-amber-800 transition-colors hover:bg-amber-500/25 dark:border-amber-400/35 dark:bg-amber-400/15 dark:text-amber-200 dark:hover:bg-amber-400/25"
          >
            <Music className="h-3 w-3" aria-hidden="true" />
            <span>{displayedKey || 'Chọn giọng'}</span>
            {previewSemitones !== 0 && (
              <span className="text-[10px] opacity-80">
                ({previewSemitones > 0 ? `+${previewSemitones}` : previewSemitones})
              </span>
            )}
          </button>

          {/* Visual beat dots synced to useFlowStore */}
          <div
            className="flex items-center gap-2 rounded-lg border border-line bg-well px-2.5 py-1"
            aria-label={`Nhịp ${timeSigLabel}`}
          >
            <span className="font-mono text-[11px] font-medium text-ink-3">{timeSigLabel}</span>
            <div className="flex items-center gap-1.5" role="group" aria-label="Đèn nhịp">
              {Array.from({ length: beatCount }, (_, idx) => {
                const beatNum = idx + 1;
                const isDownbeat = beatNum === 1;
                const isActive = activeBeat === beatNum;
                return (
                  <span
                    key={beatNum}
                    data-beat-dot={beatNum}
                    data-accent={isDownbeat ? 'true' : 'false'}
                    data-active={isActive ? 'true' : 'false'}
                    className={`rounded-full transition-all duration-75 ${
                      isDownbeat ? 'h-3 w-3' : 'h-2.5 w-2.5'
                    } ${
                      isActive
                        ? isDownbeat
                          ? 'scale-125 bg-amber-400 shadow-[0_0_10px_rgba(251,191,36,0.75)]'
                          : 'scale-110 bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.65)]'
                        : isDownbeat
                          ? 'border border-amber-400/60 bg-amber-400/20'
                          : 'bg-ink-3/30'
                    }`}
                  />
                );
              })}
            </div>
            <button
              type="button"
              aria-label={transport.isPlaying ? 'Dừng nhịp beat' : 'Chạy nhịp beat'}
              onClick={() => void toggleFlowPlay()}
              className="rounded p-0.5 text-ink-2 hover:bg-hover hover:text-ink"
              title={transport.isPlaying ? 'Dừng nhịp' : 'Chạy nhịp'}
            >
              {transport.isPlaying ? (
                <Pause className="h-3 w-3" aria-hidden="true" />
              ) : (
                <Play className="h-3 w-3" aria-hidden="true" />
              )}
            </button>
            <button
              type="button"
              aria-label={metronomeEnabled ? 'Tắt metronome' : 'Bật metronome'}
              onClick={() => setMetronome(!metronomeEnabled)}
              className={`rounded p-0.5 transition-colors hover:bg-hover ${
                metronomeEnabled ? 'text-beat' : 'text-ink-3 hover:text-ink'
              }`}
              title={metronomeEnabled ? 'Metronome đang bật' : 'Metronome đang tắt'}
            >
              {metronomeEnabled ? (
                <Volume2 className="h-3 w-3" aria-hidden="true" />
              ) : (
                <VolumeX className="h-3 w-3" aria-hidden="true" />
              )}
            </button>
          </div>
        </div>

        {/* Right: Transpose, Font Zoom, 2-Column, BPM + Tap Tempo, Auto-scroll, Reset */}
        <div className="flex flex-wrap items-center gap-2">
          {/* Live preview transpose controls */}
          <div className="flex items-center gap-1 rounded-lg border border-line bg-well px-1.5 py-0.5">
            <button
              type="button"
              aria-label="Hạ nửa cung (xem trước)"
              onClick={() => setPreviewSemitones((v) => Math.max(-11, v - 1))}
              className="rounded p-1 text-ink-2 hover:bg-hover hover:text-ink"
              title="Hạ 1 bán cung (xem trước)"
            >
              <ArrowDown className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
            <span
              data-testid="stage-transpose-delta"
              className="min-w-[2.25rem] text-center font-mono text-[11px] font-medium text-ink-2"
            >
              {previewSemitones > 0 ? `+${previewSemitones}` : `${previewSemitones}`}
            </span>
            <button
              type="button"
              aria-label="Tăng nửa cung (xem trước)"
              onClick={() => setPreviewSemitones((v) => Math.min(11, v + 1))}
              className="rounded p-1 text-ink-2 hover:bg-hover hover:text-ink"
              title="Tăng 1 bán cung (xem trước)"
            >
              <ArrowUp className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
            {previewSemitones !== 0 && onApplyTranspose && (
              <Button
                size="sm"
                variant="primary"
                onClick={() => void handleApplyTranspose()}
                className="ml-1 h-6 px-2 text-[11px]"
              >
                <Check className="h-3 w-3" aria-hidden="true" />
                Áp dụng vào bài
              </Button>
            )}
          </div>

          {/* Font zoom 14..48px + 1-click Reset (24px) */}
          <div className="flex items-center gap-1.5 text-xs text-ink-2">
            <input
              type="range"
              aria-label="Cỡ chữ chế độ sân khấu"
              min={MIN_STAGE_FONT_SIZE}
              max={MAX_STAGE_FONT_SIZE}
              value={fontSize}
              onChange={(e) =>
                updatePrefs({ stageFontSize: clampStageFontSize(Number(e.target.value)) })
              }
              className="w-20 accent-amber-400 sm:w-24"
            />
            <span className="w-9 font-mono text-[11px] tabular-nums text-ink-3">
              {fontSize}px
            </span>
            <Button
              size="sm"
              variant="ghost"
              aria-label="Đặt lại cỡ chữ mặc định 24px"
              onClick={() => updatePrefs({ stageFontSize: DEFAULT_STAGE_FONT_SIZE })}
              className="h-6 px-1.5 text-[11px]"
              title="Đặt lại 24px"
            >
              Reset
            </Button>
          </div>

          {/* Desktop 2-column split toggle */}
          <Button
            size="sm"
            variant={splitColumn ? 'secondary' : 'ghost'}
            aria-pressed={splitColumn}
            onClick={() => updatePrefs({ stageSplitColumn: !splitColumn })}
            className="hidden md:inline-flex"
            title="Bật/tắt chia 2 cột trên màn hình rộng"
          >
            <Columns2 className="h-3.5 w-3.5" aria-hidden="true" />
            2 Cột
          </Button>

          {/* BPM input + Tap Tempo */}
          <div className="flex items-center gap-1.5">
            <label className="flex items-center gap-1.5 text-xs text-ink-2">
              <span>BPM</span>
              <input
                type="number"
                aria-label="BPM chế độ sân khấu"
                min={MIN_BPM}
                max={MAX_BPM}
                value={scrollBpm}
                onChange={(e) => handleBpmChange(Number(e.target.value))}
                className="studio-input h-7 w-16 px-2 text-center font-mono text-xs"
              />
            </label>
            <Button
              size="sm"
              variant="secondary"
              onClick={handleTapTempo}
              title="Gõ liên tục theo nhịp để đo BPM"
            >
              <Hand className="h-3.5 w-3.5" aria-hidden="true" />
              Tap Tempo
            </Button>
          </div>

          {/* Auto-scroll controls */}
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
        </div>
      </footer>
    </div>
  );
}

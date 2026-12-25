import { useEffect, useMemo, useRef, useState } from 'react';
import { Wind } from 'lucide-react';
import { Button } from '../../components/ui';
import {
  getBeatsPerBar,
  getTicksPerBar,
  getTicksPerBeat,
  snapTick,
  subdivisionTicks,
} from '../../shared/timing';
import { rhymeColor } from '../../shared/tokens';
import type {
  BeatGridConfig,
  FlowRest,
  FlowToken,
  StressLevel,
} from '../../shared/types/flow';
import { uid } from '../../shared/unicode';
import { useFlowStore } from '../../state/useFlowStore';

const PX_PER_BEAT = 112; // 4/4 -> 448px mỗi bar

export function FlowTimelineGrid({
  grid,
  tokens,
  rests,
  onUpdateVariation,
}: {
  grid: BeatGridConfig;
  tokens: FlowToken[];
  rests: FlowRest[];
  onUpdateVariation: (nextTokens: FlowToken[], nextRests: FlowRest[]) => void;
}) {
  const playheadRef = useRef<HTMLDivElement | null>(null);
  const [selectedTokenId, setSelectedTokenId] = useState<string | null>(null);
  const [dragState, setDragState] = useState<{
    tokenId: string;
    startX: number;
    originTick: number;
  } | null>(null);

  const getEngine = useFlowStore((s) => s.getEngine);
  const seekToTick = useFlowStore((s) => s.seekToTick);

  const ticksPerBeat = getTicksPerBeat(grid.timeSignature);
  const ticksPerBar = getTicksPerBar(grid.timeSignature);
  const beatsPerBar = getBeatsPerBar(grid.timeSignature);
  const pxPerTick = PX_PER_BEAT / ticksPerBeat;
  const stepTicks = subdivisionTicks(grid.subdivision);

  const totalBars = useMemo(() => {
    const maxTokenTick = tokens.reduce(
      (max, t) => Math.max(max, t.startTick + t.durationTicks),
      0,
    );
    const maxRestTick = rests.reduce(
      (max, r) => Math.max(max, r.startTick + r.durationTicks),
      0,
    );
    const minBars = 4;
    return Math.max(
      minBars,
      Math.ceil(Math.max(maxTokenTick, maxRestTick, ticksPerBar * 2) / ticksPerBar) + 1,
    );
  }, [tokens, rests, ticksPerBar]);

  const totalWidthPx = totalBars * ticksPerBar * pxPerTick;

  // Phát hiện token trùng tick (không bao giờ tự xóa token!)
  const overlappingIds = useMemo(() => {
    const byTick = new Map<number, string[]>();
    for (const t of tokens) {
      const arr = byTick.get(t.startTick) ?? [];
      arr.push(t.id);
      byTick.set(t.startTick, arr);
    }
    const dup = new Set<string>();
    byTick.forEach((arr) => {
      if (arr.length > 1) arr.forEach((id) => dup.add(id));
    });
    return dup;
  }, [tokens]);

  // 60fps Playhead via requestAnimationFrame + DOM ref (0 React re-render)
  useEffect(() => {
    let rafId = 0;
    const tick = () => {
      const eng = getEngine();
      const el = playheadRef.current;
      if (eng && el) {
        const snap = eng.getPlayheadSnapshot();
        const x = Math.max(0, snap.currentTick * pxPerTick);
        el.style.transform = `translateX(${x}px)`;
      }
      rafId = window.requestAnimationFrame(tick);
    };
    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [getEngine, pxPerTick]);

  // Pointer drag handlers
  useEffect(() => {
    if (!dragState) return;
    const onMove = (e: PointerEvent) => {
      const dx = e.clientX - dragState.startX;
      const deltaTicks = Math.round(dx / pxPerTick);
      const rawTick = Math.max(0, dragState.originTick + deltaTicks);
      const nextTick = e.altKey ? rawTick : snapTick(rawTick, stepTicks);

      const nextTokens = tokens.map((t) =>
        t.id === dragState.tokenId
          ? { ...t, startTick: nextTick, isAutoPlaced: false }
          : t,
      );
      onUpdateVariation(nextTokens, rests);
    };
    const onUp = () => setDragState(null);

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
  }, [dragState, pxPerTick, stepTicks, tokens, rests, onUpdateVariation]);

  // Keyboard navigation cho token đang chọn
  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (!selectedTokenId) return;
    const target = tokens.find((t) => t.id === selectedTokenId);
    if (!target) return;

    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      e.preventDefault();
      const delta =
        (e.shiftKey ? ticksPerBeat : stepTicks) * (e.key === 'ArrowLeft' ? -1 : 1);
      const nextTick = Math.max(0, target.startTick + delta);
      onUpdateVariation(
        tokens.map((t) =>
          t.id === selectedTokenId
            ? { ...t, startTick: nextTick, isAutoPlaced: false }
            : t,
        ),
        rests,
      );
    } else if (e.key.toLowerCase() === 's') {
      e.preventDefault();
      const nextStress = ((target.stress + 1) % 3) as StressLevel;
      onUpdateVariation(
        tokens.map((t) =>
          t.id === selectedTokenId ? { ...t, stress: nextStress } : t,
        ),
        rests,
      );
    } else if (e.key.toLowerCase() === 'r') {
      e.preventDefault();
      const restTick = target.startTick + target.durationTicks;
      const newRest: FlowRest = {
        id: uid('rest'),
        startTick: restTick,
        durationTicks: stepTicks,
        kind: 'breath',
      };
      onUpdateVariation(tokens, [...rests, newRest]);
    }
  };

  const handleResolveOverlaps = () => {
    const sorted = [...tokens].sort((a, b) => a.startTick - b.startTick);
    let cursor = -1;
    const nudged = sorted.map((t) => {
      if (t.startTick <= cursor) {
        const nextTick = cursor + stepTicks;
        cursor = nextTick;
        return { ...t, startTick: nextTick, isAutoPlaced: false };
      }
      cursor = t.startTick;
      return t;
    });
    onUpdateVariation(nudged, rests);
  };

  const handleInsertRestAtSelected = () => {
    const target =
      tokens.find((t) => t.id === selectedTokenId) ?? tokens[tokens.length - 1];
    const tick = target ? target.startTick + target.durationTicks : 0;
    onUpdateVariation(tokens, [
      ...rests,
      { id: uid('rest'), startTick: tick, durationTicks: stepTicks, kind: 'breath' },
    ]);
  };

  return (
    <section
      className="studio-card rounded-studio p-5 space-y-3.5 focus:outline-none"
      tabIndex={0}
      onKeyDown={handleKeyDown}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-3">
          <span className="studio-label">Flow Timeline · Kéo thả tự do</span>
          <div className="hidden md:flex items-center gap-2 text-[11px] text-ink-3">
            <span>
              <kbd className="studio-kbd">Alt</kbd>+kéo: tự do
            </span>
            <span>
              <kbd className="studio-kbd">←</kbd> <kbd className="studio-kbd">→</kbd> dịch lưới
            </span>
            <span>
              <kbd className="studio-kbd">S</kbd> đổi nhấn
            </span>
            <span>
              <kbd className="studio-kbd">R</kbd> lấy hơi
            </span>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {overlappingIds.size > 0 && (
            <Button variant="secondary" size="sm" onClick={handleResolveOverlaps}>
              Đẩy gọn {overlappingIds.size} âm trùng vị trí
            </Button>
          )}
          <Button variant="secondary" size="sm" onClick={handleInsertRestAtSelected}>
            <Wind className="h-3.5 w-3.5" aria-hidden="true" />
            Thêm khoảng lấy hơi (R)
          </Button>
        </div>
      </div>

      {/* Scrollable DAW Well Grid */}
      <div className="studio-well relative overflow-x-auto rounded-xl">
        <div className="relative select-none" style={{ width: totalWidthPx, minHeight: 208 }}>
          {/* Ruler Header (Click để seek playhead) */}
          <div
            className="relative h-9 border-b border-line bg-elevated/55 cursor-pointer"
            onClick={(e) => {
              const rect = e.currentTarget.getBoundingClientRect();
              const x = e.clientX - rect.left;
              const tick = snapTick(Math.round(x / pxPerTick), stepTicks);
              seekToTick(tick);
            }}
          >
            {Array.from({ length: totalBars }).map((_, barIdx) => (
              <div
                key={barIdx}
                className="absolute top-0 bottom-0 border-l border-beat/65"
                style={{ left: barIdx * ticksPerBar * pxPerTick, width: ticksPerBar * pxPerTick }}
              >
                <span className="px-2 py-1 inline-block font-mono text-[11px] font-semibold text-beat">
                  Bar {barIdx + 1}
                </span>
                {Array.from({ length: beatsPerBar }).map((__, beatIdx) =>
                  beatIdx === 0 ? null : (
                    <div
                      key={beatIdx}
                      className="absolute top-4 bottom-0 border-l border-line"
                      style={{ left: beatIdx * ticksPerBeat * pxPerTick }}
                    >
                      <span className="pl-1 font-mono text-[10px] text-ink-3">
                        {barIdx + 1}.{beatIdx + 1}
                      </span>
                    </div>
                  ),
                )}
              </div>
            ))}
          </div>

          {/* Grid Body */}
          <div className="relative h-44">
            {/* Alternating bar shading */}
            {Array.from({ length: totalBars }).map((_, barIdx) => (
              <div
                key={barIdx}
                className={`absolute top-0 bottom-0 ${
                  barIdx % 2 === 1 ? 'bg-elevated/35' : ''
                }`}
                style={{
                  left: barIdx * ticksPerBar * pxPerTick,
                  width: ticksPerBar * pxPerTick,
                }}
              />
            ))}

            {/* Vertical Beat Lines */}
            {Array.from({ length: totalBars * beatsPerBar }).map((_, bIdx) => {
              const isBarLine = bIdx % beatsPerBar === 0;
              return (
                <div
                  key={bIdx}
                  className={`absolute top-0 bottom-0 border-l ${
                    isBarLine ? 'border-beat/35' : 'border-line/45'
                  }`}
                  style={{ left: bIdx * ticksPerBeat * pxPerTick }}
                />
              );
            })}

            {/* Rest / Breath Markers */}
            {rests.map((r) => (
              <button
                key={r.id}
                type="button"
                title="Khoảng nghỉ / lấy hơi (Bấm để xóa)"
                onClick={() =>
                  onUpdateVariation(
                    tokens,
                    rests.filter((item) => item.id !== r.id),
                  )
                }
                className="absolute bottom-3 h-7 rounded-md border border-dashed border-ink-3/60 bg-elevated/80 px-2 text-[10px] text-ink-2 hover:border-danger hover:text-danger flex items-center gap-1 transition-colors"
                style={{
                  left: r.startTick * pxPerTick,
                  minWidth: Math.max(40, r.durationTicks * pxPerTick),
                }}
              >
                <Wind className="h-3 w-3 shrink-0" aria-hidden="true" />
                <span>Nghỉ</span>
              </button>
            ))}

            {/* Draggable Syllable Tokens */}
            {tokens.map((token) => {
              const isSelected = token.id === selectedTokenId;
              const isDragging = dragState?.tokenId === token.id;
              const isOverlap = overlappingIds.has(token.id);
              const accent = token.rhymeGroupId
                ? rhymeColor(
                    token.rhymeGroupId.split('').reduce((a, c) => a + c.charCodeAt(0), 0),
                  ).hex
                : undefined;

              return (
                <div
                  key={token.id}
                  role="button"
                  tabIndex={0}
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    setSelectedTokenId(token.id);
                    setDragState({
                      tokenId: token.id,
                      startX: e.clientX,
                      originTick: token.startTick,
                    });
                  }}
                  onClick={(e) => {
                    e.stopPropagation();
                    setSelectedTokenId(token.id);
                  }}
                  title={token.syllable}
                  className={`absolute top-6 h-11 rounded-lg border px-1.5 flex flex-col justify-center cursor-grab active:cursor-grabbing transition-[box-shadow,transform,border-color] duration-150 motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-beat ${
                    isDragging
                      ? 'z-20 scale-[1.03] border-beat bg-elevated shadow-lg ring-2 ring-beat/50'
                      : isSelected
                        ? 'z-10 border-beat bg-elevated shadow-md ring-1 ring-beat/40'
                        : isOverlap
                          ? 'border-warn/80 bg-warn/15 hover:border-warn'
                          : 'border-line bg-panel hover:border-ink-3 hover:bg-elevated/80'
                  }`}
                  style={{
                    left: token.startTick * pxPerTick,
                    width: Math.max(36, token.durationTicks * pxPerTick - 3),
                    borderBottomWidth: accent ? 3 : undefined,
                    borderBottomColor: accent,
                  }}
                >
                  <div className="flex items-center justify-between gap-1">
                    <span className="text-[11px] font-medium text-ink truncate">
                      {token.syllable}
                    </span>
                    {token.stress > 0 && (
                      <span
                        className={`text-[10px] font-bold ${
                          token.stress === 2 ? 'text-beat' : 'text-info'
                        }`}
                        title={token.stress === 2 ? 'Nhấn chính' : 'Nhấn phụ'}
                      >
                        {token.stress === 2 ? '★' : '▲'}
                      </span>
                    )}
                  </div>
                </div>
              );
            })}

            {/* 60fps Playhead (Hardware-accelerated translateX) */}
            <div
              ref={playheadRef}
              className="pointer-events-none absolute top-0 bottom-0 z-20 w-0.5 bg-beat shadow-[0_0_10px_rgba(245,158,11,0.85)]"
              style={{ transform: 'translateX(0px)' }}
            >
              <div className=" -ml-[4px] h-2 w-2.5 rounded-b-sm bg-beat" />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

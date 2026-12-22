// Toán thời gian dùng chung cho Flow Timeline & Adlib Timeline. Thuần hàm, số nguyên tick.
import type {
  BeatCoordinate,
  BeatGridConfig,
  MusicalPosition,
  Subdivision,
  TimeSignature,
} from './types/flow';

/** Ticks per quarter note — đơn vị thời gian chuẩn duy nhất của toàn app. */
export const PPQ = 96;
export const MIN_BPM = 60;
export const MAX_BPM = 200;
export const DEFAULT_BPM = 90;

export const SUBDIVISION_TICKS: Record<Subdivision, number> = {
  '1/4': 96,
  '1/8': 48,
  '1/16': 24,
  '1/8T': 32,
};

export const DEFAULT_TIME_SIGNATURE: TimeSignature = { numerator: 4, denominator: 4 };

export function createDefaultBeatGrid(): BeatGridConfig {
  return {
    bpm: DEFAULT_BPM,
    bpmBasis: 'quarter',
    timeSignature: { ...DEFAULT_TIME_SIGNATURE },
    subdivision: '1/8',
    beatOffsetSec: 0,
    playbackRate: 1,
    preservePitch: true,
    loopEnabled: false,
    loopStartTick: 0,
    loopEndTick: 0,
  };
}

/** Số tick của 1 "beat" theo mẫu số nhịp (4/4 → 96, 6/8 → 48). */
export function getTicksPerBeat(sig: TimeSignature): number {
  return (PPQ * 4) / sig.denominator;
}

export function getBeatsPerBar(sig: TimeSignature): number {
  return sig.numerator;
}

/** 4/4 → 384, 3/4 → 288, 2/4 → 192, 6/8 → 288. */
export function getTicksPerBar(sig: TimeSignature): number {
  return sig.numerator * getTicksPerBeat(sig);
}

export function clampBpm(bpm: number): number {
  if (!Number.isFinite(bpm)) return DEFAULT_BPM;
  return Math.min(MAX_BPM, Math.max(MIN_BPM, Math.round(bpm * 10) / 10));
}

export function quarterNoteSec(grid: Pick<BeatGridConfig, 'bpm' | 'bpmBasis'>): number {
  const base = 60 / clampBpm(grid.bpm);
  return grid.bpmBasis === 'dotted-quarter' ? base / 1.5 : base;
}

export function ticksToSeconds(
  ticks: number,
  grid: Pick<BeatGridConfig, 'bpm' | 'bpmBasis' | 'playbackRate'>,
): number {
  const rate = grid.playbackRate > 0 ? grid.playbackRate : 1;
  return ((ticks / PPQ) * quarterNoteSec(grid)) / rate;
}

export function secondsToTicks(
  sec: number,
  grid: Pick<BeatGridConfig, 'bpm' | 'bpmBasis' | 'playbackRate'>,
): number {
  const rate = grid.playbackRate > 0 ? grid.playbackRate : 1;
  return Math.round(((sec * rate) / quarterNoteSec(grid)) * PPQ);
}

export function barDurationSec(grid: BeatGridConfig): number {
  return ticksToSeconds(getTicksPerBar(grid.timeSignature), grid);
}

/** Tick → tọa độ lưu trữ 0-based. */
export function tickToCoordinate(tick: number, sig: TimeSignature): BeatCoordinate {
  const t = Math.max(0, Math.round(tick));
  const perBar = getTicksPerBar(sig);
  const perBeat = getTicksPerBeat(sig);
  const bar = Math.floor(t / perBar);
  const rem = t - bar * perBar;
  const beat = Math.floor(rem / perBeat);
  return { bar, beat, tickInBeat: rem - beat * perBeat };
}

export function coordinateToTick(coord: BeatCoordinate, sig: TimeSignature): number {
  return coord.bar * getTicksPerBar(sig) + coord.beat * getTicksPerBeat(sig) + coord.tickInBeat;
}

/** Tick → vị trí hiển thị 1-based (bar, beat). */
export function tickToMusicalPosition(tick: number, sig: TimeSignature): MusicalPosition {
  const c = tickToCoordinate(tick, sig);
  return {
    bar: c.bar + 1,
    beat: c.beat + 1,
    tickInBeat: c.tickInBeat,
    totalTicks: Math.max(0, Math.round(tick)),
  };
}

export function formatPosition(tick: number, sig: TimeSignature): string {
  const p = tickToMusicalPosition(tick, sig);
  return `${p.bar}.${p.beat}.${String(p.tickInBeat).padStart(2, '0')}`;
}

export function snapTick(tick: number, step: number): number {
  if (step <= 0) return Math.round(tick);
  return Math.max(0, Math.round(tick / step) * step);
}

export function subdivisionTicks(sub: Subdivision): number {
  return SUBDIVISION_TICKS[sub];
}

export function barToTick(bar: number, sig: TimeSignature): number {
  return Math.max(0, Math.round(bar * getTicksPerBar(sig)));
}

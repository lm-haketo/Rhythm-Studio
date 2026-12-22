// Module B — Contract do `flow-audio` đề xuất (#7), đồng bộ #9.
// Lưu trữ: mọi thời gian là số nguyên tick (PPQ = 96), bar/beat 0-based. UI hiển thị 1-based.

export type TimeSignature = {
  numerator: 2 | 3 | 4 | 6;
  denominator: 4 | 8;
};

export type BpmBasis = 'quarter' | 'dotted-quarter';
export type Subdivision = '1/4' | '1/8' | '1/16' | '1/8T';
export type StressLevel = 0 | 1 | 2;
export type FlowRestKind = 'breath' | 'pause' | 'beat-drop';
export type DensityLevel = 'sparse' | 'balanced' | 'dense' | 'overloaded';

export type FlowPatternId =
  | 'straight'
  | 'double-time'
  | 'half-time'
  | 'syncopated'
  | 'triplet'
  | 'pause-break';

/** Vị trí hiển thị cho người dùng: bar & beat 1-based, tickInBeat 0-based. */
export interface MusicalPosition {
  bar: number;
  beat: number;
  tickInBeat: number;
  totalTicks: number;
}

/** Tọa độ lưu trữ 0-based (dùng ở tầng snap/UI nếu cần dạng bar/beat). */
export interface BeatCoordinate {
  bar: number;
  beat: number;
  tickInBeat: number;
}

export interface BeatGridConfig {
  bpm: number;
  bpmBasis: BpmBasis;
  timeSignature: TimeSignature;
  subdivision: Subdivision;
  /** Offset (giây) từ đầu file audio tới downbeat đầu tiên. */
  beatOffsetSec: number;
  playbackRate: number;
  preservePitch: boolean;
  loopEnabled: boolean;
  loopStartTick: number;
  loopEndTick: number;
}

export interface FlowToken {
  id: string;
  syllable: string;
  sourceLineId?: string;
  sourceTokenIndex?: number;
  startTick: number;
  durationTicks: number;
  stress: StressLevel;
  isAutoPlaced: boolean;
  rhymeGroupId?: string;
  note?: string;
}

export interface FlowRest {
  id: string;
  startTick: number;
  durationTicks: number;
  kind: FlowRestKind;
}

export interface FlowVariation {
  id: string;
  name: string;
  patternId?: FlowPatternId;
  sourceLineIds: string[];
  tokens: FlowToken[];
  rests: FlowRest[];
  lyricsOutOfSync?: boolean;
  updatedAt: number;
}

/**
 * Lưu ý: nguồn sự thật của beatGrid/audioAssetId là ProjectRecord.
 * `grid`/`audioAssetId` ở đây là TUỲ CHỌN (override theo section), mặc định kế thừa từ project.
 */
export interface FlowSession {
  id: string;
  projectId: string;
  sectionId?: string;
  grid?: Partial<BeatGridConfig>;
  activeVariationId: string;
  variations: FlowVariation[];
  audioAssetId?: string;
  updatedAt: number;
}

export interface LineDensityReport {
  lineId: string;
  syllableCount: number;
  allocatedBars: number;
  syllablesPerBar: number;
  syllablesPerSecond: number;
  level: DensityLevel;
  hasBreathWarning: boolean;
  longestRunWithoutRest: number;
}

export interface AudioAssetMeta {
  id: string;
  name: string;
  mimeType: string;
  sizeBytes: number;
  durationSec: number;
  sha256: string;
  createdAt: number;
}

export interface PlayheadSnapshot {
  isPlaying: boolean;
  songSec: number;
  currentTick: number;
  position: MusicalPosition;
  beatGrid: BeatGridConfig;
}

export interface FlowAudioEngineAPI {
  getTicksPerBar(sig: TimeSignature): number;
  ticksToSeconds(ticks: number, grid: BeatGridConfig): number;
  secondsToTicks(sec: number, grid: BeatGridConfig): number;
  tickToMusicalPosition(tick: number, sig: TimeSignature): MusicalPosition;

  tokenizeVietnameseLine(
    text: string,
    ignoreParentheticalAdlibs?: boolean,
  ): { text: string; startChar: number; endChar: number }[];
  analyzeLineDensity(
    lineId: string,
    text: string,
    allocatedBars: number,
    grid: BeatGridConfig,
    rests?: FlowRest[],
  ): LineDensityReport;
  applyFlowPattern(
    tokens: FlowToken[],
    patternId: FlowPatternId,
    sig: TimeSignature,
    startTick?: number,
  ): { tokens: FlowToken[]; rests: FlowRest[] };

  loadAudioAsset(meta: AudioAssetMeta, blob: Blob): Promise<void>;
  unloadAudioAsset(): void;
  setBeatGrid(partial: Partial<BeatGridConfig>): void;
  setMetronome(enabled: boolean, options?: { volume?: number; subdivisionClick?: boolean }): void;
  play(fromTick?: number): Promise<void>;
  pause(): void;
  stop(): void;
  seekToTick(tick: number): void;
  recordTapTempo(): { bpm: number; confidence: number } | null;
  getPlayheadSnapshot(): PlayheadSnapshot;
  subscribeTransport(cb: (state: PlayheadSnapshot) => void): () => void;
  dispose(): void;
}

import { LIMITS } from '../../shared/limits';

export interface StemMixParams {
  volume: number; // 0..1
  muted: boolean;
  solo: boolean;
  offsetMs: number;
}

export interface FlowStemMixerAPI {
  loadStem(
    stemId: string,
    blob: Blob,
    mix: StemMixParams,
  ): Promise<{ durationSec: number }>;
  unloadStem(stemId: string): void;
  clearStems(): void;
  setStemMix(stemId: string, patch: Partial<StemMixParams>): void;
  getLoadedStemIds(): string[];
}

export interface StemGainInput {
  id: string;
  volume: number;
  muted: boolean;
  solo: boolean;
}

const MIN_PLAYBACK_RATE = 0.8;
const MAX_PLAYBACK_RATE = 1.2;
const MIN_OFFSET_MS = -30_000;
const MAX_OFFSET_MS = 120_000;
const GAIN_TIME_CONSTANT_SEC = 0.015;

export function clampStemVolume(volume: number): number {
  if (!Number.isFinite(volume)) return 0;
  return Math.min(1, Math.max(0, volume));
}

export function clampStemOffsetMs(offsetMs: number): number {
  if (!Number.isFinite(offsetMs)) return 0;
  return Math.min(MAX_OFFSET_MS, Math.max(MIN_OFFSET_MS, Math.round(offsetMs)));
}

export function clampStemPlaybackRate(rate: number): number {
  if (!Number.isFinite(rate) || rate <= 0) return 1;
  return Math.min(MAX_PLAYBACK_RATE, Math.max(MIN_PLAYBACK_RATE, rate));
}

/**
 * Pure helper computing effective linear gain (0..1) for each stem.
 * - If any stem has `solo === true`, non-solo stems get 0; solo stems get `muted ? 0 : clamp(volume, 0, 1)`.
 * - Otherwise, each stem gets `muted ? 0 : clamp(volume, 0, 1)`.
 */
export function computeStemEffectiveGains(
  stems: ReadonlyArray<StemGainInput>,
): Record<string, number> {
  const result: Record<string, number> = {};
  const anySolo = stems.some((s) => s.solo);

  for (const stem of stems) {
    const vol = clampStemVolume(stem.volume);
    if (anySolo) {
      result[stem.id] = stem.solo && !stem.muted ? vol : 0;
    } else {
      result[stem.id] = stem.muted ? 0 : vol;
    }
  }

  return result;
}

interface StemNodeEntry {
  id: string;
  buffer: AudioBuffer;
  gainNode: GainNode;
  sourceNode: AudioBufferSourceNode | null;
  mix: StemMixParams;
}

export interface StemMixerGraphDeps {
  ensureAudioGraph: () => { ctx: AudioContext; masterGain: GainNode };
  getAudioContext: () => AudioContext | null;
}

export class StemMixerGraph implements FlowStemMixerAPI {
  private readonly deps: StemMixerGraphDeps;
  private readonly stems = new Map<string, StemNodeEntry>();

  constructor(deps: StemMixerGraphDeps) {
    this.deps = deps;
  }

  private applyEffectiveGains(): void {
    const ctx = this.deps.getAudioContext();
    if (!ctx) return;

    const inputs: StemGainInput[] = [];
    for (const entry of this.stems.values()) {
      inputs.push({
        id: entry.id,
        volume: entry.mix.volume,
        muted: entry.mix.muted,
        solo: entry.mix.solo,
      });
    }

    const gains = computeStemEffectiveGains(inputs);
    const now = ctx.currentTime;

    for (const entry of this.stems.values()) {
      const target = gains[entry.id] ?? 0;
      if (typeof entry.gainNode.gain.setTargetAtTime === 'function') {
        entry.gainNode.gain.setTargetAtTime(target, now, GAIN_TIME_CONSTANT_SEC);
      } else {
        entry.gainNode.gain.value = target;
      }
    }
  }

  private stopEntrySource(entry: StemNodeEntry): void {
    if (!entry.sourceNode) return;
    try {
      entry.sourceNode.onended = null;
      entry.sourceNode.stop();
      entry.sourceNode.disconnect();
    } catch {
      // Ignore if source already stopped
    }
    entry.sourceNode = null;
  }

  async loadStem(
    stemId: string,
    blob: Blob,
    mix: StemMixParams,
  ): Promise<{ durationSec: number }> {
    if (blob.size > LIMITS.AUDIO_HARD_BYTES) {
      throw new Error('File stem vượt quá giới hạn tối đa 50 MB.');
    }

    const { ctx, masterGain } = this.deps.ensureAudioGraph();
    const arrayBuffer = await blob.arrayBuffer();
    const decoded = await ctx.decodeAudioData(arrayBuffer);

    if (decoded.duration > LIMITS.AUDIO_MAX_DECODE_SEC) {
      throw new Error(
        `Thời lượng stem (${Math.round(decoded.duration)}s) vượt quá giới hạn giải mã 12 phút (720s).`,
      );
    }

    // Replace existing entry if reloading same stemId
    if (this.stems.has(stemId)) {
      this.unloadStem(stemId);
    }

    const gainNode = ctx.createGain();
    gainNode.connect(masterGain);

    const normalizedMix: StemMixParams = {
      volume: clampStemVolume(mix.volume),
      muted: Boolean(mix.muted),
      solo: Boolean(mix.solo),
      offsetMs: clampStemOffsetMs(mix.offsetMs),
    };

    this.stems.set(stemId, {
      id: stemId,
      buffer: decoded,
      gainNode,
      sourceNode: null,
      mix: normalizedMix,
    });

    this.applyEffectiveGains();
    return { durationSec: decoded.duration };
  }

  unloadStem(stemId: string): void {
    const entry = this.stems.get(stemId);
    if (!entry) return;
    this.stopEntrySource(entry);
    try {
      entry.gainNode.disconnect();
    } catch {
      // Ignore disconnect errors
    }
    this.stems.delete(stemId);
    this.applyEffectiveGains();
  }

  clearStems(): void {
    for (const entry of this.stems.values()) {
      this.stopEntrySource(entry);
      try {
        entry.gainNode.disconnect();
      } catch {
        // Ignore disconnect errors
      }
    }
    this.stems.clear();
  }

  setStemMix(stemId: string, patch: Partial<StemMixParams>): void {
    const entry = this.stems.get(stemId);
    if (!entry) return;

    entry.mix = {
      volume:
        patch.volume !== undefined
          ? clampStemVolume(patch.volume)
          : entry.mix.volume,
      muted: patch.muted !== undefined ? Boolean(patch.muted) : entry.mix.muted,
      solo: patch.solo !== undefined ? Boolean(patch.solo) : entry.mix.solo,
      offsetMs:
        patch.offsetMs !== undefined
          ? clampStemOffsetMs(patch.offsetMs)
          : entry.mix.offsetMs,
    };

    this.applyEffectiveGains();
  }

  getLoadedStemIds(): string[] {
    return Array.from(this.stems.keys());
  }

  startAll(songSec: number, whenAudioTime: number, playbackRate: number): void {
    this.stopAllSources();
    const ctx = this.deps.getAudioContext();
    if (!ctx || this.stems.size === 0) return;

    const rate = clampStemPlaybackRate(playbackRate);
    this.applyEffectiveGains();

    for (const entry of this.stems.values()) {
      const offsetSec = entry.mix.offsetMs / 1000;
      const stemPos = songSec - offsetSec;

      if (stemPos >= entry.buffer.duration) {
        continue;
      }

      const src = ctx.createBufferSource();
      src.buffer = entry.buffer;
      src.playbackRate.value = rate;
      src.connect(entry.gainNode);

      if (stemPos >= 0) {
        src.start(whenAudioTime, stemPos);
      } else {
        const delaySec = -stemPos / rate;
        src.start(whenAudioTime + delaySec, 0);
      }

      entry.sourceNode = src;
    }
  }

  stopAllSources(): void {
    for (const entry of this.stems.values()) {
      this.stopEntrySource(entry);
    }
  }

  setPlaybackRate(playbackRate: number): void {
    const rate = clampStemPlaybackRate(playbackRate);
    for (const entry of this.stems.values()) {
      if (entry.sourceNode) {
        entry.sourceNode.playbackRate.value = rate;
      }
    }
  }

  dispose(): void {
    this.clearStems();
  }
}

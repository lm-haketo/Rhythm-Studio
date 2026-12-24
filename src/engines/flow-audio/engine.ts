import { LIMITS } from '../../shared/limits';
import {
  clampBpm,
  createDefaultBeatGrid,
  getTicksPerBar,
  secondsToTicks,
  ticksToSeconds,
  tickToMusicalPosition,
} from '../../shared/timing';
import type {
  AudioAssetMeta,
  BeatGridConfig,
  FlowAudioEngineAPI,
  PlayheadSnapshot,
} from '../../shared/types/flow';
import { analyzeLineDensity, tokenizeVietnameseLine } from './density';
import { DrumLoopSynthesizer, type DrumPresetId } from './drumSynth';
import { LookaheadMetronome } from './metronome';
import { applyFlowPattern } from './patterns';
import {
  StemMixerGraph,
  type FlowStemMixerAPI,
} from './stemMixer';
import { TapTempoTracker } from './tapTempo';

export function createFlowAudioEngine(): FlowAudioEngineAPI &
  FlowStemMixerAPI & {
    setDrumPreset: (presetId: DrumPresetId) => void;
    getDrumPreset: () => DrumPresetId;
    setDrumVolume: (volume: number) => void;
  } {
  let audioCtx: AudioContext | null = null;
  let audioBuffer: AudioBuffer | null = null;
  let sourceNode: AudioBufferSourceNode | null = null;
  let masterGain: GainNode | null = null;

  let grid: BeatGridConfig = createDefaultBeatGrid();
  let isPlaying = false;
  let transportStartAudioTime = 0;
  let transportStartSongSec = 0;
  let pausedSongSec = 0;

  const tapTracker = new TapTempoTracker();
  const listeners = new Set<(state: PlayheadSnapshot) => void>();

  const ensureAudioContext = (): AudioContext => {
    if (!audioCtx) {
      const Ctx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext })
          .webkitAudioContext;
      audioCtx = new Ctx();
      masterGain = audioCtx.createGain();
      masterGain.gain.value = 1;
      masterGain.connect(audioCtx.destination);
    }
    return audioCtx;
  };

  const getCurrentSongSec = (): number => {
    if (!isPlaying || !audioCtx) return pausedSongSec;
    const elapsed = Math.max(0, audioCtx.currentTime - transportStartAudioTime);
    const rate = grid.playbackRate > 0 ? grid.playbackRate : 1;
    return transportStartSongSec + elapsed * rate;
  };

  const getSnapshot = (): PlayheadSnapshot => {
    const songSec = getCurrentSongSec();
    const gridSec = Math.max(0, songSec - grid.beatOffsetSec);
    const currentTick = Math.max(0, secondsToTicks(gridSec, grid));
    return {
      isPlaying,
      songSec,
      currentTick,
      position: tickToMusicalPosition(currentTick, grid.timeSignature),
      beatGrid: { ...grid, timeSignature: { ...grid.timeSignature } },
    };
  };

  const emitTransport = (): void => {
    const snap = getSnapshot();
    listeners.forEach((cb) => cb(snap));
  };

  const stopAudioSource = (): void => {
    if (sourceNode) {
      try {
        sourceNode.onended = null;
        sourceNode.stop();
        sourceNode.disconnect();
      } catch {
        // Ignore if already stopped
      }
      sourceNode = null;
    }
  };

  const stemMixer = new StemMixerGraph({
    ensureAudioGraph: () => {
      const ctx = ensureAudioContext();
      return { ctx, masterGain: masterGain! };
    },
    getAudioContext: () => audioCtx,
  });

  const startAudioSourceAt = (
    songSec: number,
    whenAudioTime: number,
  ): void => {
    stopAudioSource();
    stemMixer.stopAllSources();
    if (!audioCtx || !masterGain) return;

    stemMixer.startAll(songSec, whenAudioTime, grid.playbackRate);

    if (!audioBuffer) return;
    if (songSec >= audioBuffer.duration) return;

    const src = audioCtx.createBufferSource();
    src.buffer = audioBuffer;
    src.playbackRate.value = grid.playbackRate > 0 ? grid.playbackRate : 1;
    src.connect(masterGain);

    const safeOffset = Math.max(0, songSec);
    src.start(whenAudioTime, safeOffset);
    src.onended = () => {
      if (sourceNode === src && isPlaying && !grid.loopEnabled) {
        // Audio hết bài khi không loop: để metronome hoặc dừng gọn
        if (audioBuffer && getCurrentSongSec() >= audioBuffer.duration - 0.05) {
          stop();
        }
      }
    };
    sourceNode = src;
  };

  const metronome = new LookaheadMetronome({
    getAudioContext: () => audioCtx,
    getGrid: () => grid,
    onLoopWrap: (loopStartTick, wrapAudioTime) => {
      if (!isPlaying) return;
      const loopStartSongSec =
        grid.beatOffsetSec + ticksToSeconds(loopStartTick, grid);
      transportStartAudioTime = wrapAudioTime;
      transportStartSongSec = loopStartSongSec;
      startAudioSourceAt(loopStartSongSec, wrapAudioTime);
    },
  });

  const drumSynth = new DrumLoopSynthesizer({
    getAudioContext: () => audioCtx,
    getGrid: () => grid,
  });

  const handleVisibilityChange = (): void => {
    if (!document.hidden && isPlaying && audioCtx) {
      const snap = getSnapshot();
      metronome.resyncAfterVisibilityRestore(
        snap.currentTick,
        audioCtx.currentTime,
      );
      drumSynth.resyncAfterVisibilityRestore(
        snap.currentTick,
        audioCtx.currentTime,
      );
    }
  };

  if (typeof document !== 'undefined') {
    document.addEventListener('visibilitychange', handleVisibilityChange);
  }

  async function loadAudioAsset(
    meta: AudioAssetMeta,
    blob: Blob,
  ): Promise<void> {
    if (blob.size > LIMITS.AUDIO_HARD_BYTES) {
      throw new Error('File âm thanh vượt quá giới hạn tối đa 50 MB.');
    }
    const ctx = ensureAudioContext();
    const arrayBuffer = await blob.arrayBuffer();
    const decoded = await ctx.decodeAudioData(arrayBuffer);

    if (decoded.duration > LIMITS.AUDIO_MAX_DECODE_SEC) {
      throw new Error(
        `Thời lượng file (${Math.round(decoded.duration)}s) vượt quá giới hạn giải mã 12 phút (720s).`,
      );
    }

    stop();
    audioBuffer = decoded;
    if (meta.durationSec <= 0) {
      meta.durationSec = decoded.duration;
    }
    emitTransport();
  }

  function unloadAudioAsset(): void {
    stop();
    audioBuffer = null;
    emitTransport();
  }

  function setBeatGrid(partial: Partial<BeatGridConfig>): void {
    const wasPlaying = isPlaying;
    const currentSongSec = getCurrentSongSec();

    grid = {
      ...grid,
      ...partial,
      bpm: partial.bpm !== undefined ? clampBpm(partial.bpm) : grid.bpm,
      timeSignature: partial.timeSignature
        ? { ...partial.timeSignature }
        : grid.timeSignature,
    };

    if (wasPlaying && audioCtx) {
      transportStartAudioTime = audioCtx.currentTime;
      transportStartSongSec = currentSongSec;
      if (sourceNode) {
        sourceNode.playbackRate.value =
          grid.playbackRate > 0 ? grid.playbackRate : 1;
      }
      stemMixer.setPlaybackRate(grid.playbackRate);
      const gridSec = Math.max(0, currentSongSec - grid.beatOffsetSec);
      const curTick = secondsToTicks(gridSec, grid);
      metronome.start(curTick, audioCtx.currentTime);
      drumSynth.start(curTick, audioCtx.currentTime);
    }

    emitTransport();
  }

  function setMetronome(
    enabled: boolean,
    options?: { volume?: number; subdivisionClick?: boolean },
  ): void {
    metronome.setEnabled(enabled, options);
  }

  async function play(fromTick?: number): Promise<void> {
    const ctx = ensureAudioContext();
    if (ctx.state === 'suspended') {
      await ctx.resume();
    }

    if (fromTick !== undefined) {
      pausedSongSec =
        grid.beatOffsetSec + ticksToSeconds(Math.max(0, fromTick), grid);
    }

    const startTime = ctx.currentTime + 0.02;
    transportStartAudioTime = startTime;
    transportStartSongSec = pausedSongSec;
    isPlaying = true;

    const gridSec = Math.max(0, pausedSongSec - grid.beatOffsetSec);
    const startTick = Math.max(0, secondsToTicks(gridSec, grid));

    startAudioSourceAt(pausedSongSec, startTime);
    metronome.start(startTick, startTime);
    drumSynth.start(startTick, startTime);
    emitTransport();
  }

  function pause(): void {
    if (!isPlaying) return;
    pausedSongSec = getCurrentSongSec();
    isPlaying = false;
    stopAudioSource();
    stemMixer.stopAllSources();
    metronome.stop();
    drumSynth.stop();
    emitTransport();
  }

  function stop(): void {
    isPlaying = false;
    pausedSongSec = grid.beatOffsetSec;
    transportStartSongSec = pausedSongSec;
    stopAudioSource();
    stemMixer.stopAllSources();
    metronome.stop();
    drumSynth.stop();
    emitTransport();
  }

  function seekToTick(tick: number): void {
    const clampedTick = Math.max(0, Math.round(tick));
    const targetSongSec =
      grid.beatOffsetSec + ticksToSeconds(clampedTick, grid);
    pausedSongSec = targetSongSec;

    if (isPlaying && audioCtx) {
      const startTime = audioCtx.currentTime + 0.01;
      transportStartAudioTime = startTime;
      transportStartSongSec = targetSongSec;
      startAudioSourceAt(targetSongSec, startTime);
      metronome.start(clampedTick, startTime);
      drumSynth.start(clampedTick, startTime);
    }
    emitTransport();
  }

  function recordTapTempo(): { bpm: number; confidence: number } | null {
    const res = tapTracker.recordTap();
    if (res) {
      setBeatGrid({ bpm: res.bpm });
    }
    return res;
  }

  function subscribeTransport(cb: (state: PlayheadSnapshot) => void): () => void {
    listeners.add(cb);
    return () => {
      listeners.delete(cb);
    };
  }

  function dispose(): void {
    stop();
    stemMixer.dispose();
    audioBuffer = null;
    listeners.clear();
    if (typeof document !== 'undefined') {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    }
    if (audioCtx) {
      void audioCtx.close();
      audioCtx = null;
      masterGain = null;
    }
  }

  return {
    getTicksPerBar,
    ticksToSeconds: (ticks, g) => ticksToSeconds(ticks, g),
    secondsToTicks: (sec, g) => secondsToTicks(sec, g),
    tickToMusicalPosition,
    tokenizeVietnameseLine,
    analyzeLineDensity,
    applyFlowPattern,
    loadAudioAsset,
    unloadAudioAsset,
    setBeatGrid,
    setMetronome,
    play,
    pause,
    stop,
    seekToTick,
    recordTapTempo,
    getPlayheadSnapshot: getSnapshot,
    subscribeTransport,
    dispose,
    setDrumPreset: (presetId: DrumPresetId) => {
      drumSynth.setPreset(presetId);
      if (isPlaying && audioCtx) {
        const snap = getSnapshot();
        drumSynth.start(snap.currentTick, audioCtx.currentTime);
      }
    },
    getDrumPreset: () => drumSynth.getPreset(),
    setDrumVolume: (volume: number) => drumSynth.setVolume(volume),
    loadStem: (stemId, blob, mix) => stemMixer.loadStem(stemId, blob, mix),
    unloadStem: (stemId) => stemMixer.unloadStem(stemId),
    clearStems: () => stemMixer.clearStems(),
    setStemMix: (stemId, patch) => stemMixer.setStemMix(stemId, patch),
    getLoadedStemIds: () => stemMixer.getLoadedStemIds(),
  };
}

import { create } from 'zustand';
import type { DrumPresetId } from '../engines/flow-audio';
import { createDefaultBeatGrid } from '../shared/timing';
import type { AudioAssetMeta, BeatGridConfig, FlowAudioEngineAPI, PlayheadSnapshot } from '../shared/types/flow';
import { audioRepo } from '../storage/repos';
import { createLoadedFlowAudioEngine } from './moduleLoader';
import { useProjectStore } from './useProjectStore';
import { useUiStore } from './useUiStore';

let flowEngineSingleton: FlowAudioEngineAPI | null = null;
let unsubscribeEngine: (() => void) | null = null;

function defaultSnapshot(): PlayheadSnapshot {
  const beatGrid = createDefaultBeatGrid();
  return {
    isPlaying: false,
    songSec: 0,
    currentTick: 0,
    position: { bar: 1, beat: 1, tickInBeat: 0, totalTicks: 0 },
    beatGrid,
  };
}

export interface FlowState {
  transport: PlayheadSnapshot;
  loadedAudioMeta: AudioAssetMeta | null;
  isDecodingAudio: boolean;
  audioError: string | null;
  activeSessionId: string | null;
  drumPreset: DrumPresetId;
  drumVolume: number;

  getEngine: () => FlowAudioEngineAPI | null;
  syncBeatGrid: (grid: BeatGridConfig) => void;
  loadProjectAudio: (audioAssetId?: string) => Promise<void>;
  attachAudioFile: (meta: AudioAssetMeta, blob: Blob) => Promise<void>;
  detachProjectAudio: () => Promise<void>;
  play: (fromTick?: number) => Promise<void>;
  pause: () => void;
  stop: () => void;
  togglePlay: () => Promise<void>;
  seekToTick: (tick: number) => void;
  setMetronome: (enabled: boolean, opts?: { volume?: number; subdivisionClick?: boolean }) => void;
  setDrumPreset: (presetId: DrumPresetId) => void;
  setDrumVolume: (volume: number) => void;
  tapTempo: () => { bpm: number; confidence: number } | null;
  setActiveSessionId: (id: string | null) => void;
}

export const useFlowStore = create<FlowState>((set, get) => {
  function ensureEngine(): FlowAudioEngineAPI | null {
    if (!flowEngineSingleton) {
      flowEngineSingleton = createLoadedFlowAudioEngine();
      if (flowEngineSingleton) {
        const prefs = useUiStore.getState().prefs;
        flowEngineSingleton.setMetronome(prefs.metronomeEnabled, {
          volume: prefs.metronomeVolume,
          subdivisionClick: prefs.metronomeSubdivisionClick,
        });
        unsubscribeEngine?.();
        unsubscribeEngine = flowEngineSingleton.subscribeTransport((snap) => {
          set({ transport: snap });
        });
      }
    }
    return flowEngineSingleton;
  }

  return {
    transport: defaultSnapshot(),
    loadedAudioMeta: null,
    isDecodingAudio: false,
    audioError: null,
    activeSessionId: null,
    drumPreset: 'boom-bap',
    drumVolume: 0.75,

    getEngine() {
      return ensureEngine();
    },

    syncBeatGrid(grid) {
      const eng = ensureEngine();
      eng?.setBeatGrid(grid);
      set((s) => ({ transport: { ...s.transport, beatGrid: grid } }));
    },

    async loadProjectAudio(audioAssetId) {
      const eng = ensureEngine();
      if (!audioAssetId) {
        eng?.unloadAudioAsset();
        set({ loadedAudioMeta: null, audioError: null, isDecodingAudio: false });
        return;
      }
      set({ isDecodingAudio: true, audioError: null });
      try {
        const rec = await audioRepo.get(audioAssetId);
        if (!rec) {
          eng?.unloadAudioAsset();
          set({ loadedAudioMeta: null, isDecodingAudio: false });
          return;
        }
        if (eng) await eng.loadAudioAsset(rec.meta, rec.blob);
        set({ loadedAudioMeta: rec.meta, isDecodingAudio: false, audioError: null });
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Không thể giải mã tệp beat.';
        set({ isDecodingAudio: false, audioError: msg });
      }
    },

    async attachAudioFile(meta, blob) {
      set({ isDecodingAudio: true, audioError: null });
      try {
        const eng = ensureEngine();
        if (eng) await eng.loadAudioAsset(meta, blob);
        const existing = await audioRepo.findBySha256(meta.sha256);
        const savedMeta = existing ? existing.meta : meta;
        if (!existing) {
          await audioRepo.put({ id: meta.id, meta, blob });
        }
        await useProjectStore.getState().updateProject({ audioAssetId: savedMeta.id });
        set({ loadedAudioMeta: savedMeta, isDecodingAudio: false, audioError: null });
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Không thể tải tệp âm thanh.';
        set({ isDecodingAudio: false, audioError: msg });
        throw err;
      }
    },

    async detachProjectAudio() {
      const project = useProjectStore.getState().getActiveProject();
      const prevId = project?.audioAssetId;
      ensureEngine()?.unloadAudioAsset();
      await useProjectStore.getState().updateProject({ audioAssetId: undefined });
      if (prevId) await audioRepo.deleteIfOrphan(prevId);
      set({ loadedAudioMeta: null, audioError: null });
    },

    async play(fromTick) {
      const eng = ensureEngine();
      if (!eng) return;
      await eng.play(fromTick);
    },

    pause() {
      ensureEngine()?.pause();
    },

    stop() {
      ensureEngine()?.stop();
    },

    async togglePlay() {
      const eng = ensureEngine();
      if (!eng) return;
      if (get().transport.isPlaying) {
        eng.pause();
      } else {
        await eng.play();
      }
    },

    seekToTick(tick) {
      ensureEngine()?.seekToTick(tick);
    },

    setMetronome(enabled, opts) {
      const ui = useUiStore.getState();
      ui.updatePrefs({
        metronomeEnabled: enabled,
        ...(opts?.volume !== undefined ? { metronomeVolume: opts.volume } : {}),
        ...(opts?.subdivisionClick !== undefined ? { metronomeSubdivisionClick: opts.subdivisionClick } : {}),
      });
      ensureEngine()?.setMetronome(enabled, {
        volume: opts?.volume ?? ui.prefs.metronomeVolume,
        subdivisionClick: opts?.subdivisionClick ?? ui.prefs.metronomeSubdivisionClick,
      });
    },

    setDrumPreset(presetId) {
      set({ drumPreset: presetId });
      const eng = ensureEngine() as (FlowAudioEngineAPI & { setDrumPreset?: (id: DrumPresetId) => void }) | null;
      eng?.setDrumPreset?.(presetId);
    },

    setDrumVolume(volume) {
      const clamped = Math.max(0, Math.min(1, volume));
      set({ drumVolume: clamped });
      const eng = ensureEngine() as (FlowAudioEngineAPI & { setDrumVolume?: (v: number) => void }) | null;
      eng?.setDrumVolume?.(clamped);
    },

    tapTempo() {
      const eng = ensureEngine();
      if (!eng) return null;
      const res = eng.recordTapTempo();
      if (res) {
        const active = useProjectStore.getState().getActiveProject();
        if (active) {
          const nextGrid = { ...active.beatGrid, bpm: res.bpm };
          get().syncBeatGrid(nextGrid);
          void useProjectStore.getState().updateProject({ beatGrid: nextGrid });
        }
      }
      return res;
    },

    setActiveSessionId(id) {
      set({ activeSessionId: id });
    },
  };
});

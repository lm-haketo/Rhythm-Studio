import { create } from 'zustand';
import {
  clampStemOffsetMs,
  clampStemVolume,
  computeSha256,
  validateAudioFile,
  type DrumPresetId,
  type FlowStemMixerAPI,
  type StemMixParams,
} from '../engines/flow-audio';
import { LIMITS } from '../shared/limits';
import { createDefaultBeatGrid } from '../shared/timing';
import type {
  AudioAssetMeta,
  BeatGridConfig,
  FlowAudioEngineAPI,
  PlayheadSnapshot,
} from '../shared/types/flow';
import type { StemRole, StemTrackMeta } from '../shared/types/project';
import { uid } from '../shared/unicode';
import { audioRepo } from '../storage/repos';
import { createLoadedFlowAudioEngine } from './moduleLoader';
import { useProjectStore } from './useProjectStore';
import { useUiStore } from './useUiStore';

type FlowAudioEngineExtended = FlowAudioEngineAPI &
  Partial<FlowStemMixerAPI> & {
    setDrumPreset?: (id: DrumPresetId) => void;
    setDrumVolume?: (v: number) => void;
  };

let flowEngineSingleton: FlowAudioEngineExtended | null = null;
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

function normalizeMimeType(rawMime: string, fallback: string): string {
  const base = rawMime.split(';')[0]?.trim().toLowerCase() ?? '';
  return base || fallback;
}

export interface FlowState {
  transport: PlayheadSnapshot;
  loadedAudioMeta: AudioAssetMeta | null;
  isDecodingAudio: boolean;
  audioError: string | null;
  loadedStemIds: string[];
  isLoadingStems: boolean;
  stemError: string | null;
  activeSessionId: string | null;
  drumPreset: DrumPresetId;
  drumVolume: number;

  getEngine: () => FlowAudioEngineAPI | null;
  syncBeatGrid: (grid: BeatGridConfig) => void;
  loadProjectAudio: (audioAssetId?: string) => Promise<void>;
  attachAudioFile: (meta: AudioAssetMeta, blob: Blob) => Promise<void>;
  detachProjectAudio: () => Promise<void>;
  loadProjectStems: (stems?: StemTrackMeta[]) => Promise<void>;
  addStemFile: (
    file: File,
    options?: { label?: string; role?: StemRole },
  ) => Promise<StemTrackMeta>;
  saveMicTakeAsStem: (
    blob: Blob,
    options?: { label?: string; mimeType?: string },
  ) => Promise<StemTrackMeta>;
  updateStemMix: (stemId: string, patch: Partial<StemMixParams>) => void;
  removeStem: (stemId: string) => Promise<void>;
  play: (fromTick?: number) => Promise<void>;
  pause: () => void;
  stop: () => void;
  togglePlay: () => Promise<void>;
  seekToTick: (tick: number) => void;
  setMetronome: (
    enabled: boolean,
    opts?: { volume?: number; subdivisionClick?: boolean },
  ) => void;
  setDrumPreset: (presetId: DrumPresetId) => void;
  setDrumVolume: (volume: number) => void;
  tapTempo: () => { bpm: number; confidence: number } | null;
  setActiveSessionId: (id: string | null) => void;
}

export const useFlowStore = create<FlowState>((set, get) => {
  function ensureEngine(): FlowAudioEngineExtended | null {
    if (!flowEngineSingleton) {
      flowEngineSingleton =
        createLoadedFlowAudioEngine() as FlowAudioEngineExtended | null;
      if (flowEngineSingleton) {
        const prefs = useUiStore.getState().prefs;
        flowEngineSingleton.setMetronome(prefs.metronomeEnabled, {
          volume: prefs.metronomeVolume,
          subdivisionClick: prefs.metronomeSubdivisionClick,
        });
        unsubscribeEngine?.();
        unsubscribeEngine = flowEngineSingleton.subscribeTransport((snap) => {
          const prev = get().transport;
          if (!snap.isPlaying && !prev.isPlaying && snap.currentTick === prev.currentTick) {
            return;
          }
          set({ transport: snap });
        });
      }
    }
    return flowEngineSingleton;
  }

  async function persistAndLoadStemBlob(
    blob: Blob,
    params: {
      fileName: string;
      mimeType: string;
      label: string;
      role: StemRole;
    },
  ): Promise<StemTrackMeta> {
    const project = useProjectStore.getState().getActiveProject();
    if (!project) {
      const msg = 'Chưa có dự án nào đang mở để thêm stem.';
      set({ stemError: msg });
      throw new Error(msg);
    }

    const currentStems = project.stems ?? [];
    if (currentStems.length >= LIMITS.MAX_STEMS_PER_PROJECT) {
      const msg = `Mỗi dự án chỉ hỗ trợ tối đa ${LIMITS.MAX_STEMS_PER_PROJECT} stem.`;
      set({ stemError: msg });
      throw new Error(msg);
    }

    const cleanMime = normalizeMimeType(params.mimeType, 'audio/mpeg');
    const validation = validateAudioFile({
      name: params.fileName,
      type: cleanMime,
      size: blob.size,
    });
    if (!validation.ok) {
      const msg = validation.error ?? 'Tệp stem không hợp lệ.';
      set({ stemError: msg });
      throw new Error(msg);
    }

    set({ isLoadingStems: true, stemError: null });
    try {
      const sha256 = await computeSha256(blob);
      const existing = await audioRepo.findBySha256(sha256);

      const stemId = uid('stm');
      const defaultMix: StemMixParams = {
        volume: 1,
        muted: false,
        solo: false,
        offsetMs: 0,
      };

      const eng = ensureEngine();
      let durationSec = existing?.meta.durationSec ?? 0;
      if (eng?.loadStem) {
        const res = await eng.loadStem(stemId, blob, defaultMix);
        durationSec = res.durationSec;
      }

      let audioBlobId: string;
      if (existing) {
        audioBlobId = existing.id;
      } else {
        audioBlobId = uid('aud');
        const meta: AudioAssetMeta = {
          id: audioBlobId,
          name: params.fileName.normalize('NFC').slice(0, 300),
          mimeType: cleanMime,
          sizeBytes: blob.size,
          durationSec,
          sha256,
          createdAt: Date.now(),
        };
        await audioRepo.put({ id: audioBlobId, meta, blob });
      }

      const newStem: StemTrackMeta = {
        id: stemId,
        label: params.label.trim().normalize('NFC').slice(0, 60) || 'Stem mới',
        role: params.role,
        audioBlobId,
        sha256,
        fileName: params.fileName.normalize('NFC').slice(0, 300),
        durationSec,
        volume: defaultMix.volume,
        muted: defaultMix.muted,
        solo: defaultMix.solo,
        offsetMs: defaultMix.offsetMs,
      };

      await useProjectStore.getState().mutateActiveProject((p) => {
        const existingStems = p.stems ?? [];
        if (existingStems.length >= LIMITS.MAX_STEMS_PER_PROJECT) {
          return p;
        }
        return {
          ...p,
          stems: [...existingStems, newStem],
        };
      });

      set({
        loadedStemIds: eng?.getLoadedStemIds?.() ?? [],
        isLoadingStems: false,
        stemError: null,
      });

      return newStem;
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Không thể nạp stem âm thanh.';
      set({ isLoadingStems: false, stemError: msg });
      throw err;
    }
  }

  return {
    transport: defaultSnapshot(),
    loadedAudioMeta: null,
    isDecodingAudio: false,
    audioError: null,
    loadedStemIds: [],
    isLoadingStems: false,
    stemError: null,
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
        set({
          loadedAudioMeta: rec.meta,
          isDecodingAudio: false,
          audioError: null,
        });
      } catch (err) {
        const msg =
          err instanceof Error ? err.message : 'Không thể giải mã tệp beat.';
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
        await useProjectStore
          .getState()
          .updateProject({ audioAssetId: savedMeta.id });
        set({
          loadedAudioMeta: savedMeta,
          isDecodingAudio: false,
          audioError: null,
        });
      } catch (err) {
        const msg =
          err instanceof Error ? err.message : 'Không thể tải tệp âm thanh.';
        set({ isDecodingAudio: false, audioError: msg });
        throw err;
      }
    },

    async detachProjectAudio() {
      const project = useProjectStore.getState().getActiveProject();
      const prevId = project?.audioAssetId;
      ensureEngine()?.unloadAudioAsset();
      await useProjectStore
        .getState()
        .updateProject({ audioAssetId: undefined });
      if (prevId) await audioRepo.deleteIfOrphan(prevId);
      set({ loadedAudioMeta: null, audioError: null });
    },

    async loadProjectStems(stems) {
      const eng = ensureEngine();
      eng?.clearStems?.();
      if (!stems || stems.length === 0) {
        set({ loadedStemIds: [], isLoadingStems: false, stemError: null });
        return;
      }

      set({ isLoadingStems: true, stemError: null });
      let firstError: string | null = null;

      for (const stem of stems.slice(0, LIMITS.MAX_STEMS_PER_PROJECT)) {
        try {
          const rec = await audioRepo.get(stem.audioBlobId);
          if (!rec) continue;
          if (eng?.loadStem) {
            await eng.loadStem(stem.id, rec.blob, {
              volume: stem.volume,
              muted: stem.muted,
              solo: stem.solo,
              offsetMs: stem.offsetMs,
            });
          }
        } catch (err) {
          if (!firstError) {
            firstError =
              err instanceof Error
                ? err.message
                : `Không thể giải mã stem "${stem.label}".`;
          }
        }
      }

      set({
        loadedStemIds: eng?.getLoadedStemIds?.() ?? [],
        isLoadingStems: false,
        stemError: firstError,
      });
    },

    async addStemFile(file, options) {
      const defaultLabel =
        options?.label?.trim() ||
        file.name.replace(/\.[^.]+$/, '') ||
        'Stem mới';
      return persistAndLoadStemBlob(file, {
        fileName: file.name,
        mimeType: file.type || 'audio/mpeg',
        label: defaultLabel,
        role: options?.role ?? 'other',
      });
    },

    async saveMicTakeAsStem(blob, options) {
      const rawMime = options?.mimeType || blob.type || 'audio/webm';
      const ext = rawMime.includes('ogg') ? 'ogg' : 'webm';
      const project = useProjectStore.getState().getActiveProject();
      const vocalCount = (project?.stems ?? []).filter(
        (s) => s.role === 'vocal',
      ).length;
      const label = options?.label?.trim() || `Vocal nháp ${vocalCount + 1}`;
      const fileName = `mic-vocal-${Date.now()}.${ext}`;

      return persistAndLoadStemBlob(blob, {
        fileName,
        mimeType: normalizeMimeType(rawMime, `audio/${ext}`),
        label,
        role: 'vocal',
      });
    },

    updateStemMix(stemId, patch) {
      const normalized: Partial<StemMixParams> = {
        ...(patch.volume !== undefined
          ? { volume: clampStemVolume(patch.volume) }
          : {}),
        ...(patch.muted !== undefined ? { muted: Boolean(patch.muted) } : {}),
        ...(patch.solo !== undefined ? { solo: Boolean(patch.solo) } : {}),
        ...(patch.offsetMs !== undefined
          ? { offsetMs: clampStemOffsetMs(patch.offsetMs) }
          : {}),
      };

      ensureEngine()?.setStemMix?.(stemId, normalized);

      void useProjectStore.getState().mutateActiveProject((p) => {
        if (!p.stems || p.stems.length === 0) return p;
        return {
          ...p,
          stems: p.stems.map((s) =>
            s.id === stemId ? { ...s, ...normalized } : s,
          ),
        };
      });
    },

    async removeStem(stemId) {
      const project = useProjectStore.getState().getActiveProject();
      const target = project?.stems?.find((s) => s.id === stemId);
      const eng = ensureEngine();
      eng?.unloadStem?.(stemId);

      await useProjectStore.getState().mutateActiveProject((p) => ({
        ...p,
        stems: (p.stems ?? []).filter((s) => s.id !== stemId),
      }));

      if (target?.audioBlobId) {
        await audioRepo.deleteIfOrphan(target.audioBlobId);
      }

      set({
        loadedStemIds: eng?.getLoadedStemIds?.() ?? [],
        stemError: null,
      });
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
        ...(opts?.subdivisionClick !== undefined
          ? { metronomeSubdivisionClick: opts.subdivisionClick }
          : {}),
      });
      ensureEngine()?.setMetronome(enabled, {
        volume: opts?.volume ?? ui.prefs.metronomeVolume,
        subdivisionClick:
          opts?.subdivisionClick ?? ui.prefs.metronomeSubdivisionClick,
      });
    },

    setDrumPreset(presetId) {
      set({ drumPreset: presetId });
      ensureEngine()?.setDrumPreset?.(presetId);
    },

    setDrumVolume(volume) {
      const clamped = Math.max(0, Math.min(1, volume));
      set({ drumVolume: clamped });
      ensureEngine()?.setDrumVolume?.(clamped);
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

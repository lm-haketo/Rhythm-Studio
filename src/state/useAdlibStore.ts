import { create } from 'zustand';
import type {
  AdlibDensityPreset,
  AdlibEntry,
  AdlibSuggestion,
  AdlibTemplate,
  DensityLevel,
  ProjectRecord,
} from '../shared/types';
import { adlibLibraryRepo } from '../storage/repos';
import { getLoadedAdlibEngine } from './moduleLoader';
import { useProjectStore } from './useProjectStore';
import { useUiStore } from './useUiStore';

export interface AdlibState {
  library: AdlibTemplate[];
  suggestions: AdlibSuggestion[];
  dismissedIds: string[];
  densityPreset: AdlibDensityPreset;

  loadLibrary: () => Promise<void>;
  saveTemplate: (tpl: AdlibTemplate) => Promise<void>;
  deleteTemplate: (id: string) => Promise<void>;
  setDensityPreset: (preset: AdlibDensityPreset) => void;
  computeSuggestions: (
    project: ProjectRecord,
    lineMetrics?: Record<string, { syllableCount: number; densityLevel: DensityLevel }>,
  ) => AdlibSuggestion[];
  dismissSuggestion: (id: string) => void;
  clearDismissed: () => void;
  addAdlibToProject: (entry: AdlibEntry) => Promise<void>;
  updateAdlibInProject: (id: string, patch: Partial<AdlibEntry>) => Promise<void>;
  removeAdlibFromProject: (id: string) => Promise<void>;
}

export const useAdlibStore = create<AdlibState>((set, get) => ({
  library: [],
  suggestions: [],
  dismissedIds: [],
  densityPreset: useUiStore.getState().prefs.adlibDensityPreset,

  async loadLibrary() {
    const engine = getLoadedAdlibEngine();
    const builtIn = engine ? engine.getTemplates() : [];
    const custom = await adlibLibraryRepo.getAll();
    const customIds = new Set(custom.map((t) => t.id));
    set({ library: [...custom, ...builtIn.filter((t) => !customIds.has(t.id))] });
  },

  async saveTemplate(tpl) {
    await adlibLibraryRepo.put({ ...tpl, isBuiltIn: false });
    await get().loadLibrary();
  },

  async deleteTemplate(id) {
    await adlibLibraryRepo.delete(id);
    await get().loadLibrary();
  },

  setDensityPreset(preset) {
    useUiStore.getState().updatePrefs({ adlibDensityPreset: preset });
    set({ densityPreset: preset });
  },

  computeSuggestions(project, lineMetrics) {
    const engine = getLoadedAdlibEngine();
    if (!engine) {
      set({ suggestions: [] });
      return [];
    }
    const raw = engine.suggestAdlibs({
      sections: project.sections,
      storyBeats: project.storyBeats,
      existingAdlibs: project.adlibs,
      densityPreset: get().densityPreset,
      timeSignature: project.beatGrid.timeSignature,
      lineMetrics,
    });
    const dismissed = new Set(get().dismissedIds);
    const filtered = raw.filter((s) => !dismissed.has(s.id));
    set({ suggestions: filtered });
    return filtered;
  },

  dismissSuggestion(id) {
    set((s) => ({
      dismissedIds: [...s.dismissedIds, id],
      suggestions: s.suggestions.filter((x) => x.id !== id),
    }));
  },

  clearDismissed() {
    set({ dismissedIds: [] });
  },

  async addAdlibToProject(entry) {
    await useProjectStore.getState().mutateActiveProject((p) => ({
      ...p,
      adlibs: [...p.adlibs, entry],
    }));
  },

  async updateAdlibInProject(id, patch) {
    await useProjectStore.getState().mutateActiveProject((p) => ({
      ...p,
      adlibs: p.adlibs.map((a) => (a.id === id ? { ...a, ...patch, updatedAt: Date.now() } : a)),
    }));
  },

  async removeAdlibFromProject(id) {
    await useProjectStore.getState().mutateActiveProject((p) => ({
      ...p,
      adlibs: p.adlibs.filter((a) => a.id !== id),
    }));
  },
}));

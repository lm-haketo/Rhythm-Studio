import { create } from 'zustand';
import type {
  Dialect,
  IRhymeEngine,
  LexiconCoverageStats,
  LexiconEntry,
  LyricsRhymeAnalysis,
  RhymeBankGroup,
  RhymeMatchResult,
  RhymeSearchFilter,
} from '../shared/types/phonology';
import { lexiconRepo, rhymeBankRepo } from '../storage/repos';
import { createLoadedRhymeEngine } from './moduleLoader';
import { useUiStore } from './useUiStore';

let engineSingleton: IRhymeEngine | null = null;
let initPromise: Promise<LexiconCoverageStats | null> | null = null;
let searchSeq = 0;

function ensureEngine(): IRhymeEngine | null {
  if (!engineSingleton) {
    engineSingleton = createLoadedRhymeEngine({
      lexiconStore: lexiconRepo,
      baseUrl: import.meta.env.BASE_URL || './',
    });
  }
  return engineSingleton;
}

export interface RhymeState {
  isReady: boolean;
  isInitializing: boolean;
  stats: LexiconCoverageStats | null;
  query: string;
  filter: RhymeSearchFilter;
  results: RhymeMatchResult[];
  isSearching: boolean;
  wordAnalysisText: string;
  synonyms: LexiconEntry[];
  lyricsAnalysis: LyricsRhymeAnalysis | null;
  rhymeBanks: RhymeBankGroup[];
  customEntries: LexiconEntry[];

  initEngine: (dialect?: Dialect) => Promise<void>;
  setQuery: (q: string) => void;
  setFilter: (partial: Partial<RhymeSearchFilter>) => void;
  searchRhymes: (input?: string, overrideFilter?: Partial<RhymeSearchFilter>) => Promise<RhymeMatchResult[]>;
  searchSynonyms: (input: string) => Promise<LexiconEntry[]>;
  analyzeProjectLyrics: (
    lines: Array<{ id: string; text: string }>,
    dialect: Dialect,
  ) => Promise<LyricsRhymeAnalysis | null>;
  inspectWord: (word: string, dialect?: Dialect) => Promise<void>;
  loadRhymeBanks: (projectId: string | null) => Promise<void>;
  saveRhymeBankGroup: (group: RhymeBankGroup) => Promise<void>;
  deleteRhymeBankGroup: (id: string, projectId: string | null) => Promise<void>;
  loadCustomWords: () => Promise<void>;
  addCustomWord: (
    entry: Omit<LexiconEntry, 'id' | 'normalizedText' | 'syllableCount' | 'source'>,
  ) => Promise<LexiconEntry | null>;
  removeCustomWord: (id: string) => Promise<void>;
}

export const useRhymeStore = create<RhymeState>((set, get) => ({
  isReady: false,
  isInitializing: false,
  stats: null,
  query: '',
  filter: {
    dialect: useUiStore.getState().prefs.defaultDialect,
    syllableCount: 'any',
    toneFilter: 'any',
    minScore: 55,
    excludeIdentical: true,
    limit: 200,
  },
  results: [],
  isSearching: false,
  wordAnalysisText: '',
  synonyms: [],
  lyricsAnalysis: null,
  rhymeBanks: [],
  customEntries: [],

  async initEngine(dialect) {
    const eng = ensureEngine();
    if (!eng) return;
    if (get().isReady) return;
    if (!initPromise) {
      set({ isInitializing: true });
      const d = dialect ?? get().filter.dialect;
      initPromise = eng
        .init(d)
        .then((stats) => {
          set({ isReady: true, isInitializing: false, stats });
          return stats;
        })
        .catch(() => {
          set({ isInitializing: false });
          initPromise = null;
          return null;
        });
    }
    await initPromise;
  },

  setQuery(q) {
    set({ query: q });
  },

  setFilter(partial) {
    set((s) => ({ filter: { ...s.filter, ...partial } }));
  },

  async searchRhymes(input, overrideFilter) {
    const seq = ++searchSeq;
    const text = (input ?? get().query).trim();
    const filter = { ...get().filter, ...overrideFilter };
    set({ query: text, filter });
    if (!text) {
      set({ results: [], isSearching: false });
      return [];
    }
    await get().initEngine(filter.dialect);
    if (seq !== searchSeq) return [];
    const eng = ensureEngine();
    if (!eng) return [];
    set({ isSearching: true });
    try {
      const results = await eng.findRhymes(text, filter);
      if (seq !== searchSeq) return results;
      set({ results, isSearching: false });
      return results;
    } catch {
      if (seq === searchSeq) {
        set({ isSearching: false });
      }
      return [];
    }
  },

  async searchSynonyms(input) {
    const text = input.trim();
    if (!text) {
      set({ synonyms: [] });
      return [];
    }
    await get().initEngine();
    const eng = ensureEngine();
    if (!eng) return [];
    const synonyms = await eng.findSynonyms(text);
    set({ synonyms });
    return synonyms;
  },

  async analyzeProjectLyrics(lines, dialect) {
    if (!lines.length) {
      set({ lyricsAnalysis: null });
      return null;
    }
    await get().initEngine(dialect);
    const eng = ensureEngine();
    if (!eng) return null;
    const analysis = await eng.analyzeLyrics(lines, dialect);
    set({ lyricsAnalysis: analysis });
    return analysis;
  },

  async inspectWord(word, _dialect) {
    const clean = word.trim();
    if (!clean) return;
    set({ wordAnalysisText: clean });
    await get().searchSynonyms(clean);
  },

  async loadRhymeBanks(projectId) {
    const rhymeBanks = await rhymeBankRepo.getForProject(projectId);
    set({ rhymeBanks });
  },

  async saveRhymeBankGroup(group) {
    await rhymeBankRepo.put({ ...group, updatedAt: Date.now() });
    const rhymeBanks = await rhymeBankRepo.getForProject(group.projectId);
    set({ rhymeBanks });
  },

  async deleteRhymeBankGroup(id, projectId) {
    await rhymeBankRepo.delete(id);
    const rhymeBanks = await rhymeBankRepo.getForProject(projectId);
    set({ rhymeBanks });
  },

  async loadCustomWords() {
    const customEntries = await lexiconRepo.getAllCustom();
    set({ customEntries });
  },

  async addCustomWord(entry) {
    await get().initEngine();
    const eng = ensureEngine();
    if (!eng) return null;
    const added = await eng.addUserEntry(entry);
    await get().loadCustomWords();
    return added;
  },

  async removeCustomWord(id) {
    const eng = ensureEngine();
    if (eng) {
      await eng.removeUserEntry(id);
    } else {
      await lexiconRepo.deleteCustom(id);
    }
    await get().loadCustomWords();
  },
}));

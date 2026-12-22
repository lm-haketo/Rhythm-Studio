import { create } from 'zustand';
import { DEFAULT_PREFS } from '../shared/defaults';
import { uid } from '../shared/unicode';
import type { AppView, RightPanelTab, UserPrefs } from '../shared/types/project';
import { loadPrefs, savePrefs } from '../storage/prefs';

export interface ToastMessage {
  id: string;
  text: string;
  kind: 'info' | 'ok' | 'warn' | 'danger';
}

const VALID_VIEWS: readonly AppView[] = [
  'dashboard',
  'projects',
  'workspace',
  'rhyme-finder',
  'flow-lab',
  'adlib-studio',
  'settings',
];

function readHashView(): AppView {
  if (typeof window === 'undefined') return 'dashboard';
  const clean = window.location.hash.replace(/^#\/?/, '').split('?')[0] as AppView;
  return VALID_VIEWS.includes(clean) ? clean : 'dashboard';
}

function writeHashView(view: AppView): void {
  if (typeof window === 'undefined') return;
  const target = `#/${view}`;
  if (window.location.hash !== target) {
    window.history.replaceState(null, '', target);
  }
}

export interface UiState {
  activeView: AppView;
  prefs: UserPrefs;
  mobileSidebarOpen: boolean;
  mobileRightOpen: boolean;
  legalModalOpen: boolean;
  legalModalTab: 'privacy' | 'terms';
  toast: ToastMessage | null;

  setView: (view: AppView) => void;
  syncFromHash: () => void;
  updatePrefs: (partial: Partial<UserPrefs>) => void;
  resetPrefs: () => void;
  toggleSidebar: () => void;
  toggleRightPanel: () => void;
  setActiveRightTab: (tab: RightPanelTab) => void;
  setMobileSidebarOpen: (open: boolean) => void;
  setMobileRightOpen: (open: boolean) => void;
  openLegalModal: (tab?: 'privacy' | 'terms') => void;
  closeLegalModal: () => void;
  showToast: (text: string, kind?: ToastMessage['kind']) => void;
  clearToast: () => void;
}

let toastTimer: ReturnType<typeof setTimeout> | null = null;

export const useUiStore = create<UiState>((set, get) => ({
  activeView: readHashView(),
  prefs: loadPrefs(),
  mobileSidebarOpen: false,
  mobileRightOpen: false,
  legalModalOpen: false,
  legalModalTab: 'privacy',
  toast: null,

  setView(view) {
    writeHashView(view);
    set({ activeView: view, mobileSidebarOpen: false });
  },

  syncFromHash() {
    set({ activeView: readHashView() });
  },

  updatePrefs(partial) {
    const next = { ...get().prefs, ...partial };
    savePrefs(next);
    set({ prefs: next });
  },

  resetPrefs() {
    const next = { ...DEFAULT_PREFS };
    savePrefs(next);
    set({ prefs: next });
  },

  toggleSidebar() {
    get().updatePrefs({ sidebarCollapsed: !get().prefs.sidebarCollapsed });
  },

  toggleRightPanel() {
    get().updatePrefs({ rightPanelCollapsed: !get().prefs.rightPanelCollapsed });
  },

  setActiveRightTab(tab) {
    get().updatePrefs({ activeRightTab: tab, rightPanelCollapsed: false });
  },

  setMobileSidebarOpen(open) {
    set({ mobileSidebarOpen: open });
  },

  setMobileRightOpen(open) {
    set({ mobileRightOpen: open });
  },

  openLegalModal(tab = 'privacy') {
    set({ legalModalOpen: true, legalModalTab: tab });
  },

  closeLegalModal() {
    set({ legalModalOpen: false });
  },

  showToast(text, kind = 'info') {
    if (toastTimer) clearTimeout(toastTimer);
    const id = uid('toast');
    set({ toast: { id, text, kind } });
    toastTimer = setTimeout(() => {
      if (get().toast?.id === id) set({ toast: null });
    }, 3600);
  },

  clearToast() {
    if (toastTimer) clearTimeout(toastTimer);
    set({ toast: null });
  },
}));

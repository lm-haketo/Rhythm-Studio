import { create } from 'zustand';
import { DEFAULT_PREFS } from '../shared/defaults';
import { uid } from '../shared/unicode';
import type { AppView, RightPanelTab, ThemeMode, UserPrefs } from '../shared/types/project';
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
  'chord-studio',
  'rhyme-finder',
  'flow-lab',
  'adlib-studio',
  'community',
  'profile',
  'settings',
];

function readHashView(): AppView {
  if (typeof window === 'undefined') return 'dashboard';
  const clean = window.location.hash.replace(/^#\/?/, '').split('?')[0].replace(/\/+$/, '') as AppView;
  return VALID_VIEWS.includes(clean) ? clean : 'dashboard';
}

function writeHashView(view: AppView): void {
  if (typeof window === 'undefined') return;
  const target = `#/${view}`;
  if (window.location.hash !== target) {
    window.history.replaceState(null, '', target);
  }
}

export function applyThemeToDom(theme: ThemeMode): void {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  root.setAttribute('data-theme', theme);
  root.classList.toggle('dark', theme === 'dark');
  root.style.colorScheme = theme;
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) {
    meta.setAttribute('content', theme === 'dark' ? '#07080D' : '#F4F2EE');
  }
}

type DocWithViewTransition = Document & {
  startViewTransition?: (cb: () => void) => { ready: Promise<void> };
};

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
  setTheme: (theme: ThemeMode, origin?: { x: number; y: number }) => void;
  toggleTheme: (origin?: { x: number; y: number }) => void;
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
const initialPrefs = loadPrefs();
applyThemeToDom(initialPrefs.theme);

export const useUiStore = create<UiState>((set, get) => ({
  activeView: readHashView(),
  prefs: initialPrefs,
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
    if (partial.theme) applyThemeToDom(partial.theme);
    set({ prefs: next });
  },

  resetPrefs() {
    const next = { ...DEFAULT_PREFS };
    savePrefs(next);
    applyThemeToDom(next.theme);
    set({ prefs: next });
  },

  setTheme(theme, origin) {
    if (get().prefs.theme === theme) return;
    const commit = () => {
      const next = { ...get().prefs, theme };
      savePrefs(next);
      applyThemeToDom(theme);
      set({ prefs: next });
    };

    const doc = typeof document !== 'undefined' ? (document as DocWithViewTransition) : null;
    const reduceMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    if (!doc?.startViewTransition || reduceMotion || !origin) {
      commit();
      return;
    }

    const x = origin.x;
    const y = origin.y;
    const maxR = Math.hypot(
      Math.max(x, window.innerWidth - x),
      Math.max(y, window.innerHeight - y),
    );
    const transition = doc.startViewTransition(commit);
    void transition.ready.then(() => {
      document.documentElement.animate(
        {
          clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${maxR}px at ${x}px ${y}px)`],
        },
        {
          duration: 480,
          easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
          pseudoElement: '::view-transition-new(root)',
        },
      );
    });
  },

  toggleTheme(origin) {
    const next: ThemeMode = get().prefs.theme === 'dark' ? 'light' : 'dark';
    get().setTheme(next, origin);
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

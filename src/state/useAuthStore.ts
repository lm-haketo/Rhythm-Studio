import { create } from 'zustand';
import { isFirebaseConfigured } from '../firebase/config';
import {
  sendPasswordReset,
  signInWithEmail,
  signOutUser,
  signUpWithEmail,
  subscribeAuthState,
  translateFirebaseError,
  type AuthUser,
} from '../firebase/auth';
import type { ProjectRecord } from '../shared/types/project';
import { useAdlibStore } from './useAdlibStore';
import { useProjectStore } from './useProjectStore';
import { useRhymeStore } from './useRhymeStore';

export type AuthStatus = 'idle' | 'loading' | 'authenticated' | 'guest';
export type SyncStatus = 'idle' | 'syncing' | 'synced' | 'error';
export type AuthModalMode = 'signin' | 'signup' | 'reset';

export interface AuthState {
  user: AuthUser | null;
  status: AuthStatus;
  syncStatus: SyncStatus;
  lastSyncedAt: number | null;
  error: string | null;
  authModalOpen: boolean;
  authModalMode: AuthModalMode;

  openAuthModal: (mode?: AuthModalMode) => void;
  closeAuthModal: () => void;
  setAuthModalMode: (mode: AuthModalMode) => void;
  clearError: () => void;
  signIn: (email: string, password: string) => Promise<boolean>;
  signUp: (email: string, password: string, displayName?: string) => Promise<boolean>;
  signOut: () => Promise<void>;
  resetPassword: (email: string) => Promise<boolean>;
  syncAllFromCloud: () => Promise<boolean>;
  pushProjectToCloud: (project: ProjectRecord) => Promise<void>;
  setProjectVisibility: (project: ProjectRecord, isPublic: boolean) => Promise<boolean>;
  initAuth: () => () => void;
}

let syncInFlight: Promise<boolean> | null = null;
let lastFullSyncUid: string | null = null;
let lastFullSyncTime = 0;

export const useAuthStore = create<AuthState>((set, get) => ({
  user: null,
  status: 'guest',
  syncStatus: 'idle',
  lastSyncedAt: null,
  error: null,
  authModalOpen: false,
  authModalMode: 'signin',

  openAuthModal(mode = 'signin') {
    set({ authModalOpen: true, authModalMode: mode, error: null });
  },

  closeAuthModal() {
    set({ authModalOpen: false, error: null });
  },

  setAuthModalMode(mode) {
    set({ authModalMode: mode, error: null });
  },

  clearError() {
    set({ error: null });
  },

  async signIn(email, password) {
    set({ status: 'loading', error: null });
    try {
      const user = await signInWithEmail(email, password);
      set({ user, status: 'authenticated', error: null });
      await get().syncAllFromCloud();
      return true;
    } catch (err) {
      set({ status: 'guest', error: translateFirebaseError(err) });
      return false;
    }
  },

  async signUp(email, password, displayName) {
    set({ status: 'loading', error: null });
    try {
      const user = await signUpWithEmail(email, password, displayName);
      set({ user, status: 'authenticated', error: null });
      await get().syncAllFromCloud();
      return true;
    } catch (err) {
      set({ status: 'guest', error: translateFirebaseError(err) });
      return false;
    }
  },

  async signOut() {
    set({ status: 'loading', error: null });
    try {
      await signOutUser();
      lastFullSyncUid = null;
      lastFullSyncTime = 0;
      const { clearSyncCache } = await import('../firebase/sync');
      clearSyncCache();
      set({
        user: null,
        status: 'guest',
        syncStatus: 'idle',
        lastSyncedAt: null,
        error: null,
      });
    } catch (err) {
      set({
        status: get().user ? 'authenticated' : 'guest',
        error: translateFirebaseError(err),
      });
    }
  },

  async resetPassword(email) {
    set({ status: 'loading', error: null });
    try {
      await sendPasswordReset(email);
      set({ status: get().user ? 'authenticated' : 'guest', error: null });
      return true;
    } catch (err) {
      set({
        status: get().user ? 'authenticated' : 'guest',
        error: translateFirebaseError(err),
      });
      return false;
    }
  },

  async syncAllFromCloud() {
    const user = get().user;
    if (!user) return false;
    const now = Date.now();
    if (syncInFlight) return syncInFlight;
    if (lastFullSyncUid === user.uid && now - lastFullSyncTime < 3000) {
      return true;
    }
    syncInFlight = (async (): Promise<boolean> => {
      set({ syncStatus: 'syncing', error: null });
      try {
        const { syncAllWithCloud } = await import('../firebase/sync');
        await syncAllWithCloud(user.uid);
        await useProjectStore.getState().hydrate();
        const activeProjectId = useProjectStore.getState().activeProjectId;
        await Promise.all([
          useRhymeStore.getState().loadRhymeBanks(activeProjectId),
          useRhymeStore.getState().loadCustomWords(),
          useAdlibStore.getState().loadLibrary(),
        ]);
        lastFullSyncUid = user.uid;
        lastFullSyncTime = Date.now();
        set({ syncStatus: 'synced', lastSyncedAt: lastFullSyncTime, error: null });
        return true;
      } catch (err) {
        set({ syncStatus: 'error', error: translateFirebaseError(err) });
        return false;
      } finally {
        syncInFlight = null;
      }
    })();
    return syncInFlight;
  },

  async pushProjectToCloud(project) {
    const user = get().user;
    if (!user) return;
    set({ syncStatus: 'syncing' });
    try {
      const { pushProjectToCloud: pushProjectDoc } = await import('../firebase/sync');
      const ownerName = user.displayName || user.email?.split('@')[0] || 'Nghệ sĩ';
      await pushProjectDoc(user.uid, project, ownerName);
      set({ syncStatus: 'synced', lastSyncedAt: Date.now() });
    } catch (err) {
      set({ syncStatus: 'error', error: translateFirebaseError(err) });
    }
  },

  async setProjectVisibility(project, isPublic) {
    const user = get().user;
    if (!user) return false;
    set({ syncStatus: 'syncing' });
    try {
      const {
        publishProjectToPublic,
        unpublishProjectFromPublic,
        pushProjectToCloud: pushProjectDoc,
      } = await import('../firebase/sync');
      const ownerName = user.displayName || user.email?.split('@')[0] || 'Nghệ sĩ';
      const updated: ProjectRecord = { ...project, isPublic, updatedAt: Date.now() };
      if (isPublic) {
        await publishProjectToPublic(user.uid, ownerName, updated);
      } else {
        await unpublishProjectFromPublic(updated.id);
      }
      await pushProjectDoc(user.uid, updated, ownerName);
      set({ syncStatus: 'synced', lastSyncedAt: Date.now(), error: null });
      return true;
    } catch (err) {
      set({ syncStatus: 'error', error: translateFirebaseError(err) });
      return false;
    }
  },

  initAuth() {
    if (!isFirebaseConfigured()) {
      set({ user: null, status: 'guest' });
      return () => {};
    }
    try {
      return subscribeAuthState((user) => {
        if (user) {
          set({ user, status: 'authenticated' });
          void get().syncAllFromCloud();
        } else {
          lastFullSyncUid = null;
          lastFullSyncTime = 0;
          void import('../firebase/sync').then((m) => m.clearSyncCache());
          set({ user: null, status: 'guest', syncStatus: 'idle', lastSyncedAt: null });
        }
      });
    } catch {
      set({ user: null, status: 'guest' });
      return () => {};
    }
  },
}));

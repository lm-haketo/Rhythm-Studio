import { create } from 'zustand';
import {
  isFirebaseConfigured,
  pushProjectToCloud as pushProjectDoc,
  sendPasswordReset,
  signInWithEmail,
  signOutUser,
  signUpWithEmail,
  subscribeAuthState,
  syncAllWithCloud,
  translateFirebaseError,
  type AuthUser,
} from '../firebase';
import type { ProjectRecord } from '../shared/types/project';
import { useProjectStore } from './useProjectStore';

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
  syncAllFromCloud: () => Promise<void>;
  pushProjectToCloud: (project: ProjectRecord) => Promise<void>;
  initAuth: () => () => void;
}

let syncInFlight: Promise<void> | null = null;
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
      set({
        user: null,
        status: 'guest',
        syncStatus: 'idle',
        lastSyncedAt: null,
        error: null,
      });
    } catch (err) {
      set({ error: translateFirebaseError(err) });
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
    if (!user) return;
    const now = Date.now();
    if (syncInFlight) return syncInFlight;
    if (lastFullSyncUid === user.uid && now - lastFullSyncTime < 3000) {
      return;
    }
    syncInFlight = (async () => {
      set({ syncStatus: 'syncing', error: null });
      try {
        await syncAllWithCloud(user.uid);
        await useProjectStore.getState().hydrate();
        lastFullSyncUid = user.uid;
        lastFullSyncTime = Date.now();
        set({ syncStatus: 'synced', lastSyncedAt: lastFullSyncTime, error: null });
      } catch (err) {
        set({ syncStatus: 'error', error: translateFirebaseError(err) });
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
      await pushProjectDoc(user.uid, project);
      set({ syncStatus: 'synced', lastSyncedAt: Date.now() });
    } catch (err) {
      set({ syncStatus: 'error', error: translateFirebaseError(err) });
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
          set({ user: null, status: 'guest', syncStatus: 'idle' });
        }
      });
    } catch {
      set({ user: null, status: 'guest' });
      return () => {};
    }
  },
}));

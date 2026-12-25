export { getFirebaseApp, getFirebaseAuth, getFirebaseDb, isFirebaseConfigured } from './config';
export {
  sendPasswordReset,
  signInWithEmail,
  signOutUser,
  signUpWithEmail,
  subscribeAuthState,
  translateFirebaseError,
} from './auth';
export type { AuthUser } from './auth';
export { clearSyncCache, pushProjectToCloud, syncAllWithCloud } from './sync';

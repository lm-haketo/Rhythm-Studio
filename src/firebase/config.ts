import { getApp, getApps, initializeApp, type FirebaseApp } from 'firebase/app';
import { getAuth, type Auth } from 'firebase/auth';
import type { Firestore } from 'firebase/firestore';

const DEFAULT_CONFIG = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY || 'AIzaSyDivadlw3u7g3s_isUTb3NSTs92ob1FA1k',
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || 'rhythm-studio-vn.firebaseapp.com',
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || 'rhythm-studio-vn',
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || 'rhythm-studio-vn.firebasestorage.app',
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || '365859329864',
  appId: import.meta.env.VITE_FIREBASE_APP_ID || '1:365859329864:web:b7339406509b3458aa857d',
};

let cachedApp: FirebaseApp | null = null;
let cachedAuth: Auth | null = null;
let cachedDb: Firestore | null = null;

export function isFirebaseConfigured(): boolean {
  return Boolean(DEFAULT_CONFIG.apiKey && DEFAULT_CONFIG.projectId && DEFAULT_CONFIG.appId);
}

export function getFirebaseApp(): FirebaseApp {
  if (!cachedApp) {
    cachedApp = getApps().length > 0 ? getApp() : initializeApp(DEFAULT_CONFIG);
  }
  return cachedApp;
}

export function getFirebaseAuth(): Auth {
  if (!cachedAuth) {
    cachedAuth = getAuth(getFirebaseApp());
  }
  return cachedAuth;
}

export async function getFirebaseDb(): Promise<Firestore> {
  if (!cachedDb) {
    const { getFirestore } = await import('firebase/firestore');
    cachedDb = getFirestore(getFirebaseApp());
  }
  return cachedDb;
}

import { initializeApp, getApps, type FirebaseApp } from 'firebase/app';
import { getAuth, type Auth } from 'firebase/auth';
import { getFirestore, type Firestore } from 'firebase/firestore';
import { config, isFirebaseConfigured } from './config';

let app: FirebaseApp | null = null;
let auth: Auth | null = null;
let db: Firestore | null = null;

// NOTE: file storage moved to Supabase — see src/supabase.ts.
// Firebase Storage is no longer initialized here.

export function getFirebase(): { app: FirebaseApp; auth: Auth; db: Firestore } | null {
  if (!isFirebaseConfigured) return null;
  if (!app) {
    try {
      app = getApps().length ? getApps()[0] : initializeApp(config.firebase);
      auth = getAuth(app);
      db = getFirestore(app);
    } catch (err) {
      console.warn('[OrbSlingers] Firebase init failed — running without backend:', err);
      return null;
    }
  }
  return { app, auth: auth!, db: db! };
}

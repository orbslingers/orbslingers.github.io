import { initializeApp, getApps, type FirebaseApp } from 'firebase/app';
import { getAuth, type Auth } from 'firebase/auth';
import { getFirestore, type Firestore } from 'firebase/firestore';
import { getStorage, type FirebaseStorage } from 'firebase/storage';
import { config, isFirebaseConfigured } from './config';

let app: FirebaseApp | null = null;
let auth: Auth | null = null;
let db: Firestore | null = null;
let storage: FirebaseStorage | null = null;

export function getFirebase(): { app: FirebaseApp; auth: Auth; db: Firestore; storage: FirebaseStorage } | null {
  if (!isFirebaseConfigured) return null;
  if (!app) {
    try {
      app = getApps().length ? getApps()[0] : initializeApp(config.firebase);
      auth = getAuth(app);
      db = getFirestore(app);
      storage = getStorage(app);
    } catch (err) {
      console.warn('[OrbSlingers] Firebase init failed — running without backend:', err);
      return null;
    }
  }
  return { app, auth: auth!, db: db!, storage: storage! };
}

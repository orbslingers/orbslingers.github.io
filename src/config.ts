// Runtime configuration loaded from /config.js (window.ORBSLINGERS_CONFIG).
// Firebase client config is public by design — never put secret keys here.

export interface FirebaseConfig {
  apiKey: string;
  authDomain: string;
  projectId: string;
  storageBucket: string;
  messagingSenderId: string;
  appId: string;
  measurementId?: string;
  vapidKey?: string;
}

export interface OrbConfig {
  firebase: FirebaseConfig;
  adminEmail: string;
  siteUrl: string;
}

declare global {
  interface Window {
    ORBSLINGERS_CONFIG?: OrbConfig;
  }
}

const fallback: OrbConfig = {
  firebase: {
    apiKey: '',
    authDomain: '',
    projectId: '',
    storageBucket: '',
    messagingSenderId: '',
    appId: '',
  },
  adminEmail: 'kartunisasional@gmail.com',
  siteUrl: 'https://orbslingers.github.io',
};

export const config: OrbConfig = {
  ...fallback,
  ...(window.ORBSLINGERS_CONFIG ?? {}),
  firebase: { ...fallback.firebase, ...(window.ORBSLINGERS_CONFIG?.firebase ?? {}) },
};

export const isFirebaseConfigured = Boolean(config.firebase.apiKey && config.firebase.projectId);

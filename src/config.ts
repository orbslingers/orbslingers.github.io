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

const isPlaceholder = (v?: string) => !v || v.startsWith('PASTE') || v.includes('YOUR_');

export const isFirebaseConfigured = Boolean(
  !isPlaceholder(config.firebase.apiKey)
  && !isPlaceholder(config.firebase.projectId)
  && !isPlaceholder(config.firebase.appId)
  && !isPlaceholder(config.firebase.authDomain),
);

// =============================================================================
// OrbSlingers runtime configuration.
// This file is PUBLIC by design (Firebase client config is not secret).
// Fill in the values from your Firebase project: Project Settings > Your apps.
// See README.md for the full Firebase setup guide.
// =============================================================================
// `self` works in both window and service-worker contexts.
self.ORBSLINGERS_CONFIG = {
  firebase: {
    apiKey: "AIzaSyDl8-pfiwroPNx3JXVVtqq9KJ3c0ztSCuI",
    authDomain: "orbslingers-20bf5.firebaseapp.com",
    projectId: "orbslingers-20bf5",
    storageBucket: "orbslingers-20bf5.firebasestorage.app",
    messagingSenderId: "988166918816",
    appId: "1:988166918816:web:0505995e1e802b7beb2fc5",
    measurementId: "", // optional
    vapidKey: "BGn6FZKu8ST8wlcvTWj-GBggoF7WE8YJbxfHFZPgtkUrQ-8YEHibVwe4hAM7WWc3vkEmVaanmqtf20C7YZueags",       // Web Push (FCM) public key
  },
  // Supabase Storage (mod files & screenshots). Public values only —
  // NEVER put the service_role key here.
  supabase: {
    url: "PASTE_SUPABASE_PROJECT_URL",      // e.g. https://abcdefgh.supabase.co
    anonKey: "PASTE_SUPABASE_ANON_KEY",     // Settings -> API -> anon public key
  },
  adminEmail: "kartunisasional@gmail.com",
};

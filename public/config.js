// =============================================================================
// OrbSlingers runtime configuration.
// This file is PUBLIC by design (Firebase client config is not secret).
// Fill in the values from your Firebase project: Project Settings > Your apps.
// See README.md for the full Firebase setup guide.
// =============================================================================
// `self` works in both window and service-worker contexts.
self.ORBSLINGERS_CONFIG = {
  firebase: {
    apiKey: "PASTE_API_KEY",
    authDomain: "PASTE_PROJECT.firebaseapp.com",
    projectId: "PASTE_PROJECT_ID",
    storageBucket: "PASTE_PROJECT.appspot.com",
    messagingSenderId: "PASTE_SENDER_ID",
    appId: "PASTE_APP_ID",
    measurementId: "PASTE_MEASUREMENT_ID", // optional
    vapidKey: "PASTE_FCM_VAPID_KEY",       // Web Push (FCM) public key
  },
  adminEmail: "kartunisasional@gmail.com",
};

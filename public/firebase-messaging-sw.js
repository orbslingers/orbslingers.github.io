// Firebase Cloud Messaging service worker.
// Required for Web Push on GitHub Pages (static hosting).
// Config is injected at runtime via /config.js — no secrets here.

importScripts('https://www.gstatic.com/firebasejs/10.14.1/firebase-app-compat.js');
importScripts('https://www.gstatic.com/firebasejs/10.14.1/firebase-messaging-compat.js');

const cfg = (self.ORBSLINGERS_CONFIG && self.ORBSLINGERS_CONFIG.firebase) || {};

if (cfg.apiKey) {
  firebase.initializeApp({
    apiKey: cfg.apiKey,
    authDomain: cfg.authDomain,
    projectId: cfg.projectId,
    storageBucket: cfg.storageBucket,
    messagingSenderId: cfg.messagingSenderId,
    appId: cfg.appId,
  });
  const messaging = firebase.messaging();

  messaging.onBackgroundMessage((payload) => {
    const title = payload.notification?.title || 'OrbSlingers';
    const options = {
      body: payload.notification?.body || '',
      icon: '/assets/icon-192.png',
      badge: '/assets/icon-192.png',
      data: payload.data || {},
    };
    self.registration.showNotification(title, options);
  });
}

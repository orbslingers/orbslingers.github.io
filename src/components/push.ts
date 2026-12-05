import { useCallback, useEffect, useRef, useState } from 'react';
import { config } from '../config';
import { useAuth } from '../auth';

// Firebase Messaging/Firestore are dynamically imported — push is an
// optional feature and must not bloat the initial bundle.
type Messaging = import('firebase/messaging').Messaging;

let messagingPromise: Promise<Messaging | null> | null = null;

async function getMessagingInstance(): Promise<Messaging | null> {
  if (!messagingPromise) {
    messagingPromise = (async () => {
      const [{ getFirebase }, m] = await Promise.all([import('../firebase'), import('firebase/messaging')]);
      const fb = getFirebase();
      if (!fb || !config.firebase.vapidKey) return null;
      try {
        if (!(await m.isSupported())) return null;
        return m.getMessaging(fb.app);
      } catch {
        return null;
      }
    })();
  }
  return messagingPromise;
}

/** Request notification permission + register FCM token for the signed-in user. */
export async function enablePushNotifications(): Promise<'enabled' | 'denied' | 'unsupported'> {
  const [{ getFirebase }, m, fs] = await Promise.all([
    import('../firebase'), import('firebase/messaging'), import('firebase/firestore'),
  ]);
  const fb = getFirebase();
  const user = fb?.auth.currentUser;
  if (!fb || !user) return 'denied';
  const messaging = await getMessagingInstance();
  if (!messaging) return 'unsupported';

  try {
    const permission = await Notification.requestPermission();
    if (permission !== 'granted') return 'denied';
    const token = await m.getToken(messaging, { vapidKey: config.firebase.vapidKey });
    if (!token) return 'unsupported';
    const ref = fs.doc(fb.db, 'users', user.uid);
    const snap = await fs.getDoc(ref);
    const existing: string[] = snap.exists() ? (snap.data().fcmTokens ?? []) : [];
    if (!existing.includes(token)) {
      await fs.updateDoc(ref, { fcmTokens: fs.arrayUnion(token), updatedAt: new Date() });
    }
    return 'enabled';
  } catch {
    return 'unsupported';
  }
}

/** Listen for foreground FCM messages and forward them to a callback. */
export function useForegroundMessages(onMessageCb: (payload: { title?: string; body?: string }) => void) {
  const { user } = useAuth();
  const cbRef = useRef(onMessageCb);
  cbRef.current = onMessageCb;

  useEffect(() => {
    if (!user) return;
    let unsub: (() => void) | undefined;
    let cancelled = false;
    (async () => {
      const [messaging, m] = await Promise.all([getMessagingInstance(), import('firebase/messaging')]);
      if (!messaging || cancelled) return;
      unsub = m.onMessage(messaging, (payload) => {
        cbRef.current({
          title: payload.notification?.title ?? undefined,
          body: payload.notification?.body ?? undefined,
        });
      });
    })();
    return () => { cancelled = true; unsub?.(); };
  }, [user]);
}

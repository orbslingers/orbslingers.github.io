import { useCallback, useEffect, useRef, useState } from 'react';
import {
  getMessaging, getToken, onMessage, isSupported,
  type Messaging,
} from 'firebase/messaging';
import { doc, updateDoc, arrayUnion, getDoc } from 'firebase/firestore';
import { getFirebase } from '../firebase';
import { config } from '../config';
import { useAuth } from '../auth';

let messagingPromise: Promise<Messaging | null> | null = null;

async function getMessagingInstance(): Promise<Messaging | null> {
  if (!messagingPromise) {
    messagingPromise = (async () => {
      const fb = getFirebase();
      if (!fb || !config.firebase.vapidKey) return null;
      try {
        if (!(await isSupported())) return null;
        return getMessaging(fb.app);
      } catch {
        return null;
      }
    })();
  }
  return messagingPromise;
}

/** Request notification permission + register FCM token for the signed-in user. */
export async function enablePushNotifications(): Promise<'enabled' | 'denied' | 'unsupported'> {
  const fb = getFirebase();
  const user = fb?.auth.currentUser;
  if (!fb || !user) return 'denied';
  const messaging = await getMessagingInstance();
  if (!messaging) return 'unsupported';

  try {
    const permission = await Notification.requestPermission();
    if (permission !== 'granted') return 'denied';
    const token = await getToken(messaging, { vapidKey: config.firebase.vapidKey });
    if (!token) return 'unsupported';
    const ref = doc(fb.db, 'users', user.uid);
    const snap = await getDoc(ref);
    const existing: string[] = snap.exists() ? (snap.data().fcmTokens ?? []) : [];
    if (!existing.includes(token)) {
      await updateDoc(ref, { fcmTokens: arrayUnion(token), updatedAt: new Date() });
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
      const messaging = await getMessagingInstance();
      if (!messaging || cancelled) return;
      unsub = onMessage(messaging, (payload) => {
        cbRef.current({
          title: payload.notification?.title ?? undefined,
          body: payload.notification?.body ?? undefined,
        });
      });
    })();
    return () => { cancelled = true; unsub?.(); };
  }, [user]);
}

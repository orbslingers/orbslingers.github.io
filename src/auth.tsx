import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import {
  onAuthStateChanged, signInWithPopup, signOut, GoogleAuthProvider,
  type User,
} from 'firebase/auth';
import { doc, getDoc, setDoc, serverTimestamp } from 'firebase/firestore';
import { getFirebase } from './firebase';
import { syncSupabaseSession } from './supabase';
import { config } from './config';

interface AuthCtx {
  user: User | null;
  loading: boolean;
  login: () => Promise<void>;
  logout: () => Promise<void>;
  isAdmin: boolean;
}

const Ctx = createContext<AuthCtx>({
  user: null, loading: true, login: async () => {}, logout: async () => {}, isAdmin: false,
});

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [isAdmin, setIsAdmin] = useState(false);

  useEffect(() => {
    const fb = getFirebase();
    if (!fb) { setLoading(false); return; }
    return onAuthStateChanged(fb.auth, async (u) => {
      setUser(u);
      setLoading(false);
      void syncSupabaseSession(u);
      if (!u) { setIsAdmin(false); return; }
      // Sync a public profile doc (display name/photo for comments & follows).
      try {
        const ref = doc(fb.db, 'users', u.uid);
        const snap = await getDoc(ref);
        if (!snap.exists()) {
          await setDoc(ref, {
            displayName: u.displayName ?? 'User',
            email: u.email ?? '',
            photoURL: u.photoURL ?? '',
            fcmTokens: [],
            blocked: false,
            followPromptDismissed: false,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
      } catch { /* rules not deployed yet — non-fatal */ }
      try {
        const token = await u.getIdTokenResult();
        setIsAdmin(token.claims.admin === true || u.email?.toLowerCase() === config.adminEmail.toLowerCase());
      } catch {
        setIsAdmin(u.email?.toLowerCase() === config.adminEmail.toLowerCase());
      }
    });
  }, []);

  const login = async () => {
    const fb = getFirebase();
    if (!fb) return;
    await signInWithPopup(fb.auth, new GoogleAuthProvider());
  };
  const logout = async () => {
    const fb = getFirebase();
    void syncSupabaseSession(null);
    if (fb) await signOut(fb.auth);
  };

  const value = useMemo(() => ({ user, loading, login, logout, isAdmin }), [user, loading, isAdmin]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useAuth(): AuthCtx {
  return useContext(Ctx);
}

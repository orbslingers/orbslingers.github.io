import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import type { User } from 'firebase/auth';
import { config } from './config';

// Firebase/Supabase SDKs are dynamically imported so they stay out of the
// initial bundle (they're ~700KB combined) — loaded lazily after first paint.
type Fb = NonNullable<ReturnType<typeof import('./firebase').getFirebase>>;
type AuthMod = typeof import('firebase/auth');
type FsMod = typeof import('firebase/firestore');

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
    let unsub: (() => void) | undefined;
    let cancelled = false;
    // Defer SDK load until the browser is idle so it doesn't block first paint.
    const start = () => {
      void (async () => {
        const [{ getFirebase }, authMod, fsMod, { syncSupabaseSession }] = await Promise.all([
          import('./firebase'), import('firebase/auth'), import('firebase/firestore'), import('./supabase'),
        ]);
        const fb = getFirebase();
        if (!fb || cancelled) { if (!cancelled) setLoading(false); return; }
        unsub = authMod.onAuthStateChanged(fb.auth, async (u) => {
          setUser(u);
          setLoading(false);
          void syncSupabaseSession(u);
          if (!u) { setIsAdmin(false); return; }
          // Sync a public profile doc (display name/photo for comments & follows).
          try {
            const ref = fsMod.doc(fb.db, 'users', u.uid);
            const snap = await fsMod.getDoc(ref);
            if (!snap.exists()) {
              await fsMod.setDoc(ref, {
                displayName: u.displayName ?? 'User',
                email: u.email ?? '',
                photoURL: u.photoURL ?? '',
                fcmTokens: [],
                blocked: false,
                followPromptDismissed: false,
                createdAt: fsMod.serverTimestamp(),
                updatedAt: fsMod.serverTimestamp(),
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
      })().catch(() => setLoading(false));
    };
    const ric = (window as { requestIdleCallback?: (cb: () => void) => number }).requestIdleCallback;
    const handle = ric ? ric(start) : window.setTimeout(start, 1500);
    return () => {
      cancelled = true;
      unsub?.();
      const cic = (window as { cancelIdleCallback?: (id: number) => void }).cancelIdleCallback;
      if (ric && cic) cic(handle as number); else window.clearTimeout(handle as number);
    };
  }, []);

  const login = async () => {
    const [{ getFirebase }, authMod] = await Promise.all([import('./firebase'), import('firebase/auth')]);
    const fb = getFirebase();
    if (!fb) return;
    await authMod.signInWithPopup(fb.auth, new authMod.GoogleAuthProvider());
  };
  const logout = async () => {
    const [{ getFirebase }, authMod, { syncSupabaseSession }] = await Promise.all([
      import('./firebase'), import('firebase/auth'), import('./supabase'),
    ]);
    void syncSupabaseSession(null);
    const fb = getFirebase();
    if (fb) await authMod.signOut(fb.auth);
  };

  const value = useMemo(() => ({ user, loading, login, logout, isAdmin }), [user, loading, isAdmin]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useAuth(): AuthCtx {
  return useContext(Ctx);
}

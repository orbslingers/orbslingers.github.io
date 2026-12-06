import { useCallback, useEffect, useState } from 'react';
import { useT } from '../i18n';
import { useAuth } from '../auth';

type Fs = typeof import('firebase/firestore');
async function fs(): Promise<{ fb: NonNullable<ReturnType<typeof import('../firebase').getFirebase>>; fs: Fs } | null> {
  const [{ getFirebase }, f] = await Promise.all([import('../firebase'), import('firebase/firestore')]);
  const fb = getFirebase();
  return fb ? { fb, fs: f } : null;
}

export function useFollow() {
  const { user, login } = useAuth();
  const [following, setFollowing] = useState(false);
  const [count, setCount] = useState<number | null>(null);

  const refresh = useCallback(async () => {
    try {
      const ctx = await fs();
      if (!ctx) { setCount(0); return; }
      const { fb, fs: f } = ctx;
      const snap = await f.getDocs(f.collection(fb.db, 'follows'));
      setCount(snap.size);
      if (user) {
        const d = await f.getDoc(f.doc(fb.db, 'follows', user.uid));
        setFollowing(d.exists());
      } else setFollowing(false);
    } catch { setCount(null); }
  }, [user]);

  useEffect(() => { refresh(); }, [refresh]);

  const toggle = async () => {
    if (!user) { await login(); return; }
    const ctx = await fs();
    if (!ctx) return;
    const { fb, fs: f } = ctx;
    const ref = f.doc(fb.db, 'follows', user.uid);
    if (following) {
      await f.deleteDoc(ref);
      setFollowing(false);
      setCount((c) => (c ?? 1) - 1);
    } else {
      await f.setDoc(ref, {
        userId: user.uid,
        displayName: user.displayName ?? 'User',
        photoURL: user.photoURL ?? '',
        followedAt: f.serverTimestamp(),
      });
      setFollowing(true);
      setCount((c) => (c ?? 0) + 1);
    }
  };

  return { following, count, toggle, needsLogin: !user };
}

export function FollowButton({ compact = false }: { compact?: boolean }) {
  const { t } = useT();
  const { following, count, toggle } = useFollow();
  return (
    <button
      className={`btn btn-sm ${following ? '' : 'btn-gold'}`}
      onClick={toggle}
      title={count != null ? `${count} ${t('common.followers')}` : undefined}
    >
      {following ? `✓ ${t('common.following')}` : `☆ ${t('common.follow')}`}
      {!compact && count != null && <span className="muted"> {count} {t('common.followers')}</span>}
    </button>
  );
}

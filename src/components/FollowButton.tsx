import { useCallback, useEffect, useState } from 'react';
import { doc, getDoc, setDoc, deleteDoc, collection, getDocs, serverTimestamp } from 'firebase/firestore';
import { getFirebase } from '../firebase';
import { useT } from '../i18n';
import { useAuth } from '../auth';

export function useFollow() {
  const { user, login } = useAuth();
  const [following, setFollowing] = useState(false);
  const [count, setCount] = useState<number | null>(null);

  const refresh = useCallback(async () => {
    const fb = getFirebase();
    if (!fb) { setCount(0); return; }
    try {
      const snap = await getDocs(collection(fb.db, 'follows'));
      setCount(snap.size);
      if (user) {
        const d = await getDoc(doc(fb.db, 'follows', user.uid));
        setFollowing(d.exists());
      } else setFollowing(false);
    } catch { setCount(null); }
  }, [user]);

  useEffect(() => { refresh(); }, [refresh]);

  const toggle = async () => {
    const fb = getFirebase();
    if (!user) { await login(); return; }
    if (!fb) return;
    const ref = doc(fb.db, 'follows', user.uid);
    if (following) {
      await deleteDoc(ref);
      setFollowing(false);
      setCount((c) => (c ?? 1) - 1);
    } else {
      await setDoc(ref, {
        userId: user.uid,
        displayName: user.displayName ?? 'User',
        photoURL: user.photoURL ?? '',
        followedAt: serverTimestamp(),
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
      {!compact && count != null && <span className="muted">({count})</span>}
    </button>
  );
}

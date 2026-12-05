import { useCallback, useEffect, useState } from 'react';
import { collection, doc, getDocs, setDoc, deleteDoc, serverTimestamp } from 'firebase/firestore';
import { getFirebase } from '../firebase';
import { useAuth } from '../auth';

/** Per-user favorite mods, stored at users/{uid}/favorites/{modId}. */
export function useFavorites() {
  const { user } = useAuth();
  const [ids, setIds] = useState<Set<string>>(new Set());
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    const fb = getFirebase();
    if (!fb || !user) { setIds(new Set()); setLoaded(true); return; }
    getDocs(collection(fb.db, 'users', user.uid, 'favorites'))
      .then((snap) => {
        setIds(new Set(snap.docs.map((d) => d.id)));
        setLoaded(true);
      })
      .catch(() => setLoaded(true));
  }, [user]);

  const toggle = useCallback(async (modId: string) => {
    const fb = getFirebase();
    if (!fb || !user) return;
    const ref = doc(fb.db, 'users', user.uid, 'favorites', modId);
    if (ids.has(modId)) {
      await deleteDoc(ref);
      setIds((prev) => { const n = new Set(prev); n.delete(modId); return n; });
    } else {
      await setDoc(ref, { modId, addedAt: serverTimestamp() });
      setIds((prev) => new Set(prev).add(modId));
    }
  }, [user, ids]);

  return { favoriteIds: ids, loaded, toggle, isFavorite: (id: string) => ids.has(id) };
}

import { useCallback, useEffect, useState } from 'react';
import {
  collection, collectionGroup, getDocs, query, doc, updateDoc, serverTimestamp,
} from 'firebase/firestore';
import { getFirebase } from '../../firebase';
import { useT } from '../../i18n';
import { Loading } from '../ui';

interface UserRow {
  uid: string; displayName?: string; email?: string; photoURL?: string;
  blocked?: boolean; createdAt?: { toDate?: () => Date };
  mods: number; followers: number;
}

export function UsersTab() {
  const { t } = useT();
  const [rows, setRows] = useState<UserRow[] | null>(null);

  const load = useCallback(async () => {
    const fb = getFirebase();
    if (!fb) return;
    try {
      const [usersSnap, followsSnap, modsSnap] = await Promise.all([
        getDocs(collection(fb.db, 'users')),
        getDocs(collection(fb.db, 'follows')),
        getDocs(collectionGroup(fb.db, 'mods')),
      ]);
      const followerCount = new Map<string, number>();
      followsSnap.docs.forEach((d) => followerCount.set(d.id, (followerCount.get(d.id) ?? 0) + 1));
      const modCount = new Map<string, number>();
      modsSnap.docs.forEach((d) => {
        const a = d.data().authorId as string | undefined;
        if (a) modCount.set(a, (modCount.get(a) ?? 0) + 1);
      });
      setRows(usersSnap.docs.map((d) => ({
        uid: d.id,
        ...(d.data() as Omit<UserRow, 'uid' | 'mods' | 'followers'>),
        mods: modCount.get(d.id) ?? 0,
        followers: followerCount.get(d.id) ?? 0,
      })));
    } catch { setRows([]); }
  }, []);

  useEffect(() => { load(); }, [load]);

  const toggleBlock = async (u: UserRow) => {
    const fb = getFirebase();
    if (!fb) return;
    await updateDoc(doc(fb.db, 'users', u.uid), { blocked: !u.blocked, updatedAt: serverTimestamp() });
    setRows((prev) => prev?.map((x) => x.uid === u.uid ? { ...x, blocked: !u.blocked } : x) ?? null);
  };

  if (rows === null) return <Loading />;
  return (
    <div>
      <table className="table">
        <thead>
          <tr><th>User</th><th>Email</th><th>Mods</th><th>{t('common.followers')}</th><th>Status</th><th /></tr>
        </thead>
        <tbody>
          {rows.map((u) => (
            <tr key={u.uid}>
              <td style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                {u.photoURL ? <img src={u.photoURL} alt="" className="avatar" /> : <span className="avatar-fallback">{(u.displayName ?? '?')[0]}</span>}
                {u.displayName ?? u.uid.slice(0, 8)}
              </td>
              <td className="muted">{u.email}</td>
              <td>{u.mods}</td>
              <td>{u.followers}</td>
              <td>{u.blocked ? <span className="badge rejected">🚫</span> : <span className="badge approved">✓</span>}</td>
              <td>
                <button className={`btn btn-sm ${u.blocked ? '' : 'btn-danger'}`} onClick={() => toggleBlock(u)}>
                  {u.blocked ? t('admin.unblockUser') : t('admin.blockUser')}
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {rows.length === 0 && <p className="muted">—</p>}
    </div>
  );
}

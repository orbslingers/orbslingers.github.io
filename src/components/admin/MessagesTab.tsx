import { useCallback, useEffect, useState } from 'react';
import {
  collection, getDocs, query, orderBy, limit, updateDoc, doc, deleteDoc, serverTimestamp,
} from 'firebase/firestore';
import { getFirebase } from '../../firebase';
import { formatDate } from '../../date';
import { useT } from '../../i18n';
import { Loading } from '../ui';

interface Message {
  id: string; name?: string; email?: string; message?: string;
  read?: boolean; createdAt?: { toDate?: () => Date };
}

export function MessagesTab() {
  const { t } = useT();
  const [items, setItems] = useState<Message[] | null>(null);

  const load = useCallback(async () => {
    const fb = getFirebase();
    if (!fb) return;
    try {
      const snap = await getDocs(query(collection(fb.db, 'messages'), orderBy('createdAt', 'desc'), limit(100)));
      setItems(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Message, 'id'>) })));
    } catch { setItems([]); }
  }, []);

  useEffect(() => { load(); }, [load]);

  const markRead = async (m: Message) => {
    const fb = getFirebase();
    if (!fb || m.read) return;
    await updateDoc(doc(fb.db, 'messages', m.id), { read: true });
    setItems((prev) => prev?.map((x) => x.id === m.id ? { ...x, read: true } : x) ?? null);
  };

  const remove = async (id: string) => {
    const fb = getFirebase();
    if (!fb) return;
    await deleteDoc(doc(fb.db, 'messages', id));
    load();
  };

  if (items === null) return <Loading />;
  return (
    <div>
      <p className="muted">{items.filter((m) => !m.read).length} unread</p>
      {items.length === 0 && <p className="muted">—</p>}
      {items.map((m) => (
        <div className="comment" key={m.id} onClick={() => markRead(m)} style={{ cursor: 'pointer', borderLeft: m.read ? undefined : '3px solid var(--accent)' }}>
          <div className="meta" style={{ display: 'flex', justifyContent: 'space-between' }}>
            <span><strong>{m.name}</strong> · {m.email} · {formatDate(m.createdAt, 'en')}</span>
            <button className="btn btn-sm btn-danger" onClick={(e) => { e.stopPropagation(); remove(m.id); }} style={{ padding: '2px 8px', fontSize: '.75rem' }}>🗑</button>
          </div>
          <div style={{ whiteSpace: 'pre-wrap' }}>{m.message}</div>
        </div>
      ))}
    </div>
  );
}

import { useCallback, useEffect, useRef, useState } from 'react';
import { useT } from '../i18n';
import { useAuth } from '../auth';
import { formatDate } from '../date';
import { enablePushNotifications, useForegroundMessages } from './push';

interface Notif {
  id: string;
  title: string;
  body?: string;
  read?: boolean;
  createdAt?: { toDate?: () => Date };
}

export function NotificationBell() {
  const { t, lang } = useT();
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<Notif[]>([]);
  const [pushState, setPushState] = useState<'idle' | 'working' | 'enabled' | 'denied'>('idle');
  const ref = useRef<HTMLDivElement>(null);

  const load = useCallback(async () => {
    if (!user) { setItems([]); return; }
    try {
      const [{ getFirebase }, fs] = await Promise.all([import('../firebase'), import('firebase/firestore')]);
      const fb = getFirebase();
      if (!fb) { setItems([]); return; }
      const snap = await fs.getDocs(
        fs.query(fs.collection(fb.db, 'notifications'), fs.where('userId', '==', user.uid), fs.orderBy('createdAt', 'desc'), fs.limit(30)),
      );
      setItems(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Notif, 'id'>) })));
    } catch { setItems([]); }
  }, [user]);

  useEffect(() => { load(); }, [load]);

  useForegroundMessages((p) => {
    setItems((prev) => [{
      id: `fg-${Date.now()}`, title: p.title ?? 'OrbSlingers', body: p.body, read: false,
    }, ...prev].slice(0, 30));
    if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
      new Notification(p.title ?? 'OrbSlingers', { body: p.body });
    }
  });

  // Close dropdown on outside click.
  useEffect(() => {
    const onDoc = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', onDoc);
    return () => document.removeEventListener('mousedown', onDoc);
  }, []);

  const unread = items.filter((i) => !i.read).length;

  const toggleOpen = async () => {
    const next = !open;
    setOpen(next);
    if (next && unread > 0) {
      try {
        const [{ getFirebase }, fs] = await Promise.all([import('../firebase'), import('firebase/firestore')]);
        const fb = getFirebase();
        if (fb) {
          await Promise.all(items.filter((i) => !i.read).map((i) =>
            fs.updateDoc(fs.doc(fb.db, 'notifications', i.id), { read: true }).catch(() => {})));
          setItems((prev) => prev.map((i) => ({ ...i, read: true })));
        }
      } catch { /* non-fatal */ }
    }
  };

  const enablePush = async () => {
    setPushState('working');
    const r = await enablePushNotifications();
    setPushState(r === 'enabled' ? 'enabled' : r === 'denied' ? 'denied' : 'idle');
  };

  if (!user) return null;

  return (
    <div ref={ref} style={{ position: 'relative' }}>
      <button
        className="btn btn-sm"
        onClick={toggleOpen}
        aria-label={t('notify.inApp')}
        aria-expanded={open}
        style={{ position: 'relative' }}
      >
        🔔
        {unread > 0 && (
          <span style={{
            position: 'absolute', top: -6, right: -6, background: 'var(--danger)',
            color: '#fff', borderRadius: '50%', fontSize: '.65rem', fontWeight: 800,
            minWidth: 16, height: 16, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '0 3px',
          }}>{unread > 9 ? '9+' : unread}</span>
        )}
      </button>
      {open && (
        <div style={{
          position: 'absolute', right: 0, top: '110%', width: 320, maxWidth: 'calc(100vw - 40px)',
          background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 12,
          boxShadow: '0 12px 40px rgba(0,0,0,.5)', zIndex: 60, maxHeight: 380, overflowY: 'auto',
        }}>
          <div style={{ padding: '10px 14px', borderBottom: '1px solid var(--border)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <strong>{t('notify.inApp')}</strong>
            <button className="btn btn-sm" onClick={enablePush} disabled={pushState === 'working' || pushState === 'enabled'}>
              {pushState === 'enabled' ? `✓ ${t('notify.enabled')}` : pushState === 'working' ? '…' : `🔔 ${t('notify.enable')}`}
            </button>
          </div>
          {pushState === 'denied' && <div style={{ padding: '8px 14px', fontSize: '.8rem', color: 'var(--danger)' }}>{t('notify.blocked')}</div>}
          {items.length === 0 && <div style={{ padding: 18, color: 'var(--text-dim)', fontSize: '.9rem' }}>{t('notify.empty')}</div>}
          {items.map((n) => (
            <div key={n.id} style={{ padding: '10px 14px', borderBottom: '1px solid var(--border)', opacity: n.read ? .65 : 1 }}>
              <div style={{ fontWeight: 700, fontSize: '.9rem' }}>{n.title}</div>
              {n.body && <div style={{ fontSize: '.82rem', color: 'var(--text-dim)' }}>{n.body}</div>}
              {n.createdAt?.toDate && <div style={{ fontSize: '.72rem', color: 'var(--text-dim)', marginTop: 3 }}>{formatDate(n.createdAt, lang)}</div>}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

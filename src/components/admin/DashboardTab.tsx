import { useEffect, useState } from 'react';
import {
  collection, collectionGroup, getDocs, query, where, orderBy, limit,
} from 'firebase/firestore';
import { getFirebase } from '../../firebase';
import { useT } from '../../i18n';
import { Loading } from '../ui';

interface Stats {
  pendingMods: number; openReports: number; unreadMessages: number;
  followers: number; downloads7d: number;
}

export function DashboardTab() {
  const { t } = useT();
  const [stats, setStats] = useState<Stats | null>(null);

  useEffect(() => {
    const fb = getFirebase();
    if (!fb) { setStats({ pendingMods: 0, openReports: 0, unreadMessages: 0, followers: 0, downloads7d: 0 }); return; }
    (async () => {
      const weekAgo = Date.now() - 7 * 24 * 3600 * 1000;
      const [pending, reports, messages, follows, mods] = await Promise.allSettled([
        getDocs(query(collection(fb.db, 'mods'), where('status', '==', 'pending'), limit(200))),
        getDocs(query(collection(fb.db, 'reports'), where('status', '==', 'open'), limit(200))),
        getDocs(collection(fb.db, 'messages')),
        getDocs(collection(fb.db, 'follows')),
        getDocs(collection(fb.db, 'mods')),
      ]);
      const downloads7d = mods.status === 'fulfilled'
        ? mods.value.docs.reduce((sum, d) => {
            const dl = d.data().downloads ?? 0;
            const ca = d.data().createdAt;
            const ts = ca?.toMillis?.() ?? (ca?.toDate?.().getTime() ?? 0);
            // Approximation: count downloads of mods created in last 7d window
            // is impossible without per-download logs; sum downloads on docs
            // whose createdAt is within the window as a lower-bound signal.
            return ts && ts >= weekAgo ? sum + dl : sum;
          }, 0)
        : 0;
      setStats({
        pendingMods: pending.status === 'fulfilled' ? pending.value.size : 0,
        openReports: reports.status === 'fulfilled' ? reports.value.size : 0,
        unreadMessages: messages.status === 'fulfilled' ? messages.value.docs.filter((d) => !d.data().read).length : 0,
        followers: follows.status === 'fulfilled' ? follows.value.size : 0,
        downloads7d,
      });
    })();
  }, []);

  if (!stats) return <Loading />;
  const cards = [
    { label: t('admin.dashPendingMods'), value: stats.pendingMods },
    { label: t('admin.dashOpenReports'), value: stats.openReports },
    { label: t('admin.dashUnreadMsgs'), value: stats.unreadMessages },
    { label: t('admin.dashFollowers'), value: stats.followers },
    { label: t('admin.dashDownloads7d'), value: stats.downloads7d },
  ];
  return (
    <div className="dash-grid">
      {cards.map((c) => (
        <div className="dash-card" key={c.label}>
          <div className="dash-value">{c.value}</div>
          <div className="dash-label">{c.label}</div>
        </div>
      ))}
      <p className="muted" style={{ gridColumn: '1 / -1', fontSize: '.8rem' }}>{t('admin.dashNote')}</p>
    </div>
  );
}

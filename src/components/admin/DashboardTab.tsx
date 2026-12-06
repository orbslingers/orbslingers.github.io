import { useCallback, useEffect, useState } from 'react';
import {
  collection, collectionGroup, doc, getDoc, getDocs, query, where, orderBy, limit,
  setDoc, deleteDoc, writeBatch, serverTimestamp,
} from 'firebase/firestore';
import { getFirebase } from '../../firebase';
import { useT } from '../../i18n';
import { Loading } from '../ui';

interface Stats {
  pendingMods: number; openReports: number; unreadMessages: number;
  followers: number; downloads7d: number;
}

/** Fields safe to export — no emails, uids, photos or other personal data. */
const MOD_META_KEYS = [
  'title', 'game', 'version', 'description', 'tags', 'status', 'downloads',
  'ratingAvg', 'ratingCount', 'fileName', 'fileSize', 'sha256',
  'containsExecutables', 'screenshotUrls', 'createdAt', 'updatedAt',
] as const;

export function DashboardTab() {
  const { t } = useT();
  const [stats, setStats] = useState<Stats | null>(null);
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState('');
  const flash = (m: string) => { setMsg(m); setTimeout(() => setMsg(''), 4000); };

  const load = useCallback(async () => {
    const fb = getFirebase();
    if (!fb) { setStats({ pendingMods: 0, openReports: 0, unreadMessages: 0, followers: 0, downloads7d: 0 }); return; }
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
  }, []);

  useEffect(() => { load(); }, [load]);

  /** Recompute and publish the public aggregate doc the home banner reads. */
  const refreshPublicStats = async () => {
    const fb = getFirebase();
    if (!fb) return;
    setBusy('stats');
    try {
      const [modsSnap, followsSnap] = await Promise.all([
        getDocs(query(collection(fb.db, 'mods'), where('status', '==', 'approved'))),
        getDocs(collection(fb.db, 'follows')),
      ]);
      const mods = modsSnap.size;
      const downloads = modsSnap.docs.reduce((a, d) => a + ((d.data().downloads as number) ?? 0), 0);
      const followers = followsSnap.size;
      await setDoc(doc(fb.db, 'stats', 'public'), {
        mods, downloads, followers, updatedAt: serverTimestamp(),
      });
      flash(`stats/public → ${mods} mods, ${downloads} downloads, ${followers} followers`);
    } finally { setBusy(''); }
  };

  /** Export settings + games + news + mod metadata (no personal data). */
  const exportJson = async () => {
    const fb = getFirebase();
    if (!fb) return;
    setBusy('export');
    try {
      const [settingsSnap, gamesSnap, newsSnap, modsSnap] = await Promise.all([
        getDoc(doc(fb.db, 'settings', 'site')),
        getDocs(collection(fb.db, 'games')),
        getDocs(collection(fb.db, 'news')),
        getDocs(collection(fb.db, 'mods')),
      ]);
      const mods = modsSnap.docs.map((d) => {
        const data = d.data();
        const meta: Record<string, unknown> = { id: d.id };
        for (const k of MOD_META_KEYS) if (data[k] !== undefined) meta[k] = data[k];
        return meta;
      });
      const payload = {
        exportedAt: new Date().toISOString(),
        settings: settingsSnap.exists() ? settingsSnap.data() : {},
        games: gamesSnap.docs.map((d) => ({ slug: d.id, ...d.data() })),
        news: newsSnap.docs.map((d) => ({ id: d.id, ...d.data() })),
        mods,
      };
      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = `orbslingers-backup-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(a.href);
      flash(t('admin.settingsSaved'));
    } finally { setBusy(''); }
  };

  /** Delete test mods + their subcollections, messages, reset download counters. */
  const cleanTestData = async () => {
    const fb = getFirebase();
    if (!fb) return;
    if (!window.confirm(t('admin.cleanTestConfirm'))) return;
    setBusy('clean');
    try {
      const TEST_RE = /test|uji|dummy|sample|zuma deluxe original/i;
      const modsSnap = await getDocs(collection(fb.db, 'mods'));
      const testMods = modsSnap.docs.filter((d) => TEST_RE.test(String(d.data().title ?? '')));
      let ratings = 0, comments = 0, messages = 0;

      // Subcollections of test mods (ratings + comments).
      for (const m of testMods) {
        for (const sub of ['ratings', 'comments']) {
          const subSnap = await getDocs(collection(fb.db, 'mods', m.id, sub));
          const batch = writeBatch(fb.db);
          subSnap.docs.forEach((sd) => batch.delete(sd.ref));
          await batch.commit();
          if (sub === 'ratings') ratings += subSnap.size; else comments += subSnap.size;
        }
        await deleteDoc(m.ref);
      }

      // Contact messages (test data).
      const msgSnap = await getDocs(collection(fb.db, 'messages'));
      const mb = writeBatch(fb.db);
      msgSnap.docs.forEach((d) => mb.delete(d.ref));
      await mb.commit();
      messages = msgSnap.size;

      // Reset download counters on remaining mods.
      const rest = await getDocs(collection(fb.db, 'mods'));
      const rb = writeBatch(fb.db);
      rest.docs.forEach((d) => { if ((d.data().downloads ?? 0) !== 0) rb.update(d.ref, { downloads: 0 }); });
      await rb.commit();

      flash(t('admin.cleanTestDone', { mods: testMods.length, ratings, comments, messages }));
      load();
    } finally { setBusy(''); }
  };

  if (!stats) return <Loading />;
  const cards = [
    { label: t('admin.dashPendingMods'), value: stats.pendingMods },
    { label: t('admin.dashOpenReports'), value: stats.openReports },
    { label: t('admin.dashUnreadMsgs'), value: stats.unreadMessages },
    { label: t('admin.dashFollowers'), value: stats.followers },
    { label: t('admin.dashDownloads7d'), value: stats.downloads7d },
  ];
  return (
    <div>
      <div className="dash-grid">
        {cards.map((c) => (
          <div className="dash-card" key={c.label}>
            <div className="dash-value">{c.value}</div>
            <div className="dash-label">{c.label}</div>
          </div>
        ))}
      </div>
      <p className="muted" style={{ fontSize: '.8rem' }}>{t('admin.dashNote')}</p>

      <div className="form-card" style={{ marginTop: 20, maxWidth: '100%' }}>
        <h3 style={{ marginTop: 0 }}>{t('admin.exportJson')}</h3>
        <p className="muted" style={{ fontSize: '.85rem' }}>{t('admin.exportJsonHint')}</p>
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          <button className="btn btn-sm btn-primary" disabled={!!busy} onClick={exportJson}>
            {busy === 'export' ? t('common.loading') : `⬇ ${t('admin.exportJson')}`}
          </button>
          <button className="btn btn-sm" disabled={!!busy} onClick={refreshPublicStats}>
            {busy === 'stats' ? t('common.loading') : '↻ stats/public'}
          </button>
        </div>
      </div>

      <div className="form-card" style={{ marginTop: 20, maxWidth: '100%', borderColor: 'rgba(255,93,108,.35)' }}>
        <h3 style={{ marginTop: 0, color: 'var(--danger)' }}>{t('admin.cleanTestTitle')}</h3>
        <p className="muted" style={{ fontSize: '.85rem' }}>{t('admin.cleanTestDesc')}</p>
        <button className="btn btn-sm btn-danger" disabled={!!busy} onClick={cleanTestData}>
          {busy === 'clean' ? t('common.loading') : t('admin.cleanTestBtn')}
        </button>
      </div>

      {msg && <p style={{ color: 'var(--accent-2)', marginTop: 12 }}>{msg}</p>}
    </div>
  );
}

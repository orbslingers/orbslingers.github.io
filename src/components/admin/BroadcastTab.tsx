import { useCallback, useEffect, useState } from 'react';
import { collection, getDocs, doc, setDoc, serverTimestamp } from 'firebase/firestore';
import { getFunctions, httpsCallable } from 'firebase/functions';
import { getFirebase } from '../../firebase';
import { useT } from '../../i18n';
import { useSettings, type SiteSettings } from '../../settings';

interface HistoryEntry { at?: { toDate?: () => Date } | string; title?: string; recipients?: number; via?: string }

export function BroadcastTab() {
  const { t } = useT();
  const s = useSettings();
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [url, setUrl] = useState('');
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState('');
  const [followerCount, setFollowerCount] = useState<number | null>(null);
  const [history, setHistory] = useState<HistoryEntry[]>([]);

  const load = useCallback(async () => {
    const fb = getFirebase();
    if (!fb) return;
    try {
      const f = await getDocs(collection(fb.db, 'follows'));
      setFollowerCount(f.size);
    } catch { setFollowerCount(null); }
  }, []);

  useEffect(() => { load(); }, [load]);
  useEffect(() => {
    const h = (s as SiteSettings & { broadcastHistory?: HistoryEntry[] }).broadcastHistory;
    setHistory(Array.isArray(h) ? h.slice(0, 20) : []);
  }, [s]);

  const recordHistory = async (recipients: number, via: string) => {
    const fb = getFirebase();
    if (!fb) return;
    const entry = { at: new Date().toISOString(), title: title.trim(), recipients, via };
    const next = [entry, ...history].slice(0, 50);
    await setDoc(doc(fb.db, 'settings', 'site'), { broadcastHistory: next }, { merge: true });
    setHistory(next);
  };

  const send = async () => {
    const fb = getFirebase();
    if (!fb || !title.trim() || !body.trim()) return;
    const n = followerCount ?? 0;
    if (!window.confirm(t('admin.bcConfirm').replace('{n}', String(n)))) return;
    setBusy(true);
    setResult('');
    try {
      const fn = getFunctions(fb.app, 'us-central1');
      const callable = httpsCallable<{ title: string; body: string; url: string }, { followers: number; sent: number }>(fn, 'sendBroadcast');
      const res = await callable({ title: title.trim(), body: body.trim(), url: url.trim() });
      setResult(`✓ ${res.data.followers} followers · ${res.data.sent} push delivered`);
      await recordHistory(res.data.sent, 'push');
    } catch {
      try {
        const follows = await getDocs(collection(fb.db, 'follows'));
        let count = 0;
        for (const f of follows.docs) {
          await setDoc(doc(fb.db, 'notifications', `${Date.now()}-${count++}-${f.id}`), {
            userId: f.id, title: title.trim(), body: body.trim(), url: url.trim(),
            read: false, createdAt: serverTimestamp(),
          });
        }
        setResult(`✓ ${count} in-app notifications`);
        await recordHistory(count, 'in-app');
      } catch (e2) {
        setResult(`✗ ${(e2 as Error).message}`);
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="form-card" style={{ maxWidth: '100%' }}>
      <p className="muted">{t('admin.pushSend')} — {followerCount ?? '…'} {t('common.followers')}</p>
      <p className="note-box" style={{ fontSize: '.85rem' }}>{t('admin.bcInSiteOnly')}</p>
      <div className="field"><label>{t('admin.pushTitle')} (≤100)</label><input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={100} /></div>
      <div className="field"><label>{t('admin.pushBody')} (≤500)</label><textarea rows={3} value={body} onChange={(e) => setBody(e.target.value)} maxLength={500} /></div>
      <div className="field"><label>URL (opsional)</label><input value={url} onChange={(e) => setUrl(e.target.value)} placeholder="/workshop/mod-id" maxLength={500} /></div>
      <button className="btn btn-primary" onClick={send} disabled={busy || !title.trim() || !body.trim()}>
        {busy ? t('common.loading') : `📣 ${t('admin.pushSend')}`}
      </button>
      {result && <p style={{ marginTop: 12 }}>{result}</p>}

      <h3 style={{ marginTop: 24 }}>{t('admin.bcHistory')}</h3>
      {history.length === 0 ? <p className="muted">{t('admin.bcNoHistory')}</p> : (
        <table className="table">
          <thead><tr><th>{t('admin.bcAt')}</th><th>{t('admin.pushTitle')}</th><th>{t('admin.bcTo')}</th><th>Via</th></tr></thead>
          <tbody>
            {history.map((h, i) => (
              <tr key={i}>
                <td>{h.at ? new Date(typeof h.at === 'string' ? h.at : h.at.toDate?.() ?? 0).toLocaleString() : '—'}</td>
                <td>{h.title}</td>
                <td>{h.recipients}</td>
                <td>{h.via}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}

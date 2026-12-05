import { useState } from 'react';
import { collection, getDocs, doc, setDoc, serverTimestamp } from 'firebase/firestore';
import { getFunctions, httpsCallable } from 'firebase/functions';
import { getFirebase } from '../../firebase';
import { useT } from '../../i18n';

export function BroadcastTab() {
  const { t } = useT();
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [url, setUrl] = useState('');
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState('');

  const send = async () => {
    const fb = getFirebase();
    if (!fb || !title.trim() || !body.trim()) return;
    setBusy(true);
    setResult('');
    try {
      // Preferred path: Cloud Function sends real Web Push (FCM) + in-app notifications.
      const fn = getFunctions(fb.app, 'us-central1');
      const callable = httpsCallable<{ title: string; body: string; url: string }, { followers: number; sent: number }>(fn, 'sendBroadcast');
      const res = await callable({ title: title.trim(), body: body.trim(), url: url.trim() });
      setResult(`✓ ${res.data.followers} followers · ${res.data.sent} push delivered`);
    } catch (err) {
      // Fallback: in-app notifications only (no push) — requires no Cloud Function.
      try {
        const follows = await getDocs(collection(fb.db, 'follows'));
        let n = 0;
        for (const f of follows.docs) {
          await setDoc(doc(fb.db, 'notifications', `${Date.now()}-${n++}-${f.id}`), {
            userId: f.id, title: title.trim(), body: body.trim(), url: url.trim(),
            read: false, createdAt: serverTimestamp(),
          });
        }
        setResult(`✓ ${n} in-app notifications sent (push requires Cloud Function — see README)`);
      } catch (e2) {
        setResult(`✗ ${(e2 as Error).message}`);
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="form-card" style={{ maxWidth: '100%' }}>
      <p className="muted">{t('admin.pushSend')}</p>
      <div className="field"><label>{t('admin.pushTitle')}</label><input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={100} /></div>
      <div className="field"><label>{t('admin.pushBody')}</label><textarea rows={3} value={body} onChange={(e) => setBody(e.target.value)} maxLength={500} /></div>
      <div className="field"><label>URL (opsional)</label><input value={url} onChange={(e) => setUrl(e.target.value)} placeholder="/workshop/mod-id" /></div>
      <button className="btn btn-primary" onClick={send} disabled={busy || !title.trim() || !body.trim()}>
        {busy ? t('common.loading') : `📣 ${t('admin.pushSend')}`}
      </button>
      {result && <p style={{ marginTop: 12 }}>{result}</p>}
    </div>
  );
}

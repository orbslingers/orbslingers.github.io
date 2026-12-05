import { useState } from 'react';
import { addDoc, collection, serverTimestamp } from 'firebase/firestore';
import { getFirebase } from '../firebase';
import { useT } from '../i18n';

export const REPORT_CATEGORIES = ['copyright', 'malware', 'inappropriate', 'other'] as const;
export type ReportCategory = (typeof REPORT_CATEGORIES)[number];

const THROTTLE_MS = 60_000;
const THROTTLE_KEY = 'orbslingers_report_last';

interface Props {
  /** Mod being reported (detail page). Omit on /copyright — targetUrl is used. */
  modId?: string;
  modTitle?: string;
  /** Fixed report type: 'mod' or 'copyright'. Defaults to 'mod' when modId set. */
  type?: 'mod' | 'copyright';
  /** Preselect a category (copyright page). */
  fixedCategory?: ReportCategory;
  /** Extra fields merged into the report doc (e.g. workInfringed). */
  extra?: Record<string, unknown>;
  onDone?: () => void;
}

/** Shared report form — minimal data, works signed-out, client-throttled. */
export function ReportForm({ modId, modTitle, type, fixedCategory, extra, onDone }: Props) {
  const { t } = useT();
  const [category, setCategory] = useState<ReportCategory>(fixedCategory ?? 'other');
  const [details, setDetails] = useState('');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [goodFaith, setGoodFaith] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  const needsGoodFaith = category === 'copyright';

  const submit = async () => {
    setErr(''); setMsg('');
    const fb = getFirebase();
    if (!fb) { setErr(t('report.failed')); return; }

    // Client-side throttle — rules also cap field sizes; this just reduces spam.
    const last = Number(localStorage.getItem(THROTTLE_KEY) ?? 0);
    if (Date.now() - last < THROTTLE_MS) {
      setErr(t('report.throttled'));
      return;
    }

    if (!details.trim()) { setErr(t('report.detailsRequired')); return; }
    if (needsGoodFaith && !goodFaith) { setErr(t('report.goodFaithRequired')); return; }
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { setErr(t('report.badEmail')); return; }

    setBusy(true);
    try {
      const user = fb.auth.currentUser;
      await addDoc(collection(fb.db, 'reports'), {
        type: type ?? (modId ? 'mod' : 'copyright'),
        category,
        ...(modId ? { targetId: modId, targetTitle: modTitle ?? '' } : {}),
        ...(extra ?? {}),
        details: details.trim().slice(0, 5000),
        reporterName: name.trim().slice(0, 120) || undefined,
        reporterEmail: email.trim().slice(0, 200) || undefined,
        reporterId: user?.uid ?? 'anon',
        goodFaith: needsGoodFaith ? true : undefined,
        status: 'open',
        createdAt: serverTimestamp(),
      });
      localStorage.setItem(THROTTLE_KEY, String(Date.now()));
      setMsg('✅ ' + t('report.sent'));
      setDetails(''); setName(''); setEmail(''); setGoodFaith(false);
      onDone?.();
    } catch {
      setErr(t('report.failed'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="report-form">
      {!fixedCategory && (
        <div className="field">
          <label>{t('report.category')}</label>
          <select value={category} onChange={(e) => setCategory(e.target.value as ReportCategory)}>
            {REPORT_CATEGORIES.map((c) => <option key={c} value={c}>{t(`report.cat.${c}`)}</option>)}
          </select>
        </div>
      )}
      <div className="field">
        <label>{needsGoodFaith ? t('report.detailsCopyright') : t('report.details')}</label>
        <textarea
          rows={4}
          maxLength={5000}
          value={details}
          onChange={(e) => setDetails(e.target.value)}
          placeholder={t('report.detailsPlaceholder')}
        />
      </div>
      <div className="grid" style={{ gridTemplateColumns: '1fr 1fr', gap: 10 }}>
        <div className="field">
          <label>{t('report.name')} <span className="muted">({t('common.optional')})</span></label>
          <input value={name} onChange={(e) => setName(e.target.value)} maxLength={120} />
        </div>
        <div className="field">
          <label>{t('report.email')} <span className="muted">({t('common.optional')})</span></label>
          <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} maxLength={200} />
        </div>
      </div>
      {needsGoodFaith && (
        <label style={{ display: 'flex', gap: 8, alignItems: 'flex-start', fontSize: '.88rem', margin: '6px 0' }}>
          <input type="checkbox" checked={goodFaith} onChange={(e) => setGoodFaith(e.target.checked)} style={{ marginTop: 3 }} />
          <span>{t('report.goodFaith')}</span>
        </label>
      )}
      {err && <p style={{ color: 'var(--danger)', fontSize: '.85rem', margin: '4px 0' }}>{err}</p>}
      {msg && <p style={{ color: 'var(--accent-2)', fontSize: '.85rem', margin: '4px 0' }}>{msg}</p>}
      <button className="btn btn-danger btn-sm" onClick={submit} disabled={busy}>
        {busy ? '…' : t('common.report')}
      </button>
    </div>
  );
}

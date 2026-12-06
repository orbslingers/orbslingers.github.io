import { useCallback, useEffect, useState } from 'react';
import {
  addDoc, arrayUnion, collection, doc, getDoc, getDocs,
  orderBy, query, serverTimestamp, updateDoc, deleteDoc, where,
} from 'firebase/firestore';
import { removeObject } from '../../supabase';
import { formatDate } from '../../date';
import { getFirebase } from '../../firebase';
import { useT } from '../../i18n';
import { Loading } from '../ui';
import { REPORT_CATEGORIES } from '../ReportForm';

interface Report {
  id: string;
  type?: string;
  category?: string;
  targetId?: string;
  targetTitle?: string;
  targetUrl?: string;
  workInfringed?: string;
  details?: string;
  reporterName?: string;
  reporterEmail?: string;
  reporterId?: string;
  status?: string;
  adminNote?: string;
  actionHistory?: { action?: string; note?: string; by?: string; at?: unknown }[];
  createdAt?: { toDate?: () => Date };
}
interface ModInfo {
  id: string;
  title?: string;
  status?: string;
  authorId?: string;
  authorName?: string;
  fileUrl?: string;
}

export function ReportsTab() {
  const { t } = useT();
  const [reports, setReports] = useState<Report[] | null>(null);
  const [catFilter, setCatFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<'open' | 'all'>('open');
  const [mods, setMods] = useState<Record<string, ModInfo>>({});
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState('');

  const load = useCallback(async () => {
    const fb = getFirebase();
    if (!fb) return;
    try {
      const q = statusFilter === 'open'
        ? query(collection(fb.db, 'reports'), where('status', '==', 'open'), orderBy('createdAt', 'desc'), )
        : query(collection(fb.db, 'reports'), orderBy('createdAt', 'desc'));
      const snap = await getDocs(q);
      setReports(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Report, 'id'>) })));
    } catch { setReports([]); }
  }, [statusFilter]);

  useEffect(() => { load(); }, [load]);

  // Lazily fetch target mods for visible reports.
  useEffect(() => {
    const fb = getFirebase();
    if (!fb || !reports) return;
    const missing = reports.filter((r) => r.targetId && !mods[r.targetId]);
    Promise.all(missing.map(async (r) => {
      try {
        const snap = await getDoc(doc(fb.db, 'mods', r.targetId!));
        if (snap.exists()) {
          const m = { id: snap.id, ...(snap.data() as Omit<ModInfo, 'id'>) };
          setMods((prev) => ({ ...prev, [m.id]: m }));
        }
      } catch { /* ignore */ }
    }));
  }, [reports, mods]); // eslint-disable-line react-hooks/exhaustive-deps

  const filtered = (reports ?? []).filter((r) => catFilter === 'all' || (r.category ?? 'other') === catFilter);

  const logAction = async (r: Report, action: string, note: string, user: { uid: string; email?: string | null }) => {
    const fb = getFirebase();
    if (!fb) return;
    await updateDoc(doc(fb.db, 'reports', r.id), {
      adminNote: note || undefined,
      status: 'actioned',
      actionHistory: arrayUnion({
        action,
        note: note || undefined,
        by: user.email ?? user.uid,
        at: serverTimestamp(),
      }),
      resolvedAt: serverTimestamp(),
    });
  };

  const notifyAuthor = async (m: ModInfo, title: string, body: string) => {
    const fb = getFirebase();
    if (!fb || !m.authorId) return;
    try {
      await addDoc(collection(fb.db, 'notifications'), {
        userId: m.authorId,
        title,
        body,
        read: false,
        createdAt: serverTimestamp(),
      });
    } catch { /* non-fatal */ }
  };

  const act = async (r: Report, action: 'takedown' | 'restore' | 'delete') => {
    const fb = getFirebase();
    const user = fb?.auth.currentUser;
    if (!fb || !user || !r.targetId) return;
    const m = mods[r.targetId];
    const note = (notes[r.id] ?? '').trim();
    setBusy(r.id + action);
    try {
      if (action === 'takedown' && m) {
        await updateDoc(doc(fb.db, 'mods', r.targetId), {
          status: 'takedown',
          takedownAt: serverTimestamp(),
          takedownReason: r.category ?? 'report',
        });
        setMods((prev) => ({ ...prev, [r.targetId!]: { ...m, status: 'takedown' } }));
        await notifyAuthor(m,
          '⚠ Mod disembunyikan / Mod taken down',
          `Mod "${m.title ?? r.targetTitle ?? ''}" disembunyikan karena laporan ${r.category ?? ''}. ` +
          `Jika Anda merasa ini keliru, ajukan keberatan ke email kontak situs. / If this is a mistake, appeal via the site contact email.`);
      } else if (action === 'restore' && m) {
        await updateDoc(doc(fb.db, 'mods', r.targetId), { status: 'approved', restoredAt: serverTimestamp() });
        setMods((prev) => ({ ...prev, [r.targetId!]: { ...m, status: 'approved' } }));
      } else if (action === 'delete' && m) {
        if (m.fileUrl) { try { await removeObject(m.fileUrl); } catch { /* orphan ok */ } }
        await deleteDoc(doc(fb.db, 'mods', r.targetId));
        setMods((prev) => { const n = { ...prev }; delete n[r.targetId!]; return n; });
      }
      await logAction(r, action, note, user);
      await load();
    } finally {
      setBusy('');
    }
  };

  const saveNote = async (r: Report) => {
    const fb = getFirebase();
    if (!fb) return;
    await updateDoc(doc(fb.db, 'reports', r.id), { adminNote: (notes[r.id] ?? '').trim() || null });
  };

  return (
    <div>
      <div className="toolbar">
        <button className={`btn btn-sm ${statusFilter === 'open' ? 'btn-primary' : ''}`} onClick={() => setStatusFilter('open')}>{t('admin.reportsOpen')}</button>
        <button className={`btn btn-sm ${statusFilter === 'all' ? 'btn-primary' : ''}`} onClick={() => setStatusFilter('all')}>{t('admin.reportsAll')}</button>
        <span style={{ width: 12 }} />
        <button className={`btn btn-sm ${catFilter === 'all' ? 'btn-primary' : ''}`} onClick={() => setCatFilter('all')}>{t('report.cat.all')}</button>
        {REPORT_CATEGORIES.map((c) => (
          <button key={c} className={`btn btn-sm ${catFilter === c ? 'btn-primary' : ''}`} onClick={() => setCatFilter(c)}>{t(`report.cat.${c}`)}</button>
        ))}
        <button className="btn btn-sm" onClick={load}>↻</button>
      </div>

      {reports === null ? <Loading /> : filtered.length === 0 ? <p className="muted">—</p> : filtered.map((r) => {
        const m = r.targetId ? mods[r.targetId] : undefined;
        const note = notes[r.id] ?? r.adminNote ?? '';
        return (
          <div className="form-card" key={r.id} style={{ marginBottom: 12 }}>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center', marginBottom: 6 }}>
              <span className="badge">{t(`report.cat.${r.category ?? 'other'}`)}</span>
              <strong>{r.targetTitle ?? r.targetUrl ?? '—'}</strong>
              <span className="muted" style={{ fontSize: '.78rem' }}>
                {r.type} · {formatDate(r.createdAt, 'en')}
                {r.reporterName ? ` · ${r.reporterName}` : ''}
                {r.reporterEmail ? ` · ${r.reporterEmail}` : ''}
              </span>
              {m && <span className={`badge ${m.status ?? ''}`}>{t(`admin.${m.status ?? 'pending'}`)}</span>}
            </div>
            {r.workInfringed && <p style={{ margin: '4px 0', fontSize: '.88rem' }}><strong>{t('copyright.workInfringed')}:</strong> {r.workInfringed}</p>}
            <p style={{ margin: '4px 0', whiteSpace: 'pre-wrap', fontSize: '.9rem' }}>{r.details}</p>
            {r.actionHistory && r.actionHistory.length > 0 && (
              <div className="muted" style={{ fontSize: '.78rem', margin: '6px 0' }}>
                {t('admin.reportHistory')}: {r.actionHistory.map((h) => `${h.action} (${h.by ?? ''})`).join(' → ')}
              </div>
            )}
            <div className="field" style={{ marginTop: 8 }}>
              <input
                placeholder={t('admin.reportNote')}
                value={note}
                onChange={(e) => setNotes((prev) => ({ ...prev, [r.id]: e.target.value }))}
                onBlur={() => saveNote(r)}
              />
            </div>
            {r.targetId && (
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                <button className="btn btn-sm btn-danger" disabled={!!busy || m?.status === 'takedown'} onClick={() => act(r, 'takedown')}>
                  {busy === r.id + 'takedown' ? '…' : t('admin.hideMod')}
                </button>
                <button className="btn btn-sm" disabled={!!busy || m?.status !== 'takedown'} onClick={() => act(r, 'restore')}>
                  {busy === r.id + 'restore' ? '…' : t('admin.restoreMod')}
                </button>
                <button className="btn btn-sm btn-danger" disabled={!!busy} onClick={() => act(r, 'delete')}>
                  {busy === r.id + 'delete' ? '…' : t('admin.deleteMod')}
                </button>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

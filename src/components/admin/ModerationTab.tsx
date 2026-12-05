import { useCallback, useEffect, useState } from 'react';
import {
  collection, collectionGroup, getDocs, query, where, orderBy, limit,
  updateDoc, doc, deleteDoc, serverTimestamp,
} from 'firebase/firestore';
import { getStorage, ref as sRef, deleteObject } from 'firebase/storage';
import { getFirebase } from '../../firebase';
import { useT } from '../../i18n';
import { Loading } from '../ui';

interface Mod {
  id: string; title: string; game: string; authorName?: string;
  status?: string; downloads?: number; createdAt?: { toDate?: () => Date };
  fileUrl?: string;
}
interface Report {
  id: string; type?: string; targetTitle?: string; reason?: string;
  status?: string; createdAt?: { toDate?: () => Date };
}
interface CommentItem {
  id: string; path: string; authorName?: string; text?: string;
  createdAt?: { toDate?: () => Date };
}

export function ModerationTab() {
  const { t } = useT();
  const [filter, setFilter] = useState<'pending' | 'approved' | 'rejected' | 'all'>('pending');
  const [mods, setMods] = useState<Mod[] | null>(null);
  const [reports, setReports] = useState<Report[]>([]);
  const [comments, setComments] = useState<CommentItem[]>([]);

  const load = useCallback(async () => {
    const fb = getFirebase();
    if (!fb) return;
    try {
      const q = filter === 'all'
        ? query(collection(fb.db, 'mods'), orderBy('createdAt', 'desc'), limit(100))
        : query(collection(fb.db, 'mods'), where('status', '==', filter), orderBy('createdAt', 'desc'), limit(100));
      const snap = await getDocs(q);
      setMods(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Mod, 'id'>) })));
    } catch { setMods([]); }
    try {
      const r = await getDocs(query(collection(fb.db, 'reports'), where('status', '==', 'open'), orderBy('createdAt', 'desc'), limit(50)));
      setReports(r.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Report, 'id'>) })));
    } catch { setReports([]); }
    try {
      const c = await getDocs(query(collectionGroup(fb.db, 'comments'), orderBy('createdAt', 'desc'), limit(50)));
      setComments(c.docs.map((d) => ({
        id: d.id, path: d.ref.path,
        ...(d.data() as { authorName?: string; text?: string; createdAt?: { toDate?: () => Date } }),
      })));
    } catch { setComments([]); }
  }, [filter]);

  useEffect(() => { load(); }, [load]);

  const setStatus = async (m: Mod, status: string) => {
    const fb = getFirebase();
    if (!fb) return;
    await updateDoc(doc(fb.db, 'mods', m.id), { status, moderatedAt: serverTimestamp() });
    load();
  };

  const removeMod = async (m: Mod) => {
    const fb = getFirebase();
    if (!fb) return;
    // Best-effort storage cleanup for the primary file.
    if (m.fileUrl) {
      try {
        const path = decodeURIComponent(m.fileUrl.split('/o/')[1]?.split('?')[0] ?? '');
        if (path) await deleteObject(sRef(getStorage(fb.app), path));
      } catch { /* orphaned file — non-fatal */ }
    }
    await deleteDoc(doc(fb.db, 'mods', m.id));
    load();
  };

  const resolveReport = async (r: Report) => {
    const fb = getFirebase();
    if (!fb) return;
    await updateDoc(doc(fb.db, 'reports', r.id), { status: 'resolved', resolvedAt: serverTimestamp() });
    load();
  };

  const removeComment = async (c: CommentItem) => {
    const fb = getFirebase();
    if (!fb) return;
    await deleteDoc(doc(fb.db, c.path));
    load();
  };

  return (
    <div>
      <div className="toolbar">
        {(['pending', 'approved', 'rejected', 'all'] as const).map((f) => (
          <button key={f} className={`btn btn-sm ${filter === f ? 'btn-primary' : ''}`} onClick={() => setFilter(f)}>
            {t(`admin.${f}`)}
          </button>
        ))}
        <button className="btn btn-sm" onClick={load}>↻</button>
      </div>

      <h3>{t('admin.tabs.mods')} ({mods?.length ?? '…'})</h3>
      {mods === null ? <Loading /> : mods.length === 0 ? <p className="muted">—</p> : (
        <table className="table" style={{ marginBottom: 26 }}>
          <thead><tr><th>{t('upload.fieldTitle')}</th><th>{t('upload.fieldGame')}</th><th>{t('mod.author')}</th><th>{t('admin.pending')}</th><th /></tr></thead>
          <tbody>
            {mods.map((m) => (
              <tr key={m.id}>
                <td>{m.title}<br /><small className="muted">⬇ {m.downloads ?? 0}</small></td>
                <td>{m.game}</td>
                <td>{m.authorName}</td>
                <td><span className={`badge ${m.status ?? 'pending'}`}>{t(`admin.${m.status ?? 'pending'}`)}</span></td>
                <td style={{ whiteSpace: 'nowrap' }}>
                  {m.status !== 'approved' && <button className="btn btn-sm btn-primary" onClick={() => setStatus(m, 'approved')}>{t('admin.approve')}</button>}{' '}
                  {m.status !== 'rejected' && <button className="btn btn-sm" onClick={() => setStatus(m, 'rejected')}>{t('admin.reject')}</button>}{' '}
                  <button className="btn btn-sm btn-danger" onClick={() => removeMod(m)}>{t('admin.deleteMod')}</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      <h3>🚩 {t('common.report')} ({reports.length})</h3>
      {reports.length === 0 ? <p className="muted">—</p> : reports.map((r) => (
        <div className="comment" key={r.id}>
          <div className="meta">{r.type} · {r.targetTitle} · {r.createdAt?.toDate?.().toLocaleString()}</div>
          {r.reason}
          <div style={{ marginTop: 8 }}>
            <button className="btn btn-sm btn-primary" onClick={() => resolveReport(r)}>✓</button>
          </div>
        </div>
      ))}

      <h3 style={{ marginTop: 24 }}>💬 {t('common.comments')} ({comments.length})</h3>
      {comments.length === 0 ? <p className="muted">—</p> : comments.map((c) => (
        <div className="comment" key={c.path}>
          <div className="meta" style={{ display: 'flex', justifyContent: 'space-between' }}>
            <span>{c.authorName} · {c.createdAt?.toDate?.().toLocaleString()}</span>
            <button className="btn btn-sm btn-danger" onClick={() => removeComment(c)} style={{ padding: '2px 8px', fontSize: '.75rem' }}>🗑</button>
          </div>
          {c.text}
        </div>
      ))}
    </div>
  );
}

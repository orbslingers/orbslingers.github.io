import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { doc, getDoc, collection, getDocs, addDoc, query, where, orderBy, serverTimestamp, increment } from 'firebase/firestore';
import { getFirebase } from '../firebase';
import { useT } from '../i18n';
import { Loading, Stars, EmptyState } from '../components/ui';

interface Mod {
  id: string;
  title: string;
  game: string;
  version: string;
  description?: string;
  tags?: string[];
  downloads: number;
  ratingAvg: number;
  ratingCount: number;
  authorId?: string;
  authorName?: string;
  authorPhoto?: string;
  screenshotUrls?: string[];
  fileUrl?: string;
  fileName?: string;
  fileSize?: number;
  sha256?: string;
  createdAt?: unknown;
}
interface Comment { id: string; authorName: string; authorPhoto?: string; text: string; createdAt?: unknown; }

export default function ModDetail() {
  const { id } = useParams<{ id: string }>();
  const { t } = useT();
  const [mod, setMod] = useState<Mod | null>(null);
  const [comments, setComments] = useState<Comment[]>([]);
  const [notFound, setNotFound] = useState(false);
  const [comment, setComment] = useState('');
  const [reportOpen, setReportOpen] = useState(false);
  const [reportReason, setReportReason] = useState('');
  const [msg, setMsg] = useState('');

  useEffect(() => {
    const fb = getFirebase();
    if (!fb || !id) { setNotFound(true); return; }
    getDoc(doc(fb.db, 'mods', id)).then((snap) => {
      if (snap.exists() && snap.data().status === 'approved') {
        setMod({ id: snap.id, ...(snap.data() as Omit<Mod, 'id'>) });
      } else setNotFound(true);
    }).catch(() => setNotFound(true));

    getDocs(query(collection(fb.db, 'mods', id, 'comments'), orderBy('createdAt', 'asc')))
      .then((snap) => setComments(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Comment, 'id'>) }))))
      .catch(() => {});
  }, [id]);

  const download = async () => {
    const fb = getFirebase();
    if (!fb || !mod?.fileUrl) return;
    // Increment download counter (best-effort; also counted by rules-safe clients).
    try {
      const { updateDoc, doc: d } = await import('firebase/firestore');
      await updateDoc(d(fb.db, 'mods', mod.id), { downloads: increment(1) });
      setMod({ ...mod, downloads: (mod.downloads ?? 0) + 1 });
    } catch { /* non-fatal */ }
    window.open(mod.fileUrl, '_blank', 'noopener');
  };

  const postComment = async () => {
    const fb = getFirebase();
    const user = fb?.auth.currentUser;
    if (!fb || !user || !mod || !comment.trim()) return;
    await addDoc(collection(fb.db, 'mods', mod.id, 'comments'), {
      authorId: user.uid,
      authorName: user.displayName ?? 'User',
      authorPhoto: user.photoURL ?? '',
      text: comment.trim(),
      createdAt: serverTimestamp(),
    });
    setComment('');
    const snap = await getDocs(query(collection(fb.db, 'mods', mod.id, 'comments'), orderBy('createdAt', 'asc')));
    setComments(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Comment, 'id'>) })));
  };

  const sendReport = async () => {
    const fb = getFirebase();
    if (!fb || !reportReason.trim()) return;
    await addDoc(collection(fb.db, 'reports'), {
      type: 'mod',
      targetId: mod?.id,
      targetTitle: mod?.title,
      reason: reportReason.trim(),
      reporterId: fb.auth.currentUser?.uid ?? 'anon',
      status: 'open',
      createdAt: serverTimestamp(),
    });
    setReportOpen(false);
    setMsg('✅ ' + t('contact.formSent'));
  };

  if (notFound) return <div className="container section"><EmptyState emoji="🔍" text={t('workshop.empty')} /><p><Link to="/workshop">← {t('nav.workshop')}</Link></p></div>;
  if (!mod) return <Loading />;

  return (
    <div className="container section" style={{ maxWidth: 860 }}>
      <p><Link to="/workshop">← {t('nav.workshop')}</Link></p>
      <div className="card" style={{ marginBottom: 18 }}>
        <div className="card-img" style={{ height: 220 }}>
          {mod.screenshotUrls?.[0] ? <img src={mod.screenshotUrls[0]} alt={mod.title} style={{ width: '100%', height: '100%', objectFit: 'cover' }} /> : '🎯'}
        </div>
        <div className="card-body">
          <h1 style={{ marginTop: 0 }}>{mod.title}</h1>
          <div className="card-meta" style={{ marginBottom: 10 }}>
            <span className="tag green">{mod.game}</span>
            {(mod.tags ?? []).map((x) => <span className="tag" key={x}>{x}</span>)}
            <span>{t('mod.version')} {mod.version}</span>
            <span>⬇ {mod.downloads ?? 0} {t('common.downloads')}</span>
            <Stars value={mod.ratingAvg ?? 0} readonly />
            <span className="muted">({mod.ratingCount ?? 0})</span>
          </div>
          <p className="muted" style={{ fontSize: '.85rem' }}>
            {t('mod.author')} {mod.authorName ?? '—'}
            {mod.createdAt ? ` · ${t('mod.releaseDate')} ${new Date((mod.createdAt as { toDate?: () => Date }).toDate?.() ?? 0).toLocaleDateString()}` : ''}
          </p>
          <p style={{ whiteSpace: 'pre-wrap' }}>{mod.description}</p>
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
            <button className="btn btn-primary" onClick={download}>⬇ {t('common.download')} {mod.fileName ? `(${mod.fileName})` : ''}</button>
            <button className="btn" onClick={() => setReportOpen(!reportOpen)}>{t('common.report')}</button>
            {msg && <span className="muted" style={{ fontSize: '.85rem' }}>{msg}</span>}
          </div>
          {reportOpen && (
            <div className="report-form">
              <div className="field">
                <label>{t('mod.reportReason')}</label>
                <textarea value={reportReason} onChange={(e) => setReportReason(e.target.value)} />
              </div>
              <button className="btn btn-danger btn-sm" onClick={sendReport}>{t('common.report')}</button>
            </div>
          )}
        </div>
      </div>

      <h2>{t('mod.screenshots')}</h2>
      <div className="grid grid-mods" style={{ marginBottom: 24 }}>
        {(mod.screenshotUrls ?? []).map((u, i) => (
          <a key={i} href={u} target="_blank" rel="noopener noreferrer">
            <img src={u} alt={`${mod.title} screenshot ${i + 1}`} style={{ width: '100%', borderRadius: 12, border: '1px solid var(--border)' }} />
          </a>
        ))}
      </div>
      {(mod.screenshotUrls ?? []).length === 0 && <p className="muted">—</p>}

      <h2>{t('common.comments')} ({comments.length})</h2>
      <div className="field">
        <textarea placeholder={t('mod.writeComment')} value={comment} onChange={(e) => setComment(e.target.value)} />
      </div>
      <button className="btn btn-primary btn-sm" onClick={postComment} style={{ marginBottom: 18 }}>{t('mod.postComment')}</button>
      {comments.map((c) => (
        <div className="comment" key={c.id}>
          <div className="meta">{c.authorPhoto ? <img src={c.authorPhoto} alt="" style={{ width: 18, height: 18, borderRadius: '50%', verticalAlign: 'middle', marginRight: 6 }} /> : null}{c.authorName}</div>
          {c.text}
        </div>
      ))}
    </div>
  );
}

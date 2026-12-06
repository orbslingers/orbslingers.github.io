import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  doc, getDoc, collection, getDocs, addDoc, query, where, orderBy,
  serverTimestamp, increment, updateDoc, setDoc, deleteDoc,
} from 'firebase/firestore';
import { getFirebase } from '../firebase';
import { useAuth } from '../auth';
import { useT } from '../i18n';
import { Loading, Stars, EmptyState } from '../components/ui';
import { ReportForm } from '../components/ReportForm';
import { useFavorites } from '../components/Favorites';

interface Mod {
  id: string;
  title: string;
  game: string;
  version: string;
  description?: string;
  tags?: string[];
  downloads: number;
  ratingSum?: number;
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
  containsExecutables?: boolean;
  createdAt?: unknown;
}
interface Comment { id: string; authorId?: string; authorName: string; authorPhoto?: string; text: string; createdAt?: unknown; }

export default function ModDetail() {
  const { id } = useParams<{ id: string }>();
  const { t } = useT();
  const { user, login, isAdmin } = useAuth();
  const { isFavorite, toggle: toggleFav } = useFavorites();
  const [mod, setMod] = useState<Mod | null>(null);
  const [comments, setComments] = useState<Comment[]>([]);
  const [notFound, setNotFound] = useState(false);
  const [comment, setComment] = useState('');
  const [reportOpen, setReportOpen] = useState(false);
  const [myRating, setMyRating] = useState(0);
  const [lightbox, setLightbox] = useState<string | null>(null);

  const loadComments = async (fb: NonNullable<ReturnType<typeof getFirebase>>, modId: string) => {
    const snap = await getDocs(query(collection(fb.db, 'mods', modId, 'comments'), orderBy('createdAt', 'asc')));
    setComments(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Comment, 'id'>) })));
  };

  useEffect(() => {
    const fb = getFirebase();
    if (!fb || !id) { setNotFound(true); return; }
    getDoc(doc(fb.db, 'mods', id)).then((snap) => {
      if (snap.exists() && snap.data().status === 'approved') {
        setMod({ id: snap.id, ...(snap.data() as Omit<Mod, 'id'>) });
      } else setNotFound(true);
    }).catch(() => setNotFound(true));
    loadComments(fb, id).catch(() => {});
    if (user) {
      getDoc(doc(fb.db, 'mods', id, 'ratings', user.uid))
        .then((d) => { if (d.exists()) setMyRating(d.data().value ?? 0); })
        .catch(() => {});
    }
  }, [id, user?.uid]); // eslint-disable-line react-hooks/exhaustive-deps

  const download = async () => {
    const fb = getFirebase();
    if (!fb || !mod?.fileUrl) return;
    try {
      await updateDoc(doc(fb.db, 'mods', mod.id), { downloads: increment(1) });
      setMod({ ...mod, downloads: (mod.downloads ?? 0) + 1 });
    } catch { /* non-fatal */ }
    window.open(mod.fileUrl, '_blank', 'noopener');
  };

  const rate = async (value: number) => {
    const fb = getFirebase();
    if (!fb || !mod) return;
    if (!user) { await login(); return; }
    await setDoc(doc(fb.db, 'mods', mod.id, 'ratings', user.uid), {
      userId: user.uid, value, updatedAt: serverTimestamp(),
    }, { merge: true });
    // Recompute aggregates from the ratings subcollection (small scale).
    const snap = await getDocs(collection(fb.db, 'mods', mod.id, 'ratings'));
    let sum = 0, cnt = 0;
    snap.docs.forEach((d) => { sum += d.data().value ?? 0; cnt++; });
    const avg = cnt ? sum / cnt : 0;
    await updateDoc(doc(fb.db, 'mods', mod.id), { ratingSum: sum, ratingCount: cnt, ratingAvg: avg });
    setMyRating(value);
    setMod({ ...mod, ratingSum: sum, ratingCount: cnt, ratingAvg: avg });
  };

  const postComment = async () => {
    const fb = getFirebase();
    if (!fb || !user || !mod || !comment.trim()) { if (!user) await login(); return; }
    await addDoc(collection(fb.db, 'mods', mod.id, 'comments'), {
      authorId: user.uid,
      authorName: user.displayName ?? 'User',
      authorPhoto: user.photoURL ?? '',
      text: comment.trim(),
      createdAt: serverTimestamp(),
    });
    setComment('');
    await loadComments(fb, mod.id);
  };

  const removeComment = async (cid: string) => {
    const fb = getFirebase();
    if (!fb || !mod) return;
    await deleteDoc(doc(fb.db, 'mods', mod.id, 'comments', cid));
    setComments((prev) => prev.filter((c) => c.id !== cid));
  };

  const fav = mod ? isFavorite(mod.id) : false;

  if (notFound) return <div className="container section"><EmptyState emoji="🔍" text={t('workshop.empty')} /><p><Link to="/workshop">← {t('nav.workshop')}</Link></p></div>;
  if (!mod) return <Loading />;

  return (
    <div className="container section" style={{ maxWidth: 860 }}>
      <p><Link to="/workshop">← {t('nav.workshop')}</Link></p>
      <div style={{ display: 'grid', gap: 18, gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', alignItems: 'start' }}>
      <div>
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
          {mod.sha256 && <p className="muted" style={{ fontSize: '.75rem', wordBreak: 'break-all' }}>SHA-256: {mod.sha256}</p>}
          {mod.containsExecutables && (
            <p className="note-box" style={{ borderColor: 'var(--danger)', color: 'var(--danger)', background: 'rgba(255,93,108,.08)', fontSize: '.85rem' }}>
              ⚠ {t('mod.exeWarning')}
            </p>
          )}
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
            <button className="btn btn-primary" onClick={download}>⬇ {t('common.download')} {mod.fileName ? `(${mod.fileName})` : ''}</button>
            <a className="btn" href={`orbslingers://install?mod=${mod.id}`} title="OrbSlingers Workshop Launcher">🖥 {t('mod.install')}</a>
            <button className="btn" onClick={() => user ? toggleFav(mod.id) : login()}>{fav ? '❤️' : '🤍'} {t('common.favorite')}</button>
            <button className="btn" onClick={() => setReportOpen(!reportOpen)}>{t('common.report')}</button>
          </div>
          {reportOpen && (
            <ReportForm
              modId={mod.id}
              modTitle={mod.title}
              onDone={() => setReportOpen(false)}
            />
          )}
        </div>
      </div>
      </div>

      {/* Sticky download box */}
      <aside className="download-box">
        <h3 style={{ marginTop: 0, fontSize: '1.05rem' }}>{t('mod.downloadBox')}</h3>
        <button className="btn btn-primary" style={{ width: '100%', justifyContent: 'center', marginBottom: 8 }} onClick={download}>
          🖥 {t('mod.install')}
        </button>
        <a className="btn btn-secondary" style={{ width: '100%', justifyContent: 'center', marginBottom: 8 }} href={`orbslingers://install?mod=${mod.id}`}>
          ⬇ {t('common.download')} {mod.fileName ? `(${mod.fileName})` : ''}
        </a>
        <div className="card-meta" style={{ fontSize: '.78rem' }}>
          {mod.fileSize ? <span>{(mod.fileSize / 1048576).toFixed(1)} MB</span> : null}
          {mod.createdAt ? <span>{new Date((mod.createdAt as { toDate?: () => Date }).toDate?.() ?? 0).toLocaleDateString()}</span> : null}
        </div>
        {mod.sha256 && (
          <div className="hash-row" style={{ marginTop: 10 }}>
            <code title={mod.sha256}>SHA-256: {mod.sha256.slice(0, 16)}…</code>
            <button className="btn btn-sm" onClick={() => navigator.clipboard?.writeText(mod.sha256 ?? '')}>{t('common.copy')}</button>
          </div>
        )}
        <div style={{ display: 'flex', gap: 8, marginTop: 12, flexWrap: 'wrap' }}>
          <button className="btn btn-sm" onClick={() => user ? toggleFav(mod.id) : login()}>{fav ? '❤️' : '🤍'} {t('common.favorite')}</button>
          <button className="btn btn-sm" onClick={() => setReportOpen(!reportOpen)}>{t('common.report')}</button>
        </div>
      </aside>
      </div>

      <div className="form-card" style={{ marginBottom: 18 }}>
        <h2 style={{ marginTop: 0 }}>{t('common.rating')} — {t('mod.yourRating')}: <Stars value={myRating} onRate={rate} /></h2>
        <p className="muted" style={{ fontSize: '.85rem' }}>{(mod.ratingAvg ?? 0).toFixed(1)} / 5 · {mod.ratingCount ?? 0} {t('common.rating').toLowerCase()}</p>
      </div>

      <h2>{t('mod.screenshots')}</h2>
      <div className="gallery" style={{ marginBottom: 24 }}>
        {(mod.screenshotUrls ?? []).map((u, i) => (
          <img key={i} src={u} alt={`${mod.title} screenshot ${i + 1}`} loading="lazy" onClick={() => setLightbox(u)} />
        ))}
      </div>
      {(mod.screenshotUrls ?? []).length === 0 && <p className="muted">—</p>}
      {lightbox && (
        <div className="lightbox" role="dialog" aria-modal="true" onClick={() => setLightbox(null)}>
          <img src={lightbox} alt={mod.title} onClick={(e) => e.stopPropagation()} />
        </div>
      )}

      <h2>{t('common.comments')} ({comments.length})</h2>
      <div className="field">
        <textarea placeholder={t('mod.writeComment')} value={comment} onChange={(e) => setComment(e.target.value)} />
      </div>
      <button className="btn btn-primary btn-sm" onClick={postComment} style={{ marginBottom: 18 }}>{t('mod.postComment')}</button>
      {comments.map((c) => (
        <div className="comment" key={c.id}>
          <div className="meta" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span>{c.authorPhoto ? <img src={c.authorPhoto} alt="" style={{ width: 18, height: 18, borderRadius: '50%', verticalAlign: 'middle', marginRight: 6 }} /> : null}{c.authorName}</span>
            {(user?.uid === c.authorId || isAdmin) && (
              <button className="btn btn-sm btn-danger" onClick={() => removeComment(c.id)} style={{ padding: '2px 8px', fontSize: '.75rem' }}>🗑</button>
            )}
          </div>
          {c.text}
        </div>
      ))}
    </div>
  );
}

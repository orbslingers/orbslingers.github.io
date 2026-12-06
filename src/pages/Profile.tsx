import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { collection, getDocs, query, where, doc, getDoc } from 'firebase/firestore';
import { getFirebase } from '../firebase';
import { useAuth } from '../auth';
import { useT } from '../i18n';
import { EmptyState, Loading } from '../components/ui';

interface Mod { id: string; title: string; game: string; status?: string; ratingAvg?: number; }

export default function Profile() {
  const { t } = useT();
  const { user, loading: authLoading, login, logout } = useAuth();
  const [mods, setMods] = useState<Mod[] | null>(null);
  const [favs, setFavs] = useState<Mod[] | null>(null);

  useEffect(() => {
    const fb = getFirebase();
    if (!fb || !user) { setMods(null); setFavs(null); return; }
    getDocs(query(collection(fb.db, 'mods'), where('authorId', '==', user.uid)))
      .then((snap) => setMods(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Mod, 'id'>) }))))
      .catch(() => setMods([]));
    getDocs(collection(fb.db, 'users', user.uid, 'favorites'))
      .then(async (snap) => {
        const out: Mod[] = [];
        for (const f of snap.docs) {
          const m = await getDoc(doc(fb.db, 'mods', f.id));
          if (m.exists() && m.data().status === 'approved') out.push({ id: m.id, ...(m.data() as Omit<Mod, 'id'>) });
        }
        setFavs(out);
      })
      .catch(() => setFavs([]));
  }, [user]);

  if (authLoading || (user && mods === null && !getFirebase())) return <Loading />;

  if (!user) {
    return (
      <div className="container section" style={{ maxWidth: 520, textAlign: 'center' }}>
        <div className="form-card">
          <div style={{ fontSize: '3rem' }}>👤</div>
          <h1 style={{ margin: '8px 0' }}>{t('profile.title')}</h1>
          <p className="muted">{t('upload.loginRequired')}</p>
          <button className="btn btn-primary" onClick={login}>{t('nav.login')}</button>
        </div>
      </div>
    );
  }

  return (
    <div className="container section" style={{ maxWidth: 860 }}>
      <div className="form-card" style={{ display: 'flex', gap: 16, alignItems: 'center', flexWrap: 'wrap' }}>
        {user.photoURL ? <img src={user.photoURL} alt="" className="avatar" style={{ width: 64, height: 64 }} /> : <span className="avatar-fallback" style={{ width: 64, height: 64, fontSize: '1.4rem' }}>{(user.displayName ?? '?')[0]}</span>}
        <div style={{ flex: 1 }}>
          <h1 style={{ margin: 0 }}>{user.displayName ?? 'User'}</h1>
          <p className="muted" style={{ margin: '4px 0' }}>{user.email}</p>
          <div style={{ display: 'flex', gap: 8, marginTop: 8, flexWrap: 'wrap' }}>
            <span className="stat-pill"><strong>{mods?.length ?? '—'}</strong> {t('profile.statUploaded')}</span>
            <span className="stat-pill"><strong>{favs?.length ?? '—'}</strong> {t('profile.statFavorites')}</span>
            {user.metadata.creationTime && (
              <span className="stat-pill">🗓 {new Date(user.metadata.creationTime).getFullYear()}</span>
            )}
          </div>
        </div>
        <button className="btn btn-sm" onClick={logout}>{t('nav.logout')}</button>
      </div>

      <h2 style={{ marginTop: 30 }}>{t('profile.myMods')}</h2>
      {mods === null ? <Loading /> : mods.length === 0 ? (
        <div className="empty-compact">
          <span className="big">🔧</span>
          <span className="ec-text">{t('profile.noMods')}</span>
          <Link to="/upload" className="btn btn-sm btn-primary">{t('profile.uploadFirst')}</Link>
        </div>
      ) : (
        <div className="grid grid-mods">
          {mods.map((m) => (
            <Link to={`/workshop/${m.id}`} className="card" key={m.id}>
              <div className="card-body">
                <h3 className="card-title">{m.title}</h3>
                <div className="card-meta">
                  <span className="tag green">{m.game}</span>
                  {m.status && <span className={`badge ${m.status}`}>{t(`admin.${m.status}`)}</span>}
                </div>
              </div>
            </Link>
          ))}
        </div>
      )}

      <h2 style={{ marginTop: 30 }}>{t('profile.favorites')}</h2>
      {favs === null ? <Loading /> : favs.length === 0 ? <EmptyState text={t('profile.noFavorites')} /> : (
        <div className="grid grid-mods">
          {favs.map((m) => (
            <Link to={`/workshop/${m.id}`} className="card" key={m.id}>
              <div className="card-body">
                <h3 className="card-title">{m.title}</h3>
                <div className="card-meta">
                  <span className="tag green">{m.game}</span>
                  <span>★ {m.ratingAvg?.toFixed(1) ?? '—'}</span>
                </div>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}

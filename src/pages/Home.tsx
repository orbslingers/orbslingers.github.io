import { Link } from 'react-router-dom';
import { useEffect, useState } from 'react';
import { collection, getDocs, query, where, orderBy, limit } from 'firebase/firestore';
import { getFirebase } from '../firebase';
import { useT } from '../i18n';
import { useSettings } from '../settings';

interface Mod {
  id: string;
  title: string;
  game: string;
  version: string;
  downloads: number;
  ratingAvg: number;
  ratingCount: number;
  authorName?: string;
  screenshotUrl?: string;
}

export default function Home() {
  const { t } = useT();
  const s = useSettings();
  const [featured, setFeatured] = useState<Mod[] | null>(null);
  const [news, setNews] = useState<{ id: string; title: string; date?: string }[]>([]);

  useEffect(() => {
    const fb = getFirebase();
    if (!fb) { setFeatured([]); return; }
    // Featured mods: pull IDs from settings, fall back to popular approved mods.
    const load = async () => {
      try {
        const q = query(
          collection(fb.db, 'mods'),
          where('status', '==', 'approved'),
          orderBy('downloads', 'desc'),
          limit(6),
        );
        const snap = await getDocs(q);
        setFeatured(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Mod, 'id'>) })));
      } catch {
        setFeatured([]);
      }
      try {
        const n = await getDocs(query(collection(fb.db, 'news'), orderBy('date', 'desc'), limit(4)));
        setNews(n.docs.map((d) => ({ id: d.id, ...(d.data() as { title: string; date?: string; status?: string }) })).filter((x) => (x as { status?: string }).status !== 'draft'));
      } catch { setNews([]); }
    };
    load();
  }, [s.featuredMods]);

  return (
    <>
      <section className="hero">
        {s.bannerUrl && <img src={s.bannerUrl} alt="" style={{ maxHeight: 220, borderRadius: 16, marginBottom: 18 }} />}
        <h1>{t('home.heroTitle')}</h1>
        <p>{s.homeText || t('home.heroSubtitle')}</p>
        <div style={{ display: 'flex', gap: 12, justifyContent: 'center', flexWrap: 'wrap' }}>
          <Link to="/workshop" className="btn btn-primary">{t('nav.workshop')}</Link>
          <Link to="/upload" className="btn btn-gold">{t('nav.upload')}</Link>
        </div>
      </section>

      {s.announcement && <div className="announcement-bar">📢 {s.announcement}</div>}

      <section className="section container">
        <div className="section-head">
          <h2>{t('home.featured')}</h2>
          <Link to="/workshop" className="see-all">{t('common.seeAll')} →</Link>
        </div>
        {featured === null ? (
          <div className="grid grid-mods">
            {[0, 1, 2].map((i) => <div key={i} className="skeleton skel-card" />)}
          </div>
        ) : featured.length === 0 ? (
          <div className="empty-compact">
            <span className="big">🎯</span>
            <span className="ec-text">{t('home.noFeatured')}</span>
            <Link to="/workshop" className="btn btn-sm btn-primary">{t('nav.workshop')}</Link>
          </div>
        ) : (
          <div className="grid grid-mods">
            {featured.map((m) => (
              <Link to={`/workshop/${m.id}`} className="card" key={m.id}>
                <div className="card-img">{m.screenshotUrl ? <img src={m.screenshotUrl} alt={m.title} style={{ width: '100%', height: '100%', objectFit: 'cover' }} /> : '🎯'}</div>
                <div className="card-body">
                  <h3 className="card-title">{m.title}</h3>
                  <div className="card-meta">
                    <span className="tag green">{m.game}</span>
                    <span>v{m.version}</span>
                    <span>⬇ {m.downloads ?? 0}</span>
                    <span>★ {m.ratingAvg?.toFixed(1) ?? '—'}</span>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        )}
      </section>

      <section className="section container">
        <div className="section-head">
          <h2>{t('home.latestNews')}</h2>
          <Link to="/news" className="see-all">{t('common.seeAll')} →</Link>
        </div>
        {news.length === 0 ? (
          <div className="empty-compact">
            <span className="big">📰</span>
            <span className="ec-text">{t('news.empty')}</span>
            <Link to="/news" className="btn btn-sm">{t('nav.news')}</Link>
          </div>
        ) : (
          <div className="grid">
            {news.map((n) => (
              <div className="card" key={n.id}>
                <div className="card-body">
                  <h3 className="card-title">{n.title}</h3>
                  {n.date && <div className="card-meta">{new Date(n.date).toLocaleDateString()}</div>}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="section container">
        <div className="form-card" style={{ maxWidth: '100%' }}>
          <h2 style={{ marginTop: 0 }}>{t('home.joinDiscord')}</h2>
          <p className="muted">{t('home.followCta')}</p>
          <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
            <a className="btn" href={s.discordUrl} target="_blank" rel="noopener noreferrer">💬 Discord</a>
            <a className="btn" href={s.youtubeUrl} target="_blank" rel="noopener noreferrer">▶ YouTube</a>
          </div>
        </div>
      </section>
    </>
  );
}

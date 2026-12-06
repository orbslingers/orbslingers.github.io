import { Link } from 'react-router-dom';
import { useEffect, useState } from 'react';
import { collection, getDocs, getCountFromServer, query, where, orderBy, limit } from 'firebase/firestore';
import { getFirebase } from '../firebase';
import { useT } from '../i18n';
import { useSettings } from '../settings';
import { useGames } from '../games';
import { GameCarousel } from '../components/games/GameCarousel';
import { GameCard, GameArt } from '../components/games/GameBits';
import { loc } from '../data/games';

interface Mod {
  id: string; title: string; game: string; version: string;
  downloads: number; ratingAvg: number; ratingCount: number;
  authorName?: string; screenshotUrls?: string[];
}
interface NewsItem { id: string; title: string; coverUrl?: string; date?: unknown; status?: string }

export default function Home() {
  const { t, lang } = useT();
  const s = useSettings();
  const { games } = useGames();
  const recommended = games.filter((g) => g.recommended);
  const [featured, setFeatured] = useState<Mod[] | null>(null);
  const [news, setNews] = useState<NewsItem[]>([]);
  const [stats, setStats] = useState<{ mods: number; downloads: number; followers: number } | null>(null);

  useEffect(() => {
    const fb = getFirebase();
    if (!fb) { setFeatured([]); setStats({ mods: 0, downloads: 0, followers: 0 }); return; }
    const load = async () => {
      try {
        const q = query(collection(fb.db, 'mods'), where('status', '==', 'approved'), orderBy('downloads', 'desc'), limit(6));
        const snap = await getDocs(q);
        setFeatured(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Mod, 'id'>) })));
      } catch { setFeatured([]); }
      try {
        const n = await getDocs(query(collection(fb.db, 'news'), orderBy('date', 'desc'), limit(3)));
        setNews(n.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<NewsItem, 'id'>) })).filter((x) => x.status !== 'draft'));
      } catch { setNews([]); }
      try {
        const [mc, fc, allMods] = await Promise.all([
          getCountFromServer(query(collection(fb.db, 'mods'), where('status', '==', 'approved'))),
          getCountFromServer(collection(fb.db, 'follows')),
          getDocs(query(collection(fb.db, 'mods'), where('status', '==', 'approved'), limit(500))),
        ]);
        setStats({
          mods: mc.data().count,
          followers: fc.data().count,
          downloads: allMods.docs.reduce((a, d) => a + ((d.data().downloads as number) ?? 0), 0),
        });
      } catch { setStats(null); }
    };
    load();
  }, [s.featuredMods]);

  const fmt = (n: number) => n >= 1000 ? `${(n / 1000).toFixed(1)}k` : String(n);

  return (
    <>
      {/* Hero + orb animation */}
      <section className="hero" style={{ position: 'relative', overflow: 'hidden' }}>
        <svg className="hero-orb-path" viewBox="0 0 800 300" preserveAspectRatio="none" aria-hidden="true">
          <path id="orbPath" d="M -50 220 C 150 60, 350 280, 550 120 S 850 200, 950 80" fill="none" stroke="rgba(74,168,255,.15)" strokeWidth="2" strokeDasharray="6 8" />
          <circle r="9" fill="#10b981">
            <animateMotion dur="7s" repeatCount="indefinite"><mpath href="#orbPath" /></animateMotion>
          </circle>
          <circle r="5" fill="#4aa8ff" opacity=".8">
            <animateMotion dur="7s" begin="-3.5s" repeatCount="indefinite"><mpath href="#orbPath" /></animateMotion>
          </circle>
        </svg>
        <div style={{ position: 'relative' }}>
          <h1>{t('home.heroTitle')}</h1>
          <p>{s.homeText || t('home.heroSubtitle')}</p>
          <div style={{ display: 'flex', gap: 12, justifyContent: 'center', flexWrap: 'wrap' }}>
            <Link to="/games" className="btn btn-primary btn-lg btn-pulse">{t('home.downloadGame')}</Link>
            <Link to="/workshop" className="btn btn-secondary btn-lg">{t('home.exploreWorkshop')}</Link>
            <Link to="/download" className="btn btn-ghost btn-lg">{t('home.downloadLauncher')}</Link>
          </div>
        </div>
      </section>

      {s.announcement && <div className="announcement-bar">📢 {s.announcement}</div>}

      {/* Featured games carousel */}
      <div className="container" style={{ paddingTop: 18 }}>
        <GameCarousel games={games} />
      </div>

      {/* Stats — thin full-width banner */}
      <section className="container" style={{ paddingTop: 10 }}>
        <div className="stat-banner reveal">
          <div className="stat-card"><div className="stat-value">{stats ? fmt(stats.mods) : '—'}</div><div className="stat-label">{t('home.statMods')}</div></div>
          <div className="stat-card"><div className="stat-value">{stats ? fmt(stats.downloads) : '—'}</div><div className="stat-label">{t('home.statDownloads')}</div></div>
          <div className="stat-card"><div className="stat-value">{stats ? fmt(stats.followers) : '—'}</div><div className="stat-label">{t('home.statFollowers')}</div></div>
        </div>
      </section>

      {/* OrbSlingers Pick — wide showcase card (55/45) */}
      <section className="section container">
        <div className="section-head" style={{ marginBottom: 12 }}>
          <h2 style={{ fontSize: '1.3rem' }}>{t('games.recommended')}</h2>
          <Link to="/games" className="see-all">{t('common.seeAll')} →</Link>
        </div>
        {recommended.length === 0 ? (
          <p className="muted">{t('games.empty')}</p>
        ) : (
          <>
            <Link to={`/games/${recommended[0].slug}`} className="card showcase-card reveal">
              <div className="showcase-media">
                {recommended[0].banner || recommended[0].cover
                  ? <img src={recommended[0].banner || recommended[0].cover} alt={recommended[0].title} loading="lazy" />
                  : <GameArt slug={recommended[0].slug} kind="banner" />}
              </div>
              <div className="showcase-info">
                <span className="badge badge-gold">{t('home.spotlightBadge')}</span>
                <h3>{recommended[0].title}{recommended[0].edition ? ` — ${recommended[0].edition}` : ''}</h3>
                <p className="muted">{loc(recommended[0].tagline, lang)}</p>
                <div className="store-btns">
                  {recommended[0].links?.slice(0, 2).map((l, i) => (
                    <a key={i} className={i === 0 ? 'btn btn-primary btn-sm' : 'btn btn-secondary btn-sm'}
                      href={l.url} target="_blank" rel="noopener noreferrer">{l.label}</a>
                  ))}
                </div>
              </div>
            </Link>
            {recommended.length > 1 && (
              <div className="grid reveal-grid" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(240px, 1fr))', marginTop: 14 }}>
                {recommended.slice(1, 4).map((g, i) => <div key={g.slug} className="reveal" style={{ transitionDelay: `${i * 90}ms` }}><GameCard game={g} /></div>)}
              </div>
            )}
          </>
        )}
      </section>

      {/* How it works — 3 horizontal cards */}
      <section className="section container">
        <h2 style={{ fontSize: '1.3rem', marginBottom: 14 }}>{t('home.howTitle')}</h2>
        <div className="steps how-row reveal-grid">
          {[1, 2, 3].map((i, idx) => (
            <div className="glass step-card reveal" key={i} data-step={`0${i}`} style={{ transitionDelay: `${idx * 100}ms`, paddingLeft: 56 }}>
              <strong>{t(`home.step${i}Title`)}</strong>
              <p className="muted" style={{ fontSize: '.85rem', margin: '6px 0 0' }}>{t(`home.step${i}Desc`)}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Featured mods */}
      <section className="section container">
        <div className="section-head">
          <h2>{t('home.featured')}</h2>
          <Link to="/workshop" className="see-all">{t('common.seeAll')} →</Link>
        </div>
        {featured === null ? (
          <div className="grid grid-mods">{[0, 1, 2].map((i) => <div key={i} className="skeleton skel-card" />)}</div>
        ) : featured.length === 0 ? (
          <div className="empty-compact"><span className="big">🎯</span><span className="ec-text">{t('home.noFeatured')}</span><Link to="/workshop" className="btn btn-sm btn-primary">{t('nav.workshop')}</Link></div>
        ) : (
          <div className="mods-grid-3col stagger">
            {featured.map((m) => (
              <Link to={`/workshop/${m.id}`} className="card mod-card" key={m.id}>
                <div className="mod-thumb">
                  {m.screenshotUrls?.[0]
                    ? <img src={m.screenshotUrls[0]} alt={m.title} loading="lazy" />
                    : <div className="ph">🎯</div>}
                </div>
                <div className="card-body">
                  <h3 className="card-title">{m.title}</h3>
                  <div className="card-meta">
                    <span className="tag green">{m.game}</span>
                    <span className="tag ver">v{m.version}</span>
                    <span>⬇ {m.downloads ?? 0}</span>
                    <span className="stars">★ {m.ratingAvg?.toFixed(1) ?? '—'}</span>
                  </div>
                </div>
              </Link>
            ))}
            {/* Creator slot — dashed invite card fills empty grid space */}
            <Link to="/upload" className="card creator-slot">
              <div className="creator-slot-inner">
                <span className="big">✨</span>
                <strong>{t('home.creatorSlotTitle')}</strong>
                <p className="muted" style={{ fontSize: '.85rem', margin: '4px 0 10px' }}>{t('home.creatorSlotDesc')}</p>
                <span className="btn btn-sm btn-primary">{t('home.uploadMod')}</span>
              </div>
            </Link>
          </div>
        )}
      </section>

      {/* Latest news */}
      <section className="section container">
        <div className="section-head">
          <h2>{t('home.latestNews')}</h2>
          <Link to="/news" className="see-all">{t('common.seeAll')} →</Link>
        </div>
        {news.length === 0 ? (
          <div className="empty-compact"><span className="big">📰</span><span className="ec-text">{t('news.empty')}</span><Link to="/news" className="btn btn-sm">{t('nav.news')}</Link></div>
        ) : (
          <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))' }}>
            {news.map((n) => (
              <Link to={`/news/${n.id}`} className="card" key={n.id}>
                {n.coverUrl && <img src={n.coverUrl} alt="" loading="lazy" style={{ width: '100%', height: 140, objectFit: 'cover' }} />}
                <div className="card-body">
                  <h3 className="card-title" style={{ fontSize: '.95rem' }}>{n.title}</h3>
                  {n.date != null && <div className="card-meta">{new Date(n.date as string | number | Date).toLocaleDateString(lang)}</div>}
                </div>
              </Link>
            ))}
          </div>
        )}
      </section>

      {/* Community CTA */}
      <section className="section container">
        <div className="glass community-banner-card" style={{ textAlign: 'center', padding: '36px 22px' }}>
          <h2 style={{ marginTop: 0 }}>{t('home.communityTitle')}</h2>
          <p className="muted">{t('home.communityDesc')}</p>
          <div style={{ display: 'flex', gap: 12, justifyContent: 'center', flexWrap: 'wrap' }}>
            <a className="btn btn-discord" href={s.discordUrl} target="_blank" rel="noopener noreferrer">💬 Discord</a>
            <a className="btn btn-youtube" href={s.youtubeUrl} target="_blank" rel="noopener noreferrer">▶ YouTube</a>
            <Link className="btn btn-gold" to="/upload">⬆ {t('nav.upload')}</Link>
          </div>
        </div>
      </section>
    </>
  );
}

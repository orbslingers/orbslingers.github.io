import { useState } from 'react';
import { Link } from 'react-router-dom';
import { increment, doc, setDoc } from 'firebase/firestore';
import { getFirebase } from '../../firebase';
import { getCookiePrefs } from '../CookieBanner';
import { useT } from '../../i18n';
import { loc, type Game, type GameLink } from '../../data/games';

/** Original orb placeholder shown until real key art exists. */
export function GameArt({ slug, kind = 'cover', className = '' }: { slug: string; kind?: 'banner' | 'cover' | 'og'; className?: string }) {
  const { t } = useT();
  const seed = [...slug].reduce((a, c) => a + c.charCodeAt(0), 0);
  const hue = (seed * 47) % 360;
  return (
    <div className={`game-art ${className}`} role="img" aria-label={t('games.artPending')}>
      <svg viewBox="0 0 400 225" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
        <defs>
          <radialGradient id={`ga-${slug}-${kind}`} cx="50%" cy="35%" r="75%">
            <stop offset="0%" stopColor={`hsl(${hue} 70% 45% / .55)`} />
            <stop offset="100%" stopColor="#0a0f14" />
          </radialGradient>
          <linearGradient id={`gb-${slug}-${kind}`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#10b981" stopOpacity=".8" />
            <stop offset="100%" stopColor="#4aa8ff" stopOpacity=".8" />
          </linearGradient>
        </defs>
        <rect width="400" height="225" fill={`url(#ga-${slug}-${kind})`} />
        <circle cx="200" cy="105" r="52" fill="none" stroke={`url(#gb-${slug}-${kind})`} strokeWidth="3" />
        <circle cx="200" cy="105" r="38" fill={`hsl(${hue} 80% 55% / .25)`} stroke={`url(#gb-${slug}-${kind})`} strokeWidth="2" />
        <circle cx="200" cy="105" r="14" fill={`hsl(${hue} 85% 60%)`} />
        <circle cx="188" cy="97" r="5" fill="#fff" opacity=".7" />
        <text x="200" y="200" textAnchor="middle" fill="#9fb4c7" fontSize="13" fontFamily="Inter, sans-serif">{t('games.artPending')}</text>
      </svg>
    </div>
  );
}

export function StatusBadge({ status }: { status: Game['status'] }) {
  const { t } = useT();
  const cls = status === 'released' ? 'approved' : status === 'beta' ? 'pending' : 'rejected';
  return <span className={`badge ${cls}`}>{t(`games.status.${status}`)}</span>;
}

const STORE_ICON: Record<string, string> = { itch: '🎮', gamejolt: '🕹', website: '🌐' };

/** Store link — target _blank + anonymous click counter (analytics consent only). */
export function StoreLink({ game, link, primary = false }: { game: Game; link: GameLink; primary?: boolean }) {
  const { t } = useT();
  const countClick = () => {
    try {
      if (!getCookiePrefs()?.analytics) return;
      const fb = getFirebase();
      if (!fb) return;
      const ref = doc(fb.db, 'games', game.slug, 'clicks', 'main');
      setDoc(ref, { count: increment(1) }, { merge: true }).catch(() => {});
    } catch { /* analytics is best-effort */ }
  };
  return (
    <a
      className={primary ? 'btn btn-primary' : 'btn btn-secondary'}
      href={link.url}
      target="_blank"
      rel="noopener noreferrer"
      onClick={countClick}
    >
      <span aria-hidden="true">{STORE_ICON[link.store ?? 'website'] ?? '🔗'}</span> {link.label}
    </a>
  );
}

/** All store links for a game. */
export function StoreButtons({ game, primary = true }: { game: Game; primary?: boolean }) {
  if (!game.links?.length) return null;
  return (
    <div className="store-btns">
      {game.links.map((l, i) => <StoreLink key={i} game={game} link={l} primary={primary && i === 0} />)}
    </div>
  );
}

/** Card for the /games grid. */
export function GameCard({ game }: { game: Game }) {
  const { t, lang } = useT();
  const cover = game.cover || game.banner;
  return (
    <Link to={`/games/${game.slug}`} className="card game-card-lg">
      <div className="game-card-media">
        {cover
          ? <img src={cover} alt={`${game.title}${game.edition ? ` ${game.edition}` : ''}`} loading="lazy" />
          : <GameArt slug={game.slug} />}
        {game.recommended && <span className="badge gold game-rec-badge">{t('games.recommended')}</span>}
      </div>
      <div className="card-body">
        <div className="card-meta" style={{ marginBottom: 4 }}>
          <StatusBadge status={game.status} />
          {game.version && <span className="tag ver">v{game.version}</span>}
          {game.platform?.map((p) => <span key={p} className="tag">{p}</span>)}
        </div>
        <h3 className="card-title">{game.title}{game.edition ? ` — ${game.edition}` : ''}</h3>
        <p className="muted" style={{ fontSize: '.85rem', margin: '4px 0 8px' }}>{loc(game.tagline, lang) || game.title}</p>
        <StoreButtons game={game} primary={false} />
      </div>
    </Link>
  );
}

/** Lazy embed gate — third-party iframes only load after explicit click. */
export function EmbedGate({ url, label }: { url: string; label: string }) {
  const { t } = useT();
  const [loaded, setLoaded] = useState(false);
  const isVideo = /youtube\.com|youtu\.be/.test(url);
  const embedSrc = isVideo
    ? url.replace(/watch\?v=/, 'embed/').replace(/youtu\.be\//, 'youtube.com/embed/')
    : url;
  return (
    <div className="embed-gate">
      {!loaded ? (
        <button className="btn btn-secondary" onClick={() => setLoaded(true)}>
          ▶ {t('games.loadEmbed')}
        </button>
      ) : isVideo ? (
        <iframe
          src={`${embedSrc}${embedSrc.includes('?') ? '&' : '?'}autoplay=0`}
          title={label}
          loading="lazy"
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
          allowFullScreen
          style={{ width: '100%', aspectRatio: '16/9', border: 0, borderRadius: 12 }}
        />
      ) : (
        <iframe src={embedSrc} title={label} loading="lazy" style={{ width: '100%', minHeight: 400, border: 0, borderRadius: 12 }} />
      )}
    </div>
  );
}

/** Wide showcase card (55/45) — used for OrbSlingers Pick on Home and first game on /games. */
export function GameShowcase({ game }: { game: Game }) {
  const { t, lang } = useT();
  const media = game.banner || game.cover;
  return (
    <Link to={`/games/${game.slug}`} className="card showcase-card">
      <div className="showcase-media">
        {media
          ? <img src={media} alt={game.title} loading="lazy" />
          : <GameArt slug={game.slug} kind="banner" />}
      </div>
      <div className="showcase-info">
        {game.recommended && <span className="badge badge-gold">{t('home.spotlightBadge')}</span>}
        <StatusBadge status={game.status} />
        <h3>{game.title}{game.edition ? ` — ${game.edition}` : ''}</h3>
        <p className="muted">{loc(game.tagline, lang)}</p>
        {game.features?.length ? (
          <ul className="feat-list" style={{ margin: 0, fontSize: '.85rem' }}>
            {game.features.slice(0, 3).map((f, i) => <li key={i}>{f}</li>)}
          </ul>
        ) : null}
        <div className="store-btns">
          {game.links?.slice(0, 2).map((l, i) => (
            <a key={i} className={i === 0 ? 'btn btn-primary btn-sm' : 'btn btn-secondary btn-sm'}
              href={l.url} target="_blank" rel="noopener noreferrer"
              onClick={(e) => e.stopPropagation()}>{l.label}</a>
          ))}
        </div>
      </div>
    </Link>
  );
}

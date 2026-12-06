import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { loc, type Game } from '../../data/games';
import { GameArt, StoreButtons, StatusBadge } from './GameBits';
import { useT } from '../../i18n';

const INTERVAL = 6000;

/**
 * Auto-advancing banner carousel for featured games.
 * Pauses on hover/focus-within, swipe on touch, respects reduced-motion.
 */
export function GameCarousel({ games }: { games: Game[] }) {
  const { t, lang } = useT();
  const featured = games.filter((g) => g.featuredOrder > 0).slice(0, 5);
  const [idx, setIdx] = useState(0);
  const [paused, setPaused] = useState(false);
  const touchX = useRef<number | null>(null);
  const reduceMotion = useRef(false);

  useEffect(() => {
    reduceMotion.current = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  }, []);

  useEffect(() => {
    if (featured.length < 2 || paused || reduceMotion.current) return;
    const id = window.setInterval(() => setIdx((i) => (i + 1) % featured.length), INTERVAL);
    return () => window.clearInterval(id);
  }, [featured.length, paused]);

  const go = useCallback((i: number) => setIdx((i + featured.length) % featured.length), [featured.length]);
  const onTouchStart = (e: React.TouchEvent) => { touchX.current = e.touches[0].clientX; };
  const onTouchEnd = (e: React.TouchEvent) => {
    if (touchX.current === null) return;
    const dx = e.changedTouches[0].clientX - touchX.current;
    touchX.current = null;
    if (Math.abs(dx) > 40) go(idx + (dx < 0 ? 1 : -1));
  };

  if (featured.length === 0) return null;
  const g = featured[idx];
  const cover = g.cover || g.banner;

  return (
    <div
      className="game-carousel glass"
      role="region"
      aria-roledescription="carousel"
      aria-label={t('games.featured')}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
      onTouchStart={onTouchStart}
      onTouchEnd={onTouchEnd}
    >
      <div className="gc-slide" key={g.slug}>
        <div className="gc-media">
          {cover
            ? <img src={cover} alt={`${g.title}${g.edition ? ` ${g.edition}` : ''}`} />
            : <GameArt slug={g.slug} kind="banner" />}
        </div>
        <div className="gc-info">
          <div className="card-meta" style={{ marginBottom: 6 }}>
            <StatusBadge status={g.status} />
            {g.recommended && <span className="badge gold">{t('games.recommended')}</span>}
          </div>
          <h3>{g.title}{g.edition ? ` — ${g.edition}` : ''}</h3>
          <p className="muted">{loc(g.tagline, lang)}</p>
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
            <StoreButtons game={g} />
            <Link to={`/games/${g.slug}`} className="btn btn-ghost btn-sm">{t('games.details')} →</Link>
          </div>
        </div>
      </div>
      {featured.length > 1 && (
        <div className="gc-dots" role="tablist" aria-label={t('games.featured')}>
          {featured.map((x, i) => (
            <button
              key={x.slug}
              role="tab"
              aria-selected={i === idx}
              aria-label={`${x.title}${x.edition ? ` ${x.edition}` : ''}`}
              className={`gc-dot${i === idx ? ' active' : ''}`}
              onClick={() => go(i)}
            />
          ))}
        </div>
      )}
    </div>
  );
}

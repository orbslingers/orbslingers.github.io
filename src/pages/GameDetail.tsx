import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { collection, getDocs, query, where, limit } from 'firebase/firestore';
import { getFirebase } from '../firebase';
import { useGame } from '../games';
import { loc, type Game } from '../data/games';
import { formatDate } from '../date';
import { GameArt, StatusBadge, TypeBadge, StoreButtons, EmbedGate, ModDisclaimer, RequiresBase, GameCredits, ComingSoonCta } from '../components/games/GameBits';
import { useT } from '../i18n';
import { Loading, EmptyState } from '../components/ui';
import NotFound from './NotFound';

interface ModLite { id: string; title: string; game: string; downloads: number }

/** Lightbox with keyboard arrows, swipe, and alt text. */
function GameLightbox({ shots, index, onClose, onNav }: { shots: { src: string; alt?: string }[]; index: number; onClose: () => void; onNav: (i: number) => void }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowRight') onNav((index + 1) % shots.length);
      if (e.key === 'ArrowLeft') onNav((index - 1 + shots.length) % shots.length);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [index, shots.length, onClose, onNav]);

  let touchX = 0;
  return (
    <div className="lightbox" role="dialog" aria-modal="true" aria-label={shots[index]?.alt ?? ''} onClick={onClose}>
      <button className="lb-nav lb-prev" aria-label="←" onClick={(e) => { e.stopPropagation(); onNav((index - 1 + shots.length) % shots.length); }}>‹</button>
      <img
        src={shots[index].src}
        alt={shots[index].alt ?? ''}
        onClick={(e) => e.stopPropagation()}
        onTouchStart={(e) => { touchX = e.touches[0].clientX; }}
        onTouchEnd={(e) => {
          const dx = e.changedTouches[0].clientX - touchX;
          if (Math.abs(dx) > 40) onNav(dx < 0 ? (index + 1) % shots.length : (index - 1 + shots.length) % shots.length);
        }}
      />
      <button className="lb-nav lb-next" aria-label="→" onClick={(e) => { e.stopPropagation(); onNav((index + 1) % shots.length); }}>›</button>
      <div className="lb-count" onClick={(e) => e.stopPropagation()}>{index + 1} / {shots.length}</div>
    </div>
  );
}

/** Parallax banner — subtle translate on scroll, disabled for reduced-motion. */
function ParallaxBanner({ game }: { game: Game }) {
  const [y, setY] = useState(0);
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const onScroll = () => setY(Math.min(window.scrollY * 0.08, 40));
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);
  return (
    <div className="game-hero">
      {game.banner
        ? <img src={game.banner} alt="" style={{ transform: `translateY(${y}px)` }} />
        : <GameArt slug={game.slug} kind="banner" />}
      <div className="game-hero-overlay" />
    </div>
  );
}

/** Edition switcher for games sharing a title (e.g. Zuma Legacy HD/Classic). */
function EditionSwitcher({ game, all }: { game: Game; all: Game[] }) {
  const { t } = useT();
  const editions = all.filter((g) => g.title === game.title && g.edition);
  if (editions.length < 2) return null;
  return (
    <div className="legacy-switch glass">
      <span className="muted">{t('games.editionSwitch')}:</span>
      {editions.map((g) => (
        <Link key={g.slug} className={`chip${g.slug === game.slug ? ' active' : ''}`} to={`/games/${g.slug}`}>{g.edition}</Link>
      ))}
      <span className="muted" style={{ fontSize: '.8rem' }}>{t(`games.edition${game.edition === 'HD' ? 'HD' : 'Classic'}Desc`)}</span>
    </div>
  );
}

export default function GameDetail() {
  const { slug } = useParams();
  const { t, lang } = useT();
  const { games, game, loading, others } = useGame(slug);
  const [mods, setMods] = useState<ModLite[] | null>(null);
  const [lb, setLb] = useState<number | null>(null);
  const [copied, setCopied] = useState(false);

  // Mods tagged for this game — match the mod's target-game field against
  // this game's title/baseGame/edition, with keyword fallback.
  useEffect(() => {
    const fb = getFirebase();
    if (!fb || !game) { setMods([]); return; }
    const targets = new Set(
      [game.title, game.edition ? `${game.title} ${game.edition}` : '', game.baseGame ?? '']
        .map((x) => x.toLowerCase()).filter(Boolean),
    );
    const keywords = game.title.toLowerCase().split(/\s+/).filter((w) => w.length > 3);
    getDocs(query(collection(fb.db, 'mods'), where('status', '==', 'approved'), limit(100)))
      .then((snap) => {
        const all = snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<ModLite, 'id'>) }));
        const matched = all.filter((m) => {
          const target = (m.game ?? '').toLowerCase();
          if (targets.has(target)) return true;
          const hay = `${m.title} ${m.game}`.toLowerCase();
          return keywords.some((k) => hay.includes(k)) || hay.includes(game.slug);
        });
        setMods(matched.slice(0, 6));
      })
      .catch(() => setMods([]));
  }, [game]);

  const share = useCallback(async () => {
    const url = window.location.href;
    try {
      if (navigator.share) { await navigator.share({ title: document.title, url }); return; }
    } catch { /* user cancelled */ }
    try { await navigator.clipboard.writeText(url); setCopied(true); setTimeout(() => setCopied(false), 2000); } catch { /* ignore */ }
  }, []);

  if (loading && !game) return <Loading />;
  if (!game) return <NotFound />;

  const shots = game.screenshots ?? [];
  const fullTitle = `${game.title}${game.edition ? ` — ${game.edition}` : ''}`;

  return (
    <>
      <ParallaxBanner game={game} />
      <div className="container section game-detail">
        <div className="game-head">
          <div>
            <div className="card-meta" style={{ marginBottom: 8 }}>
              <StatusBadge status={game.status} />
              <TypeBadge game={game} />
              {game.recommended && <span className="badge gold">{t('games.recommended')}</span>}
              {game.version && <span className="tag ver">v{game.version}</span>}
              {formatDate(game.releaseDate, lang) && <span className="tag">{formatDate(game.releaseDate, lang)}</span>}
            </div>
            <h1 style={{ margin: '4px 0 2px' }}>{fullTitle}</h1>
            <p className="muted" style={{ fontSize: '1.05rem', margin: 0 }}>{loc(game.tagline, lang)}</p>
          </div>
          <div className="game-head-actions">
            {game.status === 'coming-soon' || !game.links?.length ? <ComingSoonCta /> : <StoreButtons game={game} />}
            <button className="btn btn-ghost btn-sm" onClick={share}>🔗 {copied ? t('games.copied') : t('games.share')}</button>
          </div>
        </div>

        <EditionSwitcher game={game} all={games} />
        <RequiresBase game={game} />

        {/* Mobile sticky CTA — single download group */}
        {game.status !== 'coming-soon' && game.links?.length ? (
          <div className="game-sticky-cta">
            <StoreButtons game={game} />
          </div>
        ) : null}

        {game.trailerUrl && <EmbedGate url={game.trailerUrl} label={`${fullTitle} trailer`} />}

        <h2>{t('mod.screenshots')}</h2>
        {shots.length > 0 ? (
          <div className="gallery">
            {shots.map((s, i) => (
              <img key={i} src={s.src} alt={s.alt ?? `${fullTitle} screenshot ${i + 1}`} loading="lazy" onClick={() => setLb(i)} />
            ))}
          </div>
        ) : (
          <p className="muted shots-pending">{t('games.shotsPending')}</p>
        )}

        <div className="game-cols">
          <div>
            {loc(game.description, lang) && (
              <>
                <h2>{t('games.about')}</h2>
                <p style={{ lineHeight: 1.7 }}>{loc(game.description, lang)}</p>
              </>
            )}
            {game.features && game.features.length > 0 && (
              <>
                <h2>{t('games.features')}</h2>
                <ul className="feat-list">
                  {game.features.map((f, i) => <li key={i}>{f}</li>)}
                </ul>
              </>
            )}
            {(game.requirements || game.sizeMB || game.platform?.length) && (
              <>
                <h2>{t('games.requirements')}</h2>
                <div className="glass" style={{ padding: '14px 18px' }}>
                  {game.platform?.length ? <p style={{ margin: '2px 0' }}><strong>{t('games.platform')}:</strong> {game.platform.join(', ')}</p> : null}
                  {game.sizeMB ? <p style={{ margin: '2px 0' }}><strong>{t('games.size')}:</strong> {game.sizeMB} MB</p> : null}
                  {game.requirements && <p style={{ margin: '2px 0' }}><strong>{t('games.sysreq')}:</strong> {game.requirements}</p>}
                </div>
              </>
            )}
            {game.changelogUrl && (
              <p><a href={game.changelogUrl} target="_blank" rel="noopener noreferrer">{t('games.changelog')} ↗</a></p>
            )}
            <ModDisclaimer game={game} />
            <GameCredits game={game} />
            <p className="muted" style={{ fontSize: '.8rem' }}>{t('games.disclaimer')}</p>
          </div>

          <aside className="game-side">
            <div className="glass" style={{ padding: 16 }}>
              <h3 style={{ marginTop: 0 }}>{t('games.details')}</h3>
              <dl className="meta-list">
                {game.version && <><dt>{t('games.version')}</dt><dd>v{game.version}</dd></>}
                {formatDate(game.updatedAt, lang) && <><dt>{t('games.updated')}</dt><dd>{formatDate(game.updatedAt, lang)}</dd></>}
                {game.distribution && <><dt>{t('admin.gameDistribution')}</dt><dd>{t(`admin.gameDist${game.distribution === 'patch' ? 'Patch' : 'Standalone'}`)}</dd></>}
              </dl>
            </div>
          </aside>
        </div>

        {/* Mods for this game */}
        <h2>{t('games.modsFor')}</h2>
        {mods === null ? (
          <div className="grid grid-mods">{[0, 1].map((i) => <div key={i} className="skeleton skel-card" />)}</div>
        ) : mods.length === 0 ? (
          <EmptyState emoji="🛠" text={t('games.noMods')} />
        ) : (
          <div className="grid grid-mods">
            {mods.map((m) => (
              <Link to={`/workshop/${m.id}`} className="card mod-card" key={m.id}>
                <div className="card-body">
                  <h3 className="card-title" style={{ fontSize: '.95rem' }}>{m.title}</h3>
                  <div className="card-meta"><span>⬇ {m.downloads ?? 0}</span></div>
                </div>
              </Link>
            ))}
          </div>
        )}
        <p><Link to={`/workshop?game=${encodeURIComponent(game.title)}`} className="link-plain">{t('games.browseMods')} →</Link></p>

        {/* Other games */}
        {others.length > 0 && (
          <>
            <h2>{t('games.otherGames')}</h2>
            <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))' }}>
              {others.map((g) => (
                <Link to={`/games/${g.slug}`} className="card game-mini" key={g.slug}>
                  <div className="game-mini-art">{g.cover || g.banner ? <img src={g.cover || g.banner} alt="" loading="lazy" /> : <GameArt slug={g.slug} />}</div>
                  <div className="card-body"><h3 className="card-title" style={{ fontSize: '.9rem' }}>{g.title}{g.edition ? ` — ${g.edition}` : ''}</h3></div>
                </Link>
              ))}
            </div>
          </>
        )}
      </div>

      {lb !== null && shots.length > 0 && (
        <GameLightbox shots={shots} index={lb} onClose={() => setLb(null)} onNav={setLb} />
      )}
    </>
  );
}

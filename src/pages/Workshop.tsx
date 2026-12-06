import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { collection, getDocs, query, where, orderBy } from 'firebase/firestore';
import { getFirebase } from '../firebase';
import { useT } from '../i18n';
import { useSettings } from '../settings';
import { EmptyState, Loading, Stars } from '../components/ui';
import { InstallButton } from '../components/InstallButton';
import { LEGAL_UPDATED } from '../legal/id';

interface Mod {
  id: string; title: string; game: string; version: string;
  description?: string; tags?: string[]; downloads: number;
  ratingAvg: number; ratingCount: number; authorName?: string; authorId?: string;
  screenshotUrls?: string[]; screenshotUrl?: string; status?: string; fileUrl?: string;
  createdAt?: { toDate?: () => Date } | string;
}

type Sort = 'newest' | 'popular' | 'rating';
const PAGE = 12;

export default function Workshop() {
  const { t } = useT();
  const s = useSettings();
  const [searchParams] = useSearchParams();
  const [mods, setMods] = useState<Mod[] | null>(null);
  const [loadError, setLoadError] = useState(false);
  const [search, setSearch] = useState(() => searchParams.get('q') ?? '');
  const [game, setGame] = useState(() => searchParams.get('game') ?? '');
  const [tag, setTag] = useState('');
  const [sort, setSort] = useState<Sort>('newest');
  const [page, setPage] = useState(0);

  useEffect(() => {
    const fb = getFirebase();
    if (!fb) { setMods([]); return; }
    getDocs(query(collection(fb.db, 'mods'), where('status', '==', 'approved'), orderBy('createdAt', 'desc')))
      .then((snap) => setMods(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Mod, 'id'>) }))))
      .catch(() => { setMods([]); setLoadError(true); });
  }, []);

  const allTags = useMemo(() => {
    const set = new Set<string>();
    (mods ?? []).forEach((m) => (m.tags ?? []).forEach((x) => set.add(x)));
    return [...set].slice(0, 30);
  }, [mods]);

  const filtered = useMemo(() => {
    let list = mods ?? [];
    if (search) {
      const q = search.toLowerCase();
      list = list.filter((m) =>
        m.title.toLowerCase().includes(q) || (m.description ?? '').toLowerCase().includes(q) || (m.tags ?? []).some((x) => x.toLowerCase().includes(q)),
      );
    }
    if (game) list = list.filter((m) => m.game === game);
    if (tag) list = list.filter((m) => (m.tags ?? []).includes(tag));
    const sorted = [...list];
    if (sort === 'popular') sorted.sort((a, b) => (b.downloads ?? 0) - (a.downloads ?? 0));
    else if (sort === 'rating') sorted.sort((a, b) => (b.ratingAvg ?? 0) - (a.ratingAvg ?? 0));
    else sorted.sort((a, b) => {
      const da = typeof a.createdAt === 'object' ? a.createdAt?.toDate?.()?.getTime() ?? 0 : 0;
      const db = typeof b.createdAt === 'object' ? b.createdAt?.toDate?.()?.getTime() ?? 0 : 0;
      return db - da;
    });
    return sorted;
  }, [mods, search, game, tag, sort]);

  useEffect(() => { setPage(0); }, [search, game, tag, sort]);
  const pages = Math.max(1, Math.ceil(filtered.length / PAGE));
  // Pioneer Modders: first 5 distinct authors among approved mods (earliest uploads).
  const pioneers = useMemo(() => {
    if (!mods) return new Set<string>();
    const seen = new Set<string>();
    const sorted = [...mods].sort((a, b) => {
      const ta = typeof a.createdAt === 'object' ? a.createdAt?.toDate?.()?.getTime() ?? 0 : 0;
      const tb = typeof b.createdAt === 'object' ? b.createdAt?.toDate?.()?.getTime() ?? 0 : 0;
      return ta - tb;
    });
    for (const m of sorted) {
      if (m.authorId && !seen.has(m.authorId)) seen.add(m.authorId);
      if (seen.size >= 5) break;
    }
    return seen;
  }, [mods]);

  const shown = filtered.slice(page * PAGE, (page + 1) * PAGE);
  const thumb = (m: Mod) => m.screenshotUrls?.[0] ?? m.screenshotUrl;

  return (
    <div className="container section">
      <h1 style={{ fontSize: '2rem' }}>{t('workshop.title')}
        {s.launcherStatus === 'beta' && s.betaBadge !== false && <span className="badge beta" style={{ marginLeft: 10, verticalAlign: 'middle' }}>{t('common.beta')}</span>}
      </h1>
      <p className="muted" style={{ maxWidth: 720 }}>{t('workshop.subtitle')}</p>
      <div className="callout">
        <span className="callout-icon" aria-hidden="true">ℹ️</span>
        <span>{t('workshop.disclaimer')} <Link to="/terms">{t('callout.readRules')}</Link></span>
      </div>

      {/* Big search */}
      <div className="toolbar" style={{ marginBottom: 10 }}>
        <input type="search" placeholder={t('workshop.searchPlaceholder')} value={search} onChange={(e) => setSearch(e.target.value)} aria-label={t('common.search')} style={{ fontSize: '1rem', padding: '12px 16px' }} />
        <Link to="/upload" className="btn btn-primary">⬆ {t('workshop.uploadCta')}</Link>
      </div>

      {/* Compact filter bar — game chips + sort + count in one row */}
      <div className="workshop-filter-bar" role="group" aria-label={t('workshop.filterGame')}>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
          <button className={`chip${game === '' ? ' active' : ''}`} onClick={() => setGame('')}>{t('common.all')}</button>
          {s.games.map((g) => (
            <button key={g} className={`chip${game === g ? ' active' : ''}`} onClick={() => setGame(game === g ? '' : g)}>{g}</button>
          ))}
        </div>
        <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
          <select value={sort} onChange={(e) => setSort(e.target.value as Sort)} aria-label="Sort">
            <option value="newest">{t('workshop.sortNewest')}</option>
            <option value="popular">{t('workshop.sortPopular')}</option>
            <option value="rating">{t('workshop.sortRating')}</option>
          </select>
          <span className="muted" style={{ fontSize: '.82rem' }}>{filtered.length} {filtered.length === 1 ? t('workshop.resultOne') : t('workshop.results')}</span>
        </div>
      </div>
      {allTags.length > 0 && (
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 8 }} role="group" aria-label={t('workshop.filterTag')}>
          {allTags.map((x) => (
            <button key={x} className={`chip${tag === x ? ' active gold' : ''}`} onClick={() => setTag(tag === x ? '' : x)}>#{x}</button>
          ))}
        </div>
      )}

      {mods === null ? <Loading /> : loadError ? (
        <EmptyState emoji="📡" text={t('workshop.loadError')} />
      ) : filtered.length === 0 ? (
        <EmptyState emoji="🛠️" text={t('workshop.empty')} />
      ) : (
        <>
          <div className="mods-grid-3col stagger">
            {shown.map((m) => (
              <div className="card mod-card" key={m.id} style={{ display: 'flex', flexDirection: 'column' }}>
                <Link to={`/workshop/${m.id}`} className="mod-thumb" tabIndex={-1} aria-hidden="true">
                  {thumb(m) ? <img src={thumb(m)} alt="" loading="lazy" /> : <div className="ph">🎯</div>}
                </Link>
                <div className="card-body" style={{ flex: 1, display: 'flex', flexDirection: 'column' }}>
                  <Link to={`/workshop/${m.id}`} style={{ textDecoration: 'none', color: 'inherit' }}>
                    <h3 className="card-title">{m.title}</h3>
                  </Link>
                  <div className="card-meta">
                    <span className="tag green">{m.game}</span>
                    <span className="tag ver">v{m.version}</span>
                    {m.authorId && pioneers.has(m.authorId) && (
                      <span className="badge badge-pioneer" title={t('workshop.pioneerHint')}>★ {t('workshop.pioneer')}</span>
                    )}
                    {(m.tags ?? []).slice(0, 2).map((x) => <span className="tag" key={x}>{x}</span>)}
                  </div>
                  <div className="card-meta" style={{ marginTop: 'auto', paddingTop: 8 }}>
                    <span>⬇ {m.downloads ?? 0}</span>
                    <Stars value={m.ratingAvg ?? 0} readonly />
                  </div>
                  <InstallButton modId={m.id} fileUrl={m.fileUrl} />
                </div>
              </div>
            ))}
          </div>
          {pages > 1 && (
            <div style={{ display: 'flex', gap: 8, justifyContent: 'center', marginTop: 24, flexWrap: 'wrap' }}>
              <button className="btn btn-sm" disabled={page === 0} onClick={() => setPage(page - 1)}>← {t('common.prev')}</button>
              <span className="muted" style={{ alignSelf: 'center', fontSize: '.85rem' }}>{page + 1} / {pages}</span>
              <button className="btn btn-sm" disabled={page >= pages - 1} onClick={() => setPage(page + 1)}>{t('common.next')} →</button>
            </div>
          )}
        </>
      )}

      <p className="muted" style={{ fontSize: '.75rem', marginTop: 30 }}>
        {t('legal.lastUpdated')}: {s.legal?.updated || LEGAL_UPDATED} ·{' '}
        <Link to="/terms">{t('legal.terms')}</Link> · <Link to="/privacy">{t('legal.privacy')}</Link>
      </p>
    </div>
  );
}

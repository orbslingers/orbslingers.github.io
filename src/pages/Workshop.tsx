import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { collection, getDocs, query, where, orderBy } from 'firebase/firestore';
import { getFirebase } from '../firebase';
import { useT } from '../i18n';
import { useSettings } from '../settings';
import { EmptyState, Loading, Stars } from '../components/ui';
import { LEGAL_UPDATED } from '../legal/id';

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
  authorName?: string;
  authorPhoto?: string;
  screenshotUrl?: string;
  status?: string;
  createdAt?: { toDate?: () => Date } | string;
}

type Sort = 'newest' | 'popular' | 'rating';

export default function Workshop() {
  const { t } = useT();
  const s = useSettings();
  const [mods, setMods] = useState<Mod[] | null>(null);
  const [loadError, setLoadError] = useState(false);
  const [search, setSearch] = useState('');
  const [game, setGame] = useState('');
  const [tag, setTag] = useState('');
  const [sort, setSort] = useState<Sort>('newest');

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

  return (
    <div className="container section">
      <h1 style={{ fontSize: '2rem' }}>{t('workshop.title')}</h1>
      <p className="muted" style={{ maxWidth: 720 }}>{t('workshop.subtitle')}</p>
      <div className="callout">
        <span className="callout-icon" aria-hidden="true">ℹ️</span>
        <span>{t('workshop.disclaimer')} <Link to="/terms">{t('callout.readRules')}</Link></span>
      </div>
      <p className="muted" style={{ fontSize: '.8rem', maxWidth: 720 }}>
        {t('legal.lastUpdated')}: {s.legal?.updated || LEGAL_UPDATED} ·{' '}
        <Link to="/terms">{t('legal.terms')}</Link> · <Link to="/privacy">{t('legal.privacy')}</Link>
      </p>

      <div className="toolbar">
        <input type="search" placeholder={t('workshop.searchPlaceholder')} value={search} onChange={(e) => setSearch(e.target.value)} aria-label={t('common.search')} />
        <select value={game} onChange={(e) => setGame(e.target.value)} aria-label={t('workshop.filterGame')}>
          <option value="">{t('workshop.filterGame')}: {t('common.all')}</option>
          {s.games.map((g) => <option key={g} value={g}>{g}</option>)}
        </select>
        <select value={tag} onChange={(e) => setTag(e.target.value)} aria-label={t('workshop.filterTag')}>
          <option value="">{t('workshop.filterTag')}: {t('common.all')}</option>
          {allTags.map((x) => <option key={x} value={x}>{x}</option>)}
        </select>
        <select value={sort} onChange={(e) => setSort(e.target.value as Sort)} aria-label="Sort">
          <option value="newest">{t('workshop.sortNewest')}</option>
          <option value="popular">{t('workshop.sortPopular')}</option>
          <option value="rating">{t('workshop.sortRating')}</option>
        </select>
        <Link to="/upload" className="btn btn-gold">⬆ {t('workshop.uploadCta')}</Link>
      </div>

      {mods === null ? <Loading /> : loadError ? (
        <EmptyState emoji="📡" text={t('workshop.loadError')} />
      ) : filtered.length === 0 ? <EmptyState text={t('workshop.empty')} /> : (
        <div className="grid grid-mods">
          {filtered.map((m) => (
            <Link to={`/workshop/${m.id}`} className="card" key={m.id}>
              <div className="card-img">{m.screenshotUrl ? <img src={m.screenshotUrl} alt={m.title} style={{ width: '100%', height: '100%', objectFit: 'cover' }} /> : '🎯'}</div>
              <div className="card-body">
                <h3 className="card-title">{m.title}</h3>
                <div className="card-meta">
                  <span className="tag green">{m.game}</span>
                  {(m.tags ?? []).slice(0, 2).map((x) => <span className="tag" key={x}>{x}</span>)}
                </div>
                <div className="card-meta" style={{ marginTop: 8 }}>
                  <span>v{m.version}</span>
                  <span>⬇ {m.downloads ?? 0} {t('common.downloads')}</span>
                  <Stars value={m.ratingAvg ?? 0} readonly />
                </div>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}

import { useMemo, useState } from 'react';
import { useGames } from '../games';
import { GameCard, GameShowcase } from '../components/games/GameBits';
import { useT } from '../i18n';
import { Loading, EmptyState } from '../components/ui';

type TypeFilter = '' | 'mod' | 'original';

export default function Games() {
  const { t } = useT();
  const { games, loading } = useGames();
  const [tag, setTag] = useState('');
  const [type, setType] = useState<TypeFilter>('');

  const tags = useMemo(() => {
    const s = new Set<string>();
    games.forEach((g) => g.tags?.forEach((x) => s.add(x)));
    return [...s].sort();
  }, [games]);

  const filtered = games.filter((g) => {
    if (type && (g.type ?? 'mod') !== type) return false;
    if (tag && !g.tags?.includes(tag)) return false;
    return true;
  });

  return (
    <div className="container section">
      <div className="section-head">
        <div>
          <h1>{t('games.title')}</h1>
          <p className="muted" style={{ marginTop: 4 }}>{t('games.subtitle')}</p>
        </div>
      </div>

      {/* Type filter: All / Mod / Original */}
      <div className="chip-row" role="group" aria-label={t('games.filterType')} style={{ marginBottom: 10 }}>
        <button className={`chip${type === '' ? ' active' : ''}`} onClick={() => setType('')}>{t('common.all')}</button>
        <button className={`chip${type === 'mod' ? ' active' : ''}`} onClick={() => setType('mod')}>{t('games.typeMod')}</button>
        <button className={`chip${type === 'original' ? ' active' : ''}`} onClick={() => setType('original')}>{t('games.typeOriginal')}</button>
      </div>

      {/* Tag filter — hidden when there's effectively only one choice */}
      {tags.length > 1 && (
        <div className="chip-row" role="group" aria-label={t('games.filterTag')} style={{ marginBottom: 10 }}>
          <button className={`chip${tag === '' ? ' active' : ''}`} onClick={() => setTag('')}>
            {t('games.allTags')}
          </button>
          {tags.map((x) => (
            <button key={x} className={`chip${tag === x ? ' active' : ''}`} onClick={() => setTag(x)}>
              {x}
            </button>
          ))}
        </div>
      )}

      {loading && games.length === 0 ? (
        <div className="grid grid-mods">{[0, 1, 2, 3].map((i) => <div key={i} className="skeleton skel-card" />)}</div>
      ) : filtered.length === 0 ? (
        <EmptyState emoji="🎮" text={t('games.empty')} />
      ) : (
        <>
          <div className="reveal"><GameShowcase game={filtered[0]} /></div>
          {filtered.length > 1 && (
            <div className="grid grid-mods stagger" style={{ marginTop: 14 }}>
              {filtered.slice(1).map((g) => <GameCard key={g.slug} game={g} />)}
            </div>
          )}
        </>
      )}

      <p className="muted" style={{ fontSize: '.8rem', marginTop: 28 }}>{t('games.disclaimer')}</p>
    </div>
  );
}

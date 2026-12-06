import { useEffect, useState } from 'react';
import { collection, getDocs } from 'firebase/firestore';
import { getFirebase } from './firebase';
import { FALLBACK_GAMES, sortGames, type Game } from './data/games';

/**
 * Load games from Firestore `games` collection; falls back to bundled
 * src/data/games.json while loading or when the backend is unreachable.
 */
export function useGames(): { games: Game[]; loading: boolean } {
  const [games, setGames] = useState<Game[]>(FALLBACK_GAMES);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fb = getFirebase();
    if (!fb) { setLoading(false); return; }
    let cancelled = false;
    getDocs(collection(fb.db, 'games'))
      .then((snap) => {
        if (cancelled) return;
        if (!snap.empty) {
          const list = snap.docs.map((d) => ({ slug: d.id, ...(d.data() as Omit<Game, 'slug'>) }) as Game);
          setGames(sortGames(list));
        }
      })
      .catch(() => { /* keep fallback */ })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, []);

  return { games, loading };
}

export function useGame(slug: string | undefined): { games: Game[]; game: Game | null; loading: boolean; others: Game[] } {
  const { games, loading } = useGames();
  const game = slug ? games.find((g) => g.slug === slug) ?? null : null;
  const others = games.filter((g) => g.slug !== slug).slice(0, 3);
  return { games, game, loading, others };
}

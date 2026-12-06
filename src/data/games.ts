// Game catalog types + local fallback data.
// Firestore `games` collection overrides this when populated (see src/games.ts).
import fallbackJson from './games.json';

export interface LocalizedText { id?: string; en?: string }
export interface GameLink { label: string; url: string; store?: 'itch' | 'gamejolt' | 'website' }
export interface GameScreenshot { src: string; alt?: string }

export interface Game {
  slug: string;
  title: string;
  edition?: string;
  /** 'mod' = fan-made mod of baseGame; 'original' = original project. */
  type?: 'mod' | 'original';
  /** Base game the mod targets, e.g. 'Zuma Deluxe'. */
  baseGame?: string;
  /** True → visitors need a legitimate copy of baseGame installed. */
  requiresBaseGame?: boolean;
  /** How the project is distributed. */
  distribution?: 'patch' | 'standalone';
  /** Credits line shown on cards/detail, e.g. 'Art and design by OrbSlingers'. */
  credits?: string;
  tagline?: LocalizedText;
  description?: LocalizedText;
  features?: string[];
  status: 'released' | 'beta' | 'coming-soon';
  recommended: boolean;
  featuredOrder: number;
  version?: string;
  releaseDate?: string;
  updatedAt?: string;
  platform: string[];
  sizeMB?: number;
  requirements?: string;
  banner?: string;
  cover?: string;
  og?: string;
  screenshots?: GameScreenshot[];
  trailerUrl?: string;
  links: GameLink[];
  changelogUrl?: string;
  tags: string[];
}

export const FALLBACK_GAMES: Game[] = fallbackJson as Game[];

/** Pick localized text, falling back en -> id -> first available. */
export function loc(text: LocalizedText | undefined, lang: string): string {
  if (!text) return '';
  return (text as Record<string, string>)[lang] ?? text.en ?? text.id ?? Object.values(text)[0] ?? '';
}

export function sortGames(games: Game[]): Game[] {
  return [...games].sort((a, b) => (a.featuredOrder || 999) - (b.featuredOrder || 999) || a.title.localeCompare(b.title));
}

import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { config } from './config';

export interface MusicTrack { title: string; src: string; }
export interface SiteSettings {
  siteName: string;
  logoUrl: string;
  bannerUrl: string;
  accentColor: string;
  homeText: string;
  announcement: string;
  maintenance: boolean;
  maintenanceText: string;
  activeLanguages: string[];
  contactEmail: string;
  youtubeUrl: string;
  discordUrl: string;
  games: string[];
  featuredMods: string[];
  gameInfo?: {
    title?: string;
    description?: string;
    features?: string[];
    status?: string;
    linkUrl?: string;
    linkLabel?: string;
  };
  musicPlaylist: MusicTrack[];
  cookieText: string;
  privacyText: string;
  termsText: string;
  legal?: {
    privacy?: Record<string, string>;
    terms?: Record<string, string>;
    updated?: string;
  };
  waveEnabled: boolean;
  waveSpeed: number;
  waveColors: string[];
}

export const DEFAULT_SETTINGS: SiteSettings = {
  siteName: 'OrbSlingers™',
  logoUrl: '',
  bannerUrl: '',
  accentColor: '#f5c542',
  homeText: '',
  announcement: '',
  maintenance: false,
  maintenanceText: '',
  activeLanguages: ['en', 'id', 'es', 'pt', 'ru', 'zh', 'ja'],
  contactEmail: 'kartunisasional@gmail.com',
  youtubeUrl: 'https://www.youtube.com/@MrUpdateZuma',
  discordUrl: 'https://discord.com/invite/je556JzkSc',
  games: ['Zuma Deluxe', "Zuma's Revenge", 'Luxor', 'Other'],
  featuredMods: [],
  musicPlaylist: [
    // Placeholder tracks — replace with original music in /assets/music/ (see README).
    { title: 'Placeholder — Orb Lounge', src: '/assets/music/placeholder-1.mp3' },
    { title: 'Placeholder — Portal Drift', src: '/assets/music/placeholder-2.mp3' },
  ],
  cookieText: '',
  privacyText: '',
  termsText: '',
  waveEnabled: true,
  waveSpeed: 1,
  waveColors: ['#35d07f', '#4aa8ff', '#f5c542'],
};

const Ctx = createContext<SiteSettings>(DEFAULT_SETTINGS);

export function SettingsProvider({ children }: { children: React.ReactNode }) {
  const [settings, setSettings] = useState<SiteSettings>(DEFAULT_SETTINGS);

  useEffect(() => {
    let cancelled = false;
    const ric = (window as { requestIdleCallback?: (cb: () => void) => number }).requestIdleCallback;
    const start = () => {
      void Promise.all([import('./firebase'), import('firebase/firestore')]).then(([{ getFirebase }, fs]) => {
        if (cancelled) return;
        const fb = getFirebase();
        if (!fb) return;
        fs.getDoc(fs.doc(fb.db, 'settings', 'site'))
          .then((snap) => {
            if (!cancelled && snap.exists()) {
              setSettings({ ...DEFAULT_SETTINGS, ...(snap.data() as Partial<SiteSettings>) });
            }
          })
          .catch(() => { /* offline / rules not deployed yet — use defaults */ });
      }).catch(() => {});
    };
    const handle = ric ? ric(start) : window.setTimeout(start, 1500);
    return () => {
      cancelled = true;
      const cic = (window as { cancelIdleCallback?: (id: number) => void }).cancelIdleCallback;
      if (ric && cic) cic(handle as number); else window.clearTimeout(handle as number);
    };
  }, []);

  // Apply admin-tweakable theme values as CSS vars.
  useEffect(() => {
    const root = document.documentElement.style;
    if (settings.accentColor) root.setProperty('--accent', settings.accentColor);
    if (settings.siteName) document.title = `${settings.siteName} — Official Site & Workshop`;
  }, [settings.accentColor, settings.siteName]);

  const value = useMemo(() => settings, [settings]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useSettings(): SiteSettings {
  return useContext(Ctx);
}

export { config };

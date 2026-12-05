import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import en from './locales/en.json';
import id from './locales/id.json';
import es from './locales/es.json';
import pt from './locales/pt.json';
import ru from './locales/ru.json';
import zh from './locales/zh.json';
import ja from './locales/ja.json';

export type LangCode = 'en' | 'id' | 'es' | 'pt' | 'ru' | 'zh' | 'ja';

export const LANGUAGES: { code: LangCode; label: string; native: string }[] = [
  { code: 'en', label: 'English', native: 'English' },
  { code: 'id', label: 'Indonesian', native: 'Bahasa Indonesia' },
  { code: 'es', label: 'Spanish', native: 'Español' },
  { code: 'pt', label: 'Portuguese', native: 'Português' },
  { code: 'ru', label: 'Russian', native: 'Русский' },
  { code: 'zh', label: 'Chinese', native: '中文' },
  { code: 'ja', label: 'Japanese', native: '日本語' },
];

const bundles: Record<LangCode, Record<string, string>> = { en, id, es, pt, ru, zh, ja };
export const DEFAULT_LANG: LangCode = 'en';
const STORAGE_KEY = 'orbslingers.lang';

function detectBrowserLang(): LangCode {
  const nav = (navigator.language || 'en').toLowerCase();
  for (const l of LANGUAGES) {
    if (nav.startsWith(l.code)) return l.code;
  }
  return DEFAULT_LANG;
}

function initialLang(): LangCode {
  try {
    const saved = localStorage.getItem(STORAGE_KEY) as LangCode | null;
    if (saved && saved in bundles) return saved;
  } catch { /* storage unavailable */ }
  return detectBrowserLang();
}

type Dict = Record<string, string>;

interface I18nCtx {
  lang: LangCode;
  setLang: (l: LangCode) => void;
  t: (key: string, params?: Record<string, string | number>) => string;
  langs: typeof LANGUAGES;
}

const Ctx = createContext<I18nCtx | null>(null);

export function I18nProvider({ children }: { children: React.ReactNode }) {
  const [lang, setLangState] = useState<LangCode>(initialLang);

  useEffect(() => {
    document.documentElement.lang = lang;
    // Respect cookie "preferences" consent: only persist language choice if allowed.
    try {
      const raw = localStorage.getItem('orbslingers.cookiePrefs');
      const prefs = raw ? JSON.parse(raw) : null;
      if (!prefs || prefs.preferences !== false) {
        localStorage.setItem(STORAGE_KEY, lang);
      }
    } catch { /* storage unavailable */ }
  }, [lang]);

  const setLang = useCallback((l: LangCode) => setLangState(l), []);

  const t = useCallback(
    (key: string, params?: Record<string, string | number>) => {
      const dict = bundles[lang] as Dict;
      const fallback = bundles[DEFAULT_LANG] as Dict;
      let s = dict[key] ?? fallback[key] ?? key;
      if (params) {
        for (const [k, v] of Object.entries(params)) {
          s = s.split(`{${k}}`).join(String(v));
        }
      }
      return s;
    },
    [lang],
  );

  const value = useMemo(() => ({ lang, setLang, t, langs: LANGUAGES }), [lang, setLang, t]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useT(): I18nCtx {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error('useT must be used within I18nProvider');
  return ctx;
}

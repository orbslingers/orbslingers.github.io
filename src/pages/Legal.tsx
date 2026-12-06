import { useMemo, useState } from 'react';
import { useT, LANGUAGES } from '../i18n';
import { useSettings } from '../settings';
import { LegalText } from '../components/LegalText';
import { PRIVACY_ID, TERMS_ID, LEGAL_UPDATED } from '../legal/id';

// Per-language legal text: settings.legal[kind][lang] -> legacy single text
// -> Indonesian default bundled in src/legal/id.ts.
export function resolveLegal(kind: 'privacy' | 'terms', lang: string, s: ReturnType<typeof useSettings>): { text: string; updated: string } {
  const map = s.legal?.[kind];
  const text =
    map?.[lang] ||
    map?.id ||
    (kind === 'privacy' ? s.privacyText : s.termsText) ||
    (kind === 'privacy' ? PRIVACY_ID : TERMS_ID);
  const updated = s.legal?.updated || LEGAL_UPDATED;
  return { text, updated };
}

export default function Legal({ kind }: { kind: 'privacy' | 'terms' }) {
  const { t, lang } = useT();
  const s = useSettings();
  const title = kind === 'privacy' ? t('legal.privacy') : t('legal.terms');

  // Languages that actually have text for this document (id always available
  // via built-in fallback; others only if admin filled them in settings).
  const available = useMemo(() => {
    const map = s.legal?.[kind] ?? {};
    const codes = new Set<string>(['id']);
    for (const [code, txt] of Object.entries(map)) {
      if (typeof txt === 'string' && txt.trim()) codes.add(code);
    }
    // Legacy single-language field counts as 'id' content.
    return LANGUAGES.filter((l) => codes.has(l.code));
  }, [s.legal, kind]);

  const [picked, setPicked] = useState<string | null>(null);
  const activeLang = picked && available.some((l) => l.code === picked) ? picked : lang;
  const { text, updated } = resolveLegal(kind, activeLang, s);

  // Consistent date format per UI language; stored value is ISO date or free text.
  const dateLabel = useMemo(() => {
    const iso = /^\d{4}-\d{2}-\d{2}$/.test(updated);
    if (iso) {
      const d = new Date(updated + 'T00:00:00');
      try { return d.toLocaleDateString(activeLang, { year: 'numeric', month: 'long', day: 'numeric' }); }
      catch { return updated; }
    }
    return updated;
  }, [updated, activeLang]);

  return (
    <div className="container section" style={{ maxWidth: 780 }}>
      <h1>{title}</h1>
      <div style={{ display: 'flex', gap: 12, alignItems: 'center', flexWrap: 'wrap', marginBottom: 8 }}>
        <p className="muted" style={{ fontSize: '.85rem', margin: 0 }}>{t('legal.lastUpdated')}: {dateLabel}</p>
        {available.length > 1 && (
          <select value={activeLang} onChange={(e) => setPicked(e.target.value)} aria-label={t('legal.language')} style={{ padding: '4px 8px' }}>
            {available.map((l) => <option key={l.code} value={l.code}>{l.native}</option>)}
          </select>
        )}
      </div>
      {activeLang !== 'id' && (
        <p className="note-box" style={{ fontSize: '.85rem' }}>{t('legal.idIsAuthoritative')}</p>
      )}
      <div className="form-card">
        <LegalText text={text} />
      </div>
    </div>
  );
}

import { useT } from '../i18n';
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
  const { text, updated } = resolveLegal(kind, lang, s);

  return (
    <div className="container section" style={{ maxWidth: 780 }}>
      <h1>{title}</h1>
      <p className="muted" style={{ fontSize: '.85rem' }}>{t('legal.lastUpdated')}: {updated}</p>
      <div className="form-card">
        <LegalText text={text} />
      </div>
    </div>
  );
}

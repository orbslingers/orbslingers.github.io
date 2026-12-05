import React from 'react';
import { useT } from '../i18n';
import { LANGUAGES, type LangCode } from '../i18n';

export function LangSwitcher() {
  const { lang, setLang, t } = useT();
  return (
    <select
      className="lang-select"
      aria-label={t('common.language')}
      value={lang}
      onChange={(e) => setLang(e.target.value as LangCode)}
    >
      {LANGUAGES.map((l) => (
        <option key={l.code} value={l.code}>{l.native}</option>
      ))}
    </select>
  );
}

export function Stars({ value, onRate, readonly = false }: { value: number; onRate?: (n: number) => void; readonly?: boolean }) {
  const { t } = useT();
  return (
    <span className="stars" title={t('common.rating')} aria-label={`${t('common.rating')}: ${value}/5`}>
      {[1, 2, 3, 4, 5].map((i) => (
        <button
          key={i}
          type="button"
          disabled={readonly || !onRate}
          onClick={() => onRate?.(i)}
          style={{ background: 'none', border: 'none', cursor: onRate ? 'pointer' : 'default', color: i <= Math.round(value) ? 'var(--accent)' : 'var(--border)', fontSize: '1rem', padding: '0 1px' }}
          aria-label={`${i}/5`}
        >
          ★
        </button>
      ))}
    </span>
  );
}

export function Loading() {
  const { t } = useT();
  return <div className="empty-state"><div className="big">⏳</div>{t('common.loading')}</div>;
}

export function EmptyState({ emoji = '🛠️', text }: { emoji?: string; text: string }) {
  return <div className="empty-state"><div className="big">{emoji}</div>{text}</div>;
}

import { useT } from '../i18n';
import { useSettings } from '../settings';

export default function Legal({ kind }: { kind: 'privacy' | 'terms' }) {
  const { t } = useT();
  const s = useSettings();
  const title = kind === 'privacy' ? t('legal.privacy') : t('legal.terms');
  const custom = kind === 'privacy' ? s.privacyText : s.termsText;
  const fallback = kind === 'privacy' ? t('legal.privacyText') : t('legal.termsText');

  return (
    <div className="container section" style={{ maxWidth: 760 }}>
      <h1>{title}</h1>
      <div className="form-card">
        <p style={{ whiteSpace: 'pre-wrap' }}>{custom || fallback}</p>
      </div>
    </div>
  );
}

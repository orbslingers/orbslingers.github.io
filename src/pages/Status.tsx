import { Link } from 'react-router-dom';
import { useT } from '../i18n';
import { useSettings } from '../settings';
import { renderMarkdown } from '../markdown';

/**
 * /status — lightweight public status page. Copy is editable from
 * Admin > Site settings (statusTitle / statusText, markdown allowed).
 */
export default function Status() {
  const { t } = useT();
  const s = useSettings();
  const title = s.statusTitle || t('status.title');
  const body = s.statusText || t('status.body');

  return (
    <div className="container section" style={{ maxWidth: 760 }}>
      <h1 style={{ fontSize: '2rem' }}>{title}</h1>
      <div className="md-body">{renderMarkdown(body)}</div>
      <p className="muted" style={{ marginTop: 24 }}>
        {t('status.reportBug')}{' '}
        <Link to="/contact" className="link-plain">{t('nav.contact')}</Link>
        {' · '}
        <Link to="/" className="link-plain">{t('nav.home')}</Link>
      </p>
    </div>
  );
}

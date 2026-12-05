import { Link } from 'react-router-dom';
import { useT } from '../i18n';

export default function NotFound() {
  const { t } = useT();
  return (
    <div className="container section">
      <div className="empty-state">
        <div className="big">🛰️</div>
        <h1 style={{ fontSize: '2rem' }}>{t('notFound.title')}</h1>
        <p>{t('notFound.text')}</p>
        <Link to="/" className="btn btn-primary">{t('nav.home')}</Link>
      </div>
    </div>
  );
}

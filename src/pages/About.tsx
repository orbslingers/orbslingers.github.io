import { Link } from 'react-router-dom';
import { useT } from '../i18n';
import { useSettings } from '../settings';
import { FollowButton } from '../components/FollowButton';

export default function About() {
  const { t } = useT();
  const s = useSettings();
  // Admin-editable game card (settings.gameInfo); placeholders until filled.
  const gi = s.gameInfo;
  const hasGameInfo = !!(gi?.description || gi?.features?.length || gi?.status || gi?.linkUrl);
  return (
    <div className="container section" style={{ maxWidth: 760 }}>
      <h1>{t('about.title')}</h1>
      <div className="form-card">
        <h2 style={{ marginTop: 0 }}>{t('about.developer')}</h2>
        <p><strong>Rizky Dwi Ramadhan</strong> — OrbSlingers</p>
        <p className="muted">{t('home.heroSubtitle')}</p>
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
          <a className="btn btn-sm" href={s.youtubeUrl} target="_blank" rel="noopener noreferrer">▶ YouTube</a>
          <a className="btn btn-sm" href={s.discordUrl} target="_blank" rel="noopener noreferrer">💬 Discord</a>
          <FollowButton />
        </div>
      </div>
      <div className="form-card" style={{ marginTop: 18 }}>
        <h2 style={{ marginTop: 0 }}>{gi?.title || t('about.gameInfo')}</h2>
        {hasGameInfo ? (
          <>
            {gi!.description && <p>{gi!.description}</p>}
            {gi!.features && gi!.features.length > 0 && (
              <ul style={{ paddingLeft: '1.3rem' }}>
                {gi!.features.map((f, i) => <li key={i}>{f}</li>)}
              </ul>
            )}
            {gi!.status && <p className="muted">{t('about.devStatus')}: <span className="badge approved">{gi!.status}</span></p>}
            {gi!.linkUrl && (
              <p><a className="btn btn-sm" href={gi!.linkUrl} target="_blank" rel="noopener noreferrer">{gi!.linkLabel || t('about.learnMore')}</a></p>
            )}
          </>
        ) : (
          <p className="muted">{t('about.gameInfoPlaceholder')}</p>
        )}
        <p className="muted" style={{ fontSize: '.82rem' }}>{t('about.gameInfoHint')}</p>
      </div>
      <p className="muted" style={{ marginTop: 18 }}>
        <Link to="/terms">{t('legal.terms')}</Link> · <Link to="/privacy">{t('legal.privacy')}</Link>
      </p>
    </div>
  );
}

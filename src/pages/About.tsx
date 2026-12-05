import { useT } from '../i18n';
import { useSettings } from '../settings';
import { FollowButton } from '../components/FollowButton';

export default function About() {
  const { t } = useT();
  const s = useSettings();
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
        <h2 style={{ marginTop: 0 }}>{t('about.gameInfo')}</h2>
        <p className="muted">{t('workshop.subtitle')}</p>
        <p>{t('workshop.disclaimer')}</p>
      </div>
      <div className="form-card" style={{ marginTop: 18 }}>
        <h2 style={{ marginTop: 0 }}>{t('about.disclaimer')}</h2>
        <p className="muted">{t('workshop.disclaimer')}</p>
      </div>
    </div>
  );
}

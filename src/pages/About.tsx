import { Link } from 'react-router-dom';
import { useT } from '../i18n';
import { useSettings } from '../settings';
import { FollowButton } from '../components/FollowButton';

const TIMELINE = [
  { date: '2026', titleKey: 'about.tl1Title', descKey: 'about.tl1Desc' },
  { date: '2026', titleKey: 'about.tl2Title', descKey: 'about.tl2Desc' },
  { date: '2026', titleKey: 'about.tl3Title', descKey: 'about.tl3Desc' },
] as const;

export default function About() {
  const { t } = useT();
  const s = useSettings();
  const gi = s.gameInfo;
  const hasGameInfo = !!(gi?.description || gi?.features?.length || gi?.status || gi?.linkUrl);

  return (
    <div className="container section">
      {/* Hero */}
      <section className="hero" style={{ padding: '50px 20px 30px', textAlign: 'left' }}>
        <h1 style={{ fontSize: 'clamp(1.8rem, 4vw, 2.8rem)' }}>{t('about.title')}</h1>
        <p style={{ maxWidth: 640 }}>{t('home.heroSubtitle')}</p>
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          <Link to="/workshop" className="btn btn-primary">{t('nav.workshop')}</Link>
          <a className="btn btn-secondary" href={s.discordUrl} target="_blank" rel="noopener noreferrer">💬 Discord</a>
        </div>
      </section>

      <div className="bento" style={{ marginTop: 10 }}>
        {/* Game info card (admin-editable) */}
        <div className="glass b-7">
          <h2 style={{ marginTop: 0, fontSize: '1.3rem' }}>{gi?.title || t('about.gameInfo')}</h2>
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
                <p><a className="btn btn-sm btn-primary" href={gi!.linkUrl} target="_blank" rel="noopener noreferrer">{gi!.linkLabel || t('about.learnMore')} →</a></p>
              )}
            </>
          ) : (
            <p className="muted">{t('about.gameInfoPlaceholder')}</p>
          )}
        </div>

        {/* Developer card */}
        <div className="glass b-5">
          <h2 style={{ marginTop: 0, fontSize: '1.3rem' }}>{t('about.developer')}</h2>
          <div style={{ display: 'flex', gap: 14, alignItems: 'center', marginBottom: 10 }}>
            {s.devPhoto
              ? <img src={s.devPhoto} alt="Rizky Dwi Ramadhan" style={{ width: 64, height: 64, borderRadius: '50%', objectFit: 'cover', border: '2px solid var(--border)' }} />
              : <img src="/assets/logo-orbslingers.svg" alt="" style={{ width: 64, height: 64, borderRadius: '50%', objectFit: 'contain', background: 'var(--bg-2)', padding: 8 }} />}
            <div>
              <strong>Rizky Dwi Ramadhan</strong> — OrbSlingers
              {s.devBio && <p className="muted" style={{ fontSize: '.85rem', margin: '4px 0 0' }}>{s.devBio}</p>}
            </div>
          </div>
          <p className="muted" style={{ fontSize: '.9rem' }}>{t('home.communityDesc')}</p>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
            {s.itchUrl && <a className="btn btn-sm" href={s.itchUrl} target="_blank" rel="noopener noreferrer">🎮 itch.io</a>}
            {s.gamejoltUrl && <a className="btn btn-sm" href={s.gamejoltUrl} target="_blank" rel="noopener noreferrer">🕹 Game Jolt</a>}
            <a className="btn btn-sm" href={s.youtubeUrl} target="_blank" rel="noopener noreferrer">▶ YouTube</a>
            <a className="btn btn-sm btn-discord" href={s.discordUrl} target="_blank" rel="noopener noreferrer">💬 Discord</a>
            <FollowButton />
          </div>
        </div>

        {/* Features */}
        <div className="glass b-6">
          <h2 style={{ marginTop: 0, fontSize: '1.3rem' }}>{t('about.featuresTitle')}</h2>
          <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))', gap: 10 }}>
            {[1, 2, 3, 4].map((i) => {
              const coming = i === 2 && s.launcherStatus === 'coming-soon';
              return (
                <div key={i} style={{ padding: '12px 14px', background: 'var(--bg-2)', borderRadius: 10, border: '1px solid var(--border)' }}>
                  <strong style={{ color: 'var(--teal)' }}>{coming ? t('about.feat2TitleComing') : t(`about.feat${i}Title`)}</strong>
                  <p className="muted" style={{ fontSize: '.82rem', margin: '4px 0 0' }}>{coming ? t('about.feat2DescComing') : t(`about.feat${i}Desc`)}</p>
                </div>
              );
            })}
          </div>
        </div>

        {/* Timeline */}
        <div className="glass b-6">
          <h2 style={{ marginTop: 0, fontSize: '1.3rem' }}>{t('about.timelineTitle')}</h2>
          <div className="timeline">
            {TIMELINE.map((tl) => (
              <div className="tl-item" key={tl.date + tl.titleKey}>
                <div className="tl-date">{tl.date}</div>
                <strong>{t(tl.titleKey)}</strong>
                <p className="muted" style={{ fontSize: '.85rem', margin: '4px 0 0' }}>{t(tl.descKey)}</p>
              </div>
            ))}
          </div>
        </div>
      </div>

      <p className="muted" style={{ marginTop: 26 }}>
        {t('about.artCredits')} ·{' '}
        <Link to="/terms" className="link-plain">{t('legal.terms')}</Link> · <Link to="/privacy" className="link-plain">{t('legal.privacy')}</Link>
      </p>
    </div>
  );
}

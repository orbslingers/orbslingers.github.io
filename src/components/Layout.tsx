import { NavLink, Link } from 'react-router-dom';
import { useT } from '../i18n';
import { useAuth } from '../auth';
import { LangSwitcher } from './ui';
import { FollowButton } from './FollowButton';
import { NotificationBell } from './NotificationBell';

export function Footer() {
  const { t } = useT();
  return (
    <footer className="footer">
      <div className="container">
        <div className="footer-grid">
          <div>
            <h4>OrbSlingers™</h4>
            <span>{t('footer.madeBy')} Rizky Dwi Ramadhan</span>
            <span>{t('footer.rights')}</span>
          </div>
          <div>
            <h4>{t('nav.home')}</h4>
            <Link to="/">{t('nav.home')}</Link>
            <Link to="/workshop">{t('nav.workshop')}</Link>
            <Link to="/news">{t('nav.news')}</Link>
          </div>
          <div>
            <h4>{t('nav.about')}</h4>
            <Link to="/about">{t('about.title')}</Link>
            <Link to="/contact">{t('nav.contact')}</Link>
            <Link to="/profile">{t('nav.profile')}</Link>
          </div>
          <div>
            <h4>{t('home.joinDiscord')}</h4>
            <a href="https://discord.com/invite/je556JzkSc" target="_blank" rel="noopener noreferrer">Discord</a>
            <a href="https://www.youtube.com/@MrUpdateZuma" target="_blank" rel="noopener noreferrer">YouTube</a>
          </div>
          <div>
            <h4>Legal</h4>
            <Link to="/privacy">{t('legal.privacy')}</Link>
            <Link to="/terms">{t('legal.terms')}</Link>
          </div>
        </div>
        <div className="footer-bottom">
          OrbSlingers™ — {t('footer.rights')} © {new Date().getFullYear()}
        </div>
      </div>
    </footer>
  );
}

function AuthArea() {
  const { t } = useT();
  const { user, loading, login, logout } = useAuth();

  if (loading) return null;
  if (!user) {
    return (
      <button className="btn btn-primary btn-sm" onClick={login}>
        <svg width="15" height="15" viewBox="0 0 24 24" aria-hidden="true"><path fill="#fff" d="M21.35 11.1H12v3.2h5.35c-.5 2.4-2.6 3.9-5.35 3.9a5.9 5.9 0 1 1 0-11.8c1.5 0 2.9.55 3.95 1.45l2.4-2.4A9.9 9.9 0 0 0 12 2a10 10 0 1 0 0 20c5.7 0 9.85-4 9.85-10 0-.6-.07-1.2-.2-1.8z"/></svg>
        {t('nav.login')}
      </button>
    );
  }
  return (
    <>
      <NotificationBell />
      <FollowButton compact />
      <Link to="/profile" title={user.displayName ?? user.email ?? ''} aria-label={t('nav.profile')}>
        {user.photoURL
          ? <img src={user.photoURL} alt="" className="avatar" />
          : <span className="avatar-fallback">{(user.displayName ?? user.email ?? '?')[0].toUpperCase()}</span>}
      </Link>
      <button className="btn btn-sm" onClick={logout} title={t('nav.logout')}>⏻</button>
    </>
  );
}

export function Header() {
  const { t } = useT();
  return (
    <header className="header">
      <div className="header-inner">
        <Link to="/" className="logo" aria-label="OrbSlingers">
          <span className="orb" aria-hidden="true" />
          OrbSlingers<span className="tm">™</span>
        </Link>
        <nav className="nav" aria-label="Main">
          <NavLink to="/" end>{t('nav.home')}</NavLink>
          <NavLink to="/workshop">{t('nav.workshop')}</NavLink>
          <NavLink to="/about">{t('nav.about')}</NavLink>
          <NavLink to="/news">{t('nav.news')}</NavLink>
          <NavLink to="/contact">{t('nav.contact')}</NavLink>
        </nav>
        <div className="header-actions">
          <LangSwitcher />
          <AuthArea />
        </div>
      </div>
    </header>
  );
}

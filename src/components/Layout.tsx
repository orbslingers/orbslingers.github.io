import { useEffect, useRef, useState } from 'react';
import { NavLink, Link, useLocation, useNavigate } from 'react-router-dom';
import { useT } from '../i18n';
import { useAuth } from '../auth';
import { LangSwitcher } from './ui';
import { FollowButton } from './FollowButton';
import { NotificationBell } from './NotificationBell';
import { SITE_VERSION } from '../version';

export function Footer() {
  const { t } = useT();
  return (
    <footer className="footer">
      <div className="container">
        <div className="footer-grid">
          <div>
            <h4>OrbSlingers™</h4>
            <span>{t('footer.madeBy')} Rizky Dwi Ramadhan</span>
          </div>
          <div>
            <h4>{t('footer.explore')}</h4>
            <Link to="/">{t('nav.home')}</Link>
            <Link to="/games">{t('nav.games')}</Link>
            <Link to="/workshop">{t('nav.workshop')}</Link>
            <Link to="/news">{t('nav.news')}</Link>
            <Link to="/download">{t('nav.download')}</Link>
            <Link to="/status">{t('nav.status')}</Link>
          </div>
          <div>
            <h4>{t('footer.community')}</h4>
            <Link to="/about">{t('about.title')}</Link>
            <Link to="/contact">{t('nav.contact')}</Link>
            <Link to="/profile">{t('nav.profile')}</Link>
            <a href="https://discord.com/invite/je556JzkSc" target="_blank" rel="noopener noreferrer">Discord</a>
            <a href="https://www.youtube.com/@MrUpdateZuma" target="_blank" rel="noopener noreferrer">YouTube</a>
          </div>
          <div>
            <h4>Legal</h4>
            <Link to="/privacy">{t('legal.privacy')}</Link>
            <Link to="/terms">{t('legal.terms')}</Link>
            <Link to="/copyright">{t('legal.copyrightReport')}</Link>
          </div>
        </div>
        <div className="footer-bottom">
          <div>{t('footer.nonAffiliation')}</div>
          <div className="muted" style={{ fontSize: '.78rem' }}>v{SITE_VERSION}</div>
        </div>
      </div>
    </footer>
  );
}

function AuthArea() {
  const { t } = useT();
  const { user, loading, login, logout } = useAuth();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!menuOpen) return;
    const onDoc = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) setMenuOpen(false);
    };
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setMenuOpen(false); };
    document.addEventListener('mousedown', onDoc);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDoc);
      document.removeEventListener('keydown', onKey);
    };
  }, [menuOpen]);

  if (loading) return null;
  if (!user) {
    return (
      <>
        <button className="btn btn-primary btn-sm" onClick={() => setDialogOpen(true)}>
          <svg width="15" height="15" viewBox="0 0 24 24" aria-hidden="true"><path fill="#fff" d="M21.35 11.1H12v3.2h5.35c-.5 2.4-2.6 3.9-5.35 3.9a5.9 5.9 0 1 1 0-11.8c1.5 0 2.9.55 3.95 1.45l2.4-2.4A9.9 9.9 0 0 0 12 2a10 10 0 1 0 0 20c5.7 0 9.85-4 9.85-10 0-.6-.07-1.2-.2-1.8z"/></svg>
          {t('nav.login')}
        </button>
        {dialogOpen && (
          <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,.6)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 200, padding: 16 }}
            role="dialog" aria-modal="true" onClick={() => setDialogOpen(false)}>
            <div className="form-card" style={{ maxWidth: 380, width: '100%' }} onClick={(e) => e.stopPropagation()}>
              <h3 style={{ marginTop: 0 }}>{t('nav.login')}</h3>
              <button className="btn btn-primary" style={{ width: '100%' }} onClick={async () => { setDialogOpen(false); await login(); }}>
                <svg width="15" height="15" viewBox="0 0 24 24" aria-hidden="true"><path fill="#fff" d="M21.35 11.1H12v3.2h5.35c-.5 2.4-2.6 3.9-5.35 3.9a5.9 5.9 0 1 1 0-11.8c1.5 0 2.9.55 3.95 1.45l2.4-2.4A9.9 9.9 0 0 0 12 2a10 10 0 1 0 0 20c5.7 0 9.85-4 9.85-10 0-.6-.07-1.2-.2-1.8z"/></svg>
                {t('nav.login')} Google
              </button>
              <p className="muted" style={{ fontSize: '.8rem', marginTop: 12, marginBottom: 0 }}>
                {t('auth.consent')}{' '}
                <Link to="/terms" onClick={() => setDialogOpen(false)}>{t('legal.terms')}</Link>{' '}
                {t('common.and')}{' '}
                <Link to="/privacy" onClick={() => setDialogOpen(false)}>{t('legal.privacy')}</Link>
              </p>
            </div>
          </div>
        )}
      </>
    );
  }
  return (
    <>
      <NotificationBell />
      <FollowButton compact />
      <div className="acct-wrap" ref={menuRef}>
        <button
          className="acct-btn"
          onClick={() => setMenuOpen((v) => !v)}
          aria-haspopup="menu"
          aria-expanded={menuOpen}
          aria-label={user.displayName ?? user.email ?? t('nav.profile')}
          title={user.displayName ?? user.email ?? ''}
        >
          {user.photoURL
            ? <img src={user.photoURL} alt="" className="avatar" />
            : <span className="avatar-fallback">{(user.displayName ?? user.email ?? '?')[0].toUpperCase()}</span>}
          <span className="acct-caret" aria-hidden="true">▾</span>
        </button>
        {menuOpen && (
          <div className="acct-menu" role="menu">
            <Link to="/profile" role="menuitem" onClick={() => setMenuOpen(false)}>👤 {t('nav.profile')}</Link>
            <Link to="/profile" role="menuitem" onClick={() => setMenuOpen(false)}>🛠 {t('nav.myMods')}</Link>
            <Link to="/profile" role="menuitem" onClick={() => setMenuOpen(false)}>❤️ {t('profile.favorites')}</Link>
            {user.email?.toLowerCase() === 'kartunisasional@gmail.com' && (
              <Link to="/admin" role="menuitem" onClick={() => setMenuOpen(false)}>🛡 {t('nav.admin')}</Link>
            )}
            <button className="danger" role="menuitem" onClick={() => { setMenuOpen(false); logout(); }}>⏻ {t('nav.logout')}</button>
          </div>
        )}
      </div>
    </>
  );
}

const NAV_ITEMS = [
  { to: '/', key: 'nav.home', end: true },
  { to: '/games', key: 'nav.games' },
  { to: '/workshop', key: 'nav.workshop' },
  { to: '/about', key: 'nav.about' },
  { to: '/news', key: 'nav.news' },
  { to: '/contact', key: 'nav.contact' },
] as const;

export function Header() {
  const { t } = useT();
  const [drawer, setDrawer] = useState(false);
  const [q, setQ] = useState('');
  const loc = useLocation();
  const nav = useNavigate();
  const searchRef = useRef<HTMLInputElement>(null);
  useEffect(() => { setDrawer(false); }, [loc.pathname]);
  // Ctrl+K / Cmd+K focuses quick search from anywhere.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        searchRef.current?.focus();
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, []);
  const submitSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const query = q.trim();
    nav(query ? `/workshop?q=${encodeURIComponent(query)}` : '/workshop');
    setQ('');
    searchRef.current?.blur();
  };
  return (
    <header className="header">
      <div className="header-inner">
        <Link to="/" className="logo navbar-brand" aria-label="OrbSlingers">
          <img src="/assets/logo-orbslingers.svg" alt="" className="navbar-brand-logo" width="30" height="30" />
          OrbSlingers<span className="tm">™</span>
        </Link>
        <nav className="nav" aria-label="Main">
          {NAV_ITEMS.map((n) => (
            <NavLink key={n.to} to={n.to} end={'end' in n ? n.end : undefined}>{t(n.key)}</NavLink>
          ))}
        </nav>
        <form className="nav-search" onSubmit={submitSearch} role="search">
          <input
            ref={searchRef}
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder={t('nav.searchPlaceholder')}
            aria-label={t('nav.searchAria')}
          />
          <kbd aria-hidden="true">Ctrl K</kbd>
        </form>
        <div className="header-actions">
          <LangSwitcher />
          <AuthArea />
          <button className="nav-toggle" aria-label={t('nav.menu')} aria-expanded={drawer} onClick={() => setDrawer((v) => !v)}>☰</button>
        </div>
      </div>
      {drawer && <div className="nav-backdrop" onClick={() => setDrawer(false)} />}
      <div className={`nav-drawer${drawer ? ' open' : ''}`} aria-hidden={!drawer}>
        <button className="btn btn-ghost drawer-close" onClick={() => setDrawer(false)} aria-label={t('common.close')}>✕</button>
        {NAV_ITEMS.map((n) => (
          <NavLink key={n.to} to={n.to} end={'end' in n ? n.end : undefined}>{t(n.key)}</NavLink>
        ))}
        <NavLink to="/download">{t('nav.download')}</NavLink>
        <NavLink to="/profile">{t('nav.profile')}</NavLink>
      </div>
    </header>
  );
}

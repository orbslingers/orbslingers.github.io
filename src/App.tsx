import { lazy, Suspense, useEffect, useRef } from 'react';
import { Routes, Route, useLocation } from 'react-router-dom';
import { Header, Footer } from './components/Layout';
import { SettingsProvider, useSettings } from './settings';
import { AuthProvider } from './auth';
import { CookieBanner } from './components/CookieBanner';
import { WaveBackground } from './components/WaveBackground';
import { BokehBackground } from './components/BokehBackground';
import { FollowPrompt } from './components/FollowPrompt';
import { MusicPlayer } from './components/MusicPlayer';
import { useT } from './i18n';
import { useAuth } from './auth';

// Pages are code-split so the Firebase/Supabase SDKs stay out of the
// initial bundle — they load on demand when a page needs them.
const Home = lazy(() => import('./pages/Home'));
const Workshop = lazy(() => import('./pages/Workshop'));
const ModDetail = lazy(() => import('./pages/ModDetail'));
const Games = lazy(() => import('./pages/Games'));
const GameDetail = lazy(() => import('./pages/GameDetail'));
const UploadMod = lazy(() => import('./pages/UploadMod'));
const About = lazy(() => import('./pages/About'));
const News = lazy(() => import('./pages/News'));
const NewsArticle = lazy(() => import('./pages/NewsArticle'));
const Contact = lazy(() => import('./pages/Contact'));
const Profile = lazy(() => import('./pages/Profile'));
const Legal = lazy(() => import('./pages/Legal'));
const Download = lazy(() => import('./pages/Download'));
const Status = lazy(() => import('./pages/Status'));
const Copyright = lazy(() => import('./pages/Copyright'));
const NotFound = lazy(() => import('./pages/NotFound'));
const Admin = lazy(() => import('./pages/Admin'));
import { ErrorBoundary } from './components/ErrorBoundary';
import { BackendBanner } from './components/BackendBanner';
import { Loading } from './components/ui';

function MaintenanceGate({ children }: { children: React.ReactNode }) {
  const s = useSettings();
  const { t } = useT();
  const { isAdmin, loading: authLoading } = useAuth();
  const loc = useLocation();
  // Admins keep access to /admin during maintenance; everyone else is gated.
  if (s.maintenance && !(isAdmin && loc.pathname.startsWith('/admin'))) {
    return (
      <div className="hero">
        <h1>{t('maintenance.title')}</h1>
        <p>{s.maintenanceText || t('maintenance.text')}</p>
      </div>
    );
  }
  return <>{children}</>;
}

function PageTransition({ children }: { children: React.ReactNode }) {
  const loc = useLocation();
  const ref = useRef<HTMLDivElement>(null);
  // Scroll-reveal: observe .reveal elements inside the freshly mounted page.
  useEffect(() => {
    const root = ref.current;
    if (!root || !('IntersectionObserver' in window)) {
      root?.querySelectorAll('.reveal').forEach((el) => el.classList.add('in'));
      return;
    }
    const io = new IntersectionObserver((entries) => {
      for (const en of entries) {
        if (en.isIntersecting) { en.target.classList.add('in'); io.unobserve(en.target); }
      }
    }, { threshold: 0.12, rootMargin: '0px 0px -40px 0px' });
    const observeAll = () =>
      root.querySelectorAll('.reveal:not(.in)').forEach((el) => io.observe(el));
    observeAll();
    // Async content (games/mods fetched after mount) adds .reveal nodes later —
    // without this they'd stay invisible at opacity:0 forever.
    const mo = new MutationObserver(observeAll);
    mo.observe(root, { childList: true, subtree: true });
    return () => { io.disconnect(); mo.disconnect(); };
  }, [loc.pathname]);
  // Cursor spotlight: feed --mx/--my (%) to hovered cards for border glow.
  useEffect(() => {
    let last: HTMLElement | null = null;
    const onMove = (e: MouseEvent) => {
      const el = (e.target as HTMLElement).closest?.('.card, .glass') as HTMLElement | null;
      if (el === last) {
        if (el) {
          const r = el.getBoundingClientRect();
          el.style.setProperty('--mx', `${((e.clientX - r.left) / r.width) * 100}%`);
          el.style.setProperty('--my', `${((e.clientY - r.top) / r.height) * 100}%`);
        }
        return;
      }
      if (last) { last.style.setProperty('--mx', '50%'); last.style.setProperty('--my', '50%'); }
      last = el;
      if (el) {
        const r = el.getBoundingClientRect();
        el.style.setProperty('--mx', `${((e.clientX - r.left) / r.width) * 100}%`);
        el.style.setProperty('--my', `${((e.clientY - r.top) / r.height) * 100}%`);
      }
    };
    const onLeave = () => { if (last) { last.style.setProperty('--mx', '50%'); last.style.setProperty('--my', '50%'); last = null; } };
    document.addEventListener('mousemove', onMove, { passive: true });
    document.documentElement.addEventListener('mouseleave', onLeave);
    return () => {
      document.removeEventListener('mousemove', onMove);
      document.documentElement.removeEventListener('mouseleave', onLeave);
    };
  }, []);
  return <div key={loc.pathname} className="page-enter" ref={ref}>{children}</div>;
}

function Shell() {
  return (
    <>
      <BokehBackground />
      <WaveBackground />
      <a href="#main-content" className="skip-link">Skip to content</a>
      <Header />
      <BackendBanner />
      <main id="main-content">
        <MaintenanceGate>
          <ErrorBoundary>
          <Suspense fallback={<Loading />}>
          <PageTransition>
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/workshop" element={<Workshop />} />
            <Route path="/workshop/:id" element={<ModDetail />} />
            <Route path="/games" element={<Games />} />
            <Route path="/games/:slug" element={<GameDetail />} />
            <Route path="/upload" element={<UploadMod />} />
            <Route path="/about" element={<About />} />
            <Route path="/news" element={<News />} />
            <Route path="/news/:id" element={<NewsArticle />} />
            <Route path="/contact" element={<Contact />} />
            <Route path="/profile" element={<Profile />} />
            <Route path="/privacy" element={<Legal kind="privacy" />} />
            <Route path="/terms" element={<Legal kind="terms" />} />
            <Route path="/download" element={<Download />} />
            <Route path="/status" element={<Status />} />
            <Route path="/copyright" element={<Copyright />} />
            <Route path="/admin" element={<Admin />} />
            <Route path="*" element={<NotFound />} />
          </Routes>
          </PageTransition>
          </Suspense>
          </ErrorBoundary>
        </MaintenanceGate>
      </main>
      <Footer />
      <CookieBanner />
      <FollowPrompt />
      <MusicPlayer />
    </>
  );
}

export default function App() {
  return (
    <SettingsProvider>
      <AuthProvider>
        <Shell />
      </AuthProvider>
    </SettingsProvider>
  );
}

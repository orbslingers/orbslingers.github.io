import { lazy, Suspense } from 'react';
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
  return <div key={loc.pathname} className="page-enter">{children}</div>;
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

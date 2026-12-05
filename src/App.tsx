import { Routes, Route } from 'react-router-dom';
import { Header, Footer } from './components/Layout';
import { SettingsProvider, useSettings } from './settings';
import { AuthProvider } from './auth';
import { CookieBanner } from './components/CookieBanner';
import { WaveBackground } from './components/WaveBackground';
import { FollowPrompt } from './components/FollowPrompt';
import { MusicPlayer } from './components/MusicPlayer';
import { useT } from './i18n';
import Home from './pages/Home';
import Workshop from './pages/Workshop';
import ModDetail from './pages/ModDetail';
import UploadMod from './pages/UploadMod';
import About from './pages/About';
import News from './pages/News';
import Contact from './pages/Contact';
import Profile from './pages/Profile';
import Legal from './pages/Legal';
import Download from './pages/Download';
import Copyright from './pages/Copyright';
import Admin from './pages/Admin';

function MaintenanceGate({ children }: { children: React.ReactNode }) {
  const s = useSettings();
  const { t } = useT();
  if (s.maintenance) {
    return (
      <div className="hero">
        <h1>{t('maintenance.title')}</h1>
        <p>{s.maintenanceText || t('maintenance.text')}</p>
      </div>
    );
  }
  return <>{children}</>;
}

function Shell() {
  return (
    <>
      <WaveBackground />
      <a href="#main-content" className="skip-link">Skip to content</a>
      <Header />
      <main id="main-content">
        <MaintenanceGate>
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/workshop" element={<Workshop />} />
            <Route path="/workshop/:id" element={<ModDetail />} />
            <Route path="/upload" element={<UploadMod />} />
            <Route path="/about" element={<About />} />
            <Route path="/news" element={<News />} />
            <Route path="/contact" element={<Contact />} />
            <Route path="/profile" element={<Profile />} />
            <Route path="/privacy" element={<Legal kind="privacy" />} />
            <Route path="/terms" element={<Legal kind="terms" />} />
            <Route path="/download" element={<Download />} />
            <Route path="/copyright" element={<Copyright />} />
            <Route path="/admin" element={<Admin />} />
            <Route path="*" element={<Home />} />
          </Routes>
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

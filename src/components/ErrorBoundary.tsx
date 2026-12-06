import { Component, type ReactNode } from 'react';
import { useT } from '../i18n';
import { getFirebase } from '../firebase';

interface Props { children: ReactNode; }
interface State { hasError: boolean; }

function Fallback() {
  const { t } = useT();
  return (
    <div className="container section">
      <div className="empty-state">
        <div className="big">😵</div>
        <p>{t('error.boundary')}</p>
        <button className="btn btn-primary" onClick={() => window.location.reload()}>{t('error.reload')}</button>
      </div>
    </div>
  );
}

// Rate-limit client error reports: at most one write per 60s per tab,
// no personal data (no uid/email) — just message, path, UA and timestamp.
let lastReport = 0;
function reportError(err: unknown) {
  try {
    const now = Date.now();
    if (now - lastReport < 60_000) return;
    lastReport = now;
    const fb = getFirebase();
    if (!fb) return;
    const msg = err instanceof Error ? err.message : String(err);
    void import('firebase/firestore').then((fs) => {
      void fs.addDoc(fs.collection(fb.db, 'errors'), {
        message: msg.slice(0, 500),
        path: window.location.pathname.slice(0, 200),
        ua: (navigator.userAgent || '').slice(0, 200),
        at: fs.serverTimestamp(),
      }).catch(() => {});
    }).catch(() => {});
  } catch { /* never break the fallback UI */ }
}

/** Catches render crashes so one broken page can't white-screen the site. */
export class ErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false };
  static getDerivedStateFromError(): State { return { hasError: true }; }
  componentDidCatch(err: unknown) {
    console.error('ErrorBoundary:', err);
    reportError(err);
  }
  render() { return this.state.hasError ? <Fallback /> : this.props.children; }
}

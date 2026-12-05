import { Component, type ReactNode } from 'react';
import { useT } from '../i18n';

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

/** Catches render crashes so one broken page can't white-screen the site. */
export class ErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false };
  static getDerivedStateFromError(): State { return { hasError: true }; }
  componentDidCatch(err: unknown) { console.error('ErrorBoundary:', err); }
  render() { return this.state.hasError ? <Fallback /> : this.props.children; }
}

import { useEffect, useState } from 'react';
import { config } from '../config';
import { useT } from '../i18n';

/**
 * Shows a friendly banner when a backend SDK that IS configured fails to
 * initialize (bad config, blocked network, etc.) instead of leaving the
 * page silently empty.
 */
export function BackendBanner() {
  const { t } = useT();
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    const ric = (window as { requestIdleCallback?: (cb: () => void) => number }).requestIdleCallback;
    const start = async () => {
      try {
        const [{ getFirebase }, { getSupabase }] = await Promise.all([
          import('../firebase'), import('../supabase'),
        ]);
        const fbOk = !config.firebase.apiKey || config.firebase.apiKey.startsWith('PASTE') || !!getFirebase();
        const sbOk = !config.supabase.url || config.supabase.url.startsWith('PASTE') || !!getSupabase();
        if (!cancelled && (!fbOk || !sbOk)) setFailed(true);
      } catch {
        if (!cancelled) setFailed(true);
      }
    };
    const handle = ric ? ric(() => { void start(); }) : window.setTimeout(() => { void start(); }, 1500);
    return () => { cancelled = true; };
    void handle;
  }, []);

  if (!failed) return null;
  return <div className="backend-banner" role="status">{t('backend.unavailable')}</div>;
}

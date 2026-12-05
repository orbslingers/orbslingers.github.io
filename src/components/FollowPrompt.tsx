import { useEffect, useState } from 'react';
import { useT } from '../i18n';
import { useAuth } from '../auth';
import { useFollow } from './FollowButton';

/** One-time prompt shown after login inviting users to Follow OrbSlingers. */
export function FollowPrompt() {
  const { t } = useT();
  const { user, loading } = useAuth();
  const { following, count } = useFollow();
  const [dismissed, setDismissed] = useState(true);

  const key = user ? `orbslingers.followPrompt.${user.uid}` : '';

  useEffect(() => {
    if (!user) { setDismissed(true); return; }
    try { setDismissed(localStorage.getItem(key) === '1'); } catch { setDismissed(true); }
  }, [user, key]);

  if (loading || !user || following || dismissed) return null;

  const dismiss = () => {
    try { localStorage.setItem(key, '1'); } catch { /* ignore */ }
    setDismissed(true);
  };

  return (
    <div style={{
      position: 'fixed', inset: 0, zIndex: 95, display: 'flex', alignItems: 'center', justifyContent: 'center',
      background: 'rgba(5,8,18,.7)', backdropFilter: 'blur(4px)', padding: 20,
    }} role="dialog" aria-modal="true">
      <div className="form-card" style={{ maxWidth: 420, textAlign: 'center' }}>
        <div style={{ fontSize: '2.6rem' }}>🔔</div>
        <h2 style={{ margin: '10px 0 6px' }}>{t('auth.welcome')}, {user.displayName?.split(' ')[0] ?? 'Explorer'}!</h2>
        <p className="muted">{t('auth.followPrompt')}</p>
        {count != null && <p className="muted" style={{ fontSize: '.85rem' }}>{count} {t('common.followers')}</p>}
        <div style={{ display: 'flex', gap: 10, justifyContent: 'center', marginTop: 14 }}>
          <FollowPromptButton onDone={dismiss} primary />
          <button className="btn btn-sm" onClick={dismiss}>{t('auth.skip')}</button>
        </div>
      </div>
    </div>
  );
}

function FollowPromptButton({ onDone, primary }: { onDone: () => void; primary?: boolean }) {
  const { t } = useT();
  const { toggle, following } = useFollow();
  return (
    <button
      className={`btn btn-sm ${primary && !following ? 'btn-gold' : ''}`}
      onClick={async () => { await toggle(); onDone(); }}
    >
      {following ? `✓ ${t('common.following')}` : `☆ ${t('common.follow')}`}
    </button>
  );
}

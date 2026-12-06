import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useSettings } from '../settings';
import { useT } from '../i18n';
import { FollowButton } from './FollowButton';

/**
 * Launcher-aware install button.
 * - released  → deep link orbslingers://install?mod=<id>
 * - beta      → same deep link + Beta badge
 * - coming-soon → dialog explaining status + manual download / follow CTA
 */
export function InstallButton({ modId, fileUrl, className = 'btn btn-primary btn-sm' }: {
  modId: string; fileUrl?: string; className?: string;
}) {
  const { t } = useT();
  const s = useSettings();
  const [open, setOpen] = useState(false);
  const status = s.launcherStatus ?? 'beta';
  const showBeta = status === 'beta' && s.betaBadge !== false;

  if (status === 'released' || status === 'beta') {
    return (
      <a className={className} href={`orbslingers://install?mod=${modId}`} title="OrbSlingers Workshop Launcher">
        🖥 {t('mod.install')}{showBeta ? ` (${t('common.beta')})` : ''}
      </a>
    );
  }

  return (
    <>
      <button className={className} onClick={() => setOpen(true)}>🖥 {t('mod.install')}</button>
      {open && (
        <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label={t('launcher.installTitle')}
          onClick={() => setOpen(false)}>
          <div className="form-card modal-card" onClick={(e) => e.stopPropagation()}>
            <h3 style={{ marginTop: 0 }}>{t('launcher.installTitle')}</h3>
            <p className="muted">{t('launcher.installComing')}</p>
            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginTop: 14 }}>
              {fileUrl && (
                <a className="btn btn-primary" href={fileUrl} target="_blank" rel="noopener noreferrer">
                  ⬇ {t('launcher.manualDownload')}
                </a>
              )}
              <Link className="btn btn-secondary" to="/download" onClick={() => setOpen(false)}>
                {t('launcher.getLauncher')}
              </Link>
              <FollowButton compact />
            </div>
            <button className="btn btn-ghost btn-sm" style={{ marginTop: 12 }} onClick={() => setOpen(false)}>{t('common.close')}</button>
          </div>
        </div>
      )}
    </>
  );
}

/** Explanatory note for beta launcher — shown near install CTAs. */
export function LauncherBetaNote() {
  const { t } = useT();
  const s = useSettings();
  if (s.launcherStatus !== 'beta') return null;
  return <p className="muted" style={{ fontSize: '.8rem' }}>{t('launcher.installBeta')}</p>;
}

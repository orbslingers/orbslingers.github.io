import { useState } from 'react';
import { useSettings } from '../settings';
import { useT } from '../i18n';
import { ReportForm } from '../components/ReportForm';

/** Parse a workshop mod ID out of a pasted URL (site link or deep link). */
function parseModId(input: string): string | null {
  const m = input.match(/(?:workshop\/|install\?mod=|mods\/)([A-Za-z0-9_-]{5,})/i);
  return m ? m[1] : null;
}

export default function Copyright() {
  const { t } = useT();
  const s = useSettings();
  const [modUrl, setModUrl] = useState('');
  const [work, setWork] = useState('');
  const [extra, setExtra] = useState<Record<string, unknown>>({});

  const buildExtra = () => ({
    targetUrl: modUrl.trim().slice(0, 2048) || undefined,
    targetId: parseModId(modUrl) ?? undefined,
    workInfringed: work.trim().slice(0, 500) || undefined,
  });

  return (
    <div className="container section" style={{ maxWidth: 720 }}>
      <h1>{t('copyright.title')}</h1>
      <p className="muted" style={{ maxWidth: 640 }}>{t('copyright.intro')}</p>

      <div className="form-card">
        <h3 style={{ marginTop: 0 }}>{t('copyright.formTitle')}</h3>
        <div className="field">
          <label>{t('copyright.modUrl')}</label>
          <input
            value={modUrl}
            onChange={(e) => { setModUrl(e.target.value); setExtra(buildExtra()); }}
            placeholder="https://orbslingers.github.io/workshop/…"
          />
          <small className="muted">{t('copyright.modUrlHint')}</small>
        </div>
        <div className="field">
          <label>{t('copyright.workInfringed')}</label>
          <input
            value={work}
            onChange={(e) => { setWork(e.target.value); setExtra(buildExtra()); }}
            placeholder={t('copyright.workPlaceholder')}
            maxLength={500}
          />
        </div>
        <ReportForm
          type="copyright"
          fixedCategory="copyright"
          extra={extra}
        />
      </div>

      <div className="form-card" style={{ marginTop: 16 }}>
        <h3 style={{ marginTop: 0 }}>{t('copyright.altTitle')}</h3>
        <p className="muted" style={{ fontSize: '.9rem' }}>{t('copyright.altText')}</p>
        {s.contactEmail && (
          <p>
            <a className="btn" href={`mailto:${s.contactEmail}?subject=${encodeURIComponent('Laporan Hak Cipta / Copyright Report')}`}>
              ✉ {s.contactEmail}
            </a>
          </p>
        )}
      </div>
    </div>
  );
}

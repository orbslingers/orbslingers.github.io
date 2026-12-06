import { useEffect, useState } from 'react';
import { useT } from '../i18n';
import { useSettings } from '../settings';
import { Loading } from '../components/ui';
import { FollowButton } from '../components/FollowButton';

// Public GitHub Releases — same repo hosts the website and launcher releases.
const REPO = 'orbslingers/orbslingers.github.io';
const API_URL = `https://api.github.com/repos/${REPO}/releases/latest`;
const RELEASES_URL = `https://github.com/${REPO}/releases/latest`;

interface Asset {
  name: string;
  url: string;
  size: number;
  digest?: string; // "sha256:..." provided by GitHub for release assets
}
interface Release {
  tag: string;
  name: string;
  publishedAt: string;
  htmlUrl: string;
  assets: Asset[];
}

function fmtBytes(n: number): string {
  if (n >= 1 << 30) return `${(n / (1 << 30)).toFixed(1)} GB`;
  if (n >= 1 << 20) return `${(n / (1 << 20)).toFixed(1)} MB`;
  if (n >= 1 << 10) return `${(n / (1 << 10)).toFixed(0)} KB`;
  return `${n} B`;
}

function fmtDate(iso: string, lang: string): string {
  try { return new Date(iso).toLocaleDateString(lang, { year: 'numeric', month: 'long', day: 'numeric' }); }
  catch { return iso; }
}

export default function Download() {
  const { t, lang } = useT();
  const s = useSettings();
  const [rel, setRel] = useState<Release | null>(null);
  const [failed, setFailed] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let alive = true;
    fetch(API_URL, { headers: { Accept: 'application/vnd.github+json' } })
      .then((r) => {
        if (!r.ok) throw new Error(String(r.status));
        return r.json();
      })
      .then((d) => {
        if (!alive) return;
        setRel({
          tag: d.tag_name ?? '',
          name: d.name ?? d.tag_name ?? '',
          publishedAt: d.published_at ?? '',
          htmlUrl: d.html_url ?? RELEASES_URL,
          assets: (d.assets ?? []).map((a: { name?: string; browser_download_url?: string; size?: number; digest?: string }) => ({
            name: a.name ?? '',
            url: a.browser_download_url ?? '',
            size: a.size ?? 0,
            digest: a.digest,
          })),
        });
      })
      .catch(() => { if (alive) setFailed(true); })
      .finally(() => { if (alive) setLoading(false); });
    return () => { alive = false; };
  }, []);

  const setup = rel?.assets.find((a) => /setup.*\.exe$/i.test(a.name));
  const portable = rel?.assets.find((a) => /portable.*\.zip$/i.test(a.name));

  return (
    <div className="container section" style={{ maxWidth: 860 }}>
      <h1>{t('dl.title')}</h1>
      <p className="muted" style={{ maxWidth: 720 }}>{t('dl.subtitle')}</p>

      {s.launcherStatus === 'coming-soon' && (
        <div className="note-box" style={{ display: 'flex', gap: 12, alignItems: 'center', flexWrap: 'wrap' }}>
          <span>{t('launcher.installComing')}</span>
          <FollowButton compact />
        </div>
      )}
      {s.launcherStatus === 'beta' && s.betaBadge !== false && (
        <p><span className="badge pending">{t('common.beta')}</span> <span className="muted">{t('launcher.installBeta')}</span></p>
      )}

      {loading && <Loading />}

      {failed && (
        <div className="form-card">
          <p>{t('dl.apiFailed')}</p>
          <a className="btn btn-primary" href={RELEASES_URL} target="_blank" rel="noopener noreferrer">{t('dl.openReleases')}</a>
        </div>
      )}

      {rel && (
        <div className="form-card">
          <h2 style={{ marginTop: 0 }}>{rel.name || rel.tag}</h2>
          <p className="muted">
            {rel.tag} · {t('dl.released')}: {fmtDate(rel.publishedAt, lang)}
          </p>
          <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
            {setup && (
              <a className="btn btn-primary" href={setup.url} download>
                ⬇ {t('dl.downloadSetup')}
              </a>
            )}
            {portable && (
              <a className="btn" href={portable.url} download>
                ⬇ {t('dl.downloadPortable')}
              </a>
            )}
            <a className="btn" href={rel.htmlUrl} target="_blank" rel="noopener noreferrer">{t('dl.allReleases')}</a>
          </div>

          {(setup || portable) && (
            <table style={{ marginTop: 18, width: '100%', borderCollapse: 'collapse', fontSize: '.85rem' }}>
              <thead>
                <tr style={{ textAlign: 'left', color: 'var(--muted, #9aa0c3)' }}>
                  <th style={{ padding: '6px 8px' }}>{t('dl.file')}</th>
                  <th style={{ padding: '6px 8px' }}>{t('dl.size')}</th>
                  <th style={{ padding: '6px 8px' }}>SHA-256</th>
                </tr>
              </thead>
              <tbody>
                {[setup, portable].filter(Boolean).map((a) => (
                  <tr key={a!.name} style={{ borderTop: '1px solid rgba(255,255,255,.07)' }}>
                    <td style={{ padding: '6px 8px' }}>{a!.name}</td>
                    <td style={{ padding: '6px 8px' }}>{fmtBytes(a!.size)}</td>
                    <td style={{ padding: '6px 8px', fontFamily: 'monospace', fontSize: '.75rem', wordBreak: 'break-all' }}>
                      {a!.digest ? a!.digest.replace(/^sha256:/, '') : '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}

      <div className="form-card" style={{ marginTop: 16 }}>
        <h3 style={{ marginTop: 0 }}>{t('dl.requirements')}</h3>
        <ul style={{ paddingLeft: '1.3rem' }}>
          <li>{t('dl.reqOs')}</li>
          <li>{t('dl.reqGame')}</li>
        </ul>
      </div>

      <div className="form-card" style={{ marginTop: 16 }}>
        <h3 style={{ marginTop: 0 }}>{t('dl.installGuide')}</h3>
        <ol style={{ paddingLeft: '1.3rem' }}>
          <li>{t('dl.step1')}</li>
          <li>{t('dl.step2')}</li>
          <li>{t('dl.step3')}</li>
          <li>{t('dl.step4')}</li>
        </ol>
        <p className="muted" style={{ fontSize: '.85rem' }}>{t('dl.verifyHint')}</p>
        <pre style={{ background: '#0d1120', border: '1px solid #2a3054', borderRadius: 8, padding: 12, overflowX: 'auto', fontSize: '.8rem' }}>
{`Get-FileHash .\\OrbSlingersLauncher-Setup-*.exe -Algorithm SHA256`}
        </pre>
      </div>

      <div className="form-card" style={{ marginTop: 16 }}>
        <h3 style={{ marginTop: 0 }}>{t('dl.faqTitle')}</h3>
        <p><strong>{t('dl.faqSmartscreenQ')}</strong><br />{t('dl.faqSmartscreenA')}</p>
        <p><strong>{t('dl.faqAvQ')}</strong><br />{t('dl.faqAvA')}</p>
      </div>

      <p className="note-box" style={{ maxWidth: 720, marginTop: 16 }}>
        ⚠ {t('dl.backupWarning')}
      </p>
    </div>
  );
}

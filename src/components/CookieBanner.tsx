import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useT } from '../i18n';
import { useSettings } from '../settings';

export interface CookiePrefs {
  necessary: true;
  preferences: boolean;
  analytics: boolean;
  ts: number;
}

const KEY = 'orbslingers.cookiePrefs';

export function getCookiePrefs(): CookiePrefs | null {
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? (JSON.parse(raw) as CookiePrefs) : null;
  } catch { return null; }
}

export function saveCookiePrefs(p: Omit<CookiePrefs, 'necessary' | 'ts'>) {
  const full: CookiePrefs = { ...p, necessary: true, ts: Date.now() };
  try { localStorage.setItem(KEY, JSON.stringify(full)); } catch { /* ignore */ }
  window.dispatchEvent(new Event('orbslingers:cookies'));
}

export function CookieBanner() {
  const { t } = useT();
  const s = useSettings();
  const [visible, setVisible] = useState(false);
  const [custom, setCustom] = useState(false);
  const [prefs, setPrefs] = useState({ preferences: true, analytics: false });

  useEffect(() => {
    setVisible(getCookiePrefs() === null);
  }, []);

  if (!visible) return null;

  const choose = (p: Omit<CookiePrefs, 'necessary' | 'ts'>) => {
    saveCookiePrefs(p);
    setVisible(false);
  };

  return (
    <div className="cookie-banner" role="dialog" aria-label={t('cookies.title')}>
      <div className="cookie-inner">
        <div className="cookie-text">
          <strong>🍪 {t('cookies.title')}</strong> — {s.cookieText || t('cookies.text')}
          {' '}<Link to="/privacy" onClick={() => setVisible(false)}>{t('legal.privacy')}</Link>
          {' · '}
          <Link to="/terms" onClick={() => setVisible(false)}>{t('legal.terms')}</Link>
        </div>
        <div className="cookie-actions">
          <button className="btn btn-primary btn-sm" onClick={() => choose({ preferences: true, analytics: true })}>{t('cookies.acceptAll')}</button>
          <button className="btn btn-sm" onClick={() => choose({ preferences: false, analytics: false })}>{t('cookies.rejectAll')}</button>
          <button className="btn btn-sm" onClick={() => setCustom(!custom)}>{t('cookies.customize')}</button>
        </div>
        {custom && (
          <div className="cookie-prefs">
            <label><input type="checkbox" checked disabled /> <span><strong>{t('cookies.necessary')}</strong> — {t('cookies.necessaryDesc')}</span></label>
            <label>
              <input type="checkbox" checked={prefs.preferences} onChange={(e) => setPrefs({ ...prefs, preferences: e.target.checked })} />
              <span><strong>{t('cookies.preferences')}</strong> — {t('cookies.preferencesDesc')}</span>
            </label>
            <label>
              <input type="checkbox" checked={prefs.analytics} onChange={(e) => setPrefs({ ...prefs, analytics: e.target.checked })} />
              <span><strong>{t('cookies.analytics')}</strong> — {t('cookies.analyticsDesc')}</span>
            </label>
            <button className="btn btn-primary btn-sm" onClick={() => choose(prefs)}>{t('cookies.save')}</button>
          </div>
        )}
      </div>
    </div>
  );
}

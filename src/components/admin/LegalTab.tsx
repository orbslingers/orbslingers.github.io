import { useCallback, useEffect, useState } from 'react';
import { doc, getDoc, setDoc } from 'firebase/firestore';
import { getFirebase } from '../../firebase';
import { useT, LANGUAGES } from '../../i18n';
import { Loading } from '../ui';
import { PRIVACY_ID, TERMS_ID, LEGAL_UPDATED } from '../../legal/id';
import { LegalText } from '../LegalText';

type Kind = 'privacy' | 'terms';

interface LegalDoc {
  cookieText: string;
  // Per-language texts: legal[kind][langCode] -> markdown-lite string.
  legal: { privacy: Record<string, string>; terms: Record<string, string>; updated: string };
  // Legacy single-language fields (kept for backward compatibility).
  privacyText: string;
  termsText: string;
}

const EMPTY: LegalDoc = {
  cookieText: '',
  legal: { privacy: {}, terms: {}, updated: LEGAL_UPDATED },
  privacyText: '',
  termsText: '',
};

export function LegalTab() {
  const { t } = useT();
  const [form, setForm] = useState<LegalDoc | null>(null);
  const [kind, setKind] = useState<Kind>('privacy');
  const [lang, setLang] = useState('id');
  const [saved, setSaved] = useState(false);
  const [preview, setPreview] = useState(false);

  const load = useCallback(async () => {
    const fb = getFirebase();
    if (!fb) { setForm(EMPTY); return; }
    try {
      const snap = await getDoc(doc(fb.db, 'settings', 'site'));
      const d = snap.exists() ? snap.data() : {};
      const legal = (d.legal as LegalDoc['legal'] | undefined) ?? { privacy: {}, terms: {}, updated: '' };
      setForm({
        cookieText: d.cookieText ?? '',
        legal: {
          privacy: legal.privacy ?? {},
          terms: legal.terms ?? {},
          updated: legal.updated || LEGAL_UPDATED,
        },
        privacyText: d.privacyText ?? '',
        termsText: d.termsText ?? '',
      });
    } catch { setForm(EMPTY); }
  }, []);

  useEffect(() => { load(); }, [load]);

  const save = async () => {
    const fb = getFirebase();
    if (!fb || !form) return;
    // Persist only the new structured fields + cookie text; legacy fields kept
    // untouched so old site versions still work during transition.
    // Auto-stamp "last updated" on every save.
    await setDoc(doc(fb.db, 'settings', 'site'), {
      cookieText: form.cookieText,
      legal: { ...form.legal, updated: new Date().toISOString().slice(0, 10) },
    }, { merge: true });
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  };

  if (form === null) return <Loading />;

  const text = form.legal[kind][lang] ?? '';
  const setText = (v: string) =>
    setForm({
      ...form,
      legal: { ...form.legal, [kind]: { ...form.legal[kind], [lang]: v } },
    });

  const loadDefault = () =>
    setText(kind === 'privacy' ? PRIVACY_ID : TERMS_ID);

  return (
    <div className="admin-grid">
      <div className="form-card">
        <div className="field"><label>{t('admin.cookieText')}</label><textarea rows={3} value={form.cookieText} onChange={(e) => setForm({ ...form, cookieText: e.target.value })} placeholder={t('cookies.text')} /></div>
      </div>

      <div className="form-card" style={{ gridColumn: '1 / -1' }}>
        <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', alignItems: 'center', marginBottom: 8 }}>
          <div className="field" style={{ margin: 0 }}>
            <label>{t('admin.legalDoc')}</label>
            <select value={kind} onChange={(e) => setKind(e.target.value as Kind)}>
              <option value="privacy">{t('legal.privacy')}</option>
              <option value="terms">{t('legal.terms')}</option>
            </select>
          </div>
          <div className="field" style={{ margin: 0 }}>
            <label>{t('admin.legalLang')}</label>
            <select value={lang} onChange={(e) => setLang(e.target.value)}>
              {LANGUAGES.map((l) => {
                const filled = Boolean(form.legal[kind][l.code]?.trim());
                return <option key={l.code} value={l.code}>{l.native}{filled ? ` · ${t('admin.legalFilled')}` : ''}</option>;
              })}
            </select>
          </div>
          <div className="field" style={{ margin: 0 }}>
            <label>{t('admin.legalUpdated')}</label>
            <input type="date" value={form.legal.updated} onChange={(e) => setForm({ ...form, legal: { ...form.legal, updated: e.target.value } })} />
          </div>
          <button className="btn btn-sm" onClick={loadDefault} style={{ alignSelf: 'flex-end' }}>{t('admin.legalLoadDefault')}</button>
          <button className="btn btn-sm" onClick={() => setPreview((v) => !v)} style={{ alignSelf: 'flex-end' }} aria-pressed={preview}>
            {t('admin.legalPreview')}
          </button>
        </div>
        <small className="muted" style={{ display: 'block', marginBottom: 6 }}>{t('admin.legalFormatHint')} {t('admin.legalAutoDate')}</small>
        <textarea
          rows={22}
          style={{ width: '100%', fontFamily: 'monospace', fontSize: '.85rem' }}
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder={t('admin.legalPasteHint')}
        />
        {preview && text.trim() && (
          <div className="form-card" style={{ marginTop: 12 }}>
            <h4 style={{ marginTop: 0 }}>{t('admin.legalPreview')}</h4>
            <LegalText text={text} />
          </div>
        )}
        <small className="muted">{t('admin.legalFallbackHint')}</small>
      </div>

      <div>
        <button className="btn btn-primary" onClick={save}>{t('admin.saveSettings')}</button>
        {saved && <span style={{ marginLeft: 10, color: 'var(--accent-2)' }}>✓ {t('admin.settingsSaved')}</span>}
      </div>
    </div>
  );
}

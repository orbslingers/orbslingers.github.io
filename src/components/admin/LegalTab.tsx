import { useCallback, useEffect, useState } from 'react';
import { doc, getDoc, setDoc } from 'firebase/firestore';
import { getFirebase } from '../../firebase';
import { useT } from '../../i18n';
import { Loading } from '../ui';

interface LegalForm { cookieText: string; privacyText: string; termsText: string }

export function LegalTab() {
  const { t } = useT();
  const [form, setForm] = useState<LegalForm | null>(null);
  const [saved, setSaved] = useState(false);

  const load = useCallback(async () => {
    const fb = getFirebase();
    if (!fb) { setForm({ cookieText: '', privacyText: '', termsText: '' }); return; }
    try {
      const snap = await getDoc(doc(fb.db, 'settings', 'site'));
      const d = snap.exists() ? snap.data() : {};
      setForm({
        cookieText: d.cookieText ?? '',
        privacyText: d.privacyText ?? '',
        termsText: d.termsText ?? '',
      });
    } catch { setForm({ cookieText: '', privacyText: '', termsText: '' }); }
  }, []);

  useEffect(() => { load(); }, [load]);

  const save = async () => {
    const fb = getFirebase();
    if (!fb || !form) return;
    await setDoc(doc(fb.db, 'settings', 'site'), form, { merge: true });
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  };

  if (form === null) return <Loading />;
  const set = (k: keyof LegalForm) => (e: React.ChangeEvent<HTMLTextAreaElement>) =>
    setForm({ ...form, [k]: e.target.value });

  return (
    <div className="admin-grid">
      <div className="form-card">
        <div className="field"><label>{t('admin.cookieText')}</label><textarea rows={3} value={form.cookieText} onChange={set('cookieText')} placeholder={t('cookies.text')} /></div>
      </div>
      <div className="form-card">
        <div className="field"><label>{t('admin.privacyText')}</label><textarea rows={10} value={form.privacyText} onChange={set('privacyText')} placeholder={t('legal.privacyText')} /></div>
      </div>
      <div className="form-card">
        <div className="field"><label>{t('admin.termsText')}</label><textarea rows={10} value={form.termsText} onChange={set('termsText')} placeholder={t('legal.termsText')} /></div>
      </div>
      <div>
        <button className="btn btn-primary" onClick={save}>{t('admin.saveSettings')}</button>
        {saved && <span style={{ marginLeft: 10, color: 'var(--accent-2)' }}>✓ {t('admin.settingsSaved')}</span>}
      </div>
    </div>
  );
}

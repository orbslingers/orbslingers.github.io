import { useState } from 'react';
import { addDoc, collection, serverTimestamp } from 'firebase/firestore';
import { getFirebase } from '../firebase';
import { useT } from '../i18n';
import { useSettings } from '../settings';

export default function Contact() {
  const { t } = useT();
  const s = useSettings();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState('');
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const fb = getFirebase();
    if (!fb) { setSent(true); return; } // graceful fallback
    setBusy(true);
    setError('');
    try {
      await addDoc(collection(fb.db, 'messages'), {
        name: name.trim(),
        email: email.trim(),
        message: message.trim(),
        read: false,
        createdAt: serverTimestamp(),
      });
      setSent(true);
    } catch {
      setError(t('common.error'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="container section" style={{ maxWidth: 680 }}>
      <h1>{t('contact.title')}</h1>
      <p className="muted">{t('contact.subtitle')}</p>
      <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginBottom: 22 }}>
        <a className="btn" href={`mailto:${s.contactEmail}`}>✉️ {t('contact.email')}: {s.contactEmail}</a>
        <a className="btn" href={s.discordUrl} target="_blank" rel="noopener noreferrer">💬 Discord</a>
      </div>

      {sent ? (
        <div className="form-card"><p>✅ {t('contact.formSent')}</p></div>
      ) : (
        <form className="form-card" onSubmit={submit}>
          {error && <div className="note-box" style={{ borderColor: 'var(--danger)', color: 'var(--danger)' }}>{error}</div>}
          <div className="field">
            <label htmlFor="c-name">{t('contact.formName')}</label>
            <input id="c-name" value={name} onChange={(e) => setName(e.target.value)} required maxLength={80} />
          </div>
          <div className="field">
            <label htmlFor="c-email">{t('contact.formEmail')}</label>
            <input id="c-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
          </div>
          <div className="field">
            <label htmlFor="c-msg">{t('contact.formMessage')}</label>
            <textarea id="c-msg" value={message} onChange={(e) => setMessage(e.target.value)} required maxLength={3000} />
          </div>
          <button className="btn btn-primary" type="submit" disabled={busy}>{busy ? t('common.loading') : t('contact.formSend')}</button>
        </form>
      )}
    </div>
  );
}

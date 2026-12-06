import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { addDoc, collection, serverTimestamp } from 'firebase/firestore';
import { getFirebase } from '../../firebase';
import { useAuth } from '../../auth';
import { useT } from '../../i18n';
import { useSettings } from '../../settings';
import { isAllowedExternalUrl } from '../../uploadLimits';

/**
 * Admin-only: register a large mod hosted externally (GitHub Releases etc.).
 * The launcher downloads fileUrl and MUST verify sha256 before installing —
 * enforced both here (form validation) and in installer.py.
 */
export function AddExternalModForm() {
  const { t } = useT();
  const s = useSettings();
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [game, setGame] = useState(s.games[0] ?? '');
  const [version, setVersion] = useState('1.0');
  const [description, setDescription] = useState('');
  const [tags, setTags] = useState('');
  const [fileUrl, setFileUrl] = useState('');
  const [fileName, setFileName] = useState('');
  const [fileSize, setFileSize] = useState('');
  const [sha256, setSha256] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);

  const valid = useMemo(() => {
    const size = Number(fileSize);
    return title.trim().length > 0
      && isAllowedExternalUrl(fileUrl.trim())
      && /^[0-9a-fA-F]{64}$/.test(sha256.trim())
      && Number.isFinite(size) && size > 0
      && fileName.trim().length > 0;
  }, [title, fileUrl, sha256, fileSize, fileName]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const fb = getFirebase();
    if (!fb || !user || !valid) return;
    setBusy(true);
    setError('');
    try {
      await addDoc(collection(fb.db, 'mods'), {
        title: title.trim(),
        game,
        version: version.trim() || '1.0',
        description: description.trim(),
        tags: tags.split(',').map((x) => x.trim()).filter(Boolean).slice(0, 10),
        authorId: user.uid,
        authorName: user.displayName ?? 'Admin',
        authorPhoto: user.photoURL ?? '',
        screenshotUrls: [],
        fileUrl: fileUrl.trim(),
        fileName: fileName.trim(),
        fileSize: Math.floor(Number(fileSize)),
        sha256: sha256.trim().toLowerCase(),
        containsExecutables: false,
        externalFile: true,
        downloads: 0,
        ratingSum: 0,
        ratingCount: 0,
        ratingAvg: 0,
        status: 'approved',
        createdAt: serverTimestamp(),
      });
      setDone(true);
      setTitle(''); setDescription(''); setTags('');
      setFileUrl(''); setFileName(''); setFileSize(''); setSha256('');
      setTimeout(() => setDone(false), 4000);
    } catch {
      setError(t('common.error'));
    } finally {
      setBusy(false);
    }
  };

  if (!open) {
    return (
      <button className="btn" style={{ marginBottom: 16 }} onClick={() => setOpen(true)}>
        ＋ {t('admin.addExternalMod')}
      </button>
    );
  }

  return (
    <form className="form-card" style={{ marginBottom: 20 }} onSubmit={submit}>
      <h3 style={{ marginTop: 0 }}>{t('admin.addExternalMod')}</h3>
      <p className="muted" style={{ fontSize: '.85rem' }}>{t('admin.externalModHint')}</p>
      {error && <div className="note-box note-error">{error}</div>}
      {done && <div className="note-box" style={{ borderColor: 'var(--ok, #10b981)' }}>{t('admin.externalModDone')}</div>}
      <div className="field"><label>{t('upload.fieldTitle')}</label>
        <input value={title} onChange={(e) => setTitle(e.target.value)} required maxLength={120} /></div>
      <div className="field"><label>{t('upload.fieldGame')}</label>
        <select value={game} onChange={(e) => setGame(e.target.value)}>
          {s.games.map((g) => <option key={g} value={g}>{g}</option>)}
        </select></div>
      <div className="field"><label>{t('upload.fieldVersion')}</label>
        <input value={version} onChange={(e) => setVersion(e.target.value)} /></div>
      <div className="field"><label>{t('upload.fieldDescription')}</label>
        <textarea rows={3} value={description} onChange={(e) => setDescription(e.target.value)} maxLength={5000} /></div>
      <div className="field"><label>{t('upload.fieldTags')}</label>
        <input value={tags} onChange={(e) => setTags(e.target.value)} placeholder="tag1, tag2" /></div>
      <div className="field"><label>{t('admin.extFileUrl')}</label>
        <input value={fileUrl} onChange={(e) => setFileUrl(e.target.value)} required
          placeholder="https://github.com/…/releases/download/…/mod.zip" />
        <small className="muted">{t('admin.extFileUrlHint')}</small></div>
      <div className="field"><label>{t('admin.extFileName')}</label>
        <input value={fileName} onChange={(e) => setFileName(e.target.value)} required placeholder="mod-name.zip" /></div>
      <div className="field"><label>{t('admin.extFileSize')}</label>
        <input type="number" min={1} value={fileSize} onChange={(e) => setFileSize(e.target.value)} required placeholder="12345678" />
        <small className="muted">{t('admin.extFileSizeHint')}</small></div>
      <div className="field"><label>{t('admin.extSha256')}</label>
        <input value={sha256} onChange={(e) => setSha256(e.target.value)} required
          placeholder="64 karakter hex — hasil Get-FileHash" style={{ fontFamily: 'monospace' }} /></div>
      <div style={{ display: 'flex', gap: 10 }}>
        <button className="btn btn-primary" type="submit" disabled={busy || !valid}>
          {busy ? t('common.loading') : t('admin.addExternalModSubmit')}
        </button>
        <button className="btn" type="button" onClick={() => setOpen(false)}>{t('common.cancel')}</button>
      </div>
      {!valid && (title || fileUrl) && (
        <p className="field-error">{t('admin.extInvalid')}</p>
      )}
      <p className="muted" style={{ fontSize: '.8rem', marginTop: 10 }}>
        {t('admin.extReadmeHint')} <Link to="/contact">{t('nav.contact')}</Link>
      </p>
    </form>
  );
}

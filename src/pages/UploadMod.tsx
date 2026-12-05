import { useState } from 'react';
import { Link } from 'react-router-dom';
import { addDoc, collection, serverTimestamp } from 'firebase/firestore';
import { ref, uploadBytes, getDownloadURL } from 'firebase/storage';
import { getFirebase } from '../firebase';
import { useAuth } from '../auth';
import { useT } from '../i18n';
import { useSettings } from '../settings';

const ALLOWED_EXT = ['.zip', '.rar', '.7z', '.exe', '.dll', '.pak', '.png', '.jpg', '.jpeg', '.webp', '.gif'];
const MAX_SIZE = 100 * 1024 * 1024;

async function sha256Hex(file: File): Promise<string> {
  const buf = await file.arrayBuffer();
  const digest = await crypto.subtle.digest('SHA-256', buf);
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

export default function UploadMod() {
  const { t } = useT();
  const s = useSettings();
  const { user } = useAuth();
  const [title, setTitle] = useState('');
  const [game, setGame] = useState(s.games[0] ?? '');
  const [version, setVersion] = useState('1.0');
  const [description, setDescription] = useState('');
  const [tags, setTags] = useState('');
  const [modFiles, setModFiles] = useState<FileList | null>(null);
  const [shots, setShots] = useState<FileList | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);

  const fb = getFirebase();

  const validateFiles = (files: FileList | null): string | null => {
    if (!files) return null;
    for (const f of Array.from(files)) {
      const ext = '.' + (f.name.split('.').pop() ?? '').toLowerCase();
      if (!ALLOWED_EXT.includes(ext)) return t('upload.fileTypeError');
      if (f.size > MAX_SIZE) return t('upload.fileSizeError');
    }
    return null;
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fb || !user) { setError(t('upload.loginRequired')); return; }
    const fileErr = validateFiles(modFiles) ?? validateFiles(shots);
    if (fileErr) { setError(fileErr); return; }
    if (!title.trim() || !modFiles || modFiles.length === 0) { setError(t('common.error')); return; }

    setBusy(true);
    setError('');
    try {
      const screenshotUrls: string[] = [];
      for (let i = 0; i < (shots?.length ?? 0); i++) {
        const f = shots![i];
        const r = ref(fb.storage, `mods/${user.uid}/${Date.now()}-shot-${i}-${f.name}`);
        await uploadBytes(r, f);
        screenshotUrls.push(await getDownloadURL(r));
      }
      // Primary mod file: store first file; multi-file packs should be zipped by uploader.
      const main = modFiles[0];
      const r = ref(fb.storage, `mods/${user.uid}/${Date.now()}-${main.name}`);
      await uploadBytes(r, main);
      const fileUrl = await getDownloadURL(r);
      const sha256 = await sha256Hex(main).catch(() => '');

      await addDoc(collection(fb.db, 'mods'), {
        title: title.trim(),
        game,
        version: version.trim() || '1.0',
        description: description.trim(),
        tags: tags.split(',').map((x) => x.trim()).filter(Boolean).slice(0, 10),
        authorId: user.uid,
        authorName: user.displayName ?? 'Anonymous',
        authorPhoto: user.photoURL ?? '',
        screenshotUrls,
        fileUrl,
        fileName: main.name,
        fileSize: main.size,
        sha256,
        downloads: 0,
        ratingSum: 0,
        ratingCount: 0,
        ratingAvg: 0,
        status: 'pending',
        createdAt: serverTimestamp(),
      });
      setDone(true);
    } catch (err) {
      console.error(err);
      setError(t('common.error'));
    } finally {
      setBusy(false);
    }
  };

  if (!user) {
    return (
      <div className="container section" style={{ maxWidth: 640 }}>
        <div className="form-card">
          <h1 style={{ marginTop: 0 }}>{t('upload.title')}</h1>
          <p className="muted">{t('upload.loginRequired')}</p>
          <Link to="/" className="btn">{t('nav.home')}</Link>
        </div>
      </div>
    );
  }

  if (done) {
    return (
      <div className="container section" style={{ maxWidth: 640 }}>
        <div className="form-card">
          <h1 style={{ marginTop: 0 }}>🎉</h1>
          <p>{t('upload.submitted')}</p>
          <Link to="/workshop" className="btn btn-primary">{t('nav.workshop')}</Link>
        </div>
      </div>
    );
  }

  return (
    <div className="container section" style={{ maxWidth: 680 }}>
      <h1>{t('upload.title')}</h1>
      <p className="muted" style={{ maxWidth: 620 }}>{t('workshop.disclaimer')}</p>
      <form className="form-card" onSubmit={submit}>
        {error && <div className="note-box" style={{ borderColor: 'var(--danger)', color: 'var(--danger)', background: 'rgba(255,93,108,.08)' }}>{error}</div>}
        <div className="field">
          <label htmlFor="u-title">{t('upload.fieldTitle')}</label>
          <input id="u-title" value={title} onChange={(e) => setTitle(e.target.value)} required maxLength={120} />
        </div>
        <div className="field">
          <label htmlFor="u-game">{t('upload.fieldGame')}</label>
          <select id="u-game" value={game} onChange={(e) => setGame(e.target.value)}>
            {s.games.map((g) => <option key={g} value={g}>{g}</option>)}
          </select>
        </div>
        <div className="field">
          <label htmlFor="u-ver">{t('upload.fieldVersion')}</label>
          <input id="u-ver" value={version} onChange={(e) => setVersion(e.target.value)} />
        </div>
        <div className="field">
          <label htmlFor="u-desc">{t('upload.fieldDescription')}</label>
          <textarea id="u-desc" value={description} onChange={(e) => setDescription(e.target.value)} maxLength={5000} />
        </div>
        <div className="field">
          <label htmlFor="u-tags">{t('upload.fieldTags')}</label>
          <input id="u-tags" value={tags} onChange={(e) => setTags(e.target.value)} placeholder="zuma, deluxe, level-pack" />
        </div>
        <div className="field">
          <label htmlFor="u-files">{t('upload.fieldFiles')} *</label>
          <input id="u-files" type="file" multiple required onChange={(e) => setModFiles(e.target.files)} />
          <small className="muted">{t('upload.fileTypeError')} {t('upload.fileSizeError')}</small>
        </div>
        <div className="field">
          <label htmlFor="u-shots">{t('upload.fieldScreenshots')}</label>
          <input id="u-shots" type="file" multiple accept="image/*" onChange={(e) => setShots(e.target.files)} />
        </div>
        <button className="btn btn-primary" type="submit" disabled={busy}>{busy ? t('common.loading') : t('upload.submit')}</button>
      </form>
    </div>
  );
}

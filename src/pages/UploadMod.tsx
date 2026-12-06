import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { addDoc, collection, serverTimestamp } from 'firebase/firestore';
import { getFirebase } from '../firebase';
import { getSupabase, getSupabaseUid, ensureSupabaseSession, publicObjectUrl } from '../supabase';
import { useAuth } from '../auth';
import { useT } from '../i18n';
import { useSettings } from '../settings';
import { FileDrop } from '../components/FileDrop';
import { MAX_UPLOAD_BYTES, MAX_SHOTS, formatBytes } from '../uploadLimits';

// Safe types: archives + game assets/data only.
const SAFE_EXT = ['.zip', '.rar', '.7z', '.png', '.jpg', '.jpeg', '.webp', '.gif', '.bmp', '.tga',
  '.ogg', '.mp3', '.wav', '.xml', '.txt', '.dat', '.json', '.lua', '.cfg', '.ini', '.csv', '.pak'];
// Executables: admin-only mods (e.g. patchers), flagged containsExecutables.
const EXEC_EXT = ['.exe', '.dll', '.msi', '.scr', '.com', '.pif'];
// Scripts: banned for EVERYONE, including admins.
const SCRIPT_EXT = ['.bat', '.cmd', '.ps1', '.vbs', '.js', '.jse', '.wsf', '.wsh',
  '.hta', '.reg', '.lnk', '.sct', '.inf', '.cpl', '.msc'];
const IMG_EXT = ['.png', '.jpg', '.jpeg', '.webp', '.gif', '.bmp'];

const extOf = (name: string) => '.' + (name.split('.').pop() ?? '').toLowerCase();

async function sha256Hex(file: File): Promise<string> {
  const buf = await file.arrayBuffer();
  const digest = await crypto.subtle.digest('SHA-256', buf);
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

/** Map raw upload errors to friendly i18n messages — never show raw text. */
function mapUploadError(err: unknown, t: (k: string) => string): string {
  const msg = (err as { message?: string })?.message ?? '';
  const name = (err as { name?: string })?.name ?? '';
  if (/not_configured/i.test(msg)) return t('upload.errNotConfigured');
  if (/network|failed to fetch|load failed/i.test(msg) || name === 'AuthRetryableFetchError') return t('upload.errNetwork');
  if (/jwt|session|token|401|403/i.test(msg)) return t('upload.errSession');
  if (/payload too large|entity too large|413|exceeded the maximum/i.test(msg)) return t('upload.errQuota');
  if (/mime|type|extension/i.test(msg)) return t('upload.errType');
  if (/blocked|denied|permission/i.test(msg)) return t('upload.errBlocked');
  return t('common.error');
}

export default function UploadMod() {
  const { t } = useT();
  const s = useSettings();
  const { user, isAdmin } = useAuth();
  const [title, setTitle] = useState('');
  const [game, setGame] = useState(s.games[0] ?? '');
  const [version, setVersion] = useState('1.0');
  const [description, setDescription] = useState('');
  const [tags, setTags] = useState('');
  const [modFiles, setModFiles] = useState<File[]>([]);
  const [shots, setShots] = useState<File[]>([]);
  const [fileErr, setFileErr] = useState('');
  const [shotErr, setShotErr] = useState('');
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);
  const [hasExec, setHasExec] = useState(false);
  const [exeAck, setExeAck] = useState(false);
  const [step, setStep] = useState<1 | 2 | 3>(1);

  const fb = getFirebase();

  const checkModFiles = (files: File[]): string | null => {
    for (const f of files) {
      const ext = extOf(f.name);
      if (SCRIPT_EXT.includes(ext)) return t('upload.fileTypeError');
      if (EXEC_EXT.includes(ext) && !isAdmin) return t('upload.exeAdminOnly');
      if (!SAFE_EXT.includes(ext) && !EXEC_EXT.includes(ext)) return t('upload.fileTypeError');
    }
    return null;
  };

  const checkShots = (files: File[]): string | null => {
    for (const f of files) {
      if (!IMG_EXT.includes(extOf(f.name))) return t('upload.shotsImageOnly');
    }
    return null;
  };

  const onModFiles = (files: File[]) => {
    setModFiles(files);
    setFileErr(checkModFiles(files) ?? '');
    setHasExec(files.some((f) => EXEC_EXT.includes(extOf(f.name))));
    setExeAck(false);
  };
  const onShots = (files: File[]) => {
    setShots(files);
    setShotErr(checkShots(files) ?? '');
  };

  // Inline validation — submit is disabled while invalid.
  const valid = useMemo(() => {
    if (!title.trim() || modFiles.length === 0) return false;
    if (fileErr || shotErr) return false;
    if (hasExec && isAdmin && !exeAck) return false;
    return true;
  }, [title, modFiles, fileErr, shotErr, hasExec, isAdmin, exeAck]);

  const step1Ok = !!title.trim() && !!game;
  const step2Ok = modFiles.length > 0 && !fileErr;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fb || !user) { setError(t('upload.loginRequired')); return; }
    if (!valid) return;

    setBusy(true);
    setError('');
    setProgress(0);
    try {
      const sb = getSupabase();
      if (!sb) throw new Error('not_configured');
      let suid = await getSupabaseUid();
      if (!suid) {
        // Persisted Supabase session may be stale — re-sync via Firebase token once.
        const ok = await ensureSupabaseSession(user);
        suid = ok ? await getSupabaseUid() : null;
      }
      if (!suid) throw new Error('session');
      const safeName = (n: string) => n.replace(/[^\w.\-]+/g, '_');
      const total = shots.length + 1;
      let doneCount = 0;
      const bump = () => { doneCount++; setProgress(Math.round(doneCount / total * 100)); };

      const screenshotUrls: string[] = [];
      for (let i = 0; i < shots.length; i++) {
        const f = shots[i];
        const path = `${suid}/${Date.now()}-shot-${i}-${safeName(f.name)}`;
        const up = await sb.storage.from('screenshots').upload(path, f);
        if (up.error) throw up.error;
        screenshotUrls.push(publicObjectUrl('screenshots', path));
        bump();
      }
      // Primary mod file: first file only; multi-file packs should be zipped.
      const main = modFiles[0];
      const mpath = `${suid}/${Date.now()}-${safeName(main.name)}`;
      const mup = await sb.storage.from('mods').upload(mpath, main);
      if (mup.error) throw mup.error;
      const fileUrl = publicObjectUrl('mods', mpath);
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
        containsExecutables: hasExec && isAdmin,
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
      setError(mapUploadError(err, t));
    } finally {
      setBusy(false);
      setProgress(0);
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
        <div className="wizard-steps" aria-label={t('upload.wizardLabel')}>
          {([1, 2, 3] as const).map((n) => (
            <button key={n} type="button" className={`wizard-step${step === n ? ' active' : ''}${(n === 1 ? step1Ok : n === 2 ? step2Ok : valid) ? ' done' : ''}`}
              onClick={() => setStep(n)}>
              {n}. {t(`upload.step${n}`)}
            </button>
          ))}
        </div>
        {error && <div className="note-box note-error">{error}</div>}
        {step === 1 && (<>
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
        <button className="btn btn-primary" type="button" onClick={() => setStep(2)} disabled={!step1Ok}>
          {t('common.next')} →
        </button>
        </>)}
        {step === 2 && (<>
        <FileDrop
          id="u-files"
          label={`${t('upload.fieldFiles')} *`}
          hint={`${t('upload.fileTypeHint')} ${t('upload.largeModHint').replace('{contact}', s.contactEmail || 'Discord')}`}
          maxSize={MAX_UPLOAD_BYTES}
          maxFiles={1}
          required
          onFiles={onModFiles}
          onError={setFileErr}
        />
        {fileErr && <p className="field-error">{fileErr}</p>}
        {hasExec && isAdmin && (
          <div className="field">
            <label className="note-box note-error" style={{ display: 'block' }}>
              <input type="checkbox" checked={exeAck} onChange={(e) => setExeAck(e.target.checked)} />{' '}
              {t('upload.exeAck')}
            </label>
          </div>
        )}
        <FileDrop
          id="u-shots"
          label={t('upload.fieldScreenshots')}
          hint={t('upload.shotsHint').replace('{max}', String(MAX_SHOTS)).replace('{size}', formatBytes(MAX_UPLOAD_BYTES))}
          accept="image/*"
          maxSize={MAX_UPLOAD_BYTES}
          maxFiles={MAX_SHOTS}
          previewImages
          onFiles={onShots}
          onError={setShotErr}
        />
        {shotErr && <p className="field-error">{shotErr}</p>}
        <div style={{ display: 'flex', gap: 10 }}>
          <button className="btn" type="button" onClick={() => setStep(1)}>← {t('common.prev')}</button>
          <button className="btn btn-primary" type="button" onClick={() => setStep(3)} disabled={!step2Ok}>
            {t('common.next')} →
          </button>
        </div>
        </>)}
        {step === 3 && (<>
        <div className="glass" style={{ marginBottom: 14 }}>
          <h3 style={{ marginTop: 0, fontSize: '1rem' }}>{t('upload.reviewTitle')}</h3>
          <p style={{ margin: '4px 0' }}><strong>{title}</strong> · {game} · v{version || '1.0'}</p>
          <p className="muted" style={{ fontSize: '.85rem', margin: '4px 0' }}>
            {modFiles.map((f) => f.name).join(', ')}
            {shots.length > 0 && ` · ${shots.length} ${t('upload.fieldScreenshots').toLowerCase()}`}
          </p>
          {description && <p className="muted" style={{ fontSize: '.85rem', margin: '4px 0', whiteSpace: 'pre-wrap', maxHeight: 120, overflow: 'auto' }}>{description}</p>}
        </div>
        {busy && (
          <div className="upload-progress" role="progressbar" aria-valuenow={progress} aria-valuemin={0} aria-valuemax={100}>
            <div className="upload-progress-bar" style={{ width: `${progress}%` }} />
            <span className="upload-progress-label">{progress}%</span>
          </div>
        )}
        <div style={{ display: 'flex', gap: 10 }}>
          <button className="btn" type="button" onClick={() => setStep(2)} disabled={busy}>← {t('common.prev')}</button>
          <button className="btn btn-primary" type="submit" disabled={busy || !valid}>
            {busy ? t('common.loading') : t('upload.submit')}
          </button>
        </div>
        </>)}
      </form>
    </div>
  );
}

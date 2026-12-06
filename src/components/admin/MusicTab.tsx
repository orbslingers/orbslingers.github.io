import { useCallback, useEffect, useRef, useState } from 'react';
import { doc, getDoc, setDoc, serverTimestamp } from 'firebase/firestore';
import { getFirebase } from '../../firebase';
import { getSupabase, getSupabaseUid, publicObjectUrl } from '../../supabase';
import { DEFAULT_SETTINGS, type MusicTrack } from '../../settings';
import { useT } from '../../i18n';
import { Loading } from '../ui';

const AUDIO_EXT = /\.(mp3|ogg|wav|m4a|flac|opus)(\?.*)?$/i;
const MAX_AUDIO_BYTES = 10 * 1024 * 1024;

interface Manifest { files?: string[] }

function isPlaceholder(src: string) { return /placeholder/i.test(src); }

export function MusicTab() {
  const { t } = useT();
  const [playlist, setPlaylist] = useState<MusicTrack[] | null>(null);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState('');
  const [newTitle, setNewTitle] = useState('');
  const [newSrc, setNewSrc] = useState('');
  const [localFiles, setLocalFiles] = useState<string[]>([]);
  const [confirmDel, setConfirmDel] = useState<number | null>(null);
  const [uploading, setUploading] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);

  const load = useCallback(async () => {
    const fb = getFirebase();
    if (!fb) { setPlaylist(DEFAULT_SETTINGS.musicPlaylist); return; }
    try {
      const snap = await getDoc(doc(fb.db, 'settings', 'site'));
      const data = snap.exists() ? snap.data() : {};
      setPlaylist(Array.isArray(data.musicPlaylist) ? data.musicPlaylist : DEFAULT_SETTINGS.musicPlaylist);
    } catch { setPlaylist(DEFAULT_SETTINGS.musicPlaylist); }
    // Local music files manifest (scripts/build-music-manifest.mjs).
    try {
      const r = await fetch('/assets/music/manifest.json');
      if (r.ok) {
        const m = (await r.json()) as Manifest;
        setLocalFiles((m.files ?? []).filter((f) => AUDIO_EXT.test(f)));
      }
    } catch { /* manifest optional */ }
  }, []);

  useEffect(() => { load(); }, [load]);

  const save = async (list: MusicTrack[]) => {
    const fb = getFirebase();
    if (!fb) return;
    await setDoc(doc(fb.db, 'settings', 'site'), { musicPlaylist: list }, { merge: true });
    setPlaylist(list);
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  };

  const validSrc = (src: string) => {
    if (!src.trim()) return false;
    if (src.startsWith('/')) return AUDIO_EXT.test(src);
    try {
      const u = new URL(src);
      return u.protocol === 'https:' && AUDIO_EXT.test(u.pathname);
    } catch { return false; }
  };

  // Upload audio ke Supabase bucket 'music' (admin-only via RLS), simpan URL publik.
  const uploadAudio = async (f: File): Promise<string> => {
    const sb = getSupabase();
    const suid = getSupabaseUid();
    if (!sb || !suid) throw new Error('no-session');
    const safe = f.name.replace(/[^\w.\-]+/g, '_');
    const path = `${suid}/music-${Date.now()}-${safe}`;
    const up = await sb.storage.from('music').upload(path, f, { contentType: f.type || 'audio/mpeg' });
    if (up.error) throw up.error;
    return publicObjectUrl('music', path);
  };

  const addTrack = () => {
    if (!newTitle.trim() || !validSrc(newSrc)) { setError(t('admin.musicInvalid')); return; }
    setError('');
    void save([...(playlist ?? []), { title: newTitle.trim(), src: newSrc.trim() }]);
    setNewTitle(''); setNewSrc('');
  };

  const onPickLocal = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    e.target.value = '';
    if (!f) return;
    if (!AUDIO_EXT.test(f.name)) { setError(t('admin.musicInvalid')); return; }
    if (f.size > MAX_AUDIO_BYTES) { setError(t('admin.musicTooBig')); return; }
    setError('');
    setUploading(true);
    try {
      const url = await uploadAudio(f);
      const title = f.name.replace(/\.[^.]+$/, '').replace(/[-_]+/g, ' ');
      setNewTitle(title);
      setNewSrc(url);
    } catch {
      setError(t('admin.musicUploadFailed'));
    } finally {
      setUploading(false);
    }
  };

  const move = (i: number, dir: -1 | 1) => {
    const list = [...(playlist ?? [])];
    const j = i + dir;
    if (j < 0 || j >= list.length) return;
    [list[i], list[j]] = [list[j], list[i]];
    void save(list);
  };

  if (playlist === null) return <Loading />;
  const hasReal = playlist.some((tr) => !isPlaceholder(tr.src));
  const hasPlaceholder = playlist.some((tr) => isPlaceholder(tr.src));

  return (
    <div className="form-card" style={{ maxWidth: '100%' }}>
      <p className="muted">{t('admin.musicHint')}</p>
      {hasReal && <p className="note-box" style={{ borderColor: 'var(--ok, #10b981)' }}>🎵 {t('admin.musicLive')}</p>}
      {hasPlaceholder && <p className="note-box note-warn">⚠️ {t('admin.musicPlaceholderWarn')}</p>}
      {error && <p className="field-error">{error}</p>}

      {playlist.map((tr, i) => (
        <div key={i} className="music-row">
          <div style={{ display: 'flex', gap: 6, flexDirection: 'column' }}>
            <button className="btn btn-sm" onClick={() => move(i, -1)} disabled={i === 0} aria-label="↑">↑</button>
            <button className="btn btn-sm" onClick={() => move(i, 1)} disabled={i === playlist.length - 1} aria-label="↓">↓</button>
          </div>
          <input value={tr.title} onChange={(e) => setPlaylist(playlist.map((x, j) => j === i ? { ...x, title: e.target.value } : x))} style={{ flex: 1, minWidth: 120 }} aria-label={t('admin.musicTitle')} />
          <input value={tr.src} onChange={(e) => setPlaylist(playlist.map((x, j) => j === i ? { ...x, src: e.target.value } : x))} style={{ flex: 2, minWidth: 180 }} placeholder="/assets/music/song.mp3" aria-label={t('admin.musicSrc')} />
          <label style={{ display: 'flex', gap: 4, alignItems: 'center', fontSize: '.75rem', whiteSpace: 'nowrap' }} title={t('admin.musicOriginal')}>
            <input type="checkbox" checked={!!tr.original}
              onChange={(e) => setPlaylist(playlist.map((x, j) => j === i ? { ...x, original: e.target.checked } : x))} />
            {t('admin.musicOriginal')}
          </label>
          {validSrc(tr.src)
            ? <audio controls preload="none" src={tr.src} style={{ height: 32, width: 160 }} />
            : <span className="badge rejected">{t('admin.musicInvalidBadge')}</span>}
          {confirmDel === i ? (
            <span style={{ display: 'flex', gap: 4 }}>
              <button className="btn btn-sm btn-danger" onClick={() => { void save(playlist.filter((_, j) => j !== i)); setConfirmDel(null); }}>{t('common.yes')}</button>
              <button className="btn btn-sm" onClick={() => setConfirmDel(null)}>{t('common.no')}</button>
            </span>
          ) : (
            <button className="btn btn-sm btn-danger" onClick={() => setConfirmDel(i)} aria-label={t('common.delete')}>✕</button>
          )}
        </div>
      ))}

      <div style={{ display: 'flex', gap: 8, marginTop: 14, flexWrap: 'wrap', alignItems: 'center' }}>
        <input ref={fileInput} type="file" accept="audio/*" style={{ display: 'none' }} onChange={onPickLocal} />
        <button className="btn btn-sm" onClick={() => fileInput.current?.click()} disabled={uploading}>
          {uploading ? t('common.loading') : t('admin.musicPickFile')}
        </button>
        {localFiles.length > 0 && (
          <select value={newSrc.startsWith('/assets/music/') ? newSrc : ''} onChange={(e) => { setNewSrc(e.target.value); if (!newTitle) setNewTitle(e.target.value.split('/').pop()!.replace(/\.[^.]+$/, '').replace(/[-_]+/g, ' ')); }} aria-label={t('admin.musicPickExisting')}>
            <option value="">{t('admin.musicPickExisting')}</option>
            {localFiles.map((f) => <option key={f} value={f}>{f}</option>)}
          </select>
        )}
        <input value={newTitle} onChange={(e) => setNewTitle(e.target.value)} placeholder={t('admin.musicTitle')} style={{ flex: 1, minWidth: 140 }} />
        <input value={newSrc} onChange={(e) => setNewSrc(e.target.value)} placeholder="/assets/music/song.mp3 atau https://…" style={{ flex: 2, minWidth: 200 }} />
        <button className="btn btn-sm btn-primary" onClick={addTrack}>{t('admin.addTrack')}</button>
        <button className="btn btn-sm btn-primary" onClick={() => save(playlist)}>{t('admin.saveSettings')}</button>
        {saved && <span style={{ color: 'var(--accent-2)', alignSelf: 'center' }}>✓ {t('admin.settingsSaved')}</span>}
      </div>
      <small className="muted">{t('admin.musicSizeHint').replace('{size}', '10 MB')}</small>
    </div>
  );
}

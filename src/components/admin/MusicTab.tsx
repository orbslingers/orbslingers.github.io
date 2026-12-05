import { useCallback, useEffect, useState } from 'react';
import { doc, getDoc, setDoc, serverTimestamp } from 'firebase/firestore';
import { getFirebase } from '../../firebase';
import { DEFAULT_SETTINGS, type MusicTrack } from '../../settings';
import { useT } from '../../i18n';
import { Loading } from '../ui';

export function MusicTab() {
  const { t } = useT();
  const [playlist, setPlaylist] = useState<MusicTrack[] | null>(null);
  const [saved, setSaved] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newSrc, setNewSrc] = useState('');

  const load = useCallback(async () => {
    const fb = getFirebase();
    if (!fb) { setPlaylist(DEFAULT_SETTINGS.musicPlaylist); return; }
    try {
      const snap = await getDoc(doc(fb.db, 'settings', 'site'));
      const data = snap.exists() ? snap.data() : {};
      setPlaylist(Array.isArray(data.musicPlaylist) ? data.musicPlaylist : DEFAULT_SETTINGS.musicPlaylist);
    } catch { setPlaylist(DEFAULT_SETTINGS.musicPlaylist); }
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

  if (playlist === null) return <Loading />;

  return (
    <div className="form-card" style={{ maxWidth: '100%' }}>
      <p className="muted">{t('music.placeholder')}</p>
      {playlist.map((tr, i) => (
        <div key={i} style={{ display: 'flex', gap: 8, alignItems: 'center', marginBottom: 8 }}>
          <input value={tr.title} onChange={(e) => setPlaylist(playlist.map((x, j) => j === i ? { ...x, title: e.target.value } : x))} style={{ flex: 1 }} aria-label={t('admin.musicTitle')} />
          <input value={tr.src} onChange={(e) => setPlaylist(playlist.map((x, j) => j === i ? { ...x, src: e.target.value } : x))} style={{ flex: 2 }} placeholder="/assets/music/song.mp3" aria-label={t('admin.musicSrc')} />
          <audio controls preload="none" src={tr.src} style={{ height: 32, width: 180 }} />
          <button className="btn btn-sm btn-danger" onClick={() => save(playlist.filter((_, j) => j !== i))}>✕</button>
        </div>
      ))}
      <div style={{ display: 'flex', gap: 8, marginTop: 10, flexWrap: 'wrap' }}>
        <input value={newTitle} onChange={(e) => setNewTitle(e.target.value)} placeholder={t('admin.musicTitle')} style={{ flex: 1, minWidth: 140 }} />
        <input value={newSrc} onChange={(e) => setNewSrc(e.target.value)} placeholder="/assets/music/song.mp3" style={{ flex: 2, minWidth: 200 }} />
        <button
          className="btn btn-sm btn-primary"
          onClick={() => { if (newTitle && newSrc) { save([...playlist, { title: newTitle, src: newSrc }]); setNewTitle(''); setNewSrc(''); } }}
        >{t('admin.addTrack')}</button>
        <button className="btn btn-sm btn-primary" onClick={() => save(playlist)}>{t('admin.saveSettings')}</button>
        {saved && <span style={{ color: 'var(--accent-2)', alignSelf: 'center' }}>✓ {t('admin.settingsSaved')}</span>}
      </div>
    </div>
  );
}

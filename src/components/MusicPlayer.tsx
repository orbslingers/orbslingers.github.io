import { useCallback, useEffect, useRef, useState } from 'react';
import { useSettings } from '../settings';
import { useT } from '../i18n';

const LS_KEY = 'orbslingers.music';

interface MusicPrefs { volume: number; muted: boolean; index: number; }

function loadPrefs(): MusicPrefs {
  try {
    const raw = localStorage.getItem(LS_KEY);
    if (raw) return { volume: 0.5, muted: false, index: 0, ...JSON.parse(raw) };
  } catch { /* ignore */ }
  return { volume: 0.5, muted: false, index: 0 };
}

function savePrefs(p: MusicPrefs) {
  try { localStorage.setItem(LS_KEY, JSON.stringify(p)); } catch { /* ignore */ }
}

/**
 * Floating background-music player.
 * Browsers block autoplay — playback starts only after the user's first
 * interaction (pointerdown/keydown anywhere, or pressing Play).
 */
export function MusicPlayer() {
  const { t } = useT();
  const s = useSettings();
  const playlist = s.musicPlaylist ?? [];

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [ready, setReady] = useState(false);   // audio element created (on first Play press)
  const [playing, setPlaying] = useState(false);
  const [index, setIndex] = useState(() => Math.min(loadPrefs().index, Math.max(0, playlist.length - 1)));
  const [muted, setMuted] = useState(() => loadPrefs().muted);
  const [volume, setVolume] = useState(() => loadPrefs().volume);

  // Audio element is created lazily — playback starts ONLY when the user
  // explicitly presses Play (no autoplay after generic page interaction).
  const ensureAudio = useCallback(() => {
    if (audioRef.current) return audioRef.current;
    const a = new Audio();
    a.preload = 'none';
    const p = loadPrefs();
    a.volume = p.muted ? 0 : p.volume;
    audioRef.current = a;
    setReady(true);
    return a;
  }, []);

  // Keep index in range when playlist changes.
  useEffect(() => {
    setIndex((i) => Math.min(i, Math.max(0, playlist.length - 1)));
  }, [playlist.length]);

  const track = playlist[index];

  // Load + (try to) play current track once ready.
  useEffect(() => {
    const a = audioRef.current;
    if (!ready || !a || !track) return;
    if (a.dataset.src !== track.src) {
      a.src = track.src;
      a.dataset.src = track.src;
    }
    a.volume = muted ? 0 : volume;
    a.play().then(() => setPlaying(true)).catch(() => setPlaying(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, index, track?.src]);

  // Skip tracks that fail to load (404 / unsupported codec) instead of
  // stalling on a dead track — loops through the rest of the playlist.
  useEffect(() => {
    const a = audioRef.current;
    if (!ready || !a) return;
    const onError = () => {
      setPlaying(false);
      setIndex((i) => (playlist.length > 1 ? (i + 1) % playlist.length : i));
    };
    a.addEventListener('error', onError);
    return () => a.removeEventListener('error', onError);
  }, [ready, playlist.length]);

  // Persist prefs.
  useEffect(() => { savePrefs({ volume, muted, index }); }, [volume, muted, index]);

  const toggle = useCallback(() => {
    const a = ensureAudio();
    if (playing) { a.pause(); setPlaying(false); }
    else {
      // If the track src isn't loaded yet the ready-effect will play it;
      // calling play() here covers the already-loaded case.
      a.play().then(() => setPlaying(true)).catch(() => {});
    }
  }, [playing, ensureAudio]);

  const next = useCallback(() => {
    setIndex((i) => (playlist.length ? (i + 1) % playlist.length : 0));
  }, [playlist.length]);

  const onEnded = useCallback(() => {
    setIndex((i) => (playlist.length ? (i + 1) % playlist.length : 0));
  }, [playlist.length]);

  useEffect(() => {
    const a = audioRef.current;
    if (!a) return;
    a.addEventListener('ended', onEnded);
    return () => a.removeEventListener('ended', onEnded);
  }, [ready, onEnded]); // re-bind when audio element appears

  if (playlist.length === 0 || !track) return null;

  const isPlaceholder = /placeholder/i.test(track.src) || /placeholder/i.test(track.title);

  return (
    <div className="music-player" role="region" aria-label={t('music.play')}>
      <button className="btn btn-sm btn-primary" onClick={toggle} aria-label={playing ? t('music.pause') : t('music.play')}>
        {playing ? '⏸' : '▶'}
      </button>
      <button className="btn btn-sm mp-extra" onClick={next} aria-label={t('music.next')}>⏭</button>
      <button className="btn btn-sm mp-extra" onClick={() => { const m = !muted; setMuted(m); if (audioRef.current) audioRef.current.volume = m ? 0 : volume; }} aria-label={muted ? '🔇' : '🔊'}>
        {muted ? '🔇' : '🔊'}
      </button>
      <input
        className="mp-extra"
        type="range" min={0} max={1} step={0.01} value={muted ? 0 : volume}
        aria-label={t('music.volume')}
        onChange={(e) => {
          const v = Number(e.target.value);
          setVolume(v);
          setMuted(v === 0);
          if (audioRef.current) audioRef.current.volume = v;
        }}
      />
      <div className="track" title={track.title}>
        {track.original && <span className="badge badge-orig">{t('music.originalBadge')}</span>}{track.title}
        <span className={`eq${playing ? '' : ' paused'}`} aria-hidden="true"><i /><i /><i /><i /></span>
        {isPlaceholder && <div className="note">{t('music.placeholder')}</div>}
      </div>
    </div>
  );
}

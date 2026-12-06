import { useCallback, useEffect, useRef, useState } from 'react';
import { collection, deleteDoc, doc, getDocs, setDoc, serverTimestamp } from 'firebase/firestore';
import { getFirebase } from '../../firebase';
import { getSupabase, getSupabaseUid, publicObjectUrl } from '../../supabase';
import { FALLBACK_GAMES, type Game, type GameLink } from '../../data/games';
import { useT } from '../../i18n';
import { Loading } from '../ui';

const EMPTY: Game = {
  slug: '', title: '', type: 'mod', status: 'coming-soon', recommended: false, featuredOrder: 0,
  platform: [], links: [], tags: [],
};

const slugify = (s: string) => s.toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');

export function GamesTab() {
  const { t } = useT();
  const [games, setGames] = useState<Game[] | null>(null);
  const [editing, setEditing] = useState<Game | null>(null);
  const [isNew, setIsNew] = useState(false);
  const [msg, setMsg] = useState('');
  const [imgBusy, setImgBusy] = useState('');
  const fileRef = useRef<HTMLInputElement>(null);
  const [imgField, setImgField] = useState<'' | 'banner' | 'cover' | 'og'>('');

  const load = useCallback(async () => {
    const fb = getFirebase();
    if (!fb) { setGames(FALLBACK_GAMES); return; }
    try {
      const snap = await getDocs(collection(fb.db, 'games'));
      if (snap.empty) { setGames(FALLBACK_GAMES); return; }
      const list = snap.docs.map((d) => ({ slug: d.id, ...(d.data() as Omit<Game, 'slug'>) }) as Game);
      list.sort((a, b) => (a.featuredOrder || 999) - (b.featuredOrder || 999));
      setGames(list);
    } catch { setGames(FALLBACK_GAMES); }
  }, []);

  useEffect(() => { load(); }, [load]);

  const flash = (m: string) => { setMsg(m); setTimeout(() => setMsg(''), 2500); };

  const save = async (g: Game) => {
    const fb = getFirebase();
    if (!fb || !g.slug) return;
    const slug = slugify(g.slug);
    const { slug: _s, ...data } = g;
    await setDoc(doc(fb.db, 'games', slug), { ...data, updatedAt: serverTimestamp() }, { merge: true });
    flash(t('admin.settingsSaved'));
    setEditing(null);
    load();
  };

  const remove = async (slug: string) => {
    const fb = getFirebase();
    if (!fb) return;
    if (!window.confirm(t('admin.gameDeleteConfirm'))) return;
    await deleteDoc(doc(fb.db, 'games', slug));
    load();
  };

  const move = async (i: number, dir: -1 | 1) => {
    if (!games) return;
    const list = [...games];
    const j = i + dir;
    if (j < 0 || j >= list.length) return;
    [list[i], list[j]] = [list[j], list[i]];
    // Persist new order via featuredOrder (10,20,30...).
    const fb = getFirebase();
    if (fb) {
      await Promise.all(list.map((g, idx) =>
        setDoc(doc(fb.db, 'games', g.slug), { featuredOrder: (idx + 1) * 10 }, { merge: true })));
    }
    setGames(list.map((g, idx) => ({ ...g, featuredOrder: (idx + 1) * 10 })));
  };

  const uploadImg = async (file: File, field: 'banner' | 'cover' | 'og') => {
    const sb = getSupabase();
    const suid = getSupabaseUid();
    if (!sb || !suid || !editing) return;
    if (file.size > 10 * 1024 * 1024 || !/\.(png|jpe?g|webp|gif|bmp)$/i.test(file.name)) return;
    setImgBusy(field);
    try {
      const slug = slugify(editing.slug || editing.title);
      const path = `${suid}/games/${slug}-${field}-${Date.now()}.${file.name.split('.').pop()}`;
      const up = await sb.storage.from('screenshots').upload(path, file);
      if (!up.error) {
        const url = publicObjectUrl('screenshots', path);
        setEditing({ ...editing, [field]: url, og: field === 'og' ? url : editing.og ?? url });
      }
    } finally { setImgBusy(''); }
  };

  const set = <K extends keyof Game>(k: K, v: Game[K]) => setEditing((e) => e ? { ...e, [k]: v } : e);

  if (games === null) return <Loading />;

  if (editing) {
    const e = editing;
    const locField = (key: 'tagline' | 'description', lang: 'id' | 'en') => (
      <div className="field">
        <label>{t(key === 'tagline' ? 'games.fTagline' : 'games.fDescription')} ({lang.toUpperCase()})</label>
        <textarea
          value={e[key]?.[lang] ?? ''}
          onChange={(ev) => set(key, { ...(e[key] ?? {}), [lang]: ev.target.value })}
          rows={key === 'description' ? 4 : 2}
        />
      </div>
    );
    return (
      <div className="form-card" style={{ maxWidth: '100%' }}>
        <h3 style={{ marginTop: 0 }}>{isNew ? t('admin.gameNew') : `${t('admin.gameEdit')}: ${e.title}`}</h3>
        {msg && <p style={{ color: 'var(--ok, #10b981)' }}>{msg}</p>}

        <div className="field"><label>Slug *</label>
          <input value={e.slug} disabled={!isNew} onChange={(ev) => set('slug', slugify(ev.target.value))} placeholder="zuma-luxury-reborn" /></div>
        <div className="field"><label>{t('games.title')} *</label>
          <input value={e.title} onChange={(ev) => set('title', ev.target.value)} /></div>
        <div className="field"><label>{t('admin.gameEdition')}</label>
          <input value={e.edition ?? ''} onChange={(ev) => set('edition', ev.target.value || undefined)} placeholder="HD / Classic / Reborn" /></div>

        {/* Classification: mod vs original + base-game requirements */}
        <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
          <div className="field" style={{ flex: 1, minWidth: 140 }}>
            <label>{t('admin.gameType')}</label>
            <select value={e.type ?? 'mod'} onChange={(ev) => set('type', ev.target.value as Game['type'])}>
              <option value="mod">{t('admin.gameTypeMod')}</option>
              <option value="original">{t('admin.gameTypeOriginal')}</option>
            </select>
          </div>
          <div className="field" style={{ flex: 2, minWidth: 200 }}>
            <label>{t('admin.gameBaseGame')}</label>
            <input value={e.baseGame ?? ''} onChange={(ev) => set('baseGame', ev.target.value || undefined)} placeholder="Zuma Deluxe" />
          </div>
          <div className="field" style={{ flex: 1, minWidth: 140 }}>
            <label>{t('admin.gameDistribution')}</label>
            <select value={e.distribution ?? ''} onChange={(ev) => set('distribution', (ev.target.value || undefined) as Game['distribution'])}>
              <option value="">—</option>
              <option value="patch">{t('admin.gameDistPatch')}</option>
              <option value="standalone">{t('admin.gameDistStandalone')}</option>
            </select>
          </div>
        </div>
        <div className="field">
          <label style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
            <input type="checkbox" checked={!!e.requiresBaseGame} onChange={(ev) => set('requiresBaseGame', ev.target.checked || undefined)} />
            {t('admin.gameRequiresBase')}
          </label>
        </div>
        <div className="field"><label>{t('admin.gameCredits')}</label>
          <input value={e.credits ?? ''} onChange={(ev) => set('credits', ev.target.value || undefined)} placeholder="Art and design by OrbSlingers" /></div>

        {locField('tagline', 'id')}{locField('tagline', 'en')}
        {locField('description', 'id')}{locField('description', 'en')}

        <div className="field"><label>{t('admin.gameFeatures')} <span className="muted">({t('admin.gameOnePerLine')})</span></label>
          <textarea rows={3} value={(e.features ?? []).join('\n')} onChange={(ev) => set('features', ev.target.value.split('\n').map((x) => x.trim()).filter(Boolean))} /></div>

        <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
          <div className="field" style={{ flex: 1, minWidth: 140 }}>
            <label>{t('admin.gameStatus')}</label>
            <select value={e.status} onChange={(ev) => set('status', ev.target.value as Game['status'])}>
              <option value="released">{t('games.status.released')}</option>
              <option value="beta">{t('games.status.beta')}</option>
              <option value="coming-soon">{t('games.status.coming-soon')}</option>
            </select>
          </div>
          <div className="field" style={{ flex: 1, minWidth: 140 }}>
            <label>{t('admin.gameVersion')}</label>
            <input value={e.version ?? ''} onChange={(ev) => set('version', ev.target.value || undefined)} placeholder="1.0" />
          </div>
          <div className="field" style={{ flex: 1, minWidth: 140 }}>
            <label>{t('admin.gameOrder')}</label>
            <input type="number" value={e.featuredOrder || ''} onChange={(ev) => set('featuredOrder', Number(ev.target.value) || 0)} />
          </div>
          <div className="field" style={{ flex: 1, minWidth: 140 }}>
            <label>{t('admin.gameSize')}</label>
            <input type="number" value={e.sizeMB ?? ''} onChange={(ev) => set('sizeMB', Number(ev.target.value) || undefined)} />
          </div>
        </div>

        <div className="field"><label>{t('admin.gamePlatforms')} <span className="muted">({t('admin.gameCommaSep')})</span></label>
          <input value={(e.platform ?? []).join(', ')} onChange={(ev) => set('platform', ev.target.value.split(',').map((x) => x.trim()).filter(Boolean))} placeholder="Windows" /></div>
        <div className="field"><label>{t('admin.gameTags')} <span className="muted">({t('admin.gameCommaSep')})</span></label>
          <input value={(e.tags ?? []).join(', ')} onChange={(ev) => set('tags', ev.target.value.split(',').map((x) => x.trim().toLowerCase()).filter(Boolean))} placeholder="zuma, puzzle, arcade" /></div>
        <div className="field"><label>{t('admin.gameRequirements')}</label>
          <input value={e.requirements ?? ''} onChange={(ev) => set('requirements', ev.target.value || undefined)} placeholder="Windows 10+, 4 GB RAM" /></div>
        <div className="field"><label>{t('admin.gameReleaseDate')}</label>
          <input type="date" value={e.releaseDate ?? ''} onChange={(ev) => set('releaseDate', ev.target.value || undefined)} /></div>
        <div className="field"><label>{t('admin.gameChangelogUrl')}</label>
          <input value={e.changelogUrl ?? ''} onChange={(ev) => set('changelogUrl', ev.target.value || undefined)} placeholder="https://…" /></div>
        <div className="field"><label>{t('admin.gameTrailerUrl')}</label>
          <input value={e.trailerUrl ?? ''} onChange={(ev) => set('trailerUrl', ev.target.value || undefined)} placeholder="https://youtube.com/watch?v=…" /></div>

        {/* Store links — up to 3 */}
        <label style={{ display: 'block', margin: '10px 0 4px', fontWeight: 600 }}>{t('admin.gameLinks')}</label>
        {(e.links ?? []).map((l, i) => (
          <div key={i} style={{ display: 'flex', gap: 8, marginBottom: 6, flexWrap: 'wrap' }}>
            <input value={l.label} placeholder={t('admin.gameLinkLabel')} style={{ flex: 1, minWidth: 140 }}
              onChange={(ev) => set('links', e.links.map((x, j) => j === i ? { ...x, label: ev.target.value } : x))} />
            <input value={l.url} placeholder="https://…" style={{ flex: 2, minWidth: 200 }}
              onChange={(ev) => set('links', e.links.map((x, j) => j === i ? { ...x, url: ev.target.value } : x))} />
            <select value={l.store ?? 'website'} style={{ width: 120 }}
              onChange={(ev) => set('links', e.links.map((x, j) => j === i ? { ...x, store: ev.target.value as GameLink['store'] } : x))}>
              <option value="itch">itch.io</option>
              <option value="gamejolt">Game Jolt</option>
              <option value="website">Web</option>
            </select>
            <button className="btn btn-sm btn-danger" onClick={() => set('links', e.links.filter((_, j) => j !== i))}>✕</button>
          </div>
        ))}
        <button className="btn btn-sm" onClick={() => set('links', [...(e.links ?? []), { label: '', url: '', store: 'website' }])}>{t('admin.gameAddLink')}</button>

        {/* Images */}
        <label style={{ display: 'block', margin: '14px 0 4px', fontWeight: 600 }}>{t('admin.gameImages')}</label>
        <input ref={fileRef} type="file" accept="image/*" style={{ display: 'none' }}
          onChange={(ev) => { const f = ev.target.files?.[0]; ev.target.value = ''; if (f && imgField) void uploadImg(f, imgField); }} />
        {(['banner', 'cover', 'og'] as const).map((f) => (
          <div key={f} style={{ display: 'flex', gap: 8, alignItems: 'center', marginBottom: 6 }}>
            <span style={{ width: 60, fontSize: '.85rem' }}>{f}</span>
            <input value={e[f] ?? ''} placeholder={`/assets/games/${e.slug || 'slug'}/${f}.png`} style={{ flex: 1 }}
              onChange={(ev) => set(f, ev.target.value || undefined)} />
            <button className="btn btn-sm" disabled={!!imgBusy} onClick={() => { setImgField(f); fileRef.current?.click(); }}>
              {imgBusy === f ? '…' : t('admin.gameUploadImg')}
            </button>
          </div>
        ))}

        <div className="field" style={{ marginTop: 10 }}>
          <label style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
            <input type="checkbox" checked={!!e.recommended} onChange={(ev) => set('recommended', ev.target.checked)} />
            {t('admin.gameRecommended')}
          </label>
        </div>

        <div style={{ display: 'flex', gap: 10, marginTop: 14 }}>
          <button className="btn btn-primary" disabled={!e.slug || !e.title} onClick={() => void save({ ...e, slug: slugify(e.slug) })}>{t('admin.saveSettings')}</button>
          <button className="btn" onClick={() => { setEditing(null); setIsNew(false); }}>{t('common.cancel')}</button>
        </div>
      </div>
    );
  }

  return (
    <div>
      {msg && <p style={{ color: 'var(--ok, #10b981)' }}>{msg}</p>}
      <button className="btn btn-primary btn-sm" style={{ marginBottom: 14 }}
        onClick={() => { setEditing({ ...EMPTY }); setIsNew(true); }}>
        {t('admin.gameNew')}
      </button>
      <div className="form-card" style={{ maxWidth: '100%' }}>
        {games.map((g, i) => (
          <div key={g.slug} className="music-row" style={{ alignItems: 'center' }}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
              <button className="btn btn-sm" onClick={() => move(i, -1)} disabled={i === 0}>↑</button>
              <button className="btn btn-sm" onClick={() => move(i, 1)} disabled={i === games.length - 1}>↓</button>
            </div>
            <div style={{ flex: 1, minWidth: 160 }}>
              <strong>{g.title}{g.edition ? ` — ${g.edition}` : ''}</strong>
              <div className="muted" style={{ fontSize: '.78rem' }}>{g.slug} · {g.type ?? 'mod'} · {g.status}{g.recommended ? ' · ⭐' : ''}</div>
            </div>
            <button className="btn btn-sm" onClick={() => { setEditing({ ...g }); setIsNew(false); }}>{t('common.edit')}</button>
            <button className="btn btn-sm btn-danger" onClick={() => remove(g.slug)}>{t('common.delete')}</button>
          </div>
        ))}
        {games.length === 0 && <p className="muted">{t('games.empty')}</p>}
      </div>
      <p className="muted" style={{ fontSize: '.8rem' }}>{t('admin.gameHint')}</p>
    </div>
  );
}

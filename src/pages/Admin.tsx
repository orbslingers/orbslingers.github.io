import { useEffect, useState } from 'react';
import { doc, getDoc, setDoc, collection, getDocs, updateDoc, deleteDoc, addDoc, query, where, orderBy, serverTimestamp } from 'firebase/firestore';
import { getFirebase } from '../firebase';
import { useT } from '../i18n';
import { useSettings, DEFAULT_SETTINGS, type SiteSettings } from '../settings';
import { config } from '../config';
import { Loading } from '../components/ui';
import { ModerationTab } from '../components/admin/ModerationTab';
import { MessagesTab } from '../components/admin/MessagesTab';
import { UsersTab } from '../components/admin/UsersTab';
import { MusicTab } from '../components/admin/MusicTab';
import { LegalTab } from '../components/admin/LegalTab';
import { BroadcastTab } from '../components/admin/BroadcastTab';
import { ReportsTab } from '../components/admin/ReportsTab';
import { NewsTab } from '../components/admin/NewsTab';
import { DashboardTab } from '../components/admin/DashboardTab';
import { FeaturedModsPicker } from '../components/admin/FeaturedModsPicker';
import { GamesTab } from '../components/admin/GamesTab';
import { ErrorsTab } from '../components/admin/ErrorsTab';
import { getSupabase, getSupabaseUid, publicObjectUrl } from '../supabase';

async function checkAdmin(): Promise<boolean> {
  const fb = getFirebase();
  if (!fb) return false;
  await fb.auth.authStateReady();
  const u = fb.auth.currentUser;
  if (!u) return false;
  try {
    const token = await u.getIdTokenResult();
    if (token.claims.admin === true) return true;
  } catch { /* fall through */ }
  // Fallback while custom claims are being set up: config admin email.
  return u.email?.toLowerCase() === config.adminEmail.toLowerCase();
}

type Tab = 'dashboard' | 'settings' | 'content' | 'mods' | 'games' | 'reports' | 'users' | 'messages' | 'music' | 'legal' | 'broadcast' | 'errors';

export default function Admin() {
  const { t } = useT();
  const s = useSettings();
  const [state, setState] = useState<'loading' | 'denied' | 'ok'>('loading');
  const [tab, setTab] = useState<Tab>('dashboard');
  const [dirty, setDirty] = useState(false);
  const [form, setForm] = useState<SiteSettings>(DEFAULT_SETTINGS);
  const [saved, setSaved] = useState(false);
  const [imgBusy, setImgBusy] = useState(false);

  useEffect(() => {
    checkAdmin().then((ok) => setState(ok ? 'ok' : 'denied'));
  }, []);

  useEffect(() => { setForm(s); setDirty(false); }, [s]);

  // Warn before leaving with unsaved changes.
  useEffect(() => {
    if (!dirty) return;
    const h = (e: BeforeUnloadEvent) => { e.preventDefault(); };
    window.addEventListener('beforeunload', h);
    return () => window.removeEventListener('beforeunload', h);
  }, [dirty]);

  const save = async () => {
    const fb = getFirebase();
    if (!fb) return;
    await setDoc(doc(fb.db, 'settings', 'site'), form, { merge: true });
    setSaved(true);
    setDirty(false);
    setTimeout(() => setSaved(false), 2500);
  };

  const set = <K extends keyof SiteSettings>(k: K, v: SiteSettings[K]) => {
    setDirty(true);
    setForm((f) => ({ ...f, [k]: v }));
  };

  // Upload logo/banner image to Supabase screenshots bucket (public read).
  const uploadImage = async (kind: 'logoUrl' | 'bannerUrl', file: File) => {
    const sb = getSupabase();
    const suid = getSupabaseUid();
    if (!sb || !suid) return;
    if (!/\.(png|jpe?g|webp|gif|bmp)$/i.test(file.name) || file.size > 10 * 1024 * 1024) return;
    setImgBusy(true);
    try {
      const path = `${suid}/branding-${Date.now()}-${file.name.replace(/[^\w.\-]+/g, '_')}`;
      const up = await sb.storage.from('screenshots').upload(path, file);
      if (!up.error) set(kind, publicObjectUrl('screenshots', path));
    } finally { setImgBusy(false); }
  };

  if (state === 'loading') return <Loading />;
  if (state === 'denied') {
    return <div className="container section"><div className="empty-state"><div className="big">🔒</div>{t('admin.accessDenied')}</div></div>;
  }

  const tabs: { id: Tab; label: string }[] = [
    { id: 'dashboard', label: t('admin.tabs.dashboard') },
    { id: 'settings', label: t('admin.tabs.settings') },
    { id: 'content', label: t('admin.tabs.content') },
    { id: 'mods', label: t('admin.tabs.mods') },
    { id: 'games', label: t('admin.tabs.games') },
    { id: 'reports', label: t('admin.tabs.reports') },
    { id: 'users', label: t('admin.tabs.users') },
    { id: 'messages', label: t('admin.tabs.messages') },
    { id: 'music', label: t('admin.tabs.music') },
    { id: 'legal', label: t('admin.tabs.legal') },
    { id: 'broadcast', label: t('admin.tabs.broadcast') },
    { id: 'errors', label: t('admin.errorsTitle') },
  ];

  return (
    <div className="container section">
      <h1>{t('admin.title')}</h1>
      <div className="tabs" role="tablist">
        {tabs.map((x) => (
          <button key={x.id} role="tab" aria-selected={tab === x.id} className={tab === x.id ? 'active' : ''} onClick={() => setTab(x.id)}>{x.label}</button>
        ))}
      </div>

      {tab === 'dashboard' && <DashboardTab />}

      {tab === 'settings' && (
        <div className="admin-grid">
          <div className="form-card">
            <div className="field"><label>{t('admin.siteName')}</label><input value={form.siteName} onChange={(e) => set('siteName', e.target.value)} /></div>
            <div className="field"><label>{t('admin.logo')}</label>
              <div style={{ display: 'flex', gap: 8 }}>
                <input value={form.logoUrl} onChange={(e) => set('logoUrl', e.target.value)} placeholder="https://…" style={{ flex: 1 }} />
                <label className="btn btn-sm" style={{ cursor: 'pointer', whiteSpace: 'nowrap' }}>
                  {imgBusy ? '…' : t('admin.uploadImage')}
                  <input type="file" accept="image/*" style={{ display: 'none' }} disabled={imgBusy}
                    onChange={(e) => { const f = e.target.files?.[0]; if (f) void uploadImage('logoUrl', f); e.target.value = ''; }} />
                </label>
              </div>
            </div>
            <div className="field"><label>{t('admin.banner')}</label>
              <div style={{ display: 'flex', gap: 8 }}>
                <input value={form.bannerUrl} onChange={(e) => set('bannerUrl', e.target.value)} placeholder="https://…" style={{ flex: 1 }} />
                <label className="btn btn-sm" style={{ cursor: 'pointer', whiteSpace: 'nowrap' }}>
                  {imgBusy ? '…' : t('admin.uploadImage')}
                  <input type="file" accept="image/*" style={{ display: 'none' }} disabled={imgBusy}
                    onChange={(e) => { const f = e.target.files?.[0]; if (f) void uploadImage('bannerUrl', f); e.target.value = ''; }} />
                </label>
              </div>
            </div>
            <div className="field"><label>{t('admin.accentColor')}</label>
              <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                <input type="color" value={form.accentColor || '#10b981'} onChange={(e) => set('accentColor', e.target.value)} style={{ height: 42, padding: 4, width: 70 }} />
                <input value={form.accentColor} onChange={(e) => set('accentColor', e.target.value)} placeholder="#10b981" style={{ flex: 1 }} />
              </div>
              {(() => {
                // WCAG contrast check vs dark background (#0b1020-ish).
                const hex = form.accentColor.replace('#', '');
                if (!/^[0-9a-fA-F]{6}$/.test(hex)) return null;
                const lum = [0, 2, 4].map((i) => {
                  const c = parseInt(hex.slice(i, i + 2), 16) / 255;
                  return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
                });
                const L = 0.2126 * lum[0] + 0.7152 * lum[1] + 0.0722 * lum[2];
                const bg = 0.017; // ~#0b1020 relative luminance approx
                const ratio = (Math.max(L, bg) + 0.05) / (Math.min(L, bg) + 0.05);
                return ratio < 3 ? <small className="field-error">{t('admin.accentLowContrast')}</small> : null;
              })()}
            </div>
            <div className="field"><label>{t('admin.homeText')}</label><textarea value={form.homeText} onChange={(e) => set('homeText', e.target.value)} /></div>
            <div className="field"><label>{t('admin.announcement')}</label><input value={form.announcement} onChange={(e) => set('announcement', e.target.value)} placeholder="English" /></div>
            <div className="field"><label>{t('admin.announcementId')}</label><input value={form.announcementId ?? ''} onChange={(e) => set('announcementId', e.target.value || undefined)} placeholder="Bahasa Indonesia (optional)" /></div>
            <div className="field">
              <label style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                <input type="checkbox" checked={!!form.announcementOn} onChange={(e) => set('announcementOn', e.target.checked)} /> {t('admin.announcementOn')}
              </label>
            </div>
            <div className="field">
              <label>{t('admin.launcherStatus')}</label>
              <select value={form.launcherStatus ?? 'beta'} onChange={(e) => set('launcherStatus', e.target.value as SiteSettings['launcherStatus'])}>
                <option value="coming-soon">{t('admin.launcherComingSoon')}</option>
                <option value="beta">{t('admin.launcherBeta')}</option>
                <option value="released">{t('admin.launcherReleased')}</option>
              </select>
            </div>
            <div className="field">
              <label style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                <input type="checkbox" checked={form.betaBadge !== false} onChange={(e) => set('betaBadge', e.target.checked)} /> {t('admin.betaBadge')}
              </label>
            </div>
            <div className="field">
              <label style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                <input type="checkbox" checked={form.maintenance} onChange={(e) => set('maintenance', e.target.checked)} /> {t('admin.maintenanceOn')}
              </label>
            </div>
            {form.maintenance && <div className="field"><label>{t('admin.maintenanceText')}</label><input value={form.maintenanceText} onChange={(e) => set('maintenanceText', e.target.value)} /></div>}
            <div className="field"><label>{t('admin.contactEmail')}</label><input type="email" value={form.contactEmail} onChange={(e) => set('contactEmail', e.target.value)} /></div>
            <div className="field"><label>{t('admin.youtubeUrl')}</label><input value={form.youtubeUrl} onChange={(e) => set('youtubeUrl', e.target.value)} /></div>
            <div className="field"><label>{t('admin.discordUrl')}</label><input value={form.discordUrl} onChange={(e) => set('discordUrl', e.target.value)} /></div>
          </div>

          <div className="form-card">
            <h3 style={{ marginTop: 0 }}>{t('admin.games')}</h3>
            <textarea
              rows={5}
              value={form.games.join('\n')}
              onChange={(e) => set('games', e.target.value.split('\n').map((x) => x.trim()).filter(Boolean))}
            />
            <h3>{t('admin.featuredMods')}</h3>
            <FeaturedModsPicker value={form.featuredMods} onChange={(ids) => set('featuredMods', ids)} />
            <h3>{t('admin.activeLanguages')}</h3>
            <input value={form.activeLanguages.join(',')} onChange={(e) => set('activeLanguages', e.target.value.split(',').map((x) => x.trim().toLowerCase()).filter(Boolean))} />
            <h3>{t('admin.gameInfo')}</h3>
            <div className="field"><label>{t('admin.gameInfoTitle')}</label><input value={form.gameInfo?.title ?? ''} onChange={(e) => set('gameInfo', { ...(form.gameInfo ?? {}), title: e.target.value })} /></div>
            <div className="field"><label>{t('admin.gameInfoDesc')}</label><textarea rows={3} value={form.gameInfo?.description ?? ''} onChange={(e) => set('gameInfo', { ...(form.gameInfo ?? {}), description: e.target.value })} /></div>
            <div className="field"><label>{t('admin.gameInfoFeatures')}</label><textarea rows={3} value={(form.gameInfo?.features ?? []).join('\n')} onChange={(e) => set('gameInfo', { ...(form.gameInfo ?? {}), features: e.target.value.split('\n').map((x) => x.trim()).filter(Boolean) })} placeholder="satu fitur per baris" /></div>
            <div className="field"><label>{t('admin.gameInfoStatus')}</label><input value={form.gameInfo?.status ?? ''} onChange={(e) => set('gameInfo', { ...(form.gameInfo ?? {}), status: e.target.value })} placeholder="In Development / Released / …" /></div>
            <div className="field"><label>{t('admin.gameInfoLink')}</label><input value={form.gameInfo?.linkUrl ?? ''} onChange={(e) => set('gameInfo', { ...(form.gameInfo ?? {}), linkUrl: e.target.value })} placeholder="https://…" /></div>
            <div className="field"><label>{t('admin.gameInfoLinkLabel')}</label><input value={form.gameInfo?.linkLabel ?? ''} onChange={(e) => set('gameInfo', { ...(form.gameInfo ?? {}), linkLabel: e.target.value })} /></div>
            <h3>{t('admin.devCard')}</h3>
            <div className="field"><label>{t('admin.devPhoto')}</label><input value={form.devPhoto ?? ''} onChange={(e) => set('devPhoto', e.target.value || undefined)} placeholder="https://…" /></div>
            <div className="field"><label>{t('admin.devBio')}</label><textarea rows={2} value={form.devBio ?? ''} onChange={(e) => set('devBio', e.target.value || undefined)} /></div>
            <div className="field"><label>{t('admin.devItch')}</label><input value={form.itchUrl ?? ''} onChange={(e) => set('itchUrl', e.target.value || undefined)} placeholder="https://orbslingers.itch.io" /></div>
            <div className="field"><label>{t('admin.devGameJolt')}</label><input value={form.gamejoltUrl ?? ''} onChange={(e) => set('gamejoltUrl', e.target.value || undefined)} placeholder="https://gamejolt.com/@…" /></div>
            <h3>{t('admin.statusPage')}</h3>
            <div className="field"><label>{t('admin.statusTitle')}</label><input value={form.statusTitle ?? ''} onChange={(e) => set('statusTitle', e.target.value || undefined)} placeholder={t('status.title')} /></div>
            <div className="field"><label>{t('admin.statusText')}</label><textarea rows={4} value={form.statusText ?? ''} onChange={(e) => set('statusText', e.target.value || undefined)} placeholder={t('status.body')} /><small className="muted">{t('admin.statusTextHint')}</small></div>
            <h3>{t('admin.waveTitle')}</h3>
            <label style={{ display: 'flex', gap: 8, alignItems: 'center', fontSize: '.9rem' }}>
              <input type="checkbox" checked={form.waveEnabled} onChange={(e) => set('waveEnabled', e.target.checked)} /> {t('admin.waveEnabled')}
            </label>
            <div className="field" style={{ marginTop: 10 }}>
              <label>{t('admin.waveSpeed')} ({form.waveSpeed ?? 1}×)</label>
              <input type="range" min={0.2} max={3} step={0.1} value={form.waveSpeed ?? 1} onChange={(e) => set('waveSpeed', Number(e.target.value))} style={{ width: '100%' }} />
            </div>
            <div className="field">
              <label>{t('admin.waveColors')}</label>
              <input value={(form.waveColors ?? []).join(',')} onChange={(e) => set('waveColors', e.target.value.split(',').map((x) => x.trim()).filter(Boolean))} placeholder="#10b981,#4aa8ff,#f5c542" />
            </div>
            <button className="btn btn-primary" style={{ marginTop: 12 }} onClick={save} disabled={!dirty}>{t('admin.saveSettings')}</button>
            {saved && <span style={{ marginLeft: 10, color: 'var(--accent-2)' }}>✓ {t('admin.settingsSaved')}</span>}
            {dirty && !saved && <span className="muted" style={{ marginLeft: 10, fontSize: '.85rem' }}>{t('admin.unsavedChanges')}</span>}
          </div>
        </div>
      )}

      {tab === 'mods' && <ModerationTab />}
      {tab === 'games' && <GamesTab />}
      {tab === 'reports' && <ReportsTab />}
      {tab === 'messages' && <MessagesTab />}
      {tab === 'users' && <UsersTab />}
      {tab === 'music' && <MusicTab />}
      {tab === 'legal' && <LegalTab />}
      {tab === 'broadcast' && <BroadcastTab />}
      {tab === 'content' && <NewsTab />}
      {tab === 'errors' && <ErrorsTab />}
    </div>
  );
}

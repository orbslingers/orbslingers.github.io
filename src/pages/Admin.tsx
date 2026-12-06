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

type Tab = 'settings' | 'content' | 'mods' | 'reports' | 'users' | 'messages' | 'music' | 'legal' | 'broadcast';

export default function Admin() {
  const { t } = useT();
  const s = useSettings();
  const [state, setState] = useState<'loading' | 'denied' | 'ok'>('loading');
  const [tab, setTab] = useState<Tab>('settings');
  const [form, setForm] = useState<SiteSettings>(DEFAULT_SETTINGS);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    checkAdmin().then((ok) => setState(ok ? 'ok' : 'denied'));
  }, []);

  useEffect(() => { setForm(s); }, [s]);

  const save = async () => {
    const fb = getFirebase();
    if (!fb) return;
    await setDoc(doc(fb.db, 'settings', 'site'), form, { merge: true });
    setSaved(true);
    setTimeout(() => setSaved(false), 2500);
  };

  const set = <K extends keyof SiteSettings>(k: K, v: SiteSettings[K]) =>
    setForm((f) => ({ ...f, [k]: v }));

  if (state === 'loading') return <Loading />;
  if (state === 'denied') {
    return <div className="container section"><div className="empty-state"><div className="big">🔒</div>{t('admin.accessDenied')}</div></div>;
  }

  const tabs: { id: Tab; label: string }[] = [
    { id: 'settings', label: t('admin.tabs.settings') },
    { id: 'content', label: t('admin.tabs.content') },
    { id: 'mods', label: t('admin.tabs.mods') },
    { id: 'reports', label: t('admin.tabs.reports') },
    { id: 'users', label: t('admin.tabs.users') },
    { id: 'messages', label: t('admin.tabs.messages') },
    { id: 'music', label: t('admin.tabs.music') },
    { id: 'legal', label: t('admin.tabs.legal') },
    { id: 'broadcast', label: t('admin.tabs.broadcast') },
  ];

  return (
    <div className="container section">
      <h1>{t('admin.title')}</h1>
      <div className="tabs" role="tablist">
        {tabs.map((x) => (
          <button key={x.id} role="tab" aria-selected={tab === x.id} className={tab === x.id ? 'active' : ''} onClick={() => setTab(x.id)}>{x.label}</button>
        ))}
      </div>

      {tab === 'settings' && (
        <div className="admin-grid">
          <div className="form-card">
            <div className="field"><label>{t('admin.siteName')}</label><input value={form.siteName} onChange={(e) => set('siteName', e.target.value)} /></div>
            <div className="field"><label>{t('admin.logo')}</label><input value={form.logoUrl} onChange={(e) => set('logoUrl', e.target.value)} placeholder="https://…" /></div>
            <div className="field"><label>{t('admin.banner')}</label><input value={form.bannerUrl} onChange={(e) => set('bannerUrl', e.target.value)} placeholder="https://…" /></div>
            <div className="field"><label>{t('admin.accentColor')}</label><input type="color" value={form.accentColor || '#f5c542'} onChange={(e) => set('accentColor', e.target.value)} style={{ height: 42, padding: 4 }} /></div>
            <div className="field"><label>{t('admin.homeText')}</label><textarea value={form.homeText} onChange={(e) => set('homeText', e.target.value)} /></div>
            <div className="field"><label>{t('admin.announcement')}</label><input value={form.announcement} onChange={(e) => set('announcement', e.target.value)} /></div>
            <div className="field">
              <label style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                <input type="checkbox" checked={form.maintenance} onChange={(e) => set('maintenance', e.target.checked)} /> {t('admin.maintenanceOn')}
              </label>
            </div>
            {form.maintenance && <div className="field"><label>{t('admin.maintenanceText')}</label><input value={form.maintenanceText} onChange={(e) => set('maintenanceText', e.target.value)} /></div>}
            <div className="field"><label>{t('admin.contactEmail')}</label><input type="email" value={form.contactEmail} onChange={(e) => set('contactEmail', e.target.value)} /></div>
            <div className="field"><label>{t('admin.youtubeUrl')}</label><input value={form.youtubeUrl} onChange={(e) => set('youtubeUrl', e.target.value)} /></div>
            <div className="field"><label>{t('admin.discordUrl')}</label><input value={form.discordUrl} onChange={(e) => set('discordUrl', e.target.value)} /></div>
            <button className="btn btn-primary" onClick={save}>{t('admin.saveSettings')}</button>
            {saved && <span style={{ marginLeft: 10, color: 'var(--accent-2)' }}>✓ {t('admin.settingsSaved')}</span>}
          </div>

          <div className="form-card">
            <h3 style={{ marginTop: 0 }}>{t('admin.games')}</h3>
            <textarea
              rows={5}
              value={form.games.join('\n')}
              onChange={(e) => set('games', e.target.value.split('\n').map((x) => x.trim()).filter(Boolean))}
            />
            <h3>{t('admin.featuredMods')}</h3>
            <input value={form.featuredMods.join(',')} onChange={(e) => set('featuredMods', e.target.value.split(',').map((x) => x.trim()).filter(Boolean))} />
            <h3>{t('admin.activeLanguages')}</h3>
            <input value={form.activeLanguages.join(',')} onChange={(e) => set('activeLanguages', e.target.value.split(',').map((x) => x.trim().toLowerCase()).filter(Boolean))} />
            <h3>{t('admin.gameInfo')}</h3>
            <div className="field"><label>{t('admin.gameInfoTitle')}</label><input value={form.gameInfo?.title ?? ''} onChange={(e) => set('gameInfo', { ...(form.gameInfo ?? {}), title: e.target.value })} /></div>
            <div className="field"><label>{t('admin.gameInfoDesc')}</label><textarea rows={3} value={form.gameInfo?.description ?? ''} onChange={(e) => set('gameInfo', { ...(form.gameInfo ?? {}), description: e.target.value })} /></div>
            <div className="field"><label>{t('admin.gameInfoFeatures')}</label><textarea rows={3} value={(form.gameInfo?.features ?? []).join('\n')} onChange={(e) => set('gameInfo', { ...(form.gameInfo ?? {}), features: e.target.value.split('\n').map((x) => x.trim()).filter(Boolean) })} placeholder="satu fitur per baris" /></div>
            <div className="field"><label>{t('admin.gameInfoStatus')}</label><input value={form.gameInfo?.status ?? ''} onChange={(e) => set('gameInfo', { ...(form.gameInfo ?? {}), status: e.target.value })} placeholder="In Development / Released / …" /></div>
            <div className="field"><label>{t('admin.gameInfoLink')}</label><input value={form.gameInfo?.linkUrl ?? ''} onChange={(e) => set('gameInfo', { ...(form.gameInfo ?? {}), linkUrl: e.target.value })} placeholder="https://…" /></div>
            <div className="field"><label>{t('admin.gameInfoLinkLabel')}</label><input value={form.gameInfo?.linkLabel ?? ''} onChange={(e) => set('gameInfo', { ...(form.gameInfo ?? {}), linkLabel: e.target.value })} /></div>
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
              <input value={(form.waveColors ?? []).join(',')} onChange={(e) => set('waveColors', e.target.value.split(',').map((x) => x.trim()).filter(Boolean))} placeholder="#35d07f,#4aa8ff,#f5c542" />
            </div>
            <button className="btn btn-primary" style={{ marginTop: 12 }} onClick={save}>{t('admin.saveSettings')}</button>
          </div>
        </div>
      )}

      {tab === 'mods' && <ModerationTab />}
      {tab === 'reports' && <ReportsTab />}
      {tab === 'messages' && <MessagesTab />}
      {tab === 'users' && <UsersTab />}
      {tab === 'music' && <MusicTab />}
      {tab === 'legal' && <LegalTab />}
      {tab === 'broadcast' && <BroadcastTab />}
      {tab === 'content' && (
        <div className="empty-state"><div className="big">🚧</div>{t('common.notYet')}</div>
      )}
    </div>
  );
}

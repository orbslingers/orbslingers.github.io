import { useCallback, useEffect, useState } from 'react';
import {
  collection, getDocs, query, orderBy, limit, doc, setDoc, deleteDoc, serverTimestamp,
} from 'firebase/firestore';
import { getFirebase } from '../../firebase';
import { useT } from '../../i18n';
import { renderMarkdown } from '../../markdown';
import { Loading } from '../ui';

interface NewsItem {
  id: string; title?: string; body?: string; coverUrl?: string;
  date?: unknown; status?: string;
}

const EMPTY = { title: '', body: '', coverUrl: '', status: 'draft' as 'draft' | 'published' };

export function NewsTab() {
  const { t } = useT();
  const [items, setItems] = useState<NewsItem[] | null>(null);
  const [editing, setEditing] = useState<string | 'new' | null>(null);
  const [form, setForm] = useState({ ...EMPTY });
  const [saved, setSaved] = useState(false);
  const [confirmDel, setConfirmDel] = useState<string | null>(null);

  const load = useCallback(async () => {
    const fb = getFirebase();
    if (!fb) { setItems([]); return; }
    try {
      const snap = await getDocs(query(collection(fb.db, 'news'), orderBy('date', 'desc'), limit(100)));
      setItems(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<NewsItem, 'id'>) })));
    } catch { setItems([]); }
  }, []);

  useEffect(() => { load(); }, [load]);

  const startNew = () => { setEditing('new'); setForm({ ...EMPTY }); };
  const startEdit = (n: NewsItem) => {
    setEditing(n.id);
    setForm({
      title: n.title ?? '', body: n.body ?? '', coverUrl: n.coverUrl ?? '',
      status: n.status === 'published' ? 'published' : 'draft',
    });
  };

  const save = async () => {
    const fb = getFirebase();
    if (!fb || !form.title.trim()) return;
    const data = {
      title: form.title.trim(),
      body: form.body.trim(),
      coverUrl: form.coverUrl.trim(),
      status: form.status,
      // Keep legacy `date` field in sync for existing queries.
      date: serverTimestamp(),
    };
    if (editing === 'new') {
      await setDoc(doc(collection(fb.db, 'news')), data);
    } else if (editing) {
      await setDoc(doc(fb.db, 'news', editing), data, { merge: true });
    }
    setEditing(null);
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
    load();
  };

  const remove = async (id: string) => {
    const fb = getFirebase();
    if (!fb) return;
    await deleteDoc(doc(fb.db, 'news', id));
    setConfirmDel(null);
    load();
  };

  if (items === null) return <Loading />;

  if (editing !== null) {
    return (
      <div className="form-card" style={{ maxWidth: 720 }}>
        <h3 style={{ marginTop: 0 }}>{editing === 'new' ? t('admin.newsNew') : t('admin.newsEdit')}</h3>
        <div className="field"><label>{t('admin.newsTitle')}</label>
          <input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} maxLength={200} required /></div>
        <div className="field"><label>{t('admin.newsCover')}</label>
          <input value={form.coverUrl} onChange={(e) => setForm({ ...form, coverUrl: e.target.value })} placeholder="https://… (opsional)" /></div>
        <div className="field"><label>{t('admin.newsBody')}</label>
          <textarea rows={10} value={form.body} onChange={(e) => setForm({ ...form, body: e.target.value })} maxLength={20000} />
          <small className="muted">{t('admin.newsMarkdownHint')}</small>
        </div>
        {form.body.trim() && (
          <div className="field">
            <label>{t('admin.legalPreview')}</label>
            <div className="glass" style={{ padding: '12px 16px', maxHeight: 260, overflow: 'auto' }}>
              <div className="md-body">{renderMarkdown(form.body)}</div>
            </div>
          </div>
        )}
        <div className="field">
          <label style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
            <input type="checkbox" checked={form.status === 'published'} onChange={(e) => setForm({ ...form, status: e.target.checked ? 'published' : 'draft' })} />
            {t('admin.newsPublished')}
          </label>
        </div>
        <div style={{ display: 'flex', gap: 10 }}>
          <button className="btn btn-primary" onClick={save} disabled={!form.title.trim()}>{t('admin.saveSettings')}</button>
          <button className="btn" onClick={() => setEditing(null)}>{t('common.cancel')}</button>
          {saved && <span style={{ color: 'var(--accent-2)', alignSelf: 'center' }}>✓ {t('admin.settingsSaved')}</span>}
        </div>
      </div>
    );
  }

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
        <span className="muted">{items.length} {t('admin.newsItems')}</span>
        <button className="btn btn-sm btn-primary" onClick={startNew}>＋ {t('admin.newsNew')}</button>
      </div>
      {items.length === 0 && <p className="muted">—</p>}
      {items.map((n) => (
        <div className="comment" key={n.id}>
          <div className="meta" style={{ display: 'flex', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
            <span>
              <strong>{n.title || '—'}</strong>{' '}
              <span className={`badge ${n.status === 'published' ? 'approved' : 'rejected'}`}>
                {n.status === 'published' ? t('admin.newsPublished') : t('admin.newsDraft')}
              </span>
            </span>
            <span>
              <button className="btn btn-sm" onClick={() => startEdit(n)} style={{ marginRight: 6 }}>{t('common.edit')}</button>
              {confirmDel === n.id ? (
                <>
                  <button className="btn btn-sm btn-danger" onClick={() => remove(n.id)}>{t('common.yes')}</button>{' '}
                  <button className="btn btn-sm" onClick={() => setConfirmDel(null)}>{t('common.no')}</button>
                </>
              ) : (
                <button className="btn btn-sm btn-danger" onClick={() => setConfirmDel(n.id)}>{t('common.delete')}</button>
              )}
            </span>
          </div>
        </div>
      ))}
    </div>
  );
}

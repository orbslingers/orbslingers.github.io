import { useEffect, useState } from 'react';
import { collection, getDocs, orderBy, query } from 'firebase/firestore';
import { getFirebase } from '../firebase';
import { useT } from '../i18n';
import { EmptyState, Loading } from '../components/ui';

interface NewsItem { id: string; title: string; body?: string; coverUrl?: string; date?: { toDate?: () => Date } | string; status?: string; }

export default function News() {
  const { t } = useT();
  const [items, setItems] = useState<NewsItem[] | null>(null);

  useEffect(() => {
    const fb = getFirebase();
    if (!fb) { setItems([]); return; }
    getDocs(query(collection(fb.db, 'news'), orderBy('date', 'desc')))
      .then((snap) => setItems(snap.docs
        .map((d) => ({ id: d.id, ...(d.data() as Omit<NewsItem, 'id'>) }))
        // Drafts are admin-only; missing status = legacy published item.
        .filter((n) => n.status !== 'draft')))
      .catch(() => setItems([]));
  }, []);

  return (
    <div className="container section" style={{ maxWidth: 760 }}>
      <h1>{t('news.title')}</h1>
      {items === null ? <Loading /> : items.length === 0 ? <EmptyState emoji="📰" text={t('news.empty')} /> : (
        <div className="grid">
          {items.map((n) => (
            <article className="card" key={n.id}>
              {n.coverUrl && <img src={n.coverUrl} alt="" loading="lazy" style={{ width: '100%', maxHeight: 220, objectFit: 'cover', borderRadius: '10px 10px 0 0' }} />}
              <div className="card-body">
                <h3 className="card-title">{n.title}</h3>
                {n.date && (
                  <div className="card-meta" style={{ marginBottom: 8 }}>
                    {new Date(typeof n.date === 'object' ? n.date.toDate?.() ?? 0 : n.date).toLocaleDateString()}
                  </div>
                )}
                {n.body && <p style={{ whiteSpace: 'pre-wrap' }}>{n.body}</p>}
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}

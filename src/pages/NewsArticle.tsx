import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { doc, getDoc } from 'firebase/firestore';
import { getFirebase } from '../firebase';
import { useT, LANGUAGES } from '../i18n';
import { EmptyState, Loading } from '../components/ui';

interface NewsItem { id: string; title?: string; body?: string; coverUrl?: string; date?: unknown; status?: string }

export default function NewsArticle() {
  const { id } = useParams<{ id: string }>();
  const { t, lang } = useT();
  const [item, setItem] = useState<NewsItem | null>(null);
  const [missing, setMissing] = useState(false);

  useEffect(() => {
    const fb = getFirebase();
    if (!fb || !id) { setMissing(true); return; }
    getDoc(doc(fb.db, 'news', id))
      .then((snap) => {
        const d = snap.data() as NewsItem | undefined;
        if (snap.exists() && d && d.status !== 'draft') setItem({ ...d, id: snap.id });
        else setMissing(true);
      })
      .catch(() => setMissing(true));
  }, [id]);

  if (missing) return <div className="container section"><EmptyState emoji="📰" text={t('news.empty')} /><p><Link to="/news">← {t('nav.news')}</Link></p></div>;
  if (!item) return <Loading />;

  const dateStr = item.date
    ? new Date((item.date as { toDate?: () => Date }).toDate?.() ?? (item.date as string)).toLocaleDateString(lang, { year: 'numeric', month: 'long', day: 'numeric' })
    : '';

  return (
    <div className="container section" style={{ maxWidth: 780 }}>
      <p><Link to="/news">← {t('nav.news')}</Link></p>
      <article>
        <h1>{item.title}</h1>
        {dateStr && <p className="muted" style={{ fontSize: '.88rem' }}>{dateStr}</p>}
        {item.coverUrl && <img className="article-cover" src={item.coverUrl} alt={item.title ?? ''} />}
        <div className="article-body" style={{ whiteSpace: 'pre-wrap' }}>{item.body}</div>
      </article>
    </div>
  );
}

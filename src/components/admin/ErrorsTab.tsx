import { useCallback, useEffect, useState } from 'react';
import { collection, getDocs, query, orderBy, limit } from 'firebase/firestore';
import { getFirebase } from '../../firebase';
import { useT } from '../../i18n';
import { formatDate } from '../../date';
import { Loading } from '../ui';

interface ClientError {
  id: string; message?: string; path?: string; ua?: string;
  at?: unknown;
}

export function ErrorsTab() {
  const { t, lang } = useT();
  const [items, setItems] = useState<ClientError[] | null>(null);

  const load = useCallback(async () => {
    const fb = getFirebase();
    if (!fb) { setItems([]); return; }
    try {
      const snap = await getDocs(query(collection(fb.db, 'errors'), orderBy('at', 'desc'), limit(100)));
      setItems(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<ClientError, 'id'>) })));
    } catch { setItems([]); }
  }, []);

  useEffect(() => { load(); }, [load]);

  return (
    <div>
      <p className="muted" style={{ fontSize: '.85rem' }}>{t('admin.errorsHint')}</p>
      {items === null ? <Loading /> : items.length === 0 ? (
        <p className="muted">{t('admin.errorsEmpty')}</p>
      ) : (
        <table className="table">
          <thead><tr><th>{t('admin.newsTitle')}</th><th>Path</th><th>{t('admin.bcAt')}</th></tr></thead>
          <tbody>
            {items.map((e) => (
              <tr key={e.id}>
                <td style={{ maxWidth: 420, wordBreak: 'break-word' }}>{e.message}</td>
                <td className="muted">{e.path}</td>
                <td className="muted">{formatDate(e.at, lang)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}

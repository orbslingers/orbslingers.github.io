import { useEffect, useState } from 'react';
import { collection, getDocs, query, where, orderBy, limit } from 'firebase/firestore';
import { getFirebase } from '../../firebase';
import { useT } from '../../i18n';

interface ModOpt { id: string; title?: string; game?: string }

/** Checkbox picker for featuredMods — only approved mods are selectable. */
export function FeaturedModsPicker({ value, onChange }: { value: string[]; onChange: (ids: string[]) => void }) {
  const { t } = useT();
  const [mods, setMods] = useState<ModOpt[] | null>(null);

  useEffect(() => {
    const fb = getFirebase();
    if (!fb) { setMods([]); return; }
    getDocs(query(collection(fb.db, 'mods'), where('status', '==', 'approved'), orderBy('createdAt', 'desc'), limit(200)))
      .then((snap) => setMods(snap.docs.map((d) => ({ id: d.id, ...(d.data() as { title?: string; game?: string }) }))))
      .catch(() => setMods([]));
  }, []);

  const toggle = (id: string) =>
    onChange(value.includes(id) ? value.filter((x) => x !== id) : [...value, id]);

  if (mods === null) return <p className="muted">…</p>;
  if (mods.length === 0) return <p className="muted">{t('admin.featuredEmpty')}</p>;
  return (
    <div style={{ display: 'grid', gap: 6, maxHeight: 220, overflowY: 'auto' }}>
      {mods.map((m) => (
        <label key={m.id} style={{ display: 'flex', gap: 8, alignItems: 'center', fontSize: '.9rem' }}>
          <input type="checkbox" checked={value.includes(m.id)} onChange={() => toggle(m.id)} />
          <span>{m.title ?? m.id} <span className="muted">· {m.game}</span></span>
        </label>
      ))}
    </div>
  );
}

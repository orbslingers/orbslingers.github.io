// Universal date formatter: accepts Firestore Timestamp, ISO string,
// epoch milliseconds, or Date. Returns '' for missing/invalid input so
// callers can simply hide the label.

const LOCALE_MAP: Record<string, string> = {
  en: 'en-US', id: 'id-ID', es: 'es-ES', pt: 'pt-BR',
  ru: 'ru-RU', zh: 'zh-CN', ja: 'ja-JP',
};

interface TimestampLike { toDate?: () => Date; seconds?: number; toMillis?: () => number }

function toDate(v: unknown): Date | null {
  if (v == null) return null;
  if (v instanceof Date) return isNaN(v.getTime()) ? null : v;
  if (typeof v === 'number') { const d = new Date(v); return isNaN(d.getTime()) ? null : d; }
  if (typeof v === 'string') { const d = new Date(v); return isNaN(d.getTime()) ? null : d; }
  if (typeof v === 'object') {
    const t = v as TimestampLike;
    if (typeof t.toDate === 'function') { const d = t.toDate(); return isNaN(d.getTime()) ? null : d; }
    if (typeof t.toMillis === 'function') { const d = new Date(t.toMillis()); return isNaN(d.getTime()) ? null : d; }
    if (typeof t.seconds === 'number') { const d = new Date(t.seconds * 1000); return isNaN(d.getTime()) ? null : d; }
  }
  return null;
}

/** Short unambiguous date: "7 Des 2026" / "Dec 7, 2026". '' when invalid. */
export function formatDate(v: unknown, lang = 'en'): string {
  const d = toDate(v);
  if (!d) return '';
  try {
    return new Intl.DateTimeFormat(LOCALE_MAP[lang] ?? 'en-US', {
      day: 'numeric', month: 'short', year: 'numeric',
    }).format(d);
  } catch {
    return d.toLocaleDateString();
  }
}

/** Long form for article pages: "7 Desember 2026" / "December 7, 2026". */
export function formatDateLong(v: unknown, lang = 'en'): string {
  const d = toDate(v);
  if (!d) return '';
  try {
    return new Intl.DateTimeFormat(LOCALE_MAP[lang] ?? 'en-US', {
      day: 'numeric', month: 'long', year: 'numeric',
    }).format(d);
  } catch {
    return d.toLocaleDateString();
  }
}

/** Epoch millis for sorting — 0 when invalid. */
export function dateMillis(v: unknown): number {
  return toDate(v)?.getTime() ?? 0;
}

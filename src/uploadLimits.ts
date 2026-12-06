// Single source of truth for upload size limits and allowed download hosts.
// Keep in sync with firestore.rules (mods create) and desktop/app/api.py
// (download_mod allowlist). The launcher does not enforce the upload cap —
// it only downloads files whose size is recorded on the mod document.
import { config } from './config';

/** Max size per uploaded file (Supabase free tier). */
export const MAX_UPLOAD_BYTES = 50 * 1024 * 1024;
export const MAX_SHOTS = 5;

export function formatBytes(n: number): string {
  if (n >= 1024 * 1024) return `${(n / (1024 * 1024)).toFixed(n >= 10 * 1024 * 1024 ? 0 : 1)} MB`;
  if (n >= 1024) return `${Math.round(n / 1024)} KB`;
  return `${n} B`;
}

/** Hosts allowed for admin-provided external mod download URLs (https only). */
const EXTERNAL_HOSTS = ['github.com', 'githubusercontent.com'];

export function isAllowedExternalUrl(raw: string): boolean {
  let u: URL;
  try { u = new URL(raw); } catch { return false; }
  if (u.protocol !== 'https:') return false;
  const host = u.hostname.toLowerCase();
  // Our own Supabase project is always allowed.
  try {
    const supaHost = new URL(config.supabase.url).hostname.toLowerCase();
    if (supaHost && host === supaHost) return true;
  } catch { /* supabase not configured */ }
  return EXTERNAL_HOSTS.some((d) => host === d || host.endsWith('.' + d));
}

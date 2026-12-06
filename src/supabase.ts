import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { config, isSupabaseConfigured } from './config';
import type { User } from 'firebase/auth';

let client: SupabaseClient | null = null;

export function getSupabase(): SupabaseClient | null {
  if (!isSupabaseConfigured) return null;
  if (!client) {
    try {
      client = createClient(config.supabase.url, config.supabase.anonKey, {
        auth: { persistSession: true, autoRefreshToken: true },
      });
    } catch (err) {
      console.warn('[OrbSlingers] Supabase init failed:', err);
      return null;
    }
  }
  return client;
}

/**
 * Bridge Firebase login -> Supabase session via Third-Party Auth (Firebase).
 * Requires Supabase Dashboard -> Authentication -> Sign In / Providers ->
 * "Firebase" enabled with Firebase project ID `orbslingers-20bf5`.
 */
export async function syncSupabaseSession(firebaseUser: User | null): Promise<void> {
  const sb = getSupabase();
  if (!sb) return;
  if (!firebaseUser) {
    try { await sb.auth.signOut(); } catch { /* ignore */ }
    return;
  }
  try {
    const idToken = await firebaseUser.getIdToken();
    const { error } = await sb.auth.signInWithIdToken({ provider: 'firebase', token: idToken });
    if (error) console.warn('[OrbSlingers] Supabase signInWithIdToken:', error.message);
  } catch (err) {
    console.warn('[OrbSlingers] Supabase session sync failed:', err);
  }
}

/** Supabase user id (uuid) used as the storage folder owner segment. */
export async function getSupabaseUid(): Promise<string | null> {
  const sb = getSupabase();
  if (!sb) return null;
  // getSession() reads the locally persisted session and refreshes it if
  // expired — cheaper and more reliable than a getUser() server round-trip.
  const { data } = await sb.auth.getSession();
  return data.session?.user.id ?? null;
}

/**
 * Ensure a Supabase session exists for the given Firebase user.
 * Re-syncs via Third-Party Auth if the persisted session is missing/expired —
 * call before storage operations so a stale session self-heals.
 */
export async function ensureSupabaseSession(firebaseUser: User | null): Promise<boolean> {
  const sb = getSupabase();
  if (!sb) return false;
  if (await getSupabaseUid()) return true;
  if (!firebaseUser) return false;
  await syncSupabaseSession(firebaseUser);
  return !!(await getSupabaseUid());
}

/** Public URL for an object in a public-read bucket. */
export function publicObjectUrl(bucket: string, path: string): string {
  const base = config.supabase.url.replace(/\/+$/, '');
  return `${base}/storage/v1/object/public/${bucket}/${path.split('/').map(encodeURIComponent).join('/')}`;
}

/** Best-effort delete of a previously uploaded object (admin moderation). */
export async function removeObject(publicUrl: string): Promise<void> {
  const sb = getSupabase();
  if (!sb || !publicUrl) return;
  const m = publicUrl.match(/\/storage\/v1\/object\/public\/([^/]+)\/(.+)$/);
  if (!m) return;
  const [, bucket, rawPath] = m;
  const path = decodeURIComponent(rawPath.split('?')[0]);
  await sb.storage.from(bucket).remove([path]);
}

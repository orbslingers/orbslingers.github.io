import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { config, isSupabaseConfigured } from './config';
import { getFirebase } from './firebase';

let client: SupabaseClient | null = null;

/**
 * Supabase client using Firebase Third-Party Auth (NOT signInWithIdToken —
 * that API only supports OIDC providers like google/apple, not firebase).
 * The Firebase ID token is passed as the accessToken for every request;
 * Supabase verifies it against the registered Firebase project.
 * Requires: Dashboard -> Authentication -> Third-Party Auth -> Firebase
 * integration with project ID `orbslingers-20bf5`.
 */
export function getSupabase(): SupabaseClient | null {
  if (!isSupabaseConfigured) return null;
  if (!client) {
    try {
      client = createClient(config.supabase.url, config.supabase.anonKey, {
        accessToken: async () => {
          const u = getFirebase()?.auth.currentUser;
          return u ? u.getIdToken() : null;
        },
        auth: { persistSession: false, autoRefreshToken: false },
      });
    } catch (err) {
      console.warn('[OrbSlingers] Supabase init failed:', err);
      return null;
    }
  }
  return client;
}

/**
 * Owner segment for storage paths = Firebase UID.
 * Matches `auth.jwt()->>'sub'` in the storage RLS policies.
 */
export function getSupabaseUid(): string | null {
  return getFirebase()?.auth.currentUser?.uid ?? null;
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

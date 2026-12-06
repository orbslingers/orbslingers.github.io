-- ============================================================================
-- OrbSlingers — Supabase Storage buckets & RLS policies
-- Firebase THIRD-PARTY AUTH version (bukan signInWithIdToken)
-- ----------------------------------------------------------------------------
-- CARA PAKAI:
--   1. Supabase Dashboard -> Authentication -> Third-Party Auth ->
--      tambahkan integrasi Firebase dengan Project ID: orbslingers-20bf5
--   2. SQL Editor -> New query -> paste seluruh file ini -> Run.
--
-- CATATAN TEKNIS:
--   - Token Firebase diverifikasi Supabase langsung; auth.jwt()->>'sub'
--     berisi Firebase UID user (BUKAN uuid — jangan pakai auth.uid()).
--   - Folder pertama path WAJIB = Firebase UID user.
--   - JWT Firebase tidak punya role 'authenticated', jadi policy memakai
--     'to public' + pemeriksaan sub/email di dalam check-nya.
--   - Cek admin memakai claim 'email' pada token Firebase.
-- ============================================================================

-- ---------- 1. BUCKETS ----------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('mods',        'mods',        true, 52428800, null),  -- 50 MB (free tier max)
  ('screenshots', 'screenshots', true, 10485760, null),  -- 10 MB
  ('music',       'music',       true, 10485760, null)   -- 10 MB audio
on conflict (id) do update set public = excluded.public,
                          file_size_limit = excluded.file_size_limit;

-- ---------- 2. HELPERS ----------
-- Folder pertama path WAJIB = auth.jwt()->>'sub' (Firebase UID).
-- Path contoh: <firebase-uid>/<timestamp>-nama-file.zip
-- Admin dicek via claim email (JWT Firebase Google sign-in selalu punya email).

-- ---------- 3. POLICY: mods bucket ----------
-- Hapus policy lama dulu (nama boleh sama -> drop if exists)
drop policy if exists "mods_insert_assets" on storage.objects;
drop policy if exists "mods_insert_exec_admin" on storage.objects;
drop policy if exists "mods_update_owner" on storage.objects;
drop policy if exists "mods_delete_owner" on storage.objects;

-- Upload file ASSET/ARSIP oleh user login (folder = Firebase UID sendiri).
create policy "mods_insert_assets"
on storage.objects for insert to public
with check (
  bucket_id = 'mods'
  and (storage.foldername(name))[1] = (select auth.jwt()->>'sub')
  and name ~* '\.(zip|rar|7z|png|jpe?g|webp|gif|bmp|tga|ogg|mp3|wav|xml|txt|dat|json|lua|cfg|ini|csv|pak)$'
);

-- Upload EXECUTABLE hanya untuk admin (patcher dsb) — dicek via email claim.
create policy "mods_insert_exec_admin"
on storage.objects for insert to public
with check (
  bucket_id = 'mods'
  and auth.jwt()->>'email' = 'kartunisasional@gmail.com'
  and (storage.foldername(name))[1] = (select auth.jwt()->>'sub')
  and name ~* '\.(exe|dll|msi|scr|com|pif)$'
);

-- Update/hapus: pemilik file (sesuai sub), atau admin.
create policy "mods_update_owner"
on storage.objects for update to public
using (
  bucket_id = 'mods'
  and ((storage.foldername(name))[1] = (select auth.jwt()->>'sub')
       or auth.jwt()->>'email' = 'kartunisasional@gmail.com')
);

create policy "mods_delete_owner"
on storage.objects for delete to public
using (
  bucket_id = 'mods'
  and ((storage.foldername(name))[1] = (select auth.jwt()->>'sub')
       or auth.jwt()->>'email' = 'kartunisasional@gmail.com')
);

-- ---------- 4. POLICY: screenshots bucket (gambar saja) ----------
drop policy if exists "shots_insert" on storage.objects;
drop policy if exists "shots_update_owner" on storage.objects;
drop policy if exists "shots_delete_owner" on storage.objects;

create policy "shots_insert"
on storage.objects for insert to public
with check (
  bucket_id = 'screenshots'
  and (storage.foldername(name))[1] = (select auth.jwt()->>'sub')
  and name ~* '\.(png|jpe?g|webp|gif|bmp)$'
);

create policy "shots_update_owner"
on storage.objects for update to public
using (
  bucket_id = 'screenshots'
  and ((storage.foldername(name))[1] = (select auth.jwt()->>'sub')
       or auth.jwt()->>'email' = 'kartunisasional@gmail.com')
);

create policy "shots_delete_owner"
on storage.objects for delete to public
using (
  bucket_id = 'screenshots'
  and ((storage.foldername(name))[1] = (select auth.jwt()->>'sub')
       or auth.jwt()->>'email' = 'kartunisasional@gmail.com')
);

-- ---------- 5. POLICY: music bucket (audio saja, untuk playlist latar) ----------
drop policy if exists "music_insert" on storage.objects;
drop policy if exists "music_update_owner" on storage.objects;
drop policy if exists "music_delete_owner" on storage.objects;

create policy "music_insert"
on storage.objects for insert to public
with check (
  bucket_id = 'music'
  and auth.jwt()->>'email' = 'kartunisasional@gmail.com'
  and (storage.foldername(name))[1] = (select auth.jwt()->>'sub')
  and name ~* '\.(mp3|ogg|wav|m4a|flac|opus)$'
);

create policy "music_update_owner"
on storage.objects for update to public
using (
  bucket_id = 'music'
  and ((storage.foldername(name))[1] = (select auth.jwt()->>'sub')
       or auth.jwt()->>'email' = 'kartunisasional@gmail.com')
);

create policy "music_delete_owner"
on storage.objects for delete to public
using (
  bucket_id = 'music'
  and ((storage.foldername(name))[1] = (select auth.jwt()->>'sub')
       or auth.jwt()->>'email' = 'kartunisasional@gmail.com')
);

-- Catatan:
-- * Tidak ada policy SELECT — bucket public=true jadi URL /object/public/*
--   bisa diunduh siapa saja (memang ditujukan untuk download mod publik).
-- * Ukuran file juga dibatasi bucket.file_size_limit (50 MB / 10 MB).
-- * service_role key TIDAK dipakai di mana pun — semua akses lewat anon key
--   + Firebase JWT + RLS ini.

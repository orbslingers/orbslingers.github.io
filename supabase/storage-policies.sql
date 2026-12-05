-- ============================================================================
-- OrbSlingers — Supabase Storage buckets & RLS policies
-- ----------------------------------------------------------------------------
-- CARA PAKAI (bahasa sederhana):
--   1. Buat project di https://supabase.com/dashboard (region Singapore).
--   2. Buka project -> SQL Editor -> New query -> paste seluruh file ini -> Run.
--   3. Ganti PASTE_ADMIN_SUPABASE_USER_ID dengan UUID admin (lihat bawah).
--
-- CARA MENGECEK ADMIN USER ID:
--   - Login sekali ke situs dengan akun admin, lalu buka
--     Supabase Dashboard -> Authentication -> Users -> copy "UID" user tsb.
--   - Atau biarkan placeholder — upload file biasa tetap jalan; hanya upload
--     file executable (.exe/dll) yang butuh ID ini.
--
-- PRASYARAT: aktifkan "Firebase" di Authentication -> Sign In / Providers
-- (Third-Party Auth) dengan Firebase project ID: orbslingers-20bf5
-- ============================================================================

-- ---------- 1. BUCKETS (public read; write dikunci policy di bawah) ----------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('mods',        'mods',        true, 52428800, null),  -- 50 MB (free tier max)
  ('screenshots', 'screenshots', true, 10485760, null)   -- 10 MB
on conflict (id) do update set public = excluded.public,
                          file_size_limit = excluded.file_size_limit;

-- ---------- 2. HELPERS ----------
-- Folder pertama path WAJIB = auth.uid() (uuid user Supabase).
-- Path contoh: <uuid-user>/<timestamp>-nama-file.zip

-- ---------- 3. POLICY: mods bucket ----------
-- Upload file ASSET/ARSIP untuk semua user login.
-- Ekstensi script (bat/cmd/ps1/vbs/js/...) tidak cocok pola manapun -> ditolak.
create policy "mods_insert_assets"
on storage.objects for insert to authenticated
with check (
  bucket_id = 'mods'
  and (storage.foldername(name))[1] = auth.uid()::text
  and name ~* '\.(zip|rar|7z|png|jpe?g|webp|gif|bmp|tga|ogg|mp3|wav|xml|txt|dat|json|lua|cfg|ini|csv|pak)$'
);

-- Upload EXECUTABLE hanya untuk user admin (patcher dsb).
create policy "mods_insert_exec_admin"
on storage.objects for insert to authenticated
with check (
  bucket_id = 'mods'
  and auth.uid()::text = 'PASTE_ADMIN_SUPABASE_USER_ID'
  and (storage.foldername(name))[1] = auth.uid()::text
  and name ~* '\.(exe|dll|msi|scr|com|pif)$'
);

-- Update/hapus: pemilik file, atau admin.
create policy "mods_update_owner"
on storage.objects for update to authenticated
using (
  bucket_id = 'mods'
  and ((storage.foldername(name))[1] = auth.uid()::text
       or auth.uid()::text = 'PASTE_ADMIN_SUPABASE_USER_ID')
);

create policy "mods_delete_owner"
on storage.objects for delete to authenticated
using (
  bucket_id = 'mods'
  and ((storage.foldername(name))[1] = auth.uid()::text
       or auth.uid()::text = 'PASTE_ADMIN_SUPABASE_USER_ID')
);

-- ---------- 4. POLICY: screenshots bucket (gambar saja) ----------
create policy "shots_insert"
on storage.objects for insert to authenticated
with check (
  bucket_id = 'screenshots'
  and (storage.foldername(name))[1] = auth.uid()::text
  and name ~* '\.(png|jpe?g|webp|gif|bmp)$'
);

create policy "shots_update_owner"
on storage.objects for update to authenticated
using (
  bucket_id = 'screenshots'
  and ((storage.foldername(name))[1] = auth.uid()::text
       or auth.uid()::text = 'PASTE_ADMIN_SUPABASE_USER_ID')
);

create policy "shots_delete_owner"
on storage.objects for delete to authenticated
using (
  bucket_id = 'screenshots'
  and ((storage.foldername(name))[1] = auth.uid()::text
       or auth.uid()::text = 'PASTE_ADMIN_SUPABASE_USER_ID')
);

-- Catatan:
-- * Tidak ada policy SELECT — bucket public=true jadi URL /object/public/*
--   bisa diunduh siapa saja (memang ditujukan untuk download mod publik).
-- * Ukuran file juga dibatasi bucket.file_size_limit (50 MB / 10 MB).
-- * service_role key TIDAK dipakai di mana pun — semua akses lewat anon key
--   + RLS ini.

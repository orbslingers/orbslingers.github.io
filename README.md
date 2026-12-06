# OrbSlingers™ — Official Website & Workshop

Situs resmi **OrbSlingers™** (developer: Rizky Dwi Ramadhan) sekaligus **Workshop** untuk
merilis dan mengunduh mod Zuma (Zuma Deluxe, Zuma's Revenge), Luxor, dan proyek game
shooter/arcade lain.

- **Live URL:** https://orbslingers.github.io
- **Stack web:** Vite + React + TypeScript → static build → GitHub Pages
- **Backend dinamis:** Firebase (Authentication, Firestore, Cloud Messaging, Storage)
- **Desktop launcher:** `desktop/` — C++ core + Python GUI → single `.exe` (lihat bawah)

---

## 1. Setup Firebase (langkah demi langkah)

### Checklist cepat

- [ ] 1. Buat project di https://console.firebase.google.com (nama: `orbslingers`)
- [ ] 2. Authentication → Sign-in method → enable **Google**
- [ ] 3. Firestore Database → Create database (Production mode)
- [ ] 4. Storage → Get started (Production mode)
- [ ] 5. Project Settings → Your apps → `</>` Web app → copy config
- [ ] 6. Cloud Messaging → Web Push certificates → **Generate key pair** (VAPID)
- [ ] 7. Isi `public/config.js` dengan config + `vapidKey` + `adminEmail`
- [ ] 8. `firebase login` lalu `firebase deploy --only firestore:rules,firestore:indexes,storage`
- [ ] 9. (Opsional, untuk push sungguhan) `cd functions && npm install` → `firebase deploy --only functions`
- [ ] 10. Jadikan `kartunisasional@gmail.com` admin (custom claim — lihat §2)
- [ ] 11. Commit `public/config.js` → GitHub Actions auto-deploy

### 1.1 Buat project

1. Buka https://console.firebase.google.com → **Add project** → nama mis. `orbslingers`.
2. Matikan Google Analytics (opsional, bisa dimatikan untuk privasi).

### 1.2 Aktifkan layanan

| Layanan | Cara aktifkan |
|---|---|
| **Authentication** | Build → Authentication → Sign-in method → **Google** → Enable. Isi support email. |
| **Firestore Database** | Build → Firestore Database → Create database → **Production mode** → pilih region (mis. `asia-southeast2`). |
| **Storage** | Build → Storage → Get started → Production mode → region sama dengan Firestore. |
| **Cloud Messaging** | Project Settings → Cloud Messaging → Web Push certificates → **Generate key pair** (untuk VAPID). |

### 1.3 Daftarkan web app

1. Project Settings → **Your apps** → `</>` (Web).
2. Nickname: `orbslingers-web`. **Jangan** centang Firebase Hosting (kita pakai GitHub Pages).
3. Copy `firebaseConfig` — isinya akan diisi ke `public/config.js`.

### 1.4 Isi `public/config.js`

```js
self.ORBSLINGERS_CONFIG = {
  firebase: {
    apiKey: "…", authDomain: "…", projectId: "…",
    storageBucket: "…", messagingSenderId: "…", appId: "…",
    vapidKey: "…"  // dari Cloud Messaging → Web Push certificates
  },
  adminEmail: "kartunisasional@gmail.com"
};
```

Config client **memang publik** — aman di-commit. Jangan pernah menaruh service-account
key di sini.

### 1.5 Deploy rules & indexes

Butuh Firebase CLI:

```bash
npm i -g firebase-tools
firebase login
firebase use --add          # pilih project orbslingers
firebase deploy --only firestore:rules,firestore:indexes,storage
```

Rules ada di `firestore.rules`, `storage.rules`, `firestore.indexes.json`.

---

## 2. Menjadikan akun Anda admin

Admin didefinisikan oleh **custom claim** `admin: true` (bukan sekadar cek email di klien).
Email fallback `kartunisasional@gmail.com` juga diizinkan di rules, tetapi claim adalah
cara yang benar.

1. Login ke situs dengan akun Google `kartunisasional@gmail.com` sekali.
2. Jalankan (butuh Node + `firebase-admin` atau Firebase CLI):

```bash
# Opsi A — Firebase CLI (butuh service account atau `firebase login` dengan hak IAM)
firebase functions:shell   # atau pakai skrip di bawah
```

Skrip Node minimal (`set-admin.mjs`, jangan di-commit kalau berisi kredensial):

```js
import admin from 'firebase-admin';
import { readFileSync } from 'fs';
const sa = JSON.parse(readFileSync('./service-account.json', 'utf8'));
admin.initializeApp({ credential: admin.credential.cert(sa) });
const uid = 'UID_USER_ANDA'; // dari Firebase Console → Authentication → Users
await admin.auth().setCustomUserClaims(uid, { admin: true });
```

3. **Logout lalu login lagi** (claim baru muncul di token berikutnya).
4. `/admin` sekarang terbuka. Rules menolak tulis `settings/*` untuk non-admin.

---

## 3. Deploy ke GitHub Pages

1. Buat repo **`orbslingers.github.io`** di akun GitHub `orbslingers` (nama harus persis).
2. Push kode ini ke branch `main`.
3. GitHub → Settings → Pages → Source: **GitHub Actions**.
4. Workflow `.github/workflows/deploy.yml` otomatis build & deploy tiap push ke `main`.
5. Hasil: https://orbslingers.github.io

**Custom domain nanti:** beli domain → Settings → Pages → Custom domain → isi domain →
update DNS (CNAME). Tidak perlu ubah kode; `vite.config.ts` sudah pakai `base: '/'`.

---

## 4. Hal yang perlu Anda isi sendiri

| Item | Lokasi |
|---|---|
| Firebase API key & config | `public/config.js` |
| FCM VAPID key | `public/config.js` → `vapidKey` |
| Logo & banner | Admin → Site settings (URL gambar; upload dulu ke `/site/` di Storage) |
| Musik orisinal | Ganti file di `public/assets/music/` + update playlist di Admin → Music |
| Teks Kebijakan Privasi & Syarat | Admin → Legal & Cookies |
| Teks beranda / pengumuman | Admin → Site settings |

Musik placeholder: taruh file bebas royalti di `public/assets/music/` dan update
playlist di Firestore `settings/site.musicPlaylist` (atau default di `src/settings.tsx`).

---

## 6. Desktop Launcher (Fase 2)

Aplikasi Windows **OrbSlingers Workshop Launcher**: C++ core (deteksi folder game,
instal/patch, backup, restore, verifikasi SHA-256) + Python GUI (PySide6, login Google
via loopback OAuth, daftar mod, download, auto-update). Deep link `orbslingers://`.

- Source: `desktop/core` (C++/CMake), `desktop/app` (Python), `desktop/build` (skrip).
- Build: lihat `desktop/README.md` — PyInstaller/Nuitka → single `.exe` + Inno Setup/NSIS.
- Auto-update: cek GitHub Releases `orbslingers/orbslingers-launcher` saat startup.
- CI: `.github/workflows/launcher.yml` membangun installer ke Releases.

---

## 5. Struktur repo

```
├── index.html / vite.config.ts / package.json
├── public/
│   ├── config.js              ← isi kredensial Firebase di sini
│   ├── firebase-messaging-sw.js
│   ├── assets/music/          ← musik latar (ganti dengan komposisimu)
│   └── robots.txt, sitemap.xml
├── src/
│   ├── i18n/locales/*.json    ← 7 bahasa: en id es pt ru zh ja
│   ├── pages/                 ← Home, Workshop, ModDetail, Upload, About,
│   │                            News, Contact, Profile, Legal, Admin
│   ├── components/            ← Header, Footer, UI helpers
│   ├── settings.tsx           ← settings situs (Firestore settings/site)
│   ├── firebase.ts, config.ts
│   └── theme.css              ← tema gelap + CSS vars (warna aksen dari admin)
├── firestore.rules / firestore.indexes.json / supabase/storage-policies.sql
└── .github/workflows/deploy.yml
```

## Keputusan teknis (ringkas)

- **React + TS + Vite** (bukan Vue/plain): modular untuk fitur Firestore yang akan
  berkembang; build output tetap statis murni untuk GitHub Pages.
- **Supabase Storage** untuk file mod & screenshot (bukan Firebase Storage):
  project Firebase tetap di Spark (gratis) — Firebase Storage kini mensyaratkan
  Blaze. Login tetap Firebase; Supabase pakai **Third-Party Auth (Firebase)**
  sehingga RLS bucket bisa memeriksa `auth.uid()`. Setup & SQL policies ada di
  `supabase/storage-policies.sql`. Hanya anon key + project URL yang publik.
- **Firestore `settings/site`** sebagai sumber kebenaran konfigurasi situs —
  semua yang bisa diubah admin tersimpan di satu dokumen, dibaca publik.
- **Admin = custom claim**, bukan email hardcode di klien; email admin tetap ada
  sebagai fallback di rules selama claim belum dipasang.
- **i18n custom** (bukan library): cukup untuk 7 bahasa, JSON per bahasa, mudah
  tambah bahasa baru via `src/i18n/locales/` + satu baris di `LANGUAGES`.
- **SPA fallback**: semua route client-side; `firebase.json` rewrite `** → /index.html`
  disiapkan jika suatu saat migrasi hosting ke Firebase.

## 7. Mod besar via tautan eksternal (admin)

Unggahan langsung dibatasi **50 MB per file** (paket gratis Supabase Storage).
Untuk mod yang lebih besar, gunakan mode tautan eksternal — hanya untuk admin.

### Langkah

1. **Host file di GitHub Releases** (gratis, andal):
   - Buat repo privat/publik khusus distribusi mod (atau pakai repo situs).
   - Buat *Release* → seret file `.zip` mod → terbitkan.
   - Salin **URL unduhan langsung** asset (biasanya
     `https://github.com/<user>/<repo>/releases/download/vX/nama-file.zip`).
     Jangan pakai URL halaman release — harus URL file langsung.
2. **Hitung SHA-256** di PowerShell:
   ```powershell
   Get-FileHash .\mod.zip -Algorithm SHA256
   ```
   Salin hash 64 karakter hex-nya.
3. **Ukuran file dalam byte**:
   ```powershell
   (Get-Item .\mod.zip).Length
   ```
4. **Daftarkan di Admin**: buka `/admin` → tab **Mod** → klik
   **"Tambah mod via tautan eksternal"**, isi judul/game/versi/deskripsi,
   URL unduhan, nama file, ukuran byte, dan SHA-256 → **Terbitkan mod**.
   Mod langsung berstatus `approved`.

### Aturan keamanan (sudah ditegakkan)

- URL hanya boleh `https` di host `github.com`, `*.github.com`,
  `*.githubusercontent.com`, atau proyek Supabase sendiri —
  divalidasi di form admin, `firestore.rules`, **dan** launcher
  (`desktop/app/api.py`).
- Launcher **wajib** memverifikasi SHA-256 sebelum mengekstrak;
  hash tidak cocok = instalasi dibatalkan.
- Ekstensi berbahaya (`.bat`, `.ps1`, dll.) tetap ditolak; `.exe`
  hanya untuk mod bertanda `containsExecutables`.
- Pengguna biasa tetap hanya bisa unggah langsung ≤ 50 MB.

## 8. Runbook operasional (soft launch)

### Mode maintenance

1. Buka `/admin` → tab **Pengaturan** (Site settings).
2. Centang **Maintenance mode**, isi teks pengumuman bila perlu, **Save**.
3. Mode maintenance **tidak mengunci akun admin** — Anda tetap bisa masuk `/admin`.
4. Untuk mematikan: hapus centang → Save. Perubahan langsung berlaku untuk semua pengunjung (cache halaman statis GitHub Pages bisa menunda beberapa menit).

### Rollback deploy

- **Cara cepat (revert):** `git revert <commit-buruk>` → `git push`. Workflow `Deploy to GitHub Pages` otomatis build & deploy ulang dari `main`.
- **Deploy manual:** GitHub → Actions → **Hotfix deploy** → *Run workflow* → branch `main`. Ini mem-build dan men-deploy ulang kondisi `main` saat ini tanpa perlu commit baru.
- **Deploy versi lama spesifik:** checkout commit target → build lokal `npm ci && npm run build` → atau push commit revert. GitHub Pages tidak menyimpan riwayat artifact lama yang bisa di-restore langsung; revert adalah cara resmi.

### Menghapus konten bermasalah

- **Mod:** `/admin` → tab **Moderasi** → set status `rejected` atau `taken_down`. File di Supabase Storage bisa dihapus manual via dashboard Supabase → Storage → `mods/`.
- **Komentar / pesan kontak uji:** tab terkait di Admin → hapus (atau **Clean test data** di Dashboard untuk reset massal data uji).
- **Artikel News:** tab **Konten** → ubah status jadi `draft` atau hapus.
- **Game:** tab **Games** → ubah status; slot coming-soon bisa dikosongkan fieldnya.

### Memblokir pengguna

- Buka `/admin` → tab **Pengguna** (daftar pengguna). Cabut hak admin bila akun dikompromikan; untuk blokir penuh sementara, nonaktifkan custom claim `admin` dan hapus konten mereka via Moderation. (Blokir email-level Firebase Auth dilakukan di Firebase Console → Authentication → user → Disable.)

### Masalah umum

- **Login Google gagal:** cek `public/config.js` terisi benar; Firebase Console → Authentication → pastikan Google provider aktif dan domain `orbslingers.github.io` ada di authorized domains. Error client tercatat di Firestore `errors` — lihat tab **Errors** di Admin.
- **Upload mod gagal:** file >50 MB harus lewat tautan eksternal (README §7); pastikan bucket Supabase tidak paused (Supabase Dashboard → Project paused?); cek pesan error spesifik di tab **Errors**.
- **Supabase dijeda (free tier):** dashboard → Restore project. Sementara itu unduhan mod langsung tidak bisa diverifikasi — tampilkan pengumuman maintenance.
- **Kuota Firebase:** pantau Firebase Console → Usage; koleksi `errors` sudah di-rate-limit client-side.
- **Halaman blank/error:** cek `/status` dan tab **Errors** di Admin; kirim laporan via `/contact`.

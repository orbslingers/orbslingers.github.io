# OrbSlingers Workshop Launcher (desktop)

Aplikasi desktop Windows untuk memasang mod workshop ke folder game
(Zuma Deluxe, Zuma's Revenge, Luxor, dll).

- **`core/`** — C++17 core (`orbslingers_core.dll`): deteksi folder game,
  backup otomatis, install, uninstall, restore, verifikasi SHA-256.
  Dipanggil dari Python via **ctypes** (C API, tanpa pybind11).
- **`app/`** — Python + **PySide6** GUI: daftar mod dari workshop (Firestore
  REST), unduh, verifikasi hash, pasang, copot, pulihkan, pengaturan.
- Launcher **hanya menulis** ke folder game yang dipilih user, plus folder
  metadata `.orbslingers/` di dalamnya. File mod **wajib** lolos verifikasi
  SHA-256 (hash dari Firestore) sebelum dipasang — jika tidak cocok, pemasangan
  dibatalkan.

## Software yang perlu diinstall (Windows)

| Kebutuhan | Untuk | Cara install |
|---|---|---|
| **Python 3.10+** | Menjalankan launcher dari source | python.org (centang "Add to PATH") |
| **CMake 3.20+** | Build core C++ | `winget install Kitware.CMake` atau cmake.org |
| **Compiler C++** | Build `orbslingers_core.dll` | **Opsi A:** Visual Studio Build Tools (`winget install Microsoft.VisualStudio.2022.BuildTools` + workload "Desktop development with C++") — paling disarankan. **Opsi B:** MinGW-w64 (winlibs) — gratis, tapi harus diinstall di path **tanpa spasi** (mis. `C:\mingw64`), karena linker-nya gagal jika path install mengandung spasi. |
| **Ninja** (opsional) | Generator lebih cepat | `winget install Ninja-build.Ninja` |
| PySide6 + requests | GUI | `pip install -r desktop/app/requirements.txt` |

> Catatan: Python fallback tersedia — GUI tetap bisa jalan **tanpa** DLL
> (operasi file dikerjakan Python dengan format manifest yang sama), tapi
> tetap wajib verifikasi SHA-256. DLL hanya mempercepat operasi file berat.

## Build core C++ (dari source)

```powershell
cd desktop\core
cmake -B build -G "Visual Studio 17 2022" -A x64   # MSVC
# atau: cmake -B build -G Ninja                   # MinGW (path tanpa spasi!)
cmake --build build --config Release
ctest --test-dir build --output-on-failure        # unit test
```

Hasil: `desktop/core/build/Release/orbslingers_core.dll` (MSVC)
atau `desktop/core/build/bin/orbslingers_core.dll` (Ninja/MinGW).

### Unit test

`desktop/core/tests/test_core.cpp` — uji SHA-256 (vektor "abc"),
install+backup, restore, uninstall, write-access. Build & run via `ctest`
(CMake) atau kompilasi manual:

```powershell
g++ -std=c++17 -O2 -Iinclude -shared -o build/bin/orbslingers_core.dll src/core.cpp -lbcrypt
g++ -std=c++17 -O2 -Iinclude tests/test_core.cpp -Lbuild/bin -lorbslingers_core -o build/bin/core_tests.exe
.\build\bin\core_tests.exe
```

## Menjalankan launcher dari source

```powershell
cd desktop\app
python -m pip install -r requirements.txt
copy ..\core\build\bin\orbslingers_core.dll .   # opsional, untuk core native
python main.py
```

### Config

Edit `desktop/app/config.json`:

```json
{
  "apiKey": "<Firebase Web API Key — sama dengan public/config.js website>",
  "projectId": "<project-id>",
  "gameDir": "",
  "language": "id",
  "googleClientId": "<OAuth client ID — lihat bawah>",
  "googleClientSecret": "",
  "repo": "orbslingers/orbslingers.github.io",
  "supabaseUrl": "https://<project-ref>.supabase.co"
}
```

- `apiKey` + `projectId`: dari `public/config.js` website (client config, publik).
- `gameDir`: pilih via tombol **Pilih Folder…** atau deteksi otomatis (🔍).
- `language`: `id` atau `en`.
- `repo`: repo GitHub tempat Releases disimpan (default repo website ini).
- `supabaseUrl`: URL project Supabase (file mod disimpan di Supabase Storage;
  launcher menolak unduhan dari domain lain).

## Login Google (loopback OAuth)

Login dilakukan lewat browser sistem — **bukan** Firebase Auth, jadi tidak
perlu ubah rules. Dipakai untuk identitas pengguna di launcher.

**Setup satu kali (Google Cloud Console):**

1. https://console.cloud.google.com → pilih/buat project (boleh project
   Firebase yang sama).
2. **APIs & Services → OAuth consent screen** → External → isi nama app
   "OrbSlingers Workshop Launcher" + email support → Save.
   - Selama app masih "Testing", tambahkan email Google Anda ke
     **Test users** agar bisa login.
3. **Credentials → Create Credentials → OAuth client ID** →
   Application type: **Desktop app**.
4. Di client yang dibuat, buka **Authorized redirect URIs** → tambahkan:
   `http://127.0.0.1:8973/`
5. Copy **Client ID** (dan Client Secret jika ada) → isi
   `googleClientId` / `googleClientSecret` di `config.json`.

Alurnya: launcher membuka browser → user setuju → Google redirect ke
`http://127.0.0.1:8973/?code=...` → server lokal menukar code jadi token →
profil (nama/email) disimpan di `config.json` bagian `google`.

## Deep link `orbslingers://`

Tombol **Install** di https://orbslingers.github.io membuka launcher lewat
`orbslingers://install?mod=<ID>` — launcher mengambil data mod dari
Firestore, menampilkan konfirmasi, lalu memasang (SHA-256 tetap diverifikasi).

Registrasi protocol handler Windows (HKCU, tanpa admin):

```powershell
python main.py --register-protocol          # dari source
# atau pada .exe ter-install, installer Inno sudah mendaftarkannya otomatis.
```

## Auto-update

Saat launcher dibuka, ia mengecek
`https://api.github.com/repos/<repo>/releases/latest` (repo dari
`config.json`). Jika ada tag lebih baru dari `VERSION` di `updater.py`,
muncul dialog yang menanyakan — **tidak pernah mengunduh/instal diam-diam**;
jika setuju, browser dibuka ke halaman release.

## Build .exe + installer (checkpoint 6B)

```powershell
# 1. Build core (lihat atas), lalu copy DLL ke app/
copy ..\core\build\Release\orbslingers_core.dll .

# 2. PyInstaller (onefile, tanpa console)
pip install pyinstaller
pyinstaller orbslingers.spec --distpath dist --workpath build --noconfirm
# → dist\OrbSlingersLauncher.exe

# 3. Installer Inno Setup (opsional)
#    install Inno Setup 6, lalu:
iscc installer\installer.iss
# → dist\OrbSlingersLauncher-Setup-0.1.0.exe
```

## Merilis versi pertama (GitHub Releases)

1. **Bump versi**: edit `VERSION` di `desktop/app/updater.py` dan
   `AppVersion` di `desktop/installer/installer.iss` → mis. `0.2.0`.
2. Commit + push, lalu buat tag:
   ```powershell
   git tag v0.2.0
   git push origin v0.2.0
   ```
3. Workflow `.github/workflows/launcher.yml` otomatis jalan di runner
   `windows-latest` (MSVC): build core → PyInstaller → Inno Setup →
   upload `OrbSlingersLauncher-Setup-x.y.z.exe` +
   `OrbSlingersLauncher-portable.zip` ke **GitHub Releases**.
4. Pengguna dengan versi lama akan ditawari update saat membuka launcher.

### Peringatan SmartScreen / antivirus

`.exe` hasil PyInstaller **belum ditandatangani** (code signing butuh
sertifikat berbayar). Windows SmartScreen akan menampilkan "Windows
protected your PC" → klik **More info → Run anyway**. Beberapa antivirus
dapat false-positive pada exe PyInstaller — umum terjadi; file portable
`.zip` bisa jadi alternatif. Untuk produksi jangka panjang, pertimbangkan
sertifikat code signing (OV/EV) dan/atau submit false-positive ke vendor
antivirus.

## Batasan saat ini

- Auto-extract hanya untuk arsip **.zip**. Mod `.rar`/`.7z` perlu diekstrak
  manual dulu (atau dipaketkan ulang sebagai .zip oleh pembuat mod).
- Login Google memakai OAuth Client ID **Desktop app** sendiri (bukan
  kredensial Firebase); token disimpan lokal di `config.json`.

## Alur install mod

1. Tab **Workshop** → Refresh → pilih mod → **Pasang**.
2. Launcher mengunduh file ke folder temp.
3. **SHA-256 diverifikasi** terhadap hash dari Firestore. Tidak cocok → batal.
4. File di-extract (perlindungan zip-slip), lalu core menyalin ke folder game
   sambil membackup file yang tertimpa ke `.orbslingers/backup/<mod_id>/`.
5. Tab **Terpasang** → **Copot** menghapus file mod & mengembalikan backup;
   **Pulihkan** mengembalikan backup tanpa menghapus file mod.

## Batasan saat ini

- Auto-extract hanya untuk arsip **.zip**. Mod `.rar`/`.7z` perlu diekstrak
  manual dulu (atau dipaketkan ulang sebagai .zip oleh pembuat mod).
- **Tipe file dibatasi**: hanya arsip & aset game (.zip/.rar/.7z, gambar,
  .ogg/.mp3/.wav, .xml/.txt/.dat/.json/.lua/.cfg/.ini/.csv/.pak). File
  executable (.exe/.dll/.msi/dll) hanya untuk mod ber-flag
  `containsExecutables` (upload admin, dengan checkbox konfirmasi) — launcher
  menampilkan peringatan sebelum memasang. File script (.bat/.ps1/.vbs/.js/
  dll.) **ditolak untuk semua orang**, termasuk di dalam arsip mod.
- Login Google memakai OAuth Client ID **Desktop app** sendiri (bukan
  kredensial Firebase); token disimpan lokal di `config.json`.
- Versi saat ini: lihat `VERSION` di `desktop/app/updater.py`.

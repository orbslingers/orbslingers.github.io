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
  "language": "id"
}
```

- `apiKey` + `projectId`: dari `public/config.js` website (client config, publik).
- `gameDir`: pilih via tombol **Pilih Folder…** atau deteksi otomatis (🔍).
- `language`: `id` atau `en`.

## Alur install mod

1. Tab **Workshop** → Refresh → pilih mod → **Pasang**.
2. Launcher mengunduh file ke folder temp.
3. **SHA-256 diverifikasi** terhadap hash dari Firestore. Tidak cocok → batal.
4. File di-extract (perlindungan zip-slip), lalu core menyalin ke folder game
   sambil membackup file yang tertimpa ke `.orbslingers/backup/<mod_id>/`.
5. Tab **Terpasang** → **Copot** menghapus file mod & mengembalikan backup;
   **Pulihkan** mengembalikan backup tanpa menghapus file mod.

## Batasan saat ini (checkpoint 6A)

- Auto-extract hanya untuk arsip **.zip**. Mod `.rar`/`.7z` perlu diekstrak
  manual dulu (atau dipaketkan ulang sebagai .zip oleh pembuat mod).
- Login Google & deep link `orbslingers://` → dikerjakan di checkpoint 6B.
- Auto-update via GitHub Releases → checkpoint 6B.

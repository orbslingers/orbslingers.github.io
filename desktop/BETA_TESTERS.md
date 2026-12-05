# Panduan Tester Beta — OrbSlingers Launcher v0.9.0

Terima kasih sudah menjadi tester beta! Dokumen ini menjelaskan cara memasang
launcher, cara backup manual, apa yang perlu dites, dan cara melapor bug.

> **Ini versi beta tertutup.** Mungkin ada bug. Jangan memasang mod penting
> tanpa backup manual folder game Anda.

## 1. Cara memasang

### Opsi A — Installer (disarankan)

1. Buka halaman **Releases** repo ini di GitHub:
   `https://github.com/orbslingers/orbslingers.github.io/releases`
2. Unduh **`OrbSlingersLauncher-Setup-0.9.0.exe`** (versi terbaru bertanda *Pre-release*).
3. Opsional: verifikasi hash — jalankan di PowerShell folder unduhan:
   ```powershell
   Get-FileHash .\OrbSlingersLauncher-Setup-0.9.0.exe -Algorithm SHA256
   ```
   Bandingkan dengan isi `SHA256SUMS.txt` di rilis yang sama.
4. Jalankan installer → selesai → launcher ada di Start Menu / desktop.

### Opsi B — Portable

1. Unduh **`OrbSlingersLauncher-portable.zip`**, ekstrak ke folder mana pun.
2. Jalankan `OrbSlingersLauncher.exe` di dalamnya. Tidak perlu install,
   tidak menulis ke registry — cocok untuk tes cepat.

## 2. Backup manual folder game (WAJIB disarankan)

Launcher memang membuat backup otomatis di `.orbslingers/backup/` di dalam
folder game, **tetapi** untuk beta sebaiknya Anda juga backup manual:

1. Tutup Zuma Deluxe.
2. Copy seluruh folder game (mis. `C:\Program Files (x86)\Zuma Deluxe`)
   ke lokasi lain, mis. `Desktop\ZumaDeluxe-backup`.
3. Jika ada masalah, hapus folder game hasil mod dan kembalikan dari backup
   manual Anda.

## 3. Yang harus dites

- [ ] **Login Google** — tombol login di tab Pengaturan → browser terbuka →
      consent → kembali ke launcher dengan status login.
- [ ] **Pilih folder game** — Pengaturan → pilih/deteksi folder Zuma Deluxe.
- [ ] **Jelajahi Workshop** — daftar mod approved muncul.
- [ ] **Install mod** — pilih mod → Install → muncul dialog peringatan jika
      mod mengandung file executable → proses download → verifikasi SHA-256
      → file masuk ke folder game.
- [ ] **Restore** — tab Terpasang → Restore → file kembali seperti semula.
- [ ] **Uninstall** — tab Terpasang → Uninstall → file mod dihapus.
- [ ] **Hash palsu** — jika memungkinkan, ubah `sha256` mod di Firestore
      (atau tunggu mod uji) → install harus **gagal** dengan pesan hash.
- [ ] **Deep link** — dari halaman mod di website klik tombol Install
      (`orbslingers://install?mod=...`) → launcher terbuka → konfirmasi →
      install.
- [ ] **Update prompt** — saat versi baru dirilis, launcher menawarkan
      update (tidak memasang diam-diam).

## 4. Cara melapor bug

Laporkan dengan format berikut — sertakan screenshot jika bisa:

```
[Bug] <judul singkat>
Versi launcher: 0.9.0
Langkah reproduksi: 1... 2... 3...
Hasil yang diharapkan: ...
Hasil aktual: ...
Screenshot/log: ...
```

Kirim ke: **[isi: email kartunisasional@gmail.com atau channel Discord #bug-reports]**

## Catatan rilis v0.9.0 (ringkas)

**Baru:** login Google (loopback OAuth), deep link `orbslingers://install`,
cek update via GitHub Releases, installer Inno + portable zip, build CI
otomatis per tag, dialog peringatan untuk mod ber-eksekutable, penolakan
mod takedown.

**Perlu dites:** semua poin di bagian 3 — terutama install/restore/uninstall
di folder game tiruan atau game asli dengan backup.

**Batasan diketahui:**
- Hanya arsip `.zip` yang diekstrak otomatis (`.rar`/`.7z` ekstrak manual).
- Mod bereksekusi hanya untuk upload admin + peringatan ganda.
- SmartScreen akan memperingatkan (app belum ditandatangani) → More info →
  Run anyway.
- Auto-update hanya *menawarkan* — tidak memasang diam-diam.

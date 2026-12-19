# ENVIRONMENT.md — Lingkungan Menjalankan Server

Ditujukan untuk tim pengembang, bukan untuk pemilik lapak. Diperbarui setiap fase; versi final di Fase 6 dan Fase T.

## 1. Hasil Fase 0 (laptop pengembangan, 17 Desember 2026)

| Hal | Nilai |
|---|---|
| Sistem | Linux x64 (Ubuntu 24.04) |
| Node.js | v24.18.0 (npm 11.16.0) |
| SQLite (bawaan `better-sqlite3` 13.2.0) | 3.54.1 |
| Paket utama | `express` 5.3, `knex` 3.3, `better-sqlite3` 13.2, `bcryptjs` 3.0 |
| Alat pengembangan | `typescript` 5.9 (sengaja bukan 7.x, lihat bagian 5), `tsx` 4.23 |

Hasil `npm run spike`:

```
Node v24.18.0 · linux/x64 · SQLite 3.54.1
LULUS  Buka database + mode WAL — SQLite 3.54.1
LULUS  Tulis dan baca
LULUS  CHECK menolak data tidak valid
LULUS  VACUUM INTO (salinan backup saat WAL)
LULUS  bcryptjs: buat dan periksa hash — 157 ms per hash (cost 10)
```

Server dari hasil build (`npm run build && npm start`) mendengarkan di `0.0.0.0:3000`. `GET http://192.168.1.87:3000/api/health` dari laptop itu sendiri menjawab:

```json
{"status":"ok","server_time":"2026-12-17T14:20:11.350Z","today":"2026-12-17"}
```

Pergantian tanggal WIB sudah dicek: 16:59:59Z → `2026-12-17`, 17:00:00Z → `2026-12-18`.

**Diuji tim (17 Desember 2026):** `/api/health` berhasil dibuka dari HP di Wi-Fi yang sama. Fase 0 lolos.

## 2. Menjalankan di laptop

Butuh Node.js 22 atau lebih baru.

```bash
npm install                # sekali, dari folder akar repo
npm run spike              # uji lingkungan (database sementara, tidak menyentuh data aplikasi)
npm run migrate            # buat/perbarui struktur database (DB_FILE, bawaan server/data/kasir.sqlite)
npm run seed               # isi 3 kategori + 14 menu; aman dijalankan ulang
npm run create-user        # buat satu-satunya akun (tanya nama pengguna, nama tampilan, kata sandi)
npm test                   # uji otomatis
npm run dev                # server API mode pengembangan (muat ulang otomatis), port 3000
npm run dev:web            # tampilan mode pengembangan (Vite), buka http://<IP-laptop>:5173
npm run build && npm start # build tampilan + server, lalu buka http://<IP-laptop>:3000
npm run restore -- <berkas> # pulihkan database dari berkas backup (server harus mati; lihat bagian 3)
```

Server menjalankan migrasi sendiri setiap kali dinyalakan, jadi `npm run migrate` hanya perlu bila ingin menyiapkan database tanpa menyalakan server. Akun tetap harus dibuat dengan `npm run create-user` sebelum bisa login. Bila muncul "port 3000 sudah dipakai", hentikan server lama dulu (Ctrl+C di terminalnya).

Konfigurasi: salin `server/.env.example` menjadi `server/.env`. Saat ini `PORT` (bawaan 3000), `DB_FILE` (bawaan `data/kasir.sqlite`, relatif terhadap `server/`), `BACKUP_DIR` (bawaan `backups`, relatif terhadap `server/`; tempat berkas backup sementara dan database lama yang disingkirkan saat restore), `APP_NAME` (nama lapak di layar login, bawaan "Kasir Lapak"), dan `SUPPORT_CONTACT` (kontak tim di layar login; kosong = disembunyikan).

### Catatan npm 11: skrip instalasi diblokir

npm 11 tidak menjalankan skrip instalasi paket kecuali paket itu disetujui. Persetujuan untuk `better-sqlite3` dan `esbuild` (dipakai `tsx`) sudah tercatat di `allowScripts` pada `package.json` akar, jadi `npm install` biasa sudah cukup. Bila versi salah satu paket itu naik, npm akan memperingatkan lagi. Setujui ulang dengan:

```bash
npm approve-scripts better-sqlite3 esbuild
```

## 3. Memulihkan data dari backup

Backup dibuat dari tombol **SIMPAN CADANGAN DATA** di dashboard (atau pita pengingat). Berkas `kasir-backup-YYYYMMDD-HHmm.sqlite` tersimpan di folder unduhan perangkat yang menekan tombol. Tabel sesi di dalamnya sudah dikosongkan, jadi berkas aman dikirim ke WhatsApp/Google Drive.

Pemulihan hanya lewat terminal (API.md 7):

1. **Matikan server** (Ctrl+C di terminalnya). Skrip menolak berjalan bila server masih menyala.
2. Salin berkas backup ke tablet/laptop server bila belum ada di sana.
3. Dari folder akar repo: `npm run restore -- ~/Download/kasir-backup-20261217-2015.sqlite`
4. Skrip memeriksa berkas (harus database kasir yang utuh), menampilkan jumlah pesanan dan tanggal terakhir di dalamnya, lalu meminta Anda mengetik `YA`. Jawaban lain membatalkan tanpa mengubah apa pun.
5. Database lama beserta berkas `-wal`/`-shm`-nya **tidak dihapus**, tetapi dipindah ke `BACKUP_DIR/sebelum-restore-<tanggal-jam>/`. Bila ternyata salah berkas, matikan server dan pulihkan lagi dari berkas `kasir.sqlite` di folder itu.
6. Nyalakan server lagi (`npm start`). Semua perangkat perlu login ulang; ini disengaja.

Bila backup berasal dari versi aplikasi yang lebih lama, strukturnya diperbarui otomatis saat restore.

## 4. Membuka dari HP (langkah uji untuk tim)

1. Laptop dan HP tersambung ke Wi-Fi yang sama.
2. Cari IP laptop: `ip -4 addr` (Linux), cari alamat `192.168.x.x` pada kartu Wi-Fi/Ethernet. Di laptop pengembangan saat ini: `192.168.1.87`.
3. Jalankan server (`npm start` atau `npm run dev`).
4. Di HP, buka `http://<IP-laptop>:3000/api/health`. Berhasil bila muncul `{"status":"ok", ...}`.
5. Bila HP tidak bisa membuka (laman tidak termuat), kemungkinan besar firewall laptop memblokir. Di laptop pengembangan, `ufw` aktif. Buka port 3000 hanya untuk jaringan lokal:

   ```bash
   sudo ufw status                                       # lihat aturan saat ini
   sudo ufw allow from 192.168.1.0/24 to any port 3000 proto tcp
   ```

   Sesuaikan `192.168.1.0/24` dengan jaringan Wi-Fi Anda. Windows: izinkan Node.js untuk "Private networks" saat muncul dialog Windows Defender Firewall.
6. Bila tetap gagal, periksa apakah router mengaktifkan "AP isolation" / "client isolation" (perangkat satu Wi-Fi tidak boleh saling akses). Matikan, atau pakai hotspot HP.

## 5. Catatan untuk Fase T (pindah ke tablet Android)

Dikumpulkan selama Fase 0; diuji saat tablet tersedia.

- **Driver SQLite.** `better-sqlite3` 13 membawa biner siap pakai untuk Linux glibc/musl, macOS, dan Windows, tetapi **tidak untuk Android**. Biner `linux-arm64` tidak akan termuat di Termux (Android memakai libc Bionic). Di Termux, paket ini harus dikompilasi dari kode sumber: `pkg install python make clang` lalu `npm install`. Bila node-gyp mengeluh soal `android_ndk_path`, isi variabel `GYP_DEFINES="android_ndk_path=''"` sebelum `npm install`. Bila tetap gagal, coba `sqlite3`; bila keduanya gagal, berhenti dan diskusikan dengan tim (README bagian 4).
- **TypeScript.** Dipakai `typescript` 5.9 (JavaScript murni). TypeScript 7 memakai biner native yang belum tentu tersedia untuk Android. Kalaupun build tetap dilakukan di laptop, tablet hanya butuh `dist/` dan dependensi produksi.
- **`tsx`/`esbuild`** hanya alat pengembangan; tidak dibutuhkan di tablet bila server dijalankan dari `dist/` (`npm start`).
- **Langkah uji di tablet:** jalankan `npm run spike` di Termux; semua baris harus `LULUS`. Lalu ikuti butir Fase T di README bagian 4.

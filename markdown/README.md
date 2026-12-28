# Sistem Kasir & Dashboard UMKM Nasi Ayam — Spesifikasi Tahap 1

> Dokumen induk. Baca file ini PERTAMA, lalu baca file lain sesuai urutan fase di bagian 7.
> Ditujukan untuk dijalankan oleh LLM / agen coding (Claude, dll.) maupun developer manusia.

## 1. Konteks

Proyek capstone untuk membantu satu UMKM makanan di sekitar kampus. Lapak menjual nasi dengan ayam atau telur, ditambah lauk tambahan. Pengelolanya adalah **sepasang suami istri berusia sekitar 40–50 tahun** yang sekaligus pemilik dan penjaga lapak. Mereka hanya terbiasa memakai smartphone untuk keperluan sehari-hari.

Proses bisnis di lapangan (inilah yang harus ditiru sistem):

1. Konsumen datang dan memesan. Penjaga memasukkan pesanan ke sistem. Pesanan masuk **antrean**.
2. Penjaga memasak. Status awal pesanan: **Sedang dimasak**.
3. Pesanan matang dan belum diambil: penjaga mengubah status menjadi **Siap diambil**.
4. Konsumen datang mengambil. Penjaga memeriksa pembayaran (**Tunai (Cash)** atau **QRIS**), lalu mengubah status menjadi **Selesai** sambil **memilih metode pembayaran**. Pembayaran dicatat di langkah ini, bukan saat pesanan dibuat.
5. Pesanan yang lupa diambil atau batal dibatalkan oleh penjaga dengan memilih alasan.

Fakta penting dari lapangan:

- **Tidak ada pencatatan nama konsumen** dan **tidak ada struk**. Konsumen tidak tahu nomor antrean. Pesanan dikenali dari isinya, catatan, dan urutan waktu.
- **Semua pesanan dibungkus.** Tidak ada makan di tempat.
- **Pemilik dan penjaga adalah orang yang sama.** Hanya ada satu peran pengguna.
- Satu transaksi umumnya berisi 1–3 jenis item (dari data dummy).
- **Tutup buku pukul 24.00 WIB.** Lapak buka paling lambat sampai pukul 24.00. Pada jam itu pemilik melakukan tutup buku secara manual (di luar aplikasi), dan itu menjadi batas akhir pencatatan hari tersebut. Di aplikasi, artinya: pesanan hanya bisa diubah pada tanggal WIB yang sama dengan tanggal pesanan dibuat, dan pesanan dari hari sebelumnya **tidak ditampilkan** lagi di antrean kasir. Aturan lengkap: `SCHEMA.md` bagian 3.

## 2. Ruang Lingkup Tahap 1

**Masuk (wajib):**

| Halaman | File spesifikasi |
|---|---|
| Login | `UI-LOGIN.md` |
| Kasir (buat pesanan, antrean, ubah status, bayar, riwayat hari ini) | `UI-KASIR.md` |
| Dashboard (omzet, transaksi, keuntungan, menu terlaris, pesanan tidak diambil) | `UI-DASHBOARD.md` |
| Backup data (satu tombol) | `API.md` bagian Backup; tombolnya ada di `UI-DASHBOARD.md` |

**Tidak masuk Tahap 1 (jangan dikerjakan, cukup beri titik perluasan di kode bila murah):**

- Cetak struk / struk digital
- Nama pelanggan
- Pengelolaan menu lewat UI (ubah harga, tambah menu). Perubahan menu di Tahap 1 dilakukan lewat skrip/SQL.
- Pengelolaan stok bahan
- Banyak pengguna, banyak peran, banyak lapak
- Integrasi payment gateway, notifikasi WhatsApp
- Deploy ke internet / cloud
- Seed data dari CSV (database dimulai **kosong**, hanya berisi menu dan satu akun awal)

## 3. Keputusan Teknis (sudah final)

| Aspek | Keputusan |
|---|---|
| Frontend | React + Vite + TypeScript, React Router |
| Backend | Node.js (LTS) + Express + TypeScript |
| Database | **SQLite** (file tunggal) lewat query builder **Knex.js**. Lihat bagian 4. |
| Auth | Satu akun, kata sandi (minimal 8 karakter) di-hash dengan bcrypt memakai paket `bcryptjs` (JS murni, tanpa modul native), sesi disimpan di tabel `sessions` dan dikirim lewat cookie `httpOnly`, berlaku 30 hari. Detail: `API.md` bagian 1 |
| Sinkronisasi antar perangkat | Polling berkala (setiap 5 detik) pada halaman antrean. Tanpa WebSocket. |
| Penyajian | Express melayani API **dan** file hasil build React dari satu proses, satu port (3000) |
| Zona waktu | Disimpan UTC, ditampilkan dan dikelompokkan dalam **Asia/Jakarta (WIB, UTC+7)** |
| Bahasa UI | Bahasa Indonesia sehari-hari |
| Mata uang | Rupiah, bilangan bulat, tampil `Rp15.000` |

Alasan database: tablet **Android** akan menjadi server. Menjalankan MySQL di Android (lewat Termux) rumit dan rapuh. SQLite hanya satu file, tanpa proses server tambahan, dan mudah di-backup. Pilihan awal pengguna sebenarnya MySQL; keputusan ini diubah karena platform tablet sudah dipastikan Android.

## 4. Lingkungan Eksekusi: Tablet Android sebagai Server

- Server berjalan di tablet Android bekas, kemungkinan lewat **Termux** (Node.js terpasang di dalamnya).
- Tablet dipakai penjaga untuk mencatat pesanan **dan** menjalankan server secara bersamaan.
- Smartphone pemilik membuka alamat yang sama lewat Wi-Fi/hotspot yang sama (contoh `http://192.168.1.20:3000`). Tidak butuh internet setelah semua terpasang.
- Aplikasi harus berjalan **tanpa koneksi internet**: tidak boleh memuat font, ikon, skrip, atau gambar dari CDN. Semua aset ikut di dalam build.
- Server wajib mendengarkan di `0.0.0.0`, bukan hanya `localhost`.
- Server harus ringan (tablet bekas, RAM kecil). Hindari dependensi besar tanpa alasan.

**Lingkungan pengembangan (keputusan tim):** tim belum memegang tablet. Selama pengembangan, server berjalan di **laptop pribadi** anggota tim, dan HP membuka alamat IP laptop lewat Wi-Fi yang sama. Pemindahan ke tablet dikerjakan di **Fase T** (bagian 7), setelah aplikasi selesai.

Akibatnya:

- Pilih dependensi yang juga bisa berjalan di Android/Termux kelak. Hindari modul native bila ada pengganti JS murni yang setara (contoh: `bcryptjs`, bukan `bcrypt`). Pengecualian: driver SQLite.
- Seluruh kode akses data harus melewati **satu lapisan repository** sehingga driver bisa diganti tanpa menyentuh logika bisnis.

**Fase 0 (spike di laptop):**

1. Pasang Node.js LTS dan jalankan server Express minimal yang mendengarkan di `0.0.0.0:3000`.
2. Pasang Knex + `better-sqlite3`. Buka database dengan `PRAGMA journal_mode = WAL`, lalu uji tulis, baca, dan `VACUUM INTO` ke berkas lain.
3. Pastikan `bcryptjs` bisa membuat dan memeriksa hash.
4. Buka `http://<IP-laptop>:3000/api/health` dari HP di Wi-Fi yang sama. Bila gagal, buka port 3000 di firewall laptop dan catat caranya.
5. Catat versi Node, versi SQLite (`select sqlite_version()`), dan langkah di atas di `docs/ENVIRONMENT.md`.

**Fase T (pindah ke tablet, sebelum dipakai di lapak; dikerjakan manusia dengan bantuan agen):**

1. Pasang Node.js LTS di Termux. Uji `better-sqlite3`; bila gagal dibangun, coba `sqlite3` (keduanya didukung Knex). Bila keduanya gagal, **berhenti dan tanyakan ke tim** (jangan memilih driver yang tidak didukung Knex tanpa keputusan tim).
2. Simpan berkas database di direktori home Termux, bukan di penyimpanan bersama (`/sdcard`).
3. Server bisa diakses dari HP; tetap berjalan minimal 4 jam saat Chrome dipakai di depan pada tablet yang sama dan layar sempat mati; hidup lagi otomatis setelah tablet dinyalakan ulang.

Hal lain yang harus didokumentasikan di `docs/ENVIRONMENT.md` (singkat, bahasa awam, ditujukan untuk tim, bukan pengguna):

- Cara menjalankan server otomatis saat tablet menyala (mis. Termux:Boot) dan menjaga tablet tidak tidur (wake lock).
- Cara mengetahui alamat IP tablet dan cara membukanya dari HP.
- Rekomendasi pengaturan router/hotspot agar IP tablet tetap (static / DHCP reservation).

## 5. Pedoman Desain (berlaku untuk SEMUA halaman)

Pengguna berusia 40–50 tahun, bukan penutur teknologi, bekerja sambil memasak (tangan sering basah/kotor, waktu terbatas). Gaya: **jelas, hangat, berciri warung ayam** (PRD Fase 1, 2026-12-28).

**Prinsip:**

1. **Terbaca dulu, cantik belakangan.** Hindari tren visual: tidak ada gradasi mencolok, glassmorphism, animasi berlebihan, bentuk abstrak, mikro-interaksi dekoratif.
2. **Satu tindakan utama per layar.** Tombol utama jelas dan satu.
3. **Bahasa sehari-hari.** Tanpa istilah teknis (tidak "error 500", "sync", "token"). Pesan kesalahan menjelaskan apa yang terjadi dan apa yang harus dilakukan.
4. **Tindakan merusak butuh konfirmasi** (batalkan pesanan, keluar). Selesai/siap-diambil tidak butuh konfirmasi tambahan karena harus cepat, tetapi harus bisa **dibatalkan sementara** lewat tombol "Batalkan perubahan" selama beberapa detik (undo), atau lewat aksi balik yang jelas di kartu.
5. **Tidak ada fitur tersembunyi.** Tidak ada gestur geser, tekan lama, atau menu yang hanya muncul saat hover. Semua aksi punya tombol bertulisan.

**Ukuran dan kontras (patokan minimal, boleh lebih besar):**

| Elemen | Minimal |
|---|---|
| Teks biasa | 18px (1.125rem) |
| Teks penting (nama menu, total) | 20–24px, tebal |
| Judul halaman | 28px |
| Target sentuh tombol | tinggi ≥ 56px, lebar ≥ 56px, jarak antar tombol ≥ 12px |
| Kontras teks terhadap latar | ≥ 7:1 (setara WCAG AAA) untuk teks biasa |
| Ikon | selalu disertai teks; ikon saja tidak boleh jadi satu-satunya penanda |

**Warna** (kuning kunyit dan merah sambal; PRD Fase 1). Tentukan sebagai variabel CSS di satu tempat, dan jangan memakai warna di luar tabel ini. Setiap pasangan warna teks dan latar sudah diukur memenuhi ≥ 7:1:

| Peran | Warna teks / isi | Latar yang boleh dipakai | Kontras terendah |
|---|---|---|---|
| Latar halaman | — | `#FFFFFF` atau `#FFF9F0` | — |
| Teks biasa | `#2B1A12` | putih, `#FFF9F0`, dan semua latar pucat di tabel ini | > 10:1 |
| Teks sekunder | `#5C4A40` | putih, `#FFF9F0`, `#F4EADC` | 7,0:1 |
| Tombol utama | teks `#2B1A12`, tepi gelap | kuning kunyit `#FFC02E` | 10,2:1 |
| Bilah atas/navigasi, harga, tautan | merah sambal `#5A1A12` (atau putih di atasnya) | putih, `#FFF9F0`, `#FBEBDD` | 11,3:1 |
| Sedang dimasak, lama menunggu | `#7C2D12` | `#FDE8DC`, putih, `#FFF9F0` | 7,9:1 |
| Siap diambil | hijau tua `#14532D` | `#DCFCE7`, putih, `#FFF9F0` | 8,3:1 |
| Selesai | abu tua `#374151` | putih, `#FFF9F0` | 9,8:1 |
| Dibatalkan / bahaya | merah tua `#991B1B`; tombol merah memakai teks putih | putih, `#FFF9F0`, `#FEF2F2` | 7,6:1 |
| Kuning pucat (catatan, pengingat cadangan) | teks `#2B1A12` | `#FFF0C2` | 14,7:1 |

Catatan: warna status pucat (`#FDE8DC`, `#DCFCE7`, `#FEF2F2`, `#FFF0C2`) hanya untuk latar. Jangan dipakai sebagai warna teks. Bila butuh warna baru, ukur kontrasnya dulu dan tambahkan ke tabel ini.

Status **tidak boleh hanya dibedakan lewat warna**. Selalu tampilkan tulisan status dan, bila perlu, ikon sederhana.

**Responsif:**

- Tablet (landscape dan portrait, sekitar 800–1280px) adalah perangkat **utama**.
- Smartphone (lebar 360px ke atas) harus dapat dipakai penuh. Tidak ada scroll horizontal.
- Navigasi utama: bilah tetap di atas atau bawah dengan 3 tujuan saja: **Kasir**, **Dashboard**, **Keluar**. Tulisan besar, bukan hanya ikon.
- Dukung zoom browser hingga 200% tanpa elemen yang rusak atau terpotong.
- Teks memakai font sistem. Font Lilita One (disimpan di aplikasi, tanpa CDN) hanya untuk nama lapak, judul halaman, nomor antrean, dan total.

**Aksesibilitas dasar:** HTML semantik, label pada semua input, fokus keyboard terlihat, atribut `lang="id"`.

## 6. Struktur Repositori yang Diharapkan

```
klenger-tech-app/
├── package.json           (npm workspaces: "server", "web"; skrip gabungan dev/build/test)
├── markdown/              (paket spesifikasi ini: README.md, SCHEMA.md, API.md, UI-*.md)
├── docs/                  (ENVIRONMENT.md, DECISIONS.md, IDEAS.md)
├── server/                (workspace backend)
│   ├── package.json
│   ├── src/ (app.ts, config.ts, clock.ts, db/, routes/, services/, middleware/)
│   ├── migrations/
│   ├── seeds/             (kategori + menu saja; akun dibuat lewat `create-user`)
│   ├── scripts/           (create-user, restore)
│   └── tests/
└── web/                   (workspace frontend)
    ├── package.json
    └── src/ (pages/, components/, api/, styles/)
```

- Satu `npm install` di akar memasang kedua workspace. Dependensi dipasang di workspace yang memakainya, bukan di akar.
- `clock.ts` adalah satu-satunya sumber "waktu sekarang" dan "tanggal hari ini WIB" di server, dan bisa diganti dalam uji (lihat `API.md` bagian 1).

Konfigurasi lewat `.env` (jangan di-commit; sediakan `.env.example` tanpa rahasia): `PORT`, `DB_FILE`, `BACKUP_DIR`, `APP_NAME` (nama lapak di layar login, default "Ayam Klenger"), `SUPPORT_CONTACT` (opsional, kontak tim pengembang di layar login). Tidak perlu `SESSION_SECRET`, karena token sesi dibuat acak dan disimpan sebagai hash (`API.md` bagian 1).

## 7. Urutan Kerja (fase dengan titik periksa)

Selesaikan satu fase penuh, jalankan titik periksanya, baru lanjut. Jangan melompat.

| Fase | Pekerjaan | Baca | Titik periksa (harus lolos) |
|---|---|---|---|
| 0 | Spike lingkungan di laptop (bagian 4) | README | Server Express + SQLite (WAL) berjalan; `VACUUM INTO` berhasil; `/api/health` terbuka dari HP; dokumen `ENVIRONMENT.md` ada |
| 1 | Database: migrasi dan seed menu + akun awal | `SCHEMA.md` | Migrasi bisa dijalankan dari nol; 14 menu terisi sesuai tabel seed; constraint menolak data tidak valid (uji) |
| 2 | Backend: auth + menu + pesanan + alur status | `API.md` | Uji otomatis untuk semua endpoint dan aturan transisi status lolos |
| 3 | Frontend: login | `UI-LOGIN.md` | Bisa masuk/keluar; halaman lain tidak bisa dibuka tanpa login |
| 4 | Frontend: kasir | `UI-KASIR.md` | Satu pesanan dibuat sampai Selesai tanpa error, di lebar tablet (≥ 768px) dan di HP sungguhan |
| 5 | Backend + frontend: dashboard dan backup | `API.md`, `UI-DASHBOARD.md` | Angka dashboard cocok dengan hitungan manual dari data uji |
| 6 | Pengujian ujung ke ujung, perbaikan, `docs/ENVIRONMENT.md` final | semua | Daftar "Definisi Selesai" di bawah terpenuhi (server di laptop) |
| T | Pindah ke tablet Android (bagian 4, Fase T) | README | Butir Fase T di bagian 4 lolos di tablet sungguhan |

## 8. Aturan untuk Agen Pelaksana

1. Ikuti spesifikasi. **Jangan menambah fitur** di luar bagian 2. Bila ada ide bagus, catat di `docs/IDEAS.md`.
2. Bila ada hal yang tidak ditentukan atau bertentangan antar file, **berhenti dan tanyakan** ke tim sebelum membuat asumsi. Catat jawaban di `docs/DECISIONS.md`.
3. Semua aturan bisnis (transisi status, perhitungan total/keuntungan) diterapkan **di server**, bukan hanya di frontend. Frontend tidak dipercaya.
4. Nominal uang selalu bilangan bulat Rupiah. Jangan memakai floating point untuk uang.
5. Tulis uji otomatis untuk logika bisnis (transisi status, penomoran antrean, perhitungan dashboard). Uji UI cukup uji manual terpandu per fase.
6. Jangan menulis kredensial ke repositori. Akun awal dibuat lewat skrip dengan input dari pengguna atau variabel lingkungan.
7. Pesan commit dan komentar kode bebas bahasa, tetapi **teks yang tampil di UI harus bahasa Indonesia**.
8. Setelah tiap fase, ringkas: apa yang selesai, apa yang diuji, apa yang belum.
9. **Agen tidak menjalankan perintah git yang mengubah repositori** (`git add`, `git commit`, `git push`, membuat atau berpindah branch, `git init`, dan sejenisnya). Perintah baca saja (`git status`, `git log`, `git diff`) boleh. Commit dan push dilakukan oleh anggota tim sendiri, supaya atribusi kontributor diatur oleh tim.
10. Jangan mengubah file di `markdown/` kecuali diminta tim. Keputusan baru dicatat di `docs/DECISIONS.md`.

## 9. Definisi Selesai (Tahap 1)

- [ ] Penjaga login dengan kata sandi dan tetap masuk minimal 30 hari kecuali keluar manual, termasuk setelah server dimulai ulang.
- [ ] Penjaga membuat pesanan dari 14 menu, menambahkan catatan, dan pesanan muncul di antrean dalam urutan waktu.
- [ ] Pesanan bisa diedit hanya saat Sedang dimasak; transisi status sesuai `API.md`; transisi tidak valid ditolak server.
- [ ] Menyelesaikan pesanan **mewajibkan** pilihan Tunai (Cash)/QRIS.
- [ ] Menekan tombol simpan pesanan dua kali atau mengirim ulang setelah jaringan putus tidak menghasilkan pesanan ganda.
- [ ] Membatalkan pesanan **mewajibkan** alasan; alasan "Tidak diambil" tercatat.
- [ ] Antrean di tablet dan di HP menampilkan data yang sama (selisih ≤ 10 detik).
- [ ] Dashboard hanya menghitung pesanan **Selesai**; angka cocok dengan data uji.
- [ ] Tombol backup mengunduh salinan data; ada pengingat bila backup terakhir lebih dari 7 hari.
- [ ] Seluruh aplikasi berjalan **tanpa internet** (uji dengan memutus internet).
- [ ] Memenuhi pedoman desain di bagian 5, termasuk uji di lebar 360px dan 1024px.

## 10. Referensi Data Dummy

File `transaksi_bersih.csv` (satu tabel datar, 1.802 baris detail, 1.320 transaksi, 31 Mei–26 Nov 2026) hanya **referensi struktur**. Database sungguhan **tidak** diisi dari file itu. Temuan penting dari data tersebut:

- 14 menu, 3 kategori; harga dan HPP **tetap** sepanjang periode.
- Metode pembayaran hanya `Cash` dan `QRIS`.
- Ada baris ganda item yang sama dalam satu transaksi (mis. dua baris Telur Dadar/Ceplok pada satu transaksi). Di sistem baru, item yang sama dalam satu pesanan **digabung** menjadi satu baris dengan jumlah.
- Format ID di data: `TRX` + tanggal + nomor urut 4 digit (mis. `TRX202605310007`); kode menu `M001`–`M014`.
- Data dummy belum memuat status pesanan, pembatalan, maupun nomor antrean. Itu adalah tambahan pada sistem baru.

## 11. Catatan Keputusan Tim

Keputusan yang sudah dimasukkan ke spesifikasi. Keputusan baru dari tanya-jawab saat implementasi dicatat di `docs/DECISIONS.md`.

| Tanggal | Keputusan | Diterapkan di |
|---|---|---|
| 2026-12-17 | Selama pengembangan server berjalan di laptop; pemindahan ke tablet Android menjadi Fase T | README bagian 4 dan 7 |
| 2026-12-17 | Sesi disimpan di tabel `sessions` (bukan memori proses) agar tetap berlaku setelah server dimulai ulang | `SCHEMA.md` 2.7, `API.md` 1 |
| 2026-12-17 | `POST /api/orders` memakai `client_request_id` agar kiriman ulang tidak membuat pesanan ganda | `SCHEMA.md` 2.4, `API.md` 5 |
| 2026-12-17 | Lapak buka paling lambat pukul 24.00. Pesanan yang dibuat setelah tengah malam masuk tanggal WIB saat pesanan dibuat, bukan tanggal lapak dibuka | `SCHEMA.md` 4 |
| 2026-12-17 | Login memakai kata sandi biasa (bukan PIN angka), minimal 8 karakter | `SCHEMA.md` 6.3, `UI-LOGIN.md` |
| 2026-12-17 | UI memilih teks pesan kesalahan berdasarkan `error.code`; `message` dari server hanya cadangan | `API.md` 1 |
| 2026-12-17 | Label baku: "Perkiraan keuntungan" dan "Tunai (Cash)" | `UI-DASHBOARD.md`, `UI-KASIR.md` |
| 2026-12-17 | Tombol urutan menu terlaris: "Paling banyak terjual" dan "Keuntungan terbesar" | `UI-DASHBOARD.md` 4.3 |
| 2026-12-17 | Palet warna digelapkan sehingga semua pasangan teks/latar ≥ 7:1; palet dinyatakan final | README bagian 5 |
| 2026-12-17 | Tabel `sessions` dikosongkan di berkas backup; setelah restore semua perangkat login ulang | `API.md` 7 |
| 2026-12-17 | Agen tidak menjalankan git yang mengubah repositori; spesifikasi tetap di `markdown/` | README bagian 6 dan 8 |
| 2026-12-17 | Tutup buku manual pukul 24.00 WIB: pesanan hanya bisa diubah pada tanggal WIB yang sama (`409 ORDER_LOCKED`); pesanan aktif dari hari sebelumnya tidak ditampilkan | README 1, `SCHEMA.md` 3.1, `API.md` 5 |
| 2026-12-17 | CHECK SQLite tambahan, tabel dibuat dengan SQL mentah, pragma per koneksi | `SCHEMA.md` 2, 7 |
| 2026-12-17 | Jam server menjadi satu-satunya sumber "hari ini" (`server_time`, `today`, `date=today`) | `API.md` 1 |

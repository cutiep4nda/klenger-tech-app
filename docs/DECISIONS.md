# Catatan Keputusan Implementasi

Keputusan yang dibuat saat coding dan belum tertulis di `markdown/`. Keputusan tim sebelum coding ada di `markdown/README.md` bagian 11.

| Tanggal | Fase | Keputusan | Alasan |
|---|---|---|---|
| 2026-12-17 | 0 | TypeScript dipasang versi 5.9, bukan 7.x | Versi 7 memakai biner native yang belum tentu ada untuk Android |
| 2026-12-17 | 1 | CHECK catatan pembatalan ditulis `coalesce(length(trim(cancel_note)), 0) > 0`, bukan persis seperti `SCHEMA.md` 2.4 | Versi di SCHEMA meloloskan `cancel_reason = 'other'` dengan `cancel_note` NULL: `length(trim(NULL))` bernilai NULL, dan SQLite hanya menolak CHECK yang bernilai 0. Ada uji untuk kasus ini |
| 2026-12-17 | 1 | Semua tabel memakai `STRICT` | SQLite biasa menerima teks atau pecahan di kolom INTEGER. `STRICT` menolaknya, sesuai aturan "uang selalu bilangan bulat Rupiah" |
| 2026-12-17 | 1 | `order_items` diberi `CHECK (line_total = qty * unit_price AND line_hpp = qty * unit_hpp)` | Rumus di SCHEMA 2.5 dijaga juga oleh database, bukan hanya kode |
| 2026-12-17 | 1 | `create-user` menolak bila sudah ada akun | Tahap 1 hanya satu akun (`SCHEMA.md` 2.1) |
| 2026-12-17 | 1 | `create-user` juga bisa dijalankan tanpa tanya-jawab lewat `CREATE_USER_USERNAME`, `CREATE_USER_DISPLAY_NAME`, `CREATE_USER_PASSWORD` | Untuk otomatisasi dan uji; README bagian 8 mengizinkan variabel lingkungan |
| 2026-12-17 | 1 | Daftar migrasi ditulis di `server/src/db/migrate.ts`, bukan dipindai dari folder | Migrasi berjalan sama lewat `tsx` maupun hasil build |
| 2026-12-17 | 1 | `DB_FILE` bawaan `data/kasir.sqlite` (relatif terhadap `server/`) | Tidak ditentukan di spesifikasi |
| 2026-12-17 | 2a | Nama cookie sesi `sid`; token 32 byte acak (base64url) | Tidak ditentukan di spesifikasi |
| 2026-12-17 | 2a | Pembatas percobaan login disimpan di memori proses, per alamat IP, jendela geser 15 menit; login berhasil menghapus hitungan gagal alamat itu | Cukup untuk satu lapak di jaringan lokal; hilang saat server dimulai ulang. Spesifikasi tidak mengatur reset setelah berhasil |
| 2026-12-17 | 2a | Saat nama pengguna tidak ada, server tetap menjalankan bcrypt terhadap hash tiruan | Waktu respons tidak membocorkan apakah nama pengguna ada |
| 2026-12-17 | 2a | Server menjalankan migrasi dan menghapus sesi kedaluwarsa setiap kali dinyalakan | Server tidak pernah berjalan di atas struktur database lama; SCHEMA 2.7 |
| 2026-12-17 | 2a | Rute `/api` yang tidak dikenal: tanpa sesi `401`, dengan sesi `404 NOT_FOUND`; JSON rusak `400 VALIDATION_ERROR` | Semua endpoint selain login/health wajib login (API.md 1) |
| 2026-12-17 | 2a | Server berhenti dengan pesan jelas bila port sudah dipakai | Express 5 memanggil callback `listen` juga saat gagal; tanpa pemeriksaan, server mengaku berjalan padahal tidak |
| 2026-12-17 | 2b | `GET /api/menus` tidak menampilkan kategori yang tidak punya menu aktif | Tidak ditentukan; kategori kosong tidak berguna di layar kasir |
| 2026-12-17 | 2b | Batas qty 1–99 juga berlaku **setelah** menu ganda digabung (mis. 60 + 40 ditolak `400`) | Tanpa ini, constraint database menolak dan klien mendapat `500` |
| 2026-12-17 | 2b | Maksimal 50 baris `items` per permintaan | Batas wajar terhadap kiriman berlebihan; menu hanya 14 |
| 2026-12-17 | 2b | `note` dipangkas spasinya; kosong disimpan `null`; panjang 200 dihitung per karakter Unicode | Sama dengan `length()` SQLite, sehingga emoji tidak salah hitung |
| 2026-12-17 | 2b | `client_request_id` diterima huruf besar/kecil, disimpan huruf kecil | UUID tidak peka huruf |
| 2026-12-17 | 2b | Kiriman ulang dengan `client_request_id` lama mengembalikan pesanan lama walau isi body berbeda; pengecekan dilakukan sebelum validasi item | API.md 5: "tidak membuat pesanan baru dan mengembalikan pesanan yang sudah ada" |
| 2026-12-17 | 2b | Format `details` pada `400`: objek `{ nama_field: pesan }`, mis. `items[0].qty`, `items.M013`, `note` | API.md 1 hanya menyebut "details per field" |
| 2026-12-17 | 2b | `GET /api/orders/:id` dengan id bukan angka → `404 NOT_FOUND` | Sama artinya dengan pesanan yang tidak ada |
| 2026-12-17 | 2b | Urutan item dalam pesanan mengikuti urutan pertama kali menu muncul di permintaan | Tidak ditentukan |
| 2026-12-17 | 2c | `restore` juga mengosongkan `ready_at` | Pesanan kembali ke `cooking`, jadi waktu siap lama tidak berlaku lagi |
| 2026-12-17 | 2c | `reopen` mempertahankan `ready_at` | Pesanan kembali ke `ready`; waktu siap tetap benar |
| 2026-12-17 | 2c | Bila perubahan ditolak, alasan dicari berurutan: tidak ada → `404`; hari sebelumnya → `ORDER_LOCKED`; status tidak cocok → `INVALID_TRANSITION` (transisi) atau `ORDER_NOT_EDITABLE` (`PATCH`) | API.md 5: tutup buku diperiksa sebelum status. Pemeriksaannya sendiri satu `UPDATE` berpenjaga dalam transaksi |
| 2026-12-17 | 2c | `PATCH` dengan `items` **dan** `note` saat `ready` ditolak seluruhnya (`409`), catatan pun tidak tersimpan | Satu permintaan, satu hasil; tidak ada perubahan setengah jadi |
| 2026-12-17 | 2c | `PATCH` tanpa `items` maupun `note` → `400` | Tidak ada yang diubah |
| 2026-12-17 | 2c | `payment_method` peka huruf: hanya `cash`/`qris` | Sama dengan nilai di database |
| 2026-12-17 | 2c | `PATCH` memakai harga menu **saat ini** dan menolak menu nonaktif | Sama dengan aturan pembuatan pesanan; perubahan harga di tengah hari tidak terjadi di Tahap 1 |
| 2026-12-17 | 3a | React Router v8 (`react-router`), Vite 8, React 19 | Versi stabil terbaru; semua dibundel tanpa CDN |
| 2026-12-17 | 3a | Navigasi: HP (< 768px) di bawah layar, tablet di atas; "Keluar" selalu teks | Jempol mudah menjangkau di HP; UI-KASIR 2 hanya menyebut "bilah navigasi" |
| 2026-12-17 | 3a | Format Rupiah/angka/tanggal ditulis manual, tanpa `Intl` | Hasil sama persis di semua browser; tidak bergantung data ICU perangkat |
| 2026-12-17 | 3a | Selisih jam klien disinkronkan dari `server_time` (`/api/auth/me`) dan header `Date` setiap respons (bila melenceng > 2 detik) | API.md 1: jam server satu-satunya sumber "hari ini"; polling antrean menjaga selisih tetap segar |
| 2026-12-17 | 3a | Respons `401` di tengah pemakaian memicu layar login dengan pesan sesi habis; `401` dari `/auth/login` dan `/auth/me` tidak | UI-LOGIN 2 |
| 2026-12-17 | 3a | Server Express menyajikan `web/dist` bila ada; `index.html` tanpa cache, `assets/` disimpan lama; berkas tak ada tetap `404` | Satu alamat dan satu port untuk tablet dan HP (README 4) |
| 2026-12-17 | 3a | Mode pengembangan tampilan: `npm run dev:web` (Vite, port 5173, meneruskan `/api` ke server) | Muat ulang otomatis saat mengubah tampilan |
| 2026-12-17 | 3b | `GET /api/health` juga mengembalikan `app_name` dan `support_contact` | Layar login perlu `APP_NAME`/`SUPPORT_CONTACT` (UI-LOGIN 3–4) sebelum ada sesi; API.md tidak menyediakan endpoint untuk itu. **Perlu dicatat di `API.md` bagian 2 bila tim setuju** |
| 2026-12-17 | 3b | Baris kontak berbunyi "Lupa kata sandi? Hubungi tim pengembang: <SUPPORT_CONTACT>" | UI-LOGIN 4 menyebut isi kontak diambil dari konfigurasi |
| 2026-12-17 | 3b | Setelah login, kembali hanya ke rute aplikasi sendiri (diawali `/`, bukan `//` atau `/login`); selain itu ke `/kasir` | Mencegah pengalihan ke alamat luar |
| 2026-12-17 | 3b | Tombol "Lihat" berganti label "Sembunyikan" saat sandi terlihat | Label selalu menjelaskan apa yang terjadi bila ditekan |
| 2026-12-17 | 3b | Kotak pesan kesalahan: garis merah tua `#991B1B`, latar `#FEF2F2`, teks `#1F1F1F` | UI-LOGIN 4 "kotak merah tua"; memakai palet final (kontras ≥ 7:1) |
| 2026-12-17 | 3b | Pemulihan isi pesanan yang sedang disusun saat sesi habis dikerjakan di Fase 4b (draf di `sessionStorage`) | Layar buat pesanan baru ada di Fase 4b |
| 2026-12-17 | 4a | Komponen `Modal` bersama (dialog bawaan `<dialog>`) dipakai konfirmasi, bayar, batal, dan ubah catatan | Satu perilaku fokus/Esc/layar penuh di HP |
| 2026-12-17 | 4a | Setelah setiap aksi (berhasil atau gagal) antrean langsung dimuat ulang | Pesanan yang diubah di perangkat lain langsung tampil benar (UI-KASIR 3.6, 7) |
| 2026-12-17 | 4a | "Batalkan perubahan"/"Pulihkan" yang berhasil menampilkan "Perubahan dibatalkan." | Spesifikasi tidak menentukan teks setelah undo |
| 2026-12-17 | 4a | "Kembali ke dimasak" dan "Ubah catatan" menampilkan pemberitahuan sukses tanpa tombol undo | Spesifikasi hanya mewajibkan undo untuk Siap, Bayar, dan Batal |
| 2026-12-17 | 4a | Pemberitahuan gagal tetap tampil sampai ditutup (tombol "Tutup"); sukses hilang sendiri 6 detik | Pesan kesalahan tidak boleh hilang sebelum terbaca |
| 2026-12-17 | 4a | Tombol "Riwayat hari ini" di samping "Pesanan Baru"; `/kasir/baru` dan `/kasir/riwayat` sementara berisi halaman "sedang disiapkan" | Rute ada di UI-KASIR 2; isinya Fase 4b/4c |
| 2026-12-17 | 4a | Lencana tab "Siap diambil" di HP: garis hijau tebal + latar hijau muda bila ada pesanan siap dan tab lain aktif | UI-KASIR 3.1; jumlah sudah tampil di label tab |
| 2026-12-17 | 4a | Pita pengingat backup di halaman kasir dikerjakan di Fase 5c bersama endpoint `/api/backup/status` | Endpoint belum ada |
| 2026-12-17 | 4b | Router diganti ke `createBrowserRouter` (data router) | `useBlocker` (konfirmasi saat tombol kembali) hanya tersedia di data router |
| 2026-12-17 | 4b | Pindah ke `/login` saat sesi habis tidak dihalangi konfirmasi | Draf sudah di `sessionStorage` dan dipulihkan setelah login (UI-LOGIN 2) |
| 2026-12-17 | 4b | Muat ulang halaman tidak memunculkan konfirmasi | Draf tersimpan, jadi tidak ada yang hilang; dialog bawaan browser tidak bisa diberi teks bahasa awam |
| 2026-12-17 | 4b | Kunci draf: `draft:new` dan `draft:edit:<id>`; draf pesanan baru menyimpan `client_request_id`. ID dibuat dengan `crypto.getRandomValues` | API.md 5: `crypto.randomUUID` tidak tersedia lewat HTTP |
| 2026-12-17 | 4b | Banner setelah ubah: "Perubahan pesanan #N disimpan." | Spesifikasi hanya menentukan teks untuk pesanan baru |
| 2026-12-17 | 4b | Membuka mode ubah untuk pesanan yang bukan Sedang dimasak, atau gagal menyimpan karena `ORDER_NOT_EDITABLE`/`ORDER_LOCKED`/`NOT_FOUND`: draf dihapus, kembali ke antrean dengan "Pesanan ini sudah tidak bisa diubah." | UI-KASIR 4.4 |
| 2026-12-17 | 4b | Menu yang sudah tidak aktif tetapi ada di pesanan yang diubah tetap tampil di keranjang dengan nama/harga dari pesanan | Server tetap menolak menyimpannya (aturan 2c); setidaknya tidak tampil sebagai kode |
| 2026-12-17 | 4b | Tablet: keranjang setinggi layar maksimal; hanya daftar item yang bergulir, catatan/TOTAL/tombol simpan selalu terlihat | Ditemukan saat uji: dengan banyak item tombol simpan terdorong ke luar layar 768px |
| 2026-12-17 | 4b | Kartu menu dan tombol −/+ memakai `touch-action: manipulation` | Ketukan cepat langsung terhitung, tanpa jeda ketuk-ganda di HP |
| 2026-12-17 | 4c | Riwayat dimuat ulang saat dibuka, saat jendela aktif lagi, dan tiap 30 detik | UI-KASIR 8: riwayat berganti ke tanggal baru setelah pukul 24.00; spesifikasi tidak mewajibkan polling 5 detik untuk riwayat |
| 2026-12-17 | 4c | Konfirmasi koreksi: "Buka kembali pesanan #N?" (pembayaran dihapus, kembali ke Siap diambil) dan "Pulihkan pesanan #N?" (kembali ke Sedang dimasak) | UI-KASIR 5 hanya menyebut "konfirmasi singkat" |
| 2026-12-17 | 4c | Baris batal menampilkan keterangan "Lainnya" dalam kurung | Alasan "Lainnya" saja tidak informatif |
| 2026-12-17 | 4c | Ringkasan di HP: satu baris per angka; angka Rupiah tidak pernah dipotong | Ditemukan saat uji: di 360px "Rp54.000" terpotong dua baris |
| 2026-12-17 | 4c | Halaman sementara `PlaceholderPage` dihapus | Semua rute kasir sudah berisi |
| 2026-12-17 | 5a | `cancelled_other.count` = pesanan dibatalkan dengan alasan selain "Tidak diambil" pada rentang yang sama | Field ada di contoh API.md 6 tetapi tidak didefinisikan di SCHEMA 5. **Perlu dicatat di `SCHEMA.md` 5 bila tim setuju** |
| 2026-12-17 | 5a | "Selisih maksimal 366 hari" = `to − from` ≤ 366 hari (rentang inklusif paling banyak 367 tanggal) | API.md 6 tidak menegaskan inklusif/eksklusif |
| 2026-12-17 | 5a | Margin dihitung `round(profit × 1000 / revenue) / 10`; rata-rata `round(revenue / transaksi)` | Bilangan bulat sampai langkah terakhir; SCHEMA 5 |
| 2026-12-17 | 5a | Menu terlaris memakai nama & kategori menu **saat ini**; urutan seri ketiga `menu_id` | Hasil stabil; nama menu tidak berubah di Tahap 1 |
| 2026-12-17 | 5a | Tanggal yang tidak ada (mis. 2026-02-30) ditolak `400` | Mencegah rentang yang membingungkan |
| 2026-12-17 | 5b | Grafik batang dibuat dari elemen HTML biasa (tanpa Recharts) | UI-DASHBOARD 4.2 mengizinkan grafik sendiri; tanpa dependensi tambahan, bundel tetap kecil untuk tablet |
| 2026-12-17 | 5b | Grafik disembunyikan bila periode satu hari (`from = to`), termasuk lewat "Pilih tanggal" | UI-DASHBOARD 4.2 menyebut "Hari ini"; satu batang tidak berguna di periode mana pun |
| 2026-12-17 | 5b | Label tanggal grafik ± 7 buah (berselang); batang menyempit sehingga 367 hari tetap tanpa gulir horizontal | UI-DASHBOARD 6 |
| 2026-12-17 | 5b | Urutan "Keuntungan terbesar": `profit` menurun, seri `qty` menurun; batang tetap sebanding jumlah porsi | UI-DASHBOARD 4.3 |
| 2026-12-17 | 5b | Kartu di HP satu kolom (bukan 2×2) | UI-DASHBOARD 6 mengizinkan; angka Rupiah besar tidak muat dua kolom di 360px tanpa terpotong |
| 2026-12-17 | 5b | "Pilih tanggal" mengisi awal dengan periode yang sedang tampil; validasi di klien dengan pesan bahasa awam, server tetap memvalidasi | UI-DASHBOARD 3 |
| 2026-12-17 | 5b | Kotak cadangan data di dashboard dikerjakan di Fase 5c | Endpoint backup belum ada |

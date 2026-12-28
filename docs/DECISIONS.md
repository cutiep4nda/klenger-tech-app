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
| 2026-12-18 | 5c | `BACKUP_DIR` bawaan `backups` (relatif terhadap `server/`); berkas sementara diberi nama acak dan selalu dihapus, juga bila pengiriman gagal | Tidak ditentukan di spesifikasi; nama acak mencegah dua unduhan bersamaan saling menimpa |
| 2026-12-18 | 5c | `last_backup_at` hanya diperbarui bila berkas terkirim utuh; unduhan yang terputus tidak dihitung | API.md 7 langkah 3 ("setelah pengiriman selesai") |
| 2026-12-18 | 5c | `days_since` = selisih **tanggal kalender WIB** (bukan kelipatan 24 jam), minimal 0; `reminder` bila > 7 | Sejalan dengan "hari ini" dari jam server; jam yang sempat mundur tidak menghasilkan angka negatif |
| 2026-12-18 | 5c | Teks kotak: "Terakhir dicadangkan: hari ini / kemarin / N hari lalu (14 Des 2026, 20:15)"; belum pernah → "Data belum pernah dicadangkan." Pita memakai teks yang sama untuk kasus belum pernah | UI-DASHBOARD 4.4 tidak menentukan teks untuk kasus belum pernah |
| 2026-12-18 | 5c | Pita "ditutup untuk hari itu" disimpan di `localStorage` per perangkat, kunci tanggal server; tombol tutup berlabel "Tutup untuk hari ini" | Label menjelaskan kapan pita muncul lagi |
| 2026-12-18 | 5c | Pita tampil di bawah tombol "Pesanan Baru" (kasir) dan di bawah judul (dashboard), tidak melayang | UI-KASIR 3.6: pita tidak boleh menutupi "Pesanan Baru" |
| 2026-12-18 | 5c | Setelah unduhan berhasil tampil petunjuk "Kirim juga ke WhatsApp/Google Drive…" di dekat tombol yang ditekan | Berkas hanya di perangkat yang mengunduh; tablet rusak = backup ikut hilang bila diunduh di tablet |
| 2026-12-18 | 5c | Unduhan lewat `fetch` + Blob (bukan tautan langsung) | Sesi habis (`401`) dan gangguan jaringan ditangani seperti aksi lain, dan teks "Terakhir dicadangkan" baru diperbarui setelah berkas benar-benar diterima |
| 2026-12-18 | 5c | Skrip restore: menolak bila server menjawab `/api/health`; memeriksa salinan berkas (integrity_check + tabel wajib) sebelum meminta ketik `YA`; database lama + `-wal`/`-shm` **dipindah** ke `BACKUP_DIR/sebelum-restore-<tanggal-jam>/`, bukan dihapus; lalu migrasi dan kosongkan `sessions` | API.md 7; salah pilih berkas tetap bisa dibatalkan |
| 2026-12-18 | 5c | Kalimat "Tidak ada. Bagus!" di kartu Tidak diambil boleh turun baris (`stat-value-text`) | Ditemukan saat uji: di 1024px terpotong karena `nowrap` untuk angka |
| 2026-12-18 | 4b | Layar buat pesanan menampilkan "Belum ada menu yang bisa dipilih. Hubungi tim pengembang untuk mengisi daftar menu." bila `GET /api/menus` kosong | Ditemukan saat uji: database tanpa `npm run seed` menampilkan layar kosong tanpa penjelasan |
| 2026-12-18 | R | Redesign tampilan: garis tepi 2px di semua elemen diganti garis halus + bayangan tipis; satu skala jarak (kelipatan 4px), radius (8/12/16px), dan berat huruf di `tokens.css` | Hierarki lebih jelas; README 5 tetap berlaku (ukuran minimum, palet) |
| 2026-12-18 | R | Warna turunan palet ditambahkan di `tokens.css`, diukur: `--line #DFE1E3` (garis pemisah, dekoratif), `--line-strong #838993` (tepi kolom isian/tombol sekunder, 3,5:1 di putih, ambang komponen UI 3:1), `--primary-soft #EDF1F6` (latar terpilih; teks biru 7,4:1, teks gelap 14,5:1), `--primary-hover #194274` (teks putih 10,1:1), `--bg-sunken #EDECE8` (wadah tab; teks 13,9:1). Teks sekunder memakai `#374151` palet. **Perlu dicatat di README 5 bila tim setuju** | README 5: warna baru wajib diukur dan dicatat |
| 2026-12-18 | R | Ikon garis sederhana dibuat sebagai komponen `Icon` (SVG di dalam kode, tanpa pustaka/CDN), selalu bersama teks | README 5: ikon tidak boleh jadi satu-satunya penanda |
| 2026-12-18 | R | Nama lapak (`APP_NAME`) tampil juga di bilah navigasi (tablet); diambil sekali dari `/api/health` lewat `lib/appInfo.ts`, dipakai bersama layar login | Identitas lapak terlihat; tanpa endpoint baru |
| 2026-12-18 | R | Tujuan navigasi aktif: latar biru lembut + garis bawah + tebal | Bukan hanya warna (README 5) |
| 2026-12-18 | R | "SIAP DIAMBIL" dan "SELESAI & BAYAR" di kartu memakai tinggi 72px; tombol sekunder bertepi tipis, tetap ≥ 56px, jarak 12px | Satu tindakan utama per kartu (README 5 butir 2) |
| 2026-12-18 | R | Lama menunggu > 15/30 menit tampil sebagai pil berwarna + ikon peringatan + teks tebal | UI-KASIR 3.2; tidak hanya warna |
| 2026-12-18 | R | Pilihan periode dan urutan menu terlaris memakai kontrol bersegmen; pilihan aktif putih + garis biru + tebal | Tetap tombol bertulisan dengan `aria-pressed` |
| 2026-12-18 | R | Kartu ringkasan dashboard 2×2 di bawah 1200px (sebelumnya 1024px) | Angka 36px di empat kolom terpotong di tablet 1024px |
| 2026-12-18 | R | Animasi hanya transisi warna/tekan ≤ 120ms, dimatikan bila perangkat meminta gerak dikurangi | README 5 butir 1 |
| 2026-12-18 | R2 | Navigasi bawah HP: lebar tiap tujuan mengikuti tulisan (bukan sama rata), huruf 18px, jarak 12px | Pada huruf HP diperbesar (130%) di 360px, "Keluar" terdorong keluar layar |
| 2026-12-18 | R2 | Kartu menu di HP: harga + lencana jumlah turun ke baris kedua bila nama tidak muat | Pada huruf besar, nama menu terdesak satu kata per baris dan kartu melebar keluar layar |
| 2026-12-18 | R2 | Kolom kata sandi: tombol "Lihat" turun ke baris sendiri bila kolom isian < ±12rem | Kolom isian menyempit sampai ±90px di HP kecil |
| 2026-12-18 | R2 | Tabel uang masuk per hari di bawah 600px disusun per hari (tanggal + "label … angka"), bukan digeser ke samping | Empat kolom Rupiah tidak muat di HP |
| 2026-12-18 | R2 | Nama menu di kartu antrean, riwayat, dan dialog selalu tampil utuh (batas 2 baris dihapus) | UI-KASIR 3.2 *mengizinkan* potong 2 baris, tidak mewajibkan; pada huruf HP 130% nama paket terpotong. Permintaan pemilik: nama menu tidak boleh terpotong |
| 2026-12-18 | R2 | Semua jarak antar tombol ≥ 12px, termasuk kontrol bersegmen, tab antrean, pilihan alasan batal, dan tombol − / + | README 5; sebelumnya 4–8px |
| 2026-12-18 | D2 | **Revisi dashboard dari pemilik produk.** Susunan baru: kartu Uang masuk (hijau) + Uang keluar/modal (merah) → kartu Keuntungan hari ini → Laporan (filter rentang tanggal + tombol Filter → grafik garis keuntungan → 3 menu terlaris) → Cadangan data | Permintaan tim; menggantikan UI-DASHBOARD 3–4.3. **`UI-DASHBOARD.md` perlu diperbarui** |
| 2026-12-18 | D2 | Tombol "Muat ulang" dan preset periode (Hari ini/7 hari/Bulan ini/Pilih tanggal) dihapus; kartu Tidak diambil disembunyikan sementara (akan dipindah). Data dimuat saat halaman dibuka/ditarik ulang dan saat jendela aktif lagi | Permintaan tim |
| 2026-12-18 | D2 | Modal (uang keluar) diisi pemilik: **satu angka per tanggal**, bisa diubah kapan saja termasuk hari lalu, tidak untuk tanggal yang akan datang. Tabel baru `daily_capital` (migrasi 002); endpoint `PUT /api/dashboard/capital/:date {amount}`; 0 – 1.000.000.000 | Keputusan pemilik produk. **`SCHEMA.md` dan `API.md` perlu diperbarui** |
| 2026-12-18 | D2 | Keuntungan dashboard = uang masuk − modal diisi. Hari tanpa isian dihitung modal Rp0 dan ditandai "belum diisi" (titik putus-putus di grafik). HPP per menu tetap tersimpan, tetapi tidak dipakai di dashboard | Keputusan pemilik produk; menggantikan "Perkiraan keuntungan" (SCHEMA 5, UI-DASHBOARD 4.1) |
| 2026-12-18 | D2 | `summary` menambah `items_sold`, `capital`, `capital_days`, `net_profit`; `daily` menambah `capital` (null = belum diisi) dan `net_profit`. Field lama tetap ada | Klien lama tidak rusak |
| 2026-12-18 | D2 | Rentang laporan bawaan: 7 hari terakhir. Grafik: titik dapat diarahkan kursor (rincian uang masuk, modal, keuntungan), diketuk di layar sentuh (rincian menetap + tombol Isi/Ubah modal), atau dipilih dengan panah keyboard; alternatif tabel dengan tombol ubah modal per hari | Hover tidak ada di layar sentuh; README 5 butir 5 (tanpa fitur tersembunyi) |
| 2026-12-18 | D2 | Pemilik dianggap terbiasa dengan aplikasi: teks dasar 16px, tombol minimal 44px (kecil 36px untuk aksi sekunder dalam kartu/tabel), judul 24px; label tombol tidak lagi huruf kapital semua. Berlaku di semua halaman termasuk kasir | Keputusan pemilik produk ("longgar penuh"); melonggarkan README 5. **README 5 perlu diperbarui** |
| 2026-12-18 | D3 | Kolom isian berawalan ("Rp …") memakai pola bersama `.input-affix` di `base.css`: garis tepi dan fokus hanya pada wrapper (`:focus-within`); input di dalamnya tanpa garis/outline/bayangan | Fokus tampil ganda (outline wrapper + cincin input) |
| 2026-12-18 | D3 | Indikator fokus kolom isian: satu garis biru tebal tanpa celah (`border` biru + `box-shadow` 1px biru), menggantikan cincin bercelah | Cincin bercelah terbaca sebagai dua garis; kontras biru 8,4:1, tata letak tidak bergeser |
| 2026-12-18 | D3 | Filter laporan: Dari dan Sampai berdampingan, tombol Filter di baris baru di bawah kolom Sampai; di bawah 560px bertumpuk | Permintaan tim |
| 2026-12-18 | D3 | Tampilan tabel di kartu grafik dihapus; isi/ubah modal hari lalu lewat rincian titik grafik (ketuk/klik, atau panah keyboard) | Permintaan tim; grafik tetap terbaca pembaca layar lewat rincian per titik |
| 2026-12-19 | D4 | Prediksi omzet 7 hari lewat `GET /api/dashboard/forecast`; server menjadi perantara AI Service (`AI_SERVICE_URL`, `AI_SERVICE_API_KEY` → header `X-API-Key`), browser tidak menghubungi AI Service | Kunci API tidak bocor ke klien; satu titik penanganan error |
| 2026-12-19 | D4 | Riwayat yang dikirim: omzet pesanan Selesai per `business_date` sampai kemarin; tanggal tanpa penjualan tidak dikirim (bukan 0); < 28 hari → `INSUFFICIENT_DATA` tanpa memanggil AI | Syarat minimum AI Service; omzet 0 terbaca anomali, bukan hari tutup |
| 2026-12-19 | D4 | AI Service gagal/tak terjangkau/balasan rusak → `FORECAST_UNAVAILABLE` (503), detail hanya di log server; tidak ada data cadangan palsu | Tidak menampilkan prediksi palsu; tidak membocorkan detail internal |
| 2026-12-19 | D4 | Grafik di atas filter laporan, berjudul "Prediksi Pemasukan 7 Hari ke Depan" dengan keterangan belum dikurangi modal | Model hanya memprediksi omzet; modal hari depan tidak diketahui, jadi tidak disebut keuntungan |
| 2026-12-19 | D4 | Gambar grafik garis (SVG, tooltip, keyboard) dipindah ke `dashboard/LineChart.tsx`, dipakai grafik keuntungan dan prediksi | Satu implementasi, bukan salinan |
| 2026-12-19 | D4 | Tombol Filter selebar seluruh area filter (di bawah Dari + Sampai), menggantikan keputusan D3 "di bawah kolom Sampai" | Permintaan tim: separuh kiri baris tombol kosong di laptop |
| 2026-12-19 | D4 | Nama lapak bawaan `APP_NAME` menjadi "Ayam Klenger" | Nama resmi UMKM klien |
| 2026-12-19 | D4 | Skrip `npm run seed:dummy`: 100 hari data contoh sebelum tanggal pesanan asli pertama, ditandai `client_request_id` `dummy-…`, tanggal yang sudah ada dilewati, modal yang sudah diisi tidak ditimpa | Riwayat cukup untuk prediksi tanpa mengubah data asli; aman dijalankan ulang |
| 2026-12-19 | Deploy | Docker Compose di `~/server/ayam-klenger` homeserver; nginx meneruskan `/` ke `ayam-klenger-app:3000`; AI Service hanya di network internal | Mengikuti pola layanan lain di server; AI tidak terbuka ke publik |
| 2026-12-19 | Deploy | `TRUST_PROXY` (bawaan 0; di server 2) agar pembatas login memakai IP asli pengunjung | Di balik Cloudflare + nginx semua request tampak dari IP proxy, sehingga satu orang bisa mengunci login pemilik |
| 2026-12-28 | PRD 1 | Palet kuning kunyit dan merah sambal, teks minimal 18px (keterangan 16px), tombol minimal 56px, Lilita One untuk judul dan angka penting; menggantikan palet biru dan ukuran revisi 2026-12-18 | Tampilan lama monoton; kontras tetap ≥ 7:1 |
| 2026-12-28 | PRD 1 | Pesanan Baru: kartu bergambar dengan tombol tambah/kurang; tombol Hemat/Jumbo/Lauk melompat ke bagiannya, tidak menyaring | Tiga menu dari kategori mana pun tetap selesai dalam 6 ketukan |
| 2026-12-28 | PRD 1 | Semua halaman memakai nama menu asli dengan label Hemat/Jumbo (usulan nama pendek ditolak); ilustrasi dipakai sampai foto asli tersedia | Keputusan pengguna |
| 2026-12-28 | PRD 1 | Pengingat cadangan di halaman kasir menjadi satu baris yang mengarah ke dashboard | Tombol utama pesanan pertama terlihat tanpa menggulir di 360×720 |
| 2026-12-28 | PRD 1 | Garis tepi warna, label huruf besar, kilau pemuatan, dan kotak huruf di login dihapus; satu ukuran ikon (20px); judul memakai huruf kalimat | Permintaan versi sederhana: hanya menghapus hiasan, susunan halaman tetap |
| 2026-12-28 | PRD 1 | Bila modal hari ini belum diisi, kartu Keuntungan memberi keterangan bahwa angkanya masih sama dengan pemasukan; bila sudah, tampil batang modal dan untung | Modal kosong dihitung Rp0, sehingga untung terlihat terlalu tinggi |
| 2026-12-28 | PRD 1 | Logo sementara (ayam bermata pusing) dan gambar SVG buatan sendiri: tenda di login, uang di kartu Pemasukan, menu terlaris, piring kosong (`web/src/components/Art.tsx`) | Permintaan pengguna; ringan dan tampil tanpa internet. Diganti bila lapak punya logo resmi |

# PROGRESS.md — Laporan Progres Website Ayam Klenger

Acuan tunggal untuk menyusun **laporan** dan **slide pitching**. Semua angka di sini diambil dari kode,
database, dan hasil uji di repositori ini per **19 Desember 2026**. Rincian teknis ada di file yang
dirujuk tiap bagian.

| Butir | Nilai |
|---|---|
| Nama UMKM | **Ayam Klenger** (lapak nasi ayam di sekitar kampus) |
| Alamat website | https://mhaidar.tech |
| Status | Tahap 1 selesai dan berjalan online, ditambah fitur prediksi pemasukan berbasis AI |
| Riwayat commit | `first commit` → `tahap 0 - 4` → `tahap 5-6` → `implement forecasting` |

---

## 1. Masalah yang Diselesaikan

Sumber: `markdown/README.md` bagian 1.

- Pengelola lapak adalah **sepasang suami istri (±40–50 tahun)** yang sekaligus pemilik dan penjaga. Mereka
  terbiasa memakai smartphone untuk keperluan sehari-hari, bukan aplikasi bisnis.
- Pesanan dicatat tanpa nama konsumen dan tanpa struk; semua pesanan dibungkus. Pesanan dikenali dari isi,
  catatan, dan urutan waktu, sehingga antrean mudah tertukar atau terlupa.
- Pembayaran (tunai atau QRIS) baru terjadi saat pesanan diambil, dan ada pesanan yang **tidak diambil**
  sehingga bahan terbuang.
- Pemilik tidak punya gambaran cepat tentang uang masuk, modal, keuntungan, dan menu yang paling laris.

## 2. Solusi: Website Kasir + Dashboard

Satu website yang dibuka dari tablet/laptop dan HP, dengan satu akun pemilik.

| Halaman | Fungsi utama | Spesifikasi |
|---|---|---|
| **Login** | Masuk dengan kata sandi; sesi bertahan 30 hari; nama lapak dan kontak bantuan tampil di layar | `markdown/UI-LOGIN.md` |
| **Kasir – Antrean** | Pesanan tampil per status (Sedang dimasak → Siap diambil → Selesai), lama menunggu diberi warna peringatan, diperbarui otomatis tiap 5 detik di semua perangkat | `markdown/UI-KASIR.md` bagian 3 |
| **Kasir – Pesanan baru** | Pilih dari 14 menu (Paket Hemat, Paket Jumbo, Lauk & Tambahan), atur jumlah, tambah catatan; draf tersimpan; aman dari pesanan ganda saat tombol ditekan dua kali atau jaringan putus | `markdown/UI-KASIR.md` bagian 4 |
| **Kasir – Selesai & Bayar / Batal** | Menyelesaikan pesanan **wajib** memilih Tunai atau QRIS; membatalkan **wajib** memilih alasan (mis. "Tidak diambil") | `markdown/UI-KASIR.md` bagian 3.4–3.5 |
| **Riwayat** | Daftar pesanan hari ini | `markdown/UI-KASIR.md` bagian 5 |
| **Dashboard** | Kartu Pemasukan, Modal (diisi pemilik), dan Keuntungan hari ini; **Prediksi Pemasukan 7 Hari ke Depan (AI)**; laporan rentang tanggal berisi grafik keuntungan per hari dan 3 menu terlaris | `markdown/UI-DASHBOARD.md`, `docs/DECISIONS.md` fase D2–D4 |
| **Cadangan data** | Satu tombol mengunduh salinan database; pengingat bila belum dicadangkan lebih dari 7 hari | `markdown/API.md` bagian 7 |

Rumus keuangan di dashboard (dihitung di server):

- **Pemasukan (omzet)** = jumlah total pesanan berstatus **Selesai** pada tanggal itu.
- **Modal** = angka uang keluar yang diisi pemilik per tanggal (belum diisi = dihitung Rp0 dan ditandai).
- **Keuntungan** = Pemasukan − Modal.

## 3. Fitur AI: Prediksi Pemasukan 7 Hari

Sumber kode: `server/src/services/dashboard.ts` (fungsi `forecast`), `web/src/dashboard/ForecastChart.tsx`.
Model: repositori `ayam-klenger-ai-service` (dibuat rekan tim), dipakai apa adanya tanpa dilatih ulang.

Alur data:

```text
Database SQLite (pesanan Selesai)
   │  backend menjumlahkan omzet per tanggal, satu baris per tanggal, sampai kemarin
   ▼
Backend aplikasi  ──POST /forecast (header X-API-Key)──▶  AI Service (FastAPI, model Ridge)
   ▲                                                         │ prediksi 7 hari
   └──────────── hanya tanggal + nilai prediksi ◀────────────┘
   ▼
Dashboard: grafik garis "Prediksi Pemasukan 7 Hari ke Depan"
```

- **Endpoint:** `GET /api/dashboard/forecast`, wajib login. Browser tidak pernah menghubungi AI Service
  secara langsung.
- **Syarat data:** minimal **28 hari berjualan**. Bila kurang, dashboard menampilkan pesan "riwayat belum cukup".
- **Hari tutup:** tanggal tanpa penjualan tidak dikirim sebagai 0, supaya tidak terbaca sebagai anomali.
- **Kondisi tampilan:** skeleton saat memuat, grafik, riwayat belum cukup, layanan tidak tersedia, prediksi
  kosong, dan error umum. Tidak ada data palsu sebagai cadangan; prediksi Rp0 tetap tampil sebagai Rp0.
- **Tampilan:** sumbu X tanggal (`20 Des`), sumbu Y Rupiah, titik di setiap tanggal, tooltip saat diarahkan
  atau diketuk, responsif di laptop dan HP.

**Mengapa judulnya "Pemasukan", bukan "Keuntungan":** model hanya memprediksi omzet (uang masuk).
Modal hari-hari ke depan belum diketahui, jadi hasilnya tidak bisa disebut keuntungan tanpa mengarang
angka. Di layar tertulis "Belum dikurangi modal, jadi bukan prediksi keuntungan."

## 4. Arsitektur dan Teknologi

| Lapisan | Teknologi |
|---|---|
| Tampilan | React + Vite + TypeScript, React Router; grafik SVG buatan sendiri (tanpa pustaka/CDN) |
| Server | Node.js + Express 5 + TypeScript; melayani API dan tampilan dari satu proses |
| Database | SQLite (satu file) lewat Knex.js; migrasi otomatis saat server menyala |
| Keamanan | Kata sandi di-hash bcrypt, sesi di cookie `httpOnly`, pembatas percobaan login (5 kali gagal / 15 menit) |
| AI | Python + FastAPI + scikit-learn (Ridge Regression), dipanggil server lewat jaringan internal |
| Deploy | Docker Compose di homeserver → nginx (reverse proxy) → Cloudflare Tunnel → `mhaidar.tech` |

Rincian: `markdown/README.md` bagian 3, `markdown/SCHEMA.md`, `markdown/API.md`.

### Deploy (19 Desember 2026)

```text
Pengunjung ──HTTPS──▶ Cloudflare ──Tunnel──▶ homeserver:80 (container nginx)
                                                  │ network "homeserver"
                                                  ▼
                                    ayam-klenger-app:3000  (kasir + dashboard)
                                                  │ network internal
                                                  ▼
                                    ayam-klenger-ai:8000   (tidak terbuka ke publik, wajib token)
```

- Folder server: `~/server/ayam-klenger/` (`app/`, `ai-service/`, `data/`, `docker-compose.yml`, `.env`).
- Database dan backup disimpan di `data/` sehingga tetap ada saat container dibuat ulang.
- Berkas deploy di repo: `Dockerfile`, `.dockerignore`, `deploy/docker-compose.yml`, `deploy/ai-service.Dockerfile`.

## 5. Kronologi Pengerjaan

Kode fase merujuk ke kolom "Fase" di `docs/DECISIONS.md` (115 keputusan tercatat sampai fase D3, ditambah fase D4 dan Deploy).

| Fase | Pekerjaan | Hasil |
|---|---|---|
| 0 | Uji lingkungan: Express + SQLite di laptop, dibuka dari HP | `docs/ENVIRONMENT.md` |
| 1 | Database: migrasi, 14 menu, akun awal lewat skrip | Constraint database diuji |
| 2a–2c | Backend: login, menu, pesanan, alur status, pencegahan pesanan ganda | Uji otomatis semua endpoint |
| 3a–3b | Halaman login | Halaman lain terkunci tanpa login |
| 4a–4c | Halaman kasir: antrean, pesanan baru, bayar, batal, riwayat | Bisa dipakai di lebar tablet dan HP |
| 5a–5c | Dashboard dan cadangan data | Angka dashboard dicocokkan dengan data uji |
| R, R2 | Penyempurnaan tampilan: garis, jarak, ikon, ukuran tombol, tata letak HP | Pedoman desain `README.md` bagian 5 |
| D2–D3 | Revisi dashboard dari pemilik produk: modal harian, keuntungan = pemasukan − modal, filter rentang tanggal, grafik interaktif | Susunan dashboard sekarang |
| D4 | Prediksi pemasukan AI, data contoh 100 hari, tombol Filter selebar area, nama "Ayam Klenger" | Bagian 3 dokumen ini |
| Deploy | Docker + nginx + Cloudflare Tunnel | https://mhaidar.tech |

## 6. Pengujian

| Jenis | Hasil |
|---|---|
| Uji otomatis server (Vitest + Supertest) | **187 lulus** dalam 8 berkas: auth, pesanan, perubahan pesanan, dashboard (termasuk prediksi), backup, skema, pengguna, penyajian web |
| Uji otomatis tampilan (Vitest) | **63 lulus** dalam 8 berkas: keranjang, format Rupiah/tanggal, periode, klien API, jam, backup, ringkasan |
| Build produksi | Lulus (`npm run build`) |
| Uji ujung ke ujung prediksi | Backend → AI Service sungguhan dengan 101 hari data: HTTP 200, 7 hari prediksi |
| Uji tampilan di browser | Lebar 1280px dan 390px: urutan komponen benar, tanpa geser ke samping, tooltip benar, filter berfungsi |
| Uji online | `https://mhaidar.tech`: halaman, aset, dan API membalas normal; AI Service tidak bisa diakses dari luar |

Cara menjalankan uji: `npm test` dari folder akar.

### Data contoh untuk demo

Skrip `npm run seed:dummy` (`server/scripts/seed-dummy.ts`) membuat **100 hari** penjualan berturut-turut
(9 Sep – 17 Des 2026) lewat tabel yang sama dengan aplikasi. Data contoh ditandai `client_request_id`
berawalan `dummy-` dan aman dijalankan ulang (tidak dobel).

| Pemeriksaan | Hasil |
|---|---|
| Hari / pesanan / baris item | 100 hari / 1.095 pesanan (4–18 per hari) / 1.691 item, semua 14 menu terpakai |
| Pemasukan harian | Rp149.000 – Rp441.000 |
| Modal harian | Rp205.000 – Rp400.000 |
| Keuntungan harian | −Rp238.000 s.d. Rp216.000 (50 hari rugi karena modal contoh ≥ Rp200 ribu) |
| Integritas | 0 item yatim, 0 total tidak cocok, cek foreign key bersih |

> Untuk laporan dan slide: sebutkan bahwa angka dashboard pada demo berasal dari **data contoh**, bukan
> penjualan asli lapak. Data asli baru ada sejak 18 Des 2026.

## 7. Keterbatasan (disampaikan jujur)

- **Prediksi hanya pemasukan**, bukan keuntungan (lihat bagian 3).
- **Hari libur ditentukan model**: model menyimpan hari Minggu sebagai hari tutup, sehingga hari Minggu
  selalu diprediksi Rp0 walaupun lapak berjualan.
- **Akurasi masih terbatas**: model memakai fitur "omzet tahun lalu", dan README AI Service menyarankan
  sekitar 400 hari riwayat. Data yang ada baru ±100 hari, dan pada uji dengan data contoh prediksi
  cenderung lebih rendah dari rata-rata aktual.
- **Butuh internet** untuk versi online. Spesifikasi awal menargetkan tablet tanpa internet (Fase T);
  versi online di `mhaidar.tech` adalah pilihan deploy yang berbeda.
- **Satu akun, satu lapak**: belum ada peran karyawan atau beberapa cabang.
- Menu dan harga diubah lewat skrip, belum lewat halaman admin.

## 8. Rencana Lanjutan

Diambil dari daftar "Tidak masuk Tahap 1" (`markdown/README.md` bagian 2) dan keterbatasan di atas:

- Pengelolaan menu dan harga dari halaman admin.
- Prediksi keuntungan setelah ada pola modal yang cukup, atau prediksi modal dari AI Service.
- Melatih ulang model setelah riwayat penjualan asli mencapai ±1 tahun.
- Menampilkan kembali kartu "pesanan tidak diambil" (disembunyikan sementara pada revisi D2).
- Fase T: menjalankan server di tablet Android untuk pemakaian tanpa internet.

## 9. Bahan Slide Pitching (urutan saran)

1. **Masalah**: pencatatan manual, antrean tertukar, pesanan tidak diambil, tidak tahu untung-rugi (bagian 1).
2. **Pengguna**: pasangan pemilik 40–50 tahun → desain huruf besar, tombol besar, bahasa sehari-hari.
3. **Solusi**: kasir antrean + dashboard + cadangan data (bagian 2); tangkapan layar halaman Kasir dan Dashboard.
4. **Nilai tambah AI**: grafik prediksi pemasukan 7 hari (bagian 3), dengan penjelasan jujur tentang batasannya.
5. **Teknologi & arsitektur**: diagram deploy (bagian 4).
6. **Bukti kualitas**: 250 uji otomatis lulus, uji di laptop dan HP, sudah online (bagian 6).
7. **Rencana ke depan** (bagian 8) dan **demo langsung** di https://mhaidar.tech.

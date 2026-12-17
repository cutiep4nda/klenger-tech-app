# UI-DASHBOARD.md — Halaman Dashboard

Baca `README.md` bagian 5 (Pedoman Desain) lebih dulu. Endpoint: `API.md` bagian 6–7. Rumus: `SCHEMA.md` bagian 5.

## 1. Tujuan

Membantu pemilik (pasangan 40–50 tahun, bukan analis data) menjawab pertanyaan sederhana:

1. **Berapa uang yang masuk** dan berapa pesanan yang selesai?
2. **Berapa perkiraan keuntungannya?**
3. **Menu apa yang paling laris?**
4. **Berapa pesanan yang lupa diambil** (bahan terbuang)?

Dashboard dibaca, bukan dioperasikan. Prioritas: angka besar, kalimat jelas, grafik sederhana. Hindari tampilan analitik rumit (tidak ada filter berlapis, tidak ada beberapa grafik berdampingan yang saling bersaing).

## 2. Rute

`/dashboard` (satu halaman, bergulir vertikal). Bilah navigasi sama dengan halaman kasir (`UI-KASIR.md` bagian 2).

## 3. Pemilih Periode

Di bagian paling atas, deretan tombol pilihan besar (satu terpilih, ditandai jelas):

**[ Hari ini ]  [ 7 hari terakhir ]  [ Bulan ini ]  [ Pilih tanggal ]**

- Default: **Hari ini**.
- "7 hari terakhir" = 6 hari sebelumnya + hari ini. "Bulan ini" = tanggal 1 sampai hari ini (WIB). "Hari ini" selalu diambil dari `today` milik server (`API.md` bagian 1), bukan dari jam perangkat.
- "Pilih tanggal" menampilkan dua kolom tanggal (dari – sampai) memakai input tanggal bawaan peramban dan tombol **Tampilkan**. Validasi: "sampai" tidak boleh sebelum "dari"; maksimal 366 hari; tidak boleh tanggal masa depan.
- Di bawah pemilih tampilkan teks periode yang dipakai, mis. "Menampilkan: 11–17 Desember 2026" (format tanggal Indonesia, nama bulan dalam huruf).
- Semua angka di halaman mengikuti periode ini dan diambil lewat `from`/`to` (`API.md` bagian 6).

## 4. Susunan Halaman (dari atas ke bawah)

### 4.1 Kartu Ringkasan

Empat kartu besar (2×2 pada HP, 4 sebaris pada tablet landscape). Tiap kartu: label kecil jelas di atas, angka besar (≥ 32px, tebal), keterangan satu baris di bawah.

| Kartu | Label | Angka | Keterangan |
|---|---|---|---|
| 1 | **Uang masuk** (omzet) | `Rp1.250.000` | "dari pesanan yang sudah selesai" |
| 2 | **Pesanan selesai** | `96` | "rata-rata Rp13.021 per pesanan" |
| 3 | **Perkiraan keuntungan** | `Rp520.000` | "sekitar 41,6% dari uang masuk" |
| 4 | **Tidak diambil** | `3 pesanan` | "senilai Rp41.000 (tidak dihitung sebagai uang masuk)" |

- Istilah "omzet" boleh ditulis dalam kurung sebagai penjelas, tetapi label utama memakai bahasa sehari-hari seperti di atas.
- Kartu "Perkiraan keuntungan" harus memuat kata **perkiraan**, karena dihitung dari modal (HPP) tetap per menu. Sediakan ikon "?" berlabel teks **Apa ini?** yang membuka penjelasan satu kalimat: "Perkiraan keuntungan = uang masuk dikurangi modal bahan menurut harga modal tiap menu."
- Kartu "Tidak diambil" bergaya netral-peringatan (oranye tua), bukan merah menakutkan. Bila 0: "Tidak ada. Bagus!".
- Bila periode tidak punya pesanan selesai: tampilkan pesan "Belum ada pesanan selesai pada periode ini." di atas kartu dan semua angka `0` (bukan kosong).

### 4.2 Grafik Uang Masuk per Hari

- Satu **grafik batang** sederhana (`GET /api/dashboard/daily`), sumbu x = tanggal, sumbu y = Rupiah. Satu warna saja.
- Label sumbu dan angka ≥ 14px (di HP boleh menampilkan label tanggal berselang, tetapi sentuhan pada batang menampilkan keterangan "Rabu, 16 Des — Rp85.000 — 7 pesanan").
- Grafik harus **tidak bergantung pada hover**; keterangan bisa dibuka dengan ketukan.
- Beri tautan teks **Lihat sebagai tabel** yang menampilkan data yang sama dalam tabel (Tanggal, Pesanan, Uang masuk, Perkiraan keuntungan), untuk keterbacaan dan aksesibilitas. Untuk periode "Hari ini", sembunyikan grafik (hanya satu batang tidak berguna) dan tampilkan hanya angka.
- Gunakan pustaka grafik ringan yang bisa dikemas **tanpa CDN** (mis. Recharts atau grafik SVG sendiri). Tidak boleh memuat sumber daya dari internet.

### 4.3 Menu Terlaris

- Daftar **peringkat 1–10** (`GET /api/dashboard/top-menus`), diurutkan jumlah terjual.
- Tiap baris: nomor peringkat, **nama menu** (dengan kategori kecil: "Hemat"/"Jumbo"/"Tambahan"), **batang horizontal** proporsional terhadap jumlah terjual, **jumlah porsi** ("63 porsi"), dan di baris kedua kecil "Uang masuk Rp819.000 · Perkiraan keuntungan Rp361.000".
- Pengguna dapat memilih urutan lewat dua tombol besar: **Paling banyak terjual** (default) | **Keuntungan terbesar**. Urutan "Keuntungan terbesar" diurutkan di klien dari nilai `profit` pada respons (minta `limit=20` lalu potong 10).
- Bila tidak ada data: "Belum ada penjualan pada periode ini."

### 4.4 Cadangan Data (Backup)

Kotak di bagian bawah halaman (bukan di bagian atas agar tidak mengganggu):

```
Cadangan data
Terakhir dicadangkan: 3 hari lalu (14 Des 2026, 20:15)
[ SIMPAN CADANGAN DATA ]
```

- Tombol memicu unduhan dari `GET /api/backup` dan setelah sukses memperbarui teks "Terakhir dicadangkan".
- Setelah unduhan, tampilkan petunjuk: "Berkas disimpan di perangkat ini. Kirim juga ke WhatsApp/Google Drive Anda supaya aman bila tablet rusak."
- **Pengingat:** bila `reminder = true` (`GET /api/backup/status`), tampilkan **pita pengingat** di bagian atas **dashboard dan halaman kasir** (pita kuning): "Data belum dicadangkan lebih dari 7 hari. [Simpan cadangan sekarang]". Pita dapat ditutup untuk sisa hari itu: simpan tanggal `today` dari server di `localStorage` (kunci `backupReminderDismissed`), dan tampilkan lagi bila `today` sudah berbeda.
- Bila belum pernah dicadangkan: "Data belum pernah dicadangkan."

## 5. Perilaku Umum

- Data dimuat saat halaman dibuka dan saat periode diganti; tombol **Muat ulang** besar di sudut atas. Tidak perlu polling otomatis.
- Selama memuat: tampilkan kerangka kartu dengan teks "Memuat…" (bukan layar kosong atau putaran tanpa kata).
- Bila gagal memuat: "Data tidak bisa dimuat. Pastikan terhubung ke Wi-Fi yang sama dengan tablet kasir." dengan tombol **Coba lagi**.
- Format angka: pemisah ribuan titik (`Rp1.250.000`), persen dengan koma (`41,6%`), tanggal dalam bahasa Indonesia. Jangan pernah menampilkan angka mentah tak terformat atau notasi ilmiah.
- Perbandingan dengan periode sebelumnya, ekspor Excel/PDF, grafik per jam, dan rincian per metode bayar **tidak** termasuk Tahap 1.

## 6. Tata Letak Responsif

| Lebar | Susunan |
|---|---|
| ≥ 1024px | Kartu 4 sebaris; grafik harian dan menu terlaris berdampingan (grafik lebar ~60%) bila ruang cukup, jika tidak tetap bertumpuk |
| 768–1023px | Kartu 2×2; grafik lalu menu terlaris bertumpuk |
| < 768px | Kartu 2×2 (angka mengecil seperlunya, tetap ≥ 24px) atau 1 kolom; semua bertumpuk; tombol periode boleh berbaris 2×2 |

Tidak ada gulir horizontal pada lebar mana pun, termasuk saat grafik berisi banyak tanggal (grafik meringkas label, bukan melebar).

## 7. Kriteria Penerimaan

- [ ] Empat kartu menampilkan angka yang **sama persis** dengan hitungan manual dari data uji (ikuti rumus `SCHEMA.md` bagian 5).
- [ ] Pesanan yang belum selesai (dimasak/siap diambil) dan yang dibatalkan **tidak** masuk "Uang masuk"; pesanan "Tidak diambil" muncul hanya di kartu 4.
- [ ] Mengganti periode memperbarui semua bagian (kartu, grafik, menu terlaris).
- [ ] Grafik dapat dibaca di HP 360px, keterangan dapat dibuka dengan ketukan, dan tersedia tampilan tabel.
- [ ] Menu terlaris dapat diurutkan berdasarkan jumlah terjual dan berdasarkan keuntungan.
- [ ] Tombol cadangan mengunduh berkas yang dapat dibuka; teks "Terakhir dicadangkan" diperbarui; pita pengingat muncul bila > 7 hari atau belum pernah.
- [ ] Periode tanpa data menampilkan nol dan pesan jelas, tanpa kesalahan.
- [ ] Seluruh halaman bekerja tanpa internet (tidak ada sumber daya dari CDN).
- [ ] Semua teks berbahasa Indonesia sehari-hari; ukuran huruf, tombol, dan kontras sesuai pedoman desain; label "Perkiraan keuntungan" tidak diganti menjadi "Laba" atau istilah akuntansi.

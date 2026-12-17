# UI-KASIR.md — Halaman Kasir

Baca `README.md` bagian 1 (alur bisnis) dan bagian 5 (Pedoman Desain) lebih dulu. Endpoint: `API.md` bagian 4–5. Status dan transisi: `SCHEMA.md` bagian 3.

## 1. Tujuan

Membantu penjaga, yang sekaligus memasak, untuk:
1. memasukkan pesanan baru dengan sangat cepat,
2. melihat antrean pesanan dari yang paling lama,
3. mengubah status: **Sedang dimasak → Siap diambil → Selesai (pilih Tunai (Cash)/QRIS)**,
4. membatalkan pesanan dengan alasan,
5. melihat pesanan yang sudah selesai/batal hari ini.

Waktu adalah hal terpenting: membuat satu pesanan sederhana harus bisa selesai dalam **± 4 ketukan**. Konsumen sedang menunggu di depan lapak.

## 2. Rute dan Navigasi

| Rute | Isi |
|---|---|
| `/kasir` | Halaman utama kasir: antrean + tombol "Pesanan Baru" |
| `/kasir/baru` | Layar pembuatan pesanan (juga dipakai untuk mengedit) |
| `/kasir/riwayat` | Pesanan selesai dan batal hari ini |

Bilah navigasi tetap (atas pada tablet, bawah pada HP) dengan teks besar:
**[ Kasir ]  [ Dashboard ]  [ Keluar ]**. Tujuan aktif ditandai tebal dan bergaris bawah.

## 3. Layar Utama `/kasir` — Antrean

### 3.1 Tata letak

**Tablet (≥ 768px):** dua bagian berdampingan.

```
┌─────────────── Kasir ────────────────────────────────────────────┐
│ [+ PESANAN BARU]  (tombol besar, selalu terlihat, di kiri atas)   │
├───────────────────────────┬──────────────────────────────────────┤
│ SEDANG DIMASAK (3)        │ SIAP DIAMBIL (2)                     │
│ ┌───────────────────────┐ │ ┌──────────────────────────────────┐ │
│ │ #7  · 10:12 · 4 mnt   │ │ │ #5 · 10:02 · 14 mnt              │ │
│ │ 2× Hemat Ayam+Nasi…   │ │ │ 1× Jumbo Ayam                    │ │
│ │ Catatan: sambal pisah │ │ │ [ SELESAI & BAYAR ]              │ │
│ │ [ SIAP DIAMBIL ]      │ │ │ [ Kembali ke dimasak ] [Batalkan]│ │
│ │ [ Ubah ]  [ Batalkan ]│ │ └──────────────────────────────────┘ │
│ └───────────────────────┘ │                                      │
└───────────────────────────┴──────────────────────────────────────┘
```

**HP (< 768px):** dua tab besar di bawah tombol "Pesanan Baru": **Sedang dimasak (3)** dan **Siap diambil (2)**; kartu ditumpuk satu kolom. Jumlah pada tab selalu terlihat. Bila ada pesanan siap diambil sementara tab lain aktif, tab "Siap diambil" menampilkan lencana jumlah.

### 3.2 Kartu pesanan

Isi kartu, berurutan dari atas:
1. **Nomor antrean** (`#7`) besar, **jam masuk** (`10:12`), dan **lama menunggu** ("4 menit lalu"; perbarui tiap menit; dihitung dengan jam server, `API.md` bagian 1, dan tidak pernah ditampilkan negatif). Lama menunggu berubah ke teks tebal oranye bila > 15 menit dan merah bila > 30 menit **hanya untuk "Sedang dimasak"**, agar pesanan lama tidak terlewat. Nomor antrean hanyalah penanda internal untuk penjaga.
2. **Daftar item**: `2× Ayam + Nasi + Lalap + Sambal` (nama lengkap; boleh terpotong 2 baris, tidak disingkat sendiri oleh sistem). Sertakan nama kategori kecil di atas nama bila perlu membedakan Hemat dan Jumbo ("Hemat" / "Jumbo").
3. **Catatan** (bila ada), bergaya menonjol (kotak kuning pucat + ikon + kata "Catatan:").
4. **Total harga** (`Rp28.000`).
5. **Tombol aksi** (lihat 3.3).

Kartu diurutkan **dari paling lama ke paling baru** dalam masing-masing kelompok (sesuai `GET /api/orders?active=true`).

### 3.3 Tombol aksi per status

| Status | Tombol utama (besar, penuh) | Tombol sekunder |
|---|---|---|
| Sedang dimasak | **SIAP DIAMBIL** | Ubah, Batalkan |
| Siap diambil | **SELESAI & BAYAR** | Kembali ke dimasak, Ubah catatan, Batalkan |

- **SIAP DIAMBIL**: langsung memanggil `POST /api/orders/:id/ready`, **tanpa** dialog konfirmasi. Setelah berhasil, tampilkan banner di bagian atas selama 6 detik: "Pesanan #7 siap diambil. [Batalkan perubahan]". "Batalkan perubahan" memanggil `back-to-cooking`.
- **SELESAI & BAYAR**: membuka **kotak pilihan pembayaran** (3.4).
- **Batalkan**: membuka dialog pembatalan (3.5).
- **Ubah** (hanya Sedang dimasak): membuka `/kasir/baru?edit=<id>` dengan isi pesanan terisi sebelumnya (4.4). Saat "Siap diambil", tombolnya **Ubah catatan** saja (dialog kecil dengan satu kolom teks).
- Tombol sekunder bergaya lebih ringan (garis tepi), tetapi tetap ≥ 56px tingginya dan terpisah ≥ 12px dari tombol utama agar tidak salah tekan.

### 3.4 Kotak "Selesai & Bayar"

Dialog di tengah layar (layar penuh di HP):

```
Pesanan #5 — Rp15.000
Pembayaran diterima dengan:

[   TUNAI (CASH)   ]
[       QRIS       ]

[ Kembali ]
```

- Dua tombol sangat besar, bertulisan jelas. **Tidak ada pilihan bawaan**; pengguna harus memilih sendiri (agar pencatatan akurat).
- Memilih salah satu langsung memanggil `POST /api/orders/:id/complete` dan menutup dialog. Tidak ada kolom uang diterima atau kembalian di Tahap 1.
- Sukses: banner 6 detik "Pesanan #5 selesai, dibayar QRIS. [Batalkan perubahan]" (atau "dibayar Tunai (Cash)" sesuai pilihan). "Batalkan perubahan" memanggil `reopen`.
- Total dan isi ringkas pesanan ditampilkan di dialog agar penjaga memastikan pesanan yang benar.

### 3.5 Dialog Pembatalan

```
Batalkan pesanan #7?
Pilih alasannya:

( ) Tidak diambil
( ) Konsumen batal
( ) Salah input
( ) Lainnya   → [kolom keterangan wajib]

[ YA, BATALKAN ]   [ Kembali ]
```

- Alasan wajib dipilih; tombol "Ya, batalkan" nonaktif sampai ada pilihan. Bila "Lainnya", keterangan wajib diisi.
- Padanan `reason`: Tidak diambil = `not_picked_up`, Konsumen batal = `customer_cancelled`, Salah input = `input_mistake`, Lainnya = `other`.
- Tombol "Ya, batalkan" berwarna merah tua; "Kembali" adalah tombol default fokus.
- Sukses: banner 6 detik "Pesanan #7 dibatalkan. [Pulihkan]" yang memanggil `restore`.

### 3.6 Pembaruan Otomatis

- Pita pengingat cadangan data (kuning, dapat ditutup untuk hari itu) ditampilkan di atas antrean bila `GET /api/backup/status` mengembalikan `reminder = true`. Detail: `UI-DASHBOARD.md` bagian 4.4. Pita tidak boleh menutupi tombol "Pesanan Baru".

- Muat ulang antrean setiap **5 detik** (polling) dan saat jendela kembali aktif. Jangan mengosongkan layar saat memuat; ganti data diam-diam.
- Bila pemuatan gagal 3 kali berturut-turut, tampilkan pita di atas: "Tidak terhubung ke tablet kasir. Mencoba lagi…" dan tetap tampilkan data terakhir. Hilangkan pita saat pulih.
- Pesanan baru yang masuk dari perangkat lain muncul di antrean tanpa memuat ulang halaman. Bila ada pesanan baru dari perangkat lain, boleh memutar satu bunyi singkat **hanya bila** pengaturan suara aktif (default mati; di luar lingkup Tahap 1 bila rumit).
- Bila aksi gagal dengan `INVALID_TRANSITION` (diubah di perangkat lain), tampilkan pesan dari server dan muat ulang antrean.
- Keadaan kosong: "Belum ada pesanan. Tekan **Pesanan Baru** untuk memulai."

## 4. Layar Pembuatan Pesanan `/kasir/baru`

### 4.1 Tata letak

**Tablet:** dua kolom. Kiri (sekitar 60%): pilihan menu. Kanan (sekitar 40%): ringkasan pesanan (keranjang) dengan tombol simpan.

**HP:** menu penuh layar; di bawah ada bilah tetap "**2 item · Rp28.000 — LIHAT PESANAN**" yang membuka ringkasan pesanan (tampilan penuh) berisi tombol simpan.

### 4.2 Pilihan menu

- Menu dikelompokkan per kategori dengan judul kategori yang jelas (**Paket Hemat**, **Paket Jumbo**, **Lauk & Tambahan**), terbaca sekaligus tanpa tab tersembunyi (gulir vertikal). Alternatif untuk HP: tab kategori besar di atas yang tetap menempel saat menggulir.
- Setiap menu adalah **tombol besar** (kartu) berisi **nama lengkap** dan **harga**. Satu ketukan menambah **1** ke keranjang. Pada kartu yang sudah ada di keranjang, tampil lencana jumlah ("2") di sudut kartu.
- Tidak ada foto menu, tidak ada pencarian, tidak ada filter. (Hanya 14 menu.)
- Ketukan cepat berulang pada menu yang sama menaikkan jumlah dengan benar (tanpa melewatkan atau menggandakan ketukan).

### 4.3 Ringkasan pesanan (keranjang)

Per baris: nama menu, **tombol [ − ]**, jumlah, **tombol [ + ]**, subtotal. Tombol − dan + berukuran besar (≥ 56px). Mengurangi hingga 0 menghapus baris (tanpa konfirmasi karena mudah ditambah kembali). Tersedia juga tombol teks **Hapus** per baris.

Di bawah baris: **kolom Catatan** (opsional, satu baris yang dapat melebar, maks 200 karakter, label "Catatan (boleh dikosongkan)", contoh placeholder "mis. sambal dipisah"), lalu **TOTAL** dengan huruf paling besar di layar, lalu tombol utama:

- Mode baru: **MASUKKAN KE ANTREAN**
- Mode ubah: **SIMPAN PERUBAHAN**

Tombol utama nonaktif bila keranjang kosong. Tombol sekunder **Batal** (kembali ke antrean). Bila keranjang berisi tetapi pengguna menekan Batal atau tombol kembali, tampilkan konfirmasi: "Pesanan yang sedang disusun akan dihapus. Lanjutkan?" (**Hapus pesanan** / **Lanjut menyusun**).

### 4.4 Setelah disimpan

Kembali ke `/kasir` dan tampilkan banner 6 detik: "Pesanan #8 masuk antrean." Pesanan baru muncul di bagian "Sedang dimasak" paling bawah. Tidak ada struk dan tidak ada dialog tambahan.

Mode ubah: hanya tersedia untuk pesanan `cooking`. Bila pesanan sudah berubah status di perangkat lain saat menyimpan (`ORDER_NOT_EDITABLE`), tampilkan: "Pesanan ini sudah tidak bisa diubah" dan kembali ke antrean.

### 4.5 Draf

Keranjang yang belum disimpan dipertahankan di `sessionStorage` (aman bila halaman termuat ulang atau sesi habis; lihat `UI-LOGIN.md`). Draf pesanan baru juga menyimpan `client_request_id`-nya (`API.md` bagian 5) agar percobaan ulang memakai ID yang sama. Dihapus setelah disimpan atau dibatalkan.

## 5. Riwayat Hari Ini `/kasir/riwayat`

- Daftar pesanan hari ini (WIB) berstatus **Selesai** dan **Dibatalkan**, terbaru di atas (`GET /api/orders?date=today&status=done,cancelled`).
- Tiap baris: nomor, jam, isi ringkas, total, **Dibayar Tunai (Cash)** / **Dibayar QRIS** atau **Dibatalkan — alasan**.
- Di bagian atas: ringkasan sederhana hari ini — **Jumlah pesanan selesai**, **Total uang masuk**, dan rincian **Tunai (Cash): Rp… / QRIS: Rp…** (berguna mencocokkan uang laci dengan mutasi QRIS). Dihitung di klien dari daftar pesanan berstatus Selesai (`total` dan `payment_method` sudah ada di setiap pesanan). Jumlah "Total uang masuk" harus sama dengan kartu "Uang masuk" di dashboard untuk periode Hari ini.
- Aksi koreksi (hanya untuk pesanan hari ini; pesanan kemarin sudah lewat tutup buku, `SCHEMA.md` 3.1): pesanan Selesai → **Buka kembali** (`reopen`, kembali ke Siap diambil); pesanan Dibatalkan → **Pulihkan** (`restore`). Keduanya dengan konfirmasi singkat.
- Tidak ada pencarian atau paginasi; volume harian kecil.

## 6. Istilah di UI (gunakan persis)

| Internal | Tampilan |
|---|---|
| `cooking` | Sedang dimasak |
| `ready` | Siap diambil |
| `done` | Selesai |
| `cancelled` | Dibatalkan |
| `cash` | Tunai (Cash) |
| `qris` | QRIS |
| `not_picked_up` | Tidak diambil |
| `customer_cancelled` | Konsumen batal |
| `input_mistake` | Salah input |
| `other` | Lainnya |

## 7. Penanganan Kesalahan

Teks pesan dipilih berdasarkan `error.code` (`API.md` bagian 1):

| `error.code` | Teks di layar | Lalu |
|---|---|---|
| `INVALID_TRANSITION` | "Pesanan ini baru saja diubah di perangkat lain. Layar akan diperbarui." | Muat ulang antrean |
| `ORDER_NOT_EDITABLE` | "Pesanan ini sudah tidak bisa diubah." | Kembali ke antrean |
| `ORDER_LOCKED` | "Pesanan dari hari sebelumnya sudah ditutup dan tidak bisa diubah lagi." | Muat ulang antrean |
| `VALIDATION_ERROR` | Pesan per kolom di dekat kolomnya | Tetap di layar |
| Kode lain / `INTERNAL` | "Ada masalah di tablet kasir. Coba lagi sebentar lagi." | Tetap di layar |

Semua kegagalan menampilkan pesan dalam bahasa awam, bukan kode. Bila aksi gagal karena jaringan, tombol kembali aktif dan pesan "Gagal menyimpan. Periksa koneksi ke tablet kasir, lalu coba lagi." muncul; **data di layar tidak hilang**. Cegah klik ganda: tombol aksi nonaktif sementara permintaan berjalan, dan setiap pembuatan pesanan memakai `client_request_id` yang sama saat dicoba ulang sehingga server tidak membuat pesanan ganda walau respons sebelumnya hilang (`API.md` bagian 5).

## 8. Kriteria Penerimaan

- [ ] Pesanan sederhana (1 menu) dapat dibuat dalam ≤ 4 ketukan dari layar antrean.
- [ ] Antrean menampilkan dua kelompok, urut paling lama di atas, dengan lama menunggu yang diperbarui.
- [ ] Setelah pukul 24.00 WIB (jam server), pesanan kemarin yang masih Sedang dimasak/Siap diambil hilang dari antrean pada polling berikutnya, dan riwayat berganti ke tanggal baru.
- [ ] Alur Sedang dimasak → Siap diambil → Selesai berfungsi; Selesai **tidak bisa** tanpa memilih Tunai (Cash)/QRIS.
- [ ] Banner "Batalkan perubahan" mengembalikan status dengan benar dalam 6 detik.
- [ ] Pembatalan mewajibkan alasan; alasan "Lainnya" mewajibkan keterangan; "Pulihkan" berfungsi pada hari yang sama.
- [ ] Mengubah pesanan hanya saat Sedang dimasak; saat Siap diambil hanya catatan.
- [ ] Pesanan yang dibuat di HP muncul di tablet (dan sebaliknya) dalam ≤ 10 detik tanpa muat ulang manual.
- [ ] Tidak ada pesanan ganda saat tombol ditekan dua kali cepat.
- [ ] Riwayat hari ini menampilkan total Tunai (Cash) dan QRIS yang sesuai dengan data.
- [ ] Semua teks sesuai tabel istilah, berbahasa Indonesia; semua tombol ≥ 56px; teks ≥ 18px.
- [ ] Layak dipakai di tablet (landscape dan portrait) dan HP 360px tanpa gulir horizontal.
- [ ] Tidak ada fitur struk, nama pelanggan, atau tipe makan.

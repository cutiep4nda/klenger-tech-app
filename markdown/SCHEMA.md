# SCHEMA.md — Skema Database

Database: **SQLite**, diakses lewat **Knex.js** (migrasi di `server/migrations/`). Hanya kode di lapisan repository yang boleh mengetahui nama kolom dan driver.

Sumber skema: struktur data dummy `transaksi_bersih.csv` (tabel datar) yang dinormalisasi, ditambah kebutuhan alur antrean (status, pembatalan, nomor antrean).

## 1. Pemetaan dari CSV ke Tabel

| Kolom CSV | Tujuan di skema |
|---|---|
| `id_transaksi` (`TRX202605310007`) | `orders.order_code` |
| `tanggal`, `jam` | `orders.created_at` (UTC) dan `orders.business_date` (WIB) |
| `metode_pembayaran` | `orders.payment_method` (kosong sampai Selesai) |
| `id_detail` (`DTL000010`) | digantikan `order_items.id` (tidak perlu dipertahankan) |
| `id_menu` (`M004`) | `menus.id` dan `order_items.menu_id` |
| `menu` | `menus.name` (tanpa awalan kategori) dan `order_items.menu_name` (snapshot) |
| `kategori` | `categories.name` |
| `jumlah` | `order_items.qty` |
| `harga` | `menus.price` dan `order_items.unit_price` (snapshot) |
| `hpp_satuan` | `menus.hpp` dan `order_items.unit_hpp` (snapshot) |
| `total` | `order_items.line_total`; jumlahnya = `orders.total` |
| `total_hpp` | `order_items.line_hpp`; jumlahnya = `orders.total_hpp` |
| `estimasi_keuntungan` | **tidak disimpan**; dihitung `total - total_hpp` |

Kolom turunan (total, HPP, keuntungan) di item disimpan sebagai snapshot agar laporan lama tidak berubah bila harga menu diubah kelak.

## 2. Tabel

### 2.1 `users`
Hanya satu baris di Tahap 1 (pemilik sekaligus penjaga).

| Kolom | Tipe | Aturan |
|---|---|---|
| `id` | INTEGER PK AUTOINCREMENT | |
| `username` | TEXT NOT NULL UNIQUE | |
| `display_name` | TEXT NOT NULL | Nama yang tampil, mis. "Bu Sari" |
| `password_hash` | TEXT NOT NULL | Hash bcrypt (paket `bcryptjs`) dari kata sandi |
| `created_at` | TEXT NOT NULL | ISO 8601 UTC |

### 2.2 `categories`

| Kolom | Tipe | Aturan |
|---|---|---|
| `id` | INTEGER PK | |
| `name` | TEXT NOT NULL UNIQUE | |
| `sort_order` | INTEGER NOT NULL | urutan tampil |

### 2.3 `menus`

| Kolom | Tipe | Aturan |
|---|---|---|
| `id` | TEXT PRIMARY KEY NOT NULL | Kode `M001`…`M014`, `CHECK (id GLOB 'M[0-9][0-9][0-9]')`. `NOT NULL` wajib ditulis: di SQLite, PRIMARY KEY bertipe TEXT tetap menerima NULL bila tidak ditulis |
| `category_id` | INTEGER NOT NULL FK → `categories.id` | |
| `name` | TEXT NOT NULL | Nama tanpa awalan kategori |
| `price` | INTEGER NOT NULL | Rupiah, `CHECK (price > 0)` |
| `hpp` | INTEGER NOT NULL | Rupiah, `CHECK (hpp >= 0)` |
| `is_active` | INTEGER NOT NULL DEFAULT 1 | `CHECK (is_active IN (0,1))`. 0 = disembunyikan dari kasir, riwayat tetap utuh |
| `sort_order` | INTEGER NOT NULL | urutan tampil dalam kategori |

### 2.4 `orders`

| Kolom | Tipe | Aturan |
|---|---|---|
| `id` | INTEGER PK AUTOINCREMENT | |
| `order_code` | TEXT NOT NULL UNIQUE | `TRX` + `YYYYMMDD` + nomor antrean 4 digit, mis. `TRX202612170007` |
| `client_request_id` | TEXT NOT NULL UNIQUE | ID unik buatan klien untuk satu kali penyimpanan pesanan baru; mencegah pesanan ganda bila permintaan dikirim ulang. Lihat `API.md` bagian 5 |
| `business_date` | TEXT NOT NULL | `YYYY-MM-DD` dalam WIB; tanggal pesanan **dibuat** |
| `queue_number` | INTEGER NOT NULL | Urut per `business_date`, mulai 1. `UNIQUE (business_date, queue_number)` |
| `status` | TEXT NOT NULL | `cooking`, `ready`, `done`, `cancelled`. Lihat bagian 3 |
| `payment_method` | TEXT NULL | `cash` atau `qris`. Wajib terisi **jika dan hanya jika** `status = 'done'` |
| `note` | TEXT NULL | Catatan bebas, maks. 200 karakter |
| `total` | INTEGER NOT NULL | Jumlah `order_items.line_total` |
| `total_hpp` | INTEGER NOT NULL | Jumlah `order_items.line_hpp` |
| `cancel_reason` | TEXT NULL | `not_picked_up`, `customer_cancelled`, `input_mistake`, `other`. Wajib terisi jika dan hanya jika `status = 'cancelled'` |
| `cancel_note` | TEXT NULL | Keterangan tambahan, wajib bila reason = `other` |
| `created_at` | TEXT NOT NULL | UTC |
| `ready_at` | TEXT NULL | UTC, saat menjadi `ready` |
| `completed_at` | TEXT NULL | UTC, saat menjadi `done` |
| `cancelled_at` | TEXT NULL | UTC, saat menjadi `cancelled` |
| `updated_at` | TEXT NOT NULL | UTC |
| `created_by` | INTEGER NOT NULL FK → `users.id` | |

Constraint (CHECK) yang harus ada:

```sql
CHECK (status IN ('cooking','ready','done','cancelled'))
CHECK (payment_method IS NULL OR payment_method IN ('cash','qris'))
CHECK ((status = 'done') = (payment_method IS NOT NULL))
CHECK ((status = 'cancelled') = (cancel_reason IS NOT NULL))
CHECK (cancel_reason IS NULL OR cancel_reason IN ('not_picked_up','customer_cancelled','input_mistake','other'))
CHECK (total >= 0 AND total_hpp >= 0)
CHECK (cancel_reason IS NOT 'other' OR length(trim(cancel_note)) > 0)
CHECK ((status = 'done') = (completed_at IS NOT NULL))
CHECK ((status = 'cancelled') = (cancelled_at IS NOT NULL))
CHECK (note IS NULL OR length(note) <= 200)
CHECK (length(business_date) = 10)
```

**Cara membuat tabel:** tabel `orders` dan `menus` dibuat dengan **SQL mentah** (`knex.raw('CREATE TABLE …')`) di migrasi, bukan lewat schema builder Knex. Alasannya, schema builder Knex membuat ulang tabel SQLite saat `ALTER` dan CHECK tingkat tabel bisa hilang tanpa peringatan. Uji Fase 1 harus membuktikan setiap CHECK di atas menolak data yang melanggar.

Indeks: `(business_date, status)`, `(status, created_at)`, `(completed_at)`. `client_request_id` sudah ber-indeks lewat `UNIQUE`.

### 2.5 `order_items`

| Kolom | Tipe | Aturan |
|---|---|---|
| `id` | INTEGER PK AUTOINCREMENT | |
| `order_id` | INTEGER NOT NULL FK → `orders.id` ON DELETE CASCADE | |
| `menu_id` | TEXT NOT NULL FK → `menus.id` | |
| `menu_name` | TEXT NOT NULL | Snapshot nama saat dipesan |
| `qty` | INTEGER NOT NULL | `CHECK (qty BETWEEN 1 AND 99)` |
| `unit_price` | INTEGER NOT NULL | Snapshot |
| `unit_hpp` | INTEGER NOT NULL | Snapshot |
| `line_total` | INTEGER NOT NULL | = `qty * unit_price` |
| `line_hpp` | INTEGER NOT NULL | = `qty * unit_hpp` |

`UNIQUE (order_id, menu_id)`: item yang sama dalam satu pesanan **digabung** menjadi satu baris (berbeda dari CSV yang punya baris ganda).

### 2.6 `settings`
Penyimpanan pasangan kunci-nilai sederhana.

| Kolom | Tipe |
|---|---|
| `key` | TEXT PK |
| `value` | TEXT NOT NULL |

Kunci yang dipakai di Tahap 1: `last_backup_at` (ISO UTC). Kunci opsional: `qris_image_path`.

### 2.7 `sessions`
Sesi login disimpan di database agar tetap berlaku setelah server dimulai ulang. Aturan pemakaian: `API.md` bagian 1.

| Kolom | Tipe | Aturan |
|---|---|---|
| `id` | TEXT PK NOT NULL | Hash SHA-256 (hex) dari token sesi. Token aslinya hanya ada di cookie, tidak pernah disimpan |
| `user_id` | INTEGER NOT NULL FK → `users.id` ON DELETE CASCADE | |
| `created_at` | TEXT NOT NULL | UTC |
| `expires_at` | TEXT NOT NULL | UTC; sesi tidak berlaku setelah waktu ini |

Indeks: `(expires_at)`. Sesi yang kedaluwarsa dihapus saat server dinyalakan.

## 3. Status Pesanan dan Transisi

```
          (dibuat)
             │
             ▼
        ┌─────────┐   siap    ┌─────────┐  selesai+bayar  ┌────────┐
        │ cooking │ ────────► │  ready  │ ──────────────► │  done  │
        └─────────┘ ◄──────── └─────────┘ ◄────────────── └────────┘
           │  ▲      kembali      │  ▲        koreksi (hari yang sama)
   batalkan│  │pulihkan   batalkan│  │
           ▼  │                   ▼  │
        ┌────────────────────────────────┐
        │           cancelled            │
        └────────────────────────────────┘
```

| Dari | Ke | Syarat |
|---|---|---|
| (baru) | `cooking` | Minimal 1 item |
| `cooking` | `ready` | — |
| `ready` | `cooking` | "Kembali ke dimasak" (koreksi salah tekan) |
| `ready` | `done` | `payment_method` wajib (`cash`/`qris`) |
| `done` | `ready` | Menghapus `payment_method` dan `completed_at` |
| `cooking` / `ready` | `cancelled` | `cancel_reason` wajib |
| `cancelled` | `cooking` | Menghapus data pembatalan |

Transisi lain **ditolak** server dengan `409 INVALID_TRANSITION`.

Edit isi pesanan (item, jumlah, catatan) hanya boleh saat `cooking`. Catatan masih boleh diubah saat `ready`.

### 3.1 Tutup buku harian (batas pukul 24.00 WIB)

Pemilik melakukan tutup buku secara manual pada pukul 24.00 WIB (`README.md` bagian 1). Aplikasi tidak punya tombol tutup buku. Batasnya mengikuti pergantian tanggal WIB pada jam server.

- **Semua perubahan** pada pesanan (setiap transisi di tabel atas dan `PATCH`) hanya boleh bila `business_date` pesanan = **tanggal hari ini WIB menurut jam server**. Bila tidak, server menolak dengan `409 ORDER_LOCKED` **sebelum** memeriksa status.
- Pesanan dari hari sebelumnya, apa pun statusnya, bersifat **final**: tidak ditampilkan di antrean kasir, tidak bisa diubah, dan tetap tersimpan apa adanya di database. Tidak ada proses otomatis yang mengubah statusnya.
- Pesanan yang tertinggal berstatus `cooking` atau `ready` setelah tutup buku tidak dihitung di metrik mana pun (bagian 5), karena dashboard hanya menghitung `done` dan `cancelled` `not_picked_up`.

## 4. Aturan Penomoran

- `queue_number`: per `business_date`, dimulai 1, dialokasikan di dalam **satu transaksi database** (`MAX(queue_number)+1` pada tanggal yang sama) agar tidak bentrok bila dua perangkat membuat pesanan bersamaan. Reset otomatis tiap hari WIB.
- Antrean dibatalkan tidak menggeser nomor; nomor tidak dipakai ulang.
- `business_date` ditentukan dari waktu pembuatan pesanan dalam WIB (`UTC+7`). Pesanan yang dibuat pukul 23:30 WIB tetap tanggal hari itu walau sudah lewat tengah malam UTC.
- Lapak buka paling lambat pukul 24.00 WIB. Bila suatu saat lapak masih menerima pesanan setelah tengah malam, pesanan itu masuk **tanggal WIB saat pesanan dibuat** (hari berikutnya), bukan tanggal lapak dibuka. Nomor antrean juga dimulai lagi dari 1. Tidak ada konsep "hari operasional" yang melewati tengah malam.

## 5. Aturan Perhitungan (satu sumber kebenaran)

Berlaku untuk dashboard. Hanya pesanan `status = 'done'` yang dihitung, dikelompokkan dengan `business_date` (tanggal pesanan dibuat).

| Metrik | Rumus |
|---|---|
| Omzet | `SUM(orders.total)` |
| Jumlah transaksi | `COUNT(orders)` |
| Rata-rata nilai transaksi | `Omzet / Jumlah transaksi` (dibulatkan ke Rupiah terdekat; 0 bila tidak ada transaksi) |
| Keuntungan | `SUM(orders.total - orders.total_hpp)` |
| Margin | `Keuntungan / Omzet * 100` (1 desimal; 0 bila omzet 0) |
| Menu terlaris | `SUM(order_items.qty)` per menu, urut menurun; sertakan omzet dan keuntungan per menu |
| Pesanan tidak diambil | `COUNT` dan `SUM(total)` pesanan `cancelled` dengan `cancel_reason = 'not_picked_up'` (ditampilkan terpisah, **tidak** masuk omzet) |

Keuntungan adalah **estimasi** (berdasar HPP tetap per menu); label di UI harus berbunyi "Perkiraan keuntungan".

## 6. Data Awal (seed)

Hanya menu, kategori, dan satu akun. Tidak ada data transaksi.

### 6.1 Kategori

| id | name | sort_order |
|---|---|---|
| 1 | Paket Hemat | 1 |
| 2 | Paket Jumbo | 2 |
| 3 | Lauk & Tambahan | 3 |

### 6.2 Menu (14 baris, nilai dari CSV)

| id | Kategori | name | price | hpp |
|---|---|---|---|---|
| M004 | Paket Hemat | Ayam + Nasi + Lalap + Sambal + Tahu dan Tempe | 15000 | 8700 |
| M005 | Paket Hemat | Ayam + Nasi + Lalap + Sambal | 13000 | 7300 |
| M006 | Paket Hemat | Ayam | 10000 | 5500 |
| M001 | Paket Jumbo | Ayam + Nasi + Lalap + Sambal + Tahu dan Tempe | 20000 | 11600 |
| M002 | Paket Jumbo | Ayam + Nasi + Lalap + Sambal | 18000 | 10100 |
| M003 | Paket Jumbo | Ayam | 15000 | 8200 |
| M007 | Lauk & Tambahan | Ati Ampela Komplit | 12000 | 6800 |
| M008 | Lauk & Tambahan | Telur Dadar/Ceplok Komplit | 12000 | 6600 |
| M009 | Lauk & Tambahan | Telur Dadar/Ceplok | 5000 | 2500 |
| M010 | Lauk & Tambahan | Ati/Ampela | 5000 | 2600 |
| M011 | Lauk & Tambahan | Nasi | 5000 | 2500 |
| M012 | Lauk & Tambahan | Tahu/Tempe | 1000 | 500 |
| M013 | Lauk & Tambahan | Sambal | 3000 | 1500 |
| M014 | Lauk & Tambahan | Kol Goreng Ekstra | 3000 | 1600 |

`sort_order` dalam kategori mengikuti urutan baris tabel di atas. Nama menu sebaiknya terbaca jelas di layar; "Komplit" pada M007/M008 adalah nama yang dipakai lapak dan **jangan diubah** tanpa konfirmasi tim.

### 6.3 Akun awal

Dibuat lewat skrip `npm run create-user` yang menanyakan username, nama tampilan, dan kata sandi. **Jangan** menulis kredensial di berkas seed.

Aturan kata sandi (diperiksa oleh skrip `create-user`, bukan saat login):

- Kata sandi biasa (huruf, angka, dan simbol boleh), bukan PIN angka.
- Panjang minimal **8 karakter**. Maksimal 72 byte, karena bcrypt mengabaikan sisanya tanpa memberi tahu.
- Skrip menolak kata sandi yang tidak memenuhi aturan dan menjelaskan alasannya.

## 7. Catatan Keamanan dan Integritas

- Semua query memakai parameter (tidak ada penggabungan string).
- Aktifkan `PRAGMA foreign_keys = ON`, `PRAGMA journal_mode = WAL`, dan `PRAGMA busy_timeout = 5000` saat koneksi dibuka. `foreign_keys` dan `busy_timeout` berlaku **per koneksi**, jadi pasang lewat `pool.afterCreate` di konfigurasi Knex, bukan sekali di awal program.
- Total pesanan dihitung ulang di server dari item dan harga di tabel `menus`; angka dari klien tidak dipercaya.
- Operasi multi-tabel (membuat pesanan beserta item, mengedit item) dibungkus transaksi database.

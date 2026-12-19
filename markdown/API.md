# API.md — Kontrak API Backend

Basis: `/api`. Format: JSON (UTF-8), kecuali unduhan backup. Nama status, alasan, dan kolom mengikuti `SCHEMA.md`.

## 1. Konvensi

- **Autentikasi:** semua endpoint selain `POST /api/auth/login` dan `GET /api/health` wajib login; tanpa sesi yang berlaku → `401`.
  - Saat login, server membuat token acak 32 byte (`crypto.randomBytes`), menyimpan **hash SHA-256**-nya ke tabel `sessions` (`SCHEMA.md` 2.7), dan mengirim token asli lewat cookie.
  - Atribut cookie: `HttpOnly; SameSite=Lax; Path=/; Max-Age=2592000` (30 hari). **Jangan** memasang `Secure`, karena aplikasi diakses lewat HTTP di jaringan lokal; cookie `Secure` tidak akan tersimpan.
  - Masa berlaku 30 hari dihitung sejak terakhir dipakai. Agar polling antrean tidak menulis ke database setiap 5 detik, `expires_at` dan cookie hanya diperpanjang bila sisa masa berlakunya kurang dari 29 hari (paling banyak sekali sehari).
  - Logout menghapus baris sesi di database **dan** cookie-nya. Sesi tetap berlaku setelah server dimulai ulang.
- **Waktu:** semua `*_at` dalam ISO 8601 UTC dengan format tetap `YYYY-MM-DDTHH:mm:ss.sssZ` (keluaran `Date.prototype.toISOString()`), supaya perbandingan teks di SQLite selalu benar. Tanggal `business_date` dan parameter `from`/`to` bertipe `YYYY-MM-DD` dalam WIB.
- **Jam server adalah satu-satunya sumber waktu.** Jam HP dan tablet bisa berbeda atau salah, jadi klien **tidak** menghitung "hari ini" dari jam perangkatnya.
  - Server menghitung WIB sebagai UTC + 7 jam tetap (Indonesia tidak memakai jam musim panas), lewat satu modul jam (`server/src/clock.ts`) yang bisa diganti dalam uji. Jangan bergantung pada data zona waktu sistem operasi.
  - `GET /api/health` dan `GET /api/auth/me` mengembalikan `server_time` (UTC) dan `today` (tanggal WIB hari ini, `YYYY-MM-DD`).
  - Klien menyimpan selisih `server_time − jam perangkat` saat memuat aplikasi dan setiap kali polling, lalu memakainya untuk menghitung "hari ini", preset periode dashboard, dan lama menunggu di kartu antrean.
- **Uang:** bilangan bulat Rupiah.
- **Kesalahan:** respons seragam:

```json
{ "error": { "code": "INVALID_TRANSITION", "message": "Pesanan ini tidak bisa diubah ke status tersebut." } }
```

**UI memilih teks pesan berdasarkan `error.code`**, memakai tabel teks di file UI terkait (mis. `UI-LOGIN.md` bagian 4, `UI-KASIR.md` bagian 7). `message` dari server tetap dikirim dalam bahasa Indonesia sehari-hari, tetapi hanya dipakai sebagai cadangan bila UI tidak mengenal kodenya. Bila teks di file ini berbeda dari teks di file UI, **teks di file UI yang berlaku** untuk tampilan.

| HTTP | Kode `error.code` | Arti |
|---|---|---|
| 400 | `VALIDATION_ERROR` | Input tidak valid (sertakan `details` per field) |
| 401 | `UNAUTHENTICATED` | Belum login / sesi habis |
| 401 | `INVALID_CREDENTIALS` | Nama pengguna atau kata sandi salah |
| 404 | `NOT_FOUND` | Data tidak ada |
| 409 | `INVALID_TRANSITION` | Transisi status tidak diizinkan |
| 409 | `ORDER_NOT_EDITABLE` | Pesanan tidak lagi bisa diedit |
| 409 | `ORDER_LOCKED` | Pesanan dari hari sebelumnya; sudah lewat tutup buku dan tidak bisa diubah (`SCHEMA.md` 3.1). Pesan: "Pesanan dari hari sebelumnya sudah ditutup dan tidak bisa diubah lagi." |
| 429 | `TOO_MANY_ATTEMPTS` | Terlalu banyak percobaan login |
| 500 | `INTERNAL` | Kesalahan server (pesan generik, detail hanya di log) |

## 2. Kesehatan

`GET /api/health` → `200 { "status": "ok", "server_time": "…Z", "today": "2026-12-17" }` (tanpa login; dipakai pengecekan server hidup dan sinkron jam, lihat bagian 1).

## 3. Autentikasi

### `POST /api/auth/login`
Body: `{ "username": "string", "password": "string" }`
Sukses `200`: `{ "user": { "id": 1, "username": "sari", "display_name": "Bu Sari" } }` + cookie sesi.
Gagal: `401 INVALID_CREDENTIALS`. Batasi 5 percobaan gagal per 15 menit per alamat IP → `429` (pesan: "Terlalu banyak percobaan. Coba lagi beberapa menit lagi.").

### `POST /api/auth/logout` → `204`, menghapus baris sesi di database dan cookie-nya.

### `GET /api/auth/me` → `200 { "user": { … }, "server_time": "…Z", "today": "2026-12-17" }` atau `401`.

## 4. Menu

### `GET /api/menus`
Mengembalikan menu aktif, dikelompokkan, terurut `sort_order`.

```json
{
  "categories": [
    { "id": 1, "name": "Paket Hemat", "menus": [
        { "id": "M004", "name": "Ayam + Nasi + Lalap + Sambal + Tahu dan Tempe", "price": 15000 }
    ] }
  ]
}
```

`hpp` **tidak** dikirim ke klien kasir.

## 5. Pesanan

Objek pesanan (`Order`):

```json
{
  "id": 42, "order_code": "TRX202612170007", "business_date": "2026-12-17",
  "queue_number": 7, "status": "cooking", "payment_method": null,
  "note": "Sambal dipisah", "total": 28000,
  "cancel_reason": null, "cancel_note": null,
  "created_at": "…Z", "ready_at": null, "completed_at": null, "cancelled_at": null,
  "items": [
    { "menu_id": "M005", "menu_name": "Ayam + Nasi + Lalap + Sambal", "category": "Paket Hemat",
      "qty": 2, "unit_price": 13000, "line_total": 26000 }
  ]
}
```

Catatan: field `total_hpp` / `unit_hpp` **tidak** disertakan pada API pesanan (hanya dipakai di dashboard).
`category` pada item diambil lewat `menus` → `categories`.

### `POST /api/orders` — buat pesanan
Body:

```json
{ "client_request_id": "3f2b8c1e-9d4a-4c7b-8e21-6a0f5d9b7c34",
  "items": [ { "menu_id": "M005", "qty": 2 }, { "menu_id": "M013", "qty": 1 } ], "note": "Sambal dipisah" }
```

Aturan: `client_request_id` wajib (UUID versi 4, 36 karakter); `items` minimal 1; `menu_id` harus ada dan aktif; `menu_id` ganda digabung (qty dijumlah); `qty` 1–99; `note` opsional ≤ 200 karakter. Server mengisi harga, HPP, total, `queue_number`, `order_code`, `business_date`, status `cooking`.
Sukses `201`: objek `Order`.

**Pencegahan pesanan ganda (`client_request_id`):**

- Klien membuat satu `client_request_id` baru setiap kali layar Pesanan Baru dibuka, dan **memakai ID yang sama** untuk setiap percobaan ulang (mis. setelah "Gagal menyimpan… coba lagi"). ID disimpan bersama draf keranjang.
- Bila server menerima `client_request_id` yang sudah pernah tersimpan, server **tidak** membuat pesanan baru dan mengembalikan `200` berisi pesanan yang sudah ada. Pemeriksaan dan penyimpanan dilakukan di dalam transaksi yang sama dengan alokasi nomor antrean; constraint `UNIQUE` di database menjadi pengaman terakhir.
- Setelah pesanan tersimpan, klien membuang ID tersebut. Pesanan berikutnya memakai ID baru.
- **Pembuatan ID di klien:** jangan memakai `crypto.randomUUID()`. Fungsi itu hanya tersedia di halaman HTTPS atau `localhost`, sedangkan HP membuka aplikasi lewat `http://<IP>:3000`. Buat UUID v4 dari `crypto.getRandomValues()`, yang tersedia juga lewat HTTP.

### `GET /api/orders` — daftar pesanan
Query (semua opsional):

| Parameter | Nilai | Default |
|---|---|---|
| `status` | satu atau lebih dipisah koma: `cooking,ready,done,cancelled` | semua |
| `date` | `YYYY-MM-DD` (WIB) atau `today` (tanggal hari ini menurut jam server). Memfilter `business_date` | semua tanggal |
| `active` | `true` = setara `status=cooking,ready` **dan** `date=today`. Tidak boleh digabung dengan `status` atau `date` (→ `400`) | — |

Urutan: `active=true` → `created_at` **menaik** (paling lama di atas, sesuai antrean). Selainnya → `created_at` menurun. Bila `created_at` sama, `id` menjadi pemecah seri dengan arah yang sama. Nilai `status` atau `date` yang tidak dikenal → `400 VALIDATION_ERROR`.

Pesanan `cooking`/`ready` dari hari sebelumnya **tidak** ikut di `active=true` (tutup buku, `SCHEMA.md` 3.1).
Sukses `200`: `{ "orders": [ Order, … ] }`. Tidak ada paginasi di Tahap 1 (volume harian kecil); batas keras 500 baris.

Antrean kasir memanggil: `GET /api/orders?active=true` setiap 5 detik.
Riwayat hari ini: `GET /api/orders?date=today&status=done,cancelled`.

### `GET /api/orders/:id` → `200 Order` atau `404`.

### `PATCH /api/orders/:id` — ubah isi pesanan
Body (salah satu atau keduanya): `{ "items": [ … ], "note": "…" }` — `items` **menggantikan seluruh isi** pesanan.
- `status = cooking`: `items` dan `note` boleh diubah.
- `status = ready`: hanya `note`.
- Status lain, atau `items` dikirim saat `ready`: `409 ORDER_NOT_EDITABLE`.
- Pesanan dari hari sebelumnya: `409 ORDER_LOCKED`.
Server menghitung ulang total. Pemeriksaan status dan penyimpanan dilakukan di dalam satu transaksi (`UPDATE … WHERE id = ? AND status IN (…)`). Sukses `200`: `Order`.

### `POST /api/orders/:id/ready` — tandai siap diambil
Tanpa body. Dari `cooking` → `ready`, mengisi `ready_at`. Sukses `200: Order`.

### `POST /api/orders/:id/back-to-cooking` — kembali ke dimasak
Dari `ready` → `cooking`, mengosongkan `ready_at`. Sukses `200: Order`.

### `POST /api/orders/:id/complete` — selesai dan bayar
Body: `{ "payment_method": "cash" | "qris" }` (**wajib**, selain itu `400`).
Dari `ready` → `done`, mengisi `payment_method` dan `completed_at`. Sukses `200: Order`.
Pesanan yang masih `cooking` tidak boleh diselesaikan langsung (`409 INVALID_TRANSITION`).

### `POST /api/orders/:id/reopen` — koreksi pesanan selesai
Dari `done` → `ready`. Mengosongkan `payment_method` dan `completed_at`. Sukses `200: Order`.

### `POST /api/orders/:id/cancel` — batalkan
Body: `{ "reason": "not_picked_up" | "customer_cancelled" | "input_mistake" | "other", "note": "opsional; wajib bila reason = other" }`
Dari `cooking` atau `ready` → `cancelled`. Sukses `200: Order`.

### `POST /api/orders/:id/restore` — pulihkan pesanan batal
Dari `cancelled` → `cooking`. Mengosongkan data pembatalan. Sukses `200: Order`.

### Aturan tutup buku
Semua endpoint perubahan di bagian ini (`PATCH`, `ready`, `back-to-cooking`, `complete`, `reopen`, `cancel`, `restore`) hanya berlaku untuk pesanan dengan `business_date` = hari ini menurut jam server. Pesanan dari hari sebelumnya → `409 ORDER_LOCKED`, diperiksa **sebelum** status. Detail: `SCHEMA.md` 3.1.

### Aturan konkurensi
Tablet dan HP bisa membuka antrean yang sama. Setiap transisi dijalankan dengan pengecekan status di dalam transaksi database (`UPDATE … WHERE id = ? AND status = <status asal> AND business_date = <hari ini>`); bila tidak ada baris yang berubah → `409 INVALID_TRANSITION` dengan pesan "Pesanan ini baru saja diubah di perangkat lain. Layar akan diperbarui." Klien lalu memuat ulang antrean.

## 6. Dashboard

Semua endpoint dashboard hanya menghitung pesanan `done` (kecuali bagian `not_picked_up`). Definisi rumus: `SCHEMA.md` bagian 5. Parameter `from` dan `to` (inklusif, `YYYY-MM-DD` WIB) wajib; selisih maksimal 366 hari. Pengelompokan memakai `business_date`.

### `GET /api/dashboard/summary?from=&to=`

```json
{
  "from": "2026-12-01", "to": "2026-12-17",
  "revenue": 1250000, "transactions": 96, "average_order": 13021,
  "profit": 520000, "margin_percent": 41.6,
  "not_picked_up": { "count": 3, "value": 41000 },
  "cancelled_other": { "count": 2 }
}
```

### `GET /api/dashboard/daily?from=&to=`
Satu entri per tanggal dalam rentang (termasuk tanggal tanpa penjualan, bernilai 0):

```json
{ "days": [ { "date": "2026-12-16", "revenue": 85000, "transactions": 7, "profit": 36000 } ] }
```

### `GET /api/dashboard/top-menus?from=&to=&limit=10`
Urut `qty` menurun (seri: `revenue` menurun):

```json
{ "menus": [ { "menu_id": "M005", "name": "Ayam + Nasi + Lalap + Sambal", "category": "Paket Hemat",
               "qty": 63, "revenue": 819000, "profit": 361000 } ] }
```

`limit` default 10, maksimum 20.

### `GET /api/dashboard/forecast`
Prediksi omzet 7 hari dari AI Service (`ayam-klenger-ai-service`, model Ridge), tanpa parameter. Server
mengirim ke `POST {AI_SERVICE_URL}/forecast` (header `X-API-Key: AI_SERVICE_API_KEY`) seluruh riwayat
omzet pesanan `done` per `business_date` sampai kemarin, satu baris per tanggal. Tanggal tanpa penjualan
tidak dikirim (AI Service mengenali hari tutup dari tanggal yang tidak ada). Hanya tanggal dan prediksi
yang diteruskan ke klien:

```json
{ "days": [ { "date": "2026-12-20", "predicted_revenue": 0 }, { "date": "2026-12-21", "predicted_revenue": 228000 } ] }
```

| Kode | HTTP | Arti |
|---|---|---|
| `INSUFFICIENT_DATA` | 422 | Riwayat < 28 hari berjualan (dicek server dan AI Service). |
| `FORECAST_UNAVAILABLE` | 503 | AI Service belum diatur, tidak terjangkau (batas 20 detik), atau membalas tidak sesuai. |

## 7. Backup

### `GET /api/backup`
Mengunduh salinan konsisten database sebagai berkas `kasir-backup-YYYYMMDD-HHmm.sqlite`
(`Content-Type: application/octet-stream`, `Content-Disposition: attachment`).
Salinan dibuat dengan cara aman terhadap WAL (`VACUUM INTO` atau API backup driver), **bukan** menyalin berkas mentah saat tulis berlangsung.

Langkah:

1. Buat salinan ke berkas sementara baru di `BACKUP_DIR` (`VACUUM INTO` butuh SQLite ≥ 3.27, tidak boleh dijalankan di dalam transaksi, dan berkas tujuan belum boleh ada).
2. Buka berkas salinan itu dan **kosongkan tabel `sessions`** (`DELETE FROM sessions`). Sesi login tidak boleh ikut ke berkas backup, karena berkas ini bisa dikirim ke WhatsApp/Google Drive.
3. Kirim berkasnya. Setelah pengiriman selesai, perbarui `settings.last_backup_at` lalu hapus berkas sementara.

Setelah dipulihkan dari backup, semua perangkat harus login ulang. Ini perilaku yang disengaja.

### `GET /api/backup/status`
`200 { "last_backup_at": "…Z" | null, "days_since": 3 | null, "reminder": true | false }`
`reminder = true` bila belum pernah backup atau lebih dari 7 hari.

### Pemulihan
Tidak ada endpoint/halaman pemulihan di Tahap 1 (jarang terjadi dan berisiko). Sediakan skrip `npm run restore -- <berkas>` dan dokumentasikan langkahnya di `docs/ENVIRONMENT.md`. Skrip hanya boleh dijalankan saat server mati, dan harus menyingkirkan berkas `-wal`/`-shm` lama sebelum menimpa database.

## 8. Pengujian Otomatis yang Wajib Ada

1. Login benar/salah; pembatasan percobaan; `server_time` dan `today` ada di `/api/health` dan `/api/auth/me` sesuai jam yang disuntik; akses tanpa sesi ditolak; sesi tetap berlaku setelah aplikasi Express dibuat ulang dengan database yang sama; setelah logout, cookie lama ditolak (`401`); sesi kedaluwarsa ditolak.
2. Pembuatan pesanan: total benar; item ganda digabung; menu nonaktif/tidak ada ditolak; qty di luar 1–99 ditolak; tanpa `client_request_id` ditolak; mengirim body yang sama dua kali dengan `client_request_id` yang sama menghasilkan **satu** pesanan (respons kedua `200` dengan `id` yang sama).
3. Dua pembuatan pesanan beruntun/bersamaan menghasilkan `queue_number` berbeda tanpa bentrok; nomor kembali ke 1 pada tanggal baru (uji dengan jam yang bisa disuntik).
4. Semua transisi pada tabel di `SCHEMA.md` bagian 3: yang valid berhasil; yang tidak valid mengembalikan `409`.
5. `complete` tanpa `payment_method` ditolak; `cancel` tanpa `reason` ditolak; `reason = other` tanpa `note` ditolak.
6. Tutup buku: dengan jam disuntik ke hari berikutnya, **semua** endpoint perubahan (termasuk `PATCH`, `complete`, dan `cancel`) mengembalikan `409 ORDER_LOCKED` untuk pesanan kemarin; pesanan `cooking`/`ready` kemarin tidak muncul di `GET /api/orders?active=true`.
7. `PATCH` item hanya saat `cooking`; `items` saat `ready` → `409 ORDER_NOT_EDITABLE`.
8. Dashboard: dengan kumpulan pesanan uji (campuran `done`, `cancelled`, `cooking`) angka `summary`, `daily`, `top-menus` sama dengan hitungan manual yang ditulis di uji; pesanan non-`done` tidak masuk omzet; `not_picked_up` terhitung terpisah.
9. Pesanan jam 23:30 WIB masuk `business_date` hari itu, bukan hari berikutnya; pesanan jam 00:10 WIB masuk tanggal baru dengan nomor antrean mulai 1.
10. Berkas backup yang diunduh dapat dibuka, berisi data terbaru, dan tabel `sessions` di dalamnya kosong.

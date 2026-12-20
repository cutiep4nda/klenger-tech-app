# klenger-tech-app — Website Kasir & Dashboard Ayam Klenger

Aplikasi web untuk UMKM **Ayam Klenger** dengan **prediksi pemasukan 7 hari berbasis AI**.

**Demo:** https://mhaidar.tech

## Hubungan dengan Repositori Tim

| Folder                                                 | Bidang       | Repositori                                                                                    | Isi                                                                                                                                             | Dipakai aplikasi ini untuk                                                                         |
| ------------------------------------------------------ | ------------ | --------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------- |
| [`ayamklenger/`](ayamklenger/)                         | Data Science | [suryaniprayudia05-coder/ayamklenger](https://github.com/suryaniprayudia05-coder/ayamklenger) | Dataset transaksi, notebook analisis penjualan, grafik (menu terlaris, tren omzet, jam ramai, keuntungan harian), rekomendasi bisnis            | Acuan struktur data pesanan dan menu (`markdown/SCHEMA.md`), pola penjualan untuk desain dashboard |
| [`ayam-klenger-ai-service/`](ayam-klenger-ai-service/) | AI Engineer  | [reyhshuffle/ayam-klenger-ai-service](https://github.com/reyhshuffle/ayam-klenger-ai-service) | REST API FastAPI: forecast omzet 7 hari (model **Ridge** terpilih dari 6 model, MAPE total mingguan 7,4%) dan insight dashboard berbasis Gemini | Grafik **Prediksi Pemasukan 7 Hari ke Depan** di dashboard (endpoint `POST /forecast`)             |

## Fitur

| Halaman       | Fungsi                                                                                                                                                             |
| ------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Login         | Satu akun pemilik, sesi 30 hari, pembatas percobaan login                                                                                                          |
| Kasir         | Antrean per status (Sedang dimasak → Siap diambil → Selesai), pesanan baru dari 14 menu, bayar Tunai/QRIS, batal dengan alasan, riwayat hari ini                   |
| Dashboard     | Pemasukan, modal (diisi pemilik), keuntungan hari ini; prediksi pemasukan 7 hari (AI); laporan rentang tanggal dengan grafik keuntungan per hari dan menu terlaris |
| Cadangan data | Satu tombol mengunduh salinan database, dengan pengingat berkala                                                                                                   |

Model AI hanya memprediksi nominal keuntungan pada 7 hari kedepan.

## Teknologi

- **Tampilan:** React, Vite, TypeScript (grafik SVG buatan sendiri)
- **Server:** Node.js, Express 5, TypeScript, Knex.js
- **Database:** SQLite (satu file, migrasi otomatis)
- **AI Service:** Python, FastAPI, scikit-learn (dari `ayam-klenger-ai-service/`)
- **Deploy:** Docker Compose, nginx, Cloudflare Tunnel

## Menjalankan di Lokal

Butuh Node.js 24 dan npm. Untuk prediksi, juga Python 3.12.

```bash
npm install
npm run seed                     # kategori + 14 menu
npm run create-user              # akun pemilik (sekali)
npm run seed:dummy               # opsional: 100 hari data contoh untuk demo & prediksi
cp server/.env.example server/.env
npm run build && npm start       # http://localhost:3000
```

Mode pengembangan: `npm run dev` (server) dan `npm run dev:web` (tampilan).

Menjalankan AI Service untuk grafik prediksi (lihat juga `ayam-klenger-ai-service/INTEGRATION.md`):

```bash
cd ayam-klenger-ai-service
python -m venv .venv && .venv/bin/pip install -r requirements.txt
.venv/bin/python -m uvicorn umkm_ai.api:app --host 127.0.0.1 --port 8001
```

Variabel di `server/.env`:

| Variabel             | Arti                                                                              |
| -------------------- | --------------------------------------------------------------------------------- |
| `AI_SERVICE_URL`     | Alamat AI Service, mis. `http://127.0.0.1:8001`. Kosong = prediksi tidak tersedia |
| `AI_SERVICE_API_KEY` | Sama dengan `API_TOKEN` di AI Service (kosongkan bila AI Service tanpa token)     |
| `APP_NAME`           | Nama lapak di layar (bawaan "Ayam Klenger")                                       |

Prediksi butuh minimal **28 hari berjualan** di database.

## Dokumentasi

| File                                    | Isi                                                                 |
| --------------------------------------- | ------------------------------------------------------------------- |
| `docs/PROGRESS.md`                      | Ringkasan progres, pengujian, keterbatasan; acuan laporan dan slide |
| `docs/DECISIONS.md`                     | Catatan keputusan selama pengerjaan                                 |
| `docs/ENVIRONMENT.md`                   | Lingkungan, restore backup, uji dari HP                             |
| `markdown/README.md`                    | Spesifikasi induk Tahap 1                                           |
| `markdown/SCHEMA.md`, `markdown/API.md` | Skema database dan daftar endpoint                                  |
| `markdown/UI-*.md`                      | Rancangan halaman Login, Kasir, Dashboard                           |

## Tim Klenger Tech — A26-CS274

| Nama                          | Peran                  |
| ----------------------------- | ---------------------- |
| Suryani Prayudia Handayani    | Data Science           |
| Raihanah Azka Zhafira         | Data Science           |
| Muhammad Daffa Fadhilah Athif | AI Engineer            |
| Rayhan Halim Abdussalam       | AI Engineer            |
| Alvian Tri Amalia Hendriawan  | AI-Fullstack Developer |
| Muhammad Haidar               | AI-Fullstack Developer |

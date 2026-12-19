# UI-LOGIN.md — Halaman Login

Baca `README.md` bagian 5 (Pedoman Desain) lebih dulu. Endpoint: `API.md` bagian 3.

## 1. Tujuan

Mengamankan sistem dari orang yang tidak berwenang (mis. orang lain yang terhubung ke Wi-Fi yang sama) dengan cara yang **tidak merepotkan**. Pengguna: satu akun, dipakai pasangan pemilik di tablet dan smartphone.

## 2. Rute dan Perilaku

| Rute | Perilaku |
|---|---|
| `/login` | Halaman login. Bila sudah login, langsung alihkan ke `/kasir`. |
| `/` | Alihkan ke `/kasir` bila sudah login, jika tidak ke `/login`. |
| Rute lain | Tanpa sesi → alihkan ke `/login`. Setelah login, kembali ke halaman yang dituju semula. |

- Sesi bertahan 30 hari (cookie dari server). Pengguna **tidak perlu** login ulang tiap hari.
- Bila sesi berakhir saat memakai aplikasi (respons `401`), tampilkan layar login dengan pesan "Sesi Anda sudah berakhir, silakan masuk lagi." Isi pesanan yang sedang diketik di kasir **tidak boleh hilang** (simpan sementara di memori/`sessionStorage`, pulihkan setelah login).

## 3. Tata Letak

Satu kartu di tengah layar, lebar maksimal sekitar 480px, di atas latar polos.

```
┌────────────────────────────────┐
│        [Nama lapak]            │   ← teks besar, bukan logo rumit
│        Kasir & Penjualan       │
│                                │
│  Nama pengguna                 │
│  [______________________]      │
│                                │
│  Kata sandi                    │
│  [______________________] [👁 Lihat]
│                                │
│  [ ✔ MASUK ]                   │   ← satu tombol besar, lebar penuh
└────────────────────────────────┘
```

- **Nama lapak** diambil dari konfigurasi (`APP_NAME` di `.env`, default "Ayam Klenger").
- Dua kolom saja. Label di **atas** kolom (bukan placeholder yang menghilang), huruf besar.
- Tombol "Lihat" (teks, bukan hanya ikon mata) untuk menampilkan/menyembunyikan sandi. Default tersembunyi.
- `autocomplete="username"` dan `autocomplete="current-password"` agar peramban bisa mengingat dan mengisi otomatis.
- Tekan Enter = Masuk.
- Fokus awal pada kolom nama pengguna. Pada layar sentuh, papan ketik tidak boleh menutupi tombol Masuk (gulirkan otomatis).

## 4. Status dan Pesan (bahasa awam)

| Kondisi | Tampilan |
|---|---|
| Sedang memproses | Tombol berubah "Memeriksa…" dan nonaktif (cegah klik ganda) |
| Kolom kosong | Pesan di bawah kolom: "Isi nama pengguna dulu." / "Isi kata sandi dulu." |
| `INVALID_CREDENTIALS` | Kotak pesan merah tua di atas tombol: "Nama pengguna atau kata sandi salah. Coba lagi." (jangan beri tahu mana yang salah) |
| `TOO_MANY_ATTEMPTS` | "Terlalu banyak percobaan. Tunggu beberapa menit, lalu coba lagi." |
| Server tidak terjangkau | "Tidak bisa terhubung ke tablet kasir. Pastikan tablet menyala dan HP terhubung ke Wi-Fi yang sama." |

Tidak ada "Lupa sandi" dan tidak ada "Daftar" di Tahap 1. Sebagai gantinya, tampilkan tulisan kecil di bawah kartu: "Lupa kata sandi? Hubungi tim pengembang." (isi kontak diambil dari konfigurasi `SUPPORT_CONTACT`, boleh kosong → baris disembunyikan).

## 5. Keluar

Tombol **Keluar** ada di bilah navigasi (lihat `UI-KASIR.md` bagian 2), berlabel teks. Menekannya membuka konfirmasi: "Keluar dari aplikasi? Pesanan yang sudah masuk tetap tersimpan." dengan tombol **Ya, keluar** dan **Batal**. Setelah keluar, kembali ke `/login`.

## 6. Keamanan Sisi Klien

- Jangan simpan kata sandi di `localStorage`. Sesi sepenuhnya memakai cookie `httpOnly` dari server.
- Jangan menulis kata sandi ke log konsol.
- Karena tersambung lewat HTTP biasa di jaringan lokal, jangan menyimpan data sensitif selain sesi.

## 7. Kriteria Penerimaan

- [ ] Login dengan kredensial benar mengarah ke `/kasir` dalam satu langkah.
- [ ] Kredensial salah menampilkan pesan yang tidak membocorkan bagian mana yang salah.
- [ ] Setelah login, menutup dan membuka kembali peramban (dalam 30 hari) tetap masuk.
- [ ] Membuka `/kasir` atau `/dashboard` tanpa login mengalihkan ke `/login`, lalu kembali setelah login.
- [ ] Pesanan yang sedang disusun tidak hilang bila sesi habis.
- [ ] Seluruh teks, label, dan pesan berbahasa Indonesia; ukuran huruf dan tombol sesuai pedoman desain.
- [ ] Layak dipakai di lebar 360px dan 1024px; tidak ada gulir horizontal.
- [ ] Sandi tersembunyi secara bawaan dan bisa ditampilkan dengan tombol berlabel teks.

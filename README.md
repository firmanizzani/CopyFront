# CopyFront

Aplikasi manajemen kasir dan inventaris untuk toko fotokopi berbasis **Express 5 REST API**, **PostgreSQL**, dan frontend **HTML, CSS, dan JavaScript murni (vanilla)** tanpa framework atau bundler.

CopyFront memiliki halaman beranda publik dengan model printer 3D interaktif serta panel admin untuk melayani transaksi kasir, memantau stok barang, mencatat restock dan pengeluaran, hingga melihat laporan penjualan dan arus kas harian.

## Fitur Utama

- **Kasir & Checkout**: Pilih layanan atau barang dengan badge jumlah keranjang langsung di kartu produk, hitung total dan kembalian otomatis (Tunai, QRIS, Transfer), serta cetak nota.
- **Pengurangan Stok Otomatis**: Produk yang ditautkan ke data stok otomatis memeriksa ketersediaan dan mengurangi jumlah stok saat transaksi disimpan.
- **Riwayat Transaksi & Pembatalan**: Cari transaksi berdasarkan nama pelanggan, filter status (`Selesai` / `Dibatalkan`), cetak ulang nota, hapus data, atau batalkan transaksi dengan pengembalian stok otomatis.
- **Produk & Harga (CRUD)**: Tambah, lihat, ubah, dan hapus produk lengkap dengan kategori, pencarian, filter kategori, unggah foto katalog, tautan stok, serta pencegahan nama duplikat.
- **Stok Barang & Peringatan Otomatis (CRUD)**: Pantau jumlah unit terhadap batas minimum (`min_qty`), deteksi stok menipis atau habis (kartu `Stok Perlu Perhatian` di Dashboard dan badge di sidebar), foto barang stok, serta filter berdasarkan kondisi stok.
- **Riwayat Restock & Pembatalan**: Catat penambahan stok terpisah yang otomatis menambah jumlah di `Stok Barang`, lengkap dengan fitur pembatalan restock yang mengembalikan perubahan stok secara atomik.
- **Pengeluaran Toko (CRUD)**: Catat, ubah, dan hapus pengeluaran operasional harian.
- **Laporan & Arus Kas**: Ringkasan inventaris, jumlah transaksi aktif/dibatalkan, total unit terjual, grafik pendapatan 7/14 hari, arus kas (pemasukan, pengeluaran, selisih bersih), serta rekap penjualan harian.
- **Keamanan**: Autentikasi sesi cookie (`HttpOnly`, `SameSite=Strict`), pembatasan percobaan login, validasi `Origin`/CSRF (`X-CopyFront`), header keamanan (CSP, `X-Frame-Options`, `nosniff`), dan kueri SQL berparameter.

## Tech Stack

| Bagian | Teknologi | Keterangan |
| --- | --- | --- |
| Frontend | HTML5, CSS3, JavaScript (Vanilla) | Tanpa framework UI atau bundler; halaman terpisah untuk beranda dan aplikasi toko |
| Visual 3D & Aset | Three.js r128, Lucide Icons, Logo SVG & Font lokal | Model printer 3D interaktif di beranda dan dashboard, logo SVG, foto item lokal, font Plus Jakarta Sans WOFF2 |
| Backend | Node.js (>=22.9.0), Express 5.3.0 (CommonJS) | REST API modular (`routes/`, `middleware/`), validasi payload JSON, error handling Express 5 |
| Database | PostgreSQL (`pg` 8.23.1) | Mendukung Neon PostgreSQL maupun PostgreSQL lokal, transaksi SQL atomik, JSONB |
| Pengujian | `node:test`, `node:assert`, `node --check` | Cek sintaks seluruh berkas JS dan uji endpoint REST API |
| Hosting (Opsional) | Vercel | Serverless entry point `api/index.js`, aset statis `public/`, konfigurasi `vercel.json` |

## Struktur Proyek

```text
CopyFront/
├── api/
│   └── index.js                 # Entry point Vercel Serverless Functions
├── database/
│   ├── db.js                    # Pool koneksi PostgreSQL & helper transaksi
│   ├── store.js                 # Operasi CRUD SQL, validasi, stok otomatis, laporan
│   └── schema.sql               # Skema 8 tabel PostgreSQL dan data awal
├── src/
│   ├── app.js                   # Aplikasi Express 5 utama, router REST, static, error handler
│   ├── server.js                # Entry point server lokal (localhost)
│   ├── middleware/
│   │   └── security.js          # Security headers, proteksi CSRF/JSON, autentikasi sesi
│   └── routes/
│       ├── auth.js              # Autentikasi login dan logout
│       ├── shop.js              # Pengaturan nama toko
│       ├── products.js          # CRUD produk dan harga
│       ├── stock.js             # CRUD stok dan cek stok menipis/habis
│       ├── restocks.js          # Riwayat, pencatatan, pembatalan, dan hapus restock
│       ├── sales.js             # Riwayat, transaksi baru, pembatalan, dan hapus penjualan
│       ├── expenses.js          # CRUD pengeluaran toko
│       └── reports.js           # Ringkasan laporan inventaris dan penjualan
├── public/
│   ├── index.html               # Halaman beranda publik (/)
│   ├── pages/
│   │   └── toko.html            # Halaman login dan aplikasi toko (/pages/toko.html)
│   ├── css/
│   │   ├── landing.css          # Stylesheet halaman beranda
│   │   └── toko.css             # Stylesheet aplikasi toko
│   ├── js/
│   │   ├── landing.js           # Interaksi halaman beranda
│   │   ├── api.js               # Client REST API (fetch) dan sesi login
│   │   ├── app.js               # Antarmuka dashboard, kasir, inventaris, laporan
│   │   └── 3d/                  # Adegan dan geometri printer 3D (studio, scene, book, round)
│   ├── vendor/                  # Library lokal (icons.js, three.min.js)
│   └── assets/                  # Gambar (images/, images/items/) dan font lokal (fonts/)
├── tests/
│   └── express.test.js          # Pengujian otomatis Express REST API dan aset lokal
├── .env.example                 # Template variabel lingkungan
├── .gitignore                   # Daftar berkas yang diabaikan Git
├── LICENSES.txt                 # Gabungan lisensi aset pihak ketiga
├── package.json                 # Dependensi dan skrip npm
├── package-lock.json            # Kunci versi dependensi
└── vercel.json                  # Konfigurasi routing dan header Vercel
```

## Endpoint REST API

Seluruh endpoint selain `/api/health` dan `/api/auth/login` memerlukan sesi login aktif. Permintaan tulis (`POST`, `PUT`, `PATCH`, `DELETE`) memerlukan header `X-CopyFront: 1`.

| Resource | Method & Endpoint | Fungsi |
| --- | --- | --- |
| Kesehatan | `GET /api/health` | Cek status server dan koneksi database |
| Autentikasi | `POST /api/auth/login` | Masuk admin dan set cookie sesi |
| Autentikasi | `POST /api/auth/logout` | Keluar dan hapus sesi aktif |
| Toko | `GET /api/shop`, `PUT /api/shop` | Baca dan ubah nama toko |
| Produk | `GET /api/products`, `POST /api/products` | Daftar produk (`?q=&category=&after=`) dan tambah produk |
| Produk | `GET /api/products/:id`, `PUT /api/products/:id`, `DELETE /api/products/:id` | Detail, ubah, dan hapus produk |
| Stok | `GET /api/stock`, `GET /api/stock/low`, `POST /api/stock` | Daftar stok (`?status=&q=`), stok menipis/habis, dan tambah barang |
| Stok | `GET /api/stock/:id`, `PUT /api/stock/:id`, `DELETE /api/stock/:id` | Detail, ubah, dan hapus barang stok |
| Restock | `GET /api/restocks`, `POST /api/restocks` | Riwayat restock (`?status=&after=`) dan catat restock baru |
| Restock | `PATCH /api/restocks/:id/cancel`, `DELETE /api/restocks/:id` | Batalkan restock (kembalikan stok) dan hapus riwayat |
| Transaksi | `GET /api/sales`, `POST /api/sales` | Riwayat transaksi (`?q=&state=&after=`) dan catat penjualan |
| Transaksi | `GET /api/sales/:id`, `PATCH /api/sales/:id/cancel`, `DELETE /api/sales/:id` | Detail, batalkan transaksi (kembalikan stok), dan hapus transaksi |
| Pengeluaran | `GET /api/expenses`, `POST /api/expenses` | Daftar dan tambah pengeluaran |
| Pengeluaran | `GET /api/expenses/:id`, `PUT /api/expenses/:id`, `DELETE /api/expenses/:id` | Detail, ubah, dan hapus pengeluaran |
| Laporan | `GET /api/reports` | Ringkasan inventaris, penjualan, unit terjual, dan arus kas |

## Skema Database

Skema didefinisikan pada [`database/schema.sql`](database/schema.sql) dan membuat 8 tabel PostgreSQL:

- `shop` — profil dan nama toko.
- `products` — katalog produk, kategori, harga, gambar, dan tautan opsional ke `stock`.
- `stock` — jumlah stok barang, batas minimum (`min_qty`), dan gambar (`pic`).
- `sales` — transaksi penjualan, rincian item (`jsonb`), status, dan catatan pembatalan.
- `restocks` — riwayat penambahan stok, status (`selesai` / `dibatalkan`), dan alasan pembatalan.
- `expenses` — catatan pengeluaran operasional.
- `sessions` — token sesi admin (masa berlaku 8 jam).
- `attempts` — pencatatan batas percobaan login (maksimal 10 kali per 10 menit).

## Cara Menjalankan di Lokal (`localhost`)

### Prasyarat

- Node.js **22.9.0** atau lebih baru (disarankan Node.js 24).
- Database PostgreSQL (bisa menggunakan **Neon PostgreSQL** atau PostgreSQL lokal).

### Langkah-langkah

1. **Siapkan database**: Jalankan seluruh isi [`database/schema.sql`](database/schema.sql) melalui SQL Editor Neon atau `psql` pada database tujuan.
2. **Pasang dependensi**:
   ```bash
   npm ci
   ```
3. **Atur variabel lingkungan**: Salin `.env.example` menjadi `.env`, lalu isi:
   ```env
   DATABASE_URL=postgresql://user:password@host/copyfront?sslmode=require
   ADMIN_PASSWORD=kata-sandi-admin-minimal-8-karakter
   ```
4. **Jalankan server pengembangan**:
   ```bash
   npm run dev
   ```
5. **Buka aplikasi**: Akses `http://127.0.0.1:3061` (atau `http://localhost:3061`). Klik **Masuk** dan gunakan nilai `ADMIN_PASSWORD` dari `.env`.

### Pengujian Otomatis

```bash
npm test
```

Perintah ini memeriksa sintaks seluruh berkas JavaScript backend/frontend dan menjalankan tes HTTP Express serta unit test logika CRUD tanpa mengubah database produksi.

## Deploy ke Vercel (Opsional)

1. Unggah repositori ke GitHub (pastikan `.env` dan `node_modules/` tidak ikut terunggah).
2. Di Vercel, pilih **Add New → Project** dan impor repositori ini dengan **Framework Preset: Other** dan Node.js 22/24.
3. Tambahkan Environment Variables di Vercel:
   - `DATABASE_URL` — connection string pooled dari Neon PostgreSQL.
   - `ADMIN_PASSWORD` — kata sandi admin unik minimal 8 karakter.
4. Klik **Deploy**. Konfigurasi routing `/api/*` dan file statis `public/` sudah diatur otomatis di [`vercel.json`](vercel.json).

## Lisensi & Atribusi Aset

Mesh buku 3D diadaptasi dari [KayKit Furniture Bits](https://github.com/KayKit-Game-Assets/KayKit-Furniture-Bits-1.0) (CC0) oleh Kay Lousberg. Model printer dan alat tulis 3D dibuat dengan Three.js (CC0). Seluruh lisensi aset pihak ketiga (Plus Jakarta Sans, KayKit, Lucide Icons, dan Three.js) tercantum di [`LICENSES.txt`](LICENSES.txt).

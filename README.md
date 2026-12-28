# CopyFront 1.3 · Express 5, Node.js, PostgreSQL dan Vercel

Aplikasi satu toko dengan satu akses admin. Frontend HTML, CSS dan JavaScript murni berada di `public/` (`pages/`, `css/`, `js/`, `assets/`, `vendor/`). Backend Express 5 memakai REST API modular di `src/` (`app.js`, `server.js`, `middleware/`, `routes/`) dengan lapisan database di `database/` (`db.js`, `store.js`, `schema.sql`) dan entry point Vercel di `api/index.js`. Mendukung CRUD penuh (`GET`, `POST`, `PUT`, `PATCH`, `DELETE`), kategori produk + pencegahan duplikat, batas stok minimum & peringatan stok menipis/habis, pengurangan stok otomatis saat penjualan, riwayat restock + pembatalan transaksi/restock dengan pengembalian stok otomatis, serta laporan inventaris, penjualan, dan arus kas. Hanya server yang mengakses PostgreSQL melalui `pg`. Tidak ada kredensial bawaan.

## Beranda dan akses toko

Buka `/` untuk melihat beranda tanpa login. Tombol **Coba cetak** menjalankan simulasi keluarnya lembar warna dari printer 3D. Simulasi berjalan di browser tanpa mengirim dokumen ke printer atau mencatat transaksi. Perangkat tanpa WebGL menampilkan gambar cadangan tanpa kontrol model. Putar model dengan menggeser, menekan tombol panah, atau menggunakan keyboard saat model memiliki fokus. Klik dua kali untuk mengembalikan posisi awal. Pratinjau dashboard dan kasir berasal dari gambar demo statis. Beranda tidak meminta data toko dari server.

Tombol **Masuk** membuka `/toko.html`. Tanpa sesi aktif, halaman menampilkan formulir kata sandi. Setelah login, halaman membuka dashboard. Tautan **Beranda** pada layar login dan tombol **Keluar** di aplikasi mengarah kembali ke halaman publik.

## Tech stack

| Bagian | Teknologi | Penggunaan |
| --- | --- | --- |
| Antarmuka | HTML5, CSS3, JavaScript murni | Layout responsif dengan Grid dan Flexbox, dialog, navigasi dan kasir tanpa bundler |
| Model 3D | Three.js r128, WebGL, RoundedBoxGeometry | Adegan printer interaktif, mesh buku KayKit, cadangan PNG saat WebGL tidak aktif |
| Aset dan desain | SVG, Lucide 0.468.0, Plus Jakarta Sans WOFF2 dan Instrument Serif Italic TTF | Ikon dan grafik SVG, font lokal, logo, gambar katalog PNG |
| API browser | Fetch, FormData, Canvas 2D, Web Crypto, Blob, Print | Komunikasi JSON, foto produk, ID permintaan, ekspor JSON dan cetak nota |
| Server | Node.js 24 direkomendasikan, minimal 22.9.0, Express 5.3.0, CommonJS | Rute GET dan POST, middleware JSON, sesi admin dan file statis lokal |
| Database | Neon PostgreSQL, node-postgres (`pg` 8.23.1) | Pool koneksi, kueri berparameter, transaksi SQL dan rincian penjualan JSONB |
| Autentikasi | Node.js `crypto`, cookie HttpOnly dan SameSite Strict, PostgreSQL | Token sesi acak, masa berlaku 8 jam, pembatasan percobaan login |
| Hosting | Vercel Functions untuk Node.js dan file statis Vercel | `api/store.js` dan `public/` dengan konfigurasi `vercel.json` |
| Instalasi dan tes | npm, package-lock.json, node:test, node:assert | Instalasi terkunci dan tes HTTP lokal. Pengujian browser dilakukan dengan Playwright dan Chromium saat pengembangan |
| Edisi offline terpisah | localStorage, HTML mandiri dan aset tertanam | Data lokal di satu browser. Tidak membutuhkan Node.js atau Neon |

## Struktur proyek online

| Lokasi | Isi |
| --- | --- |
| `public/index.html`, `public/pages/toko.html` | Halaman beranda publik dan halaman aplikasi toko |
| `public/css/landing.css`, `public/css/toko.css` | Stylesheet halaman beranda dan halaman toko |
| `public/js/landing.js`, `api.js`, `app.js` | Script beranda, client REST API, dan UI kasir/dashboard CRUD |
| `public/js/3d/` (`studio.js`, `scene.js`, `book.js`, `round.js`) | Geometri dan animasi printer 3D |
| `public/assets/images/`, `public/assets/fonts/` | Gambar katalog, pratinjau, logo, dan font lokal |
| `public/vendor/` | Library lokal (`icons.js`, `three.min.js`) |
| `src/app.js`, `src/server.js` | Aplikasi Express 5 utama dan server lokal (`localhost`) |
| `src/middleware/security.js` | Security headers, proteksi CSRF/JSON dan autentikasi sesi cookie |
| `src/routes/*.js` | Router REST API (`auth`, `shop`, `products`, `stock`, `restocks`, `expenses`, `sales`, `reports`) |
| `database/db.js`, `database/store.js`, `database/schema.sql` | Pool koneksi PostgreSQL, operasi CRUD SQL, dan skema tabel |
| `api/index.js` | Entry point Vercel Serverless Functions |
| `tests/express.test.js` | Tes otomatis Express REST API dan verifikasi aset lokal |
| `docs/LICENSES.txt` | Gabungan lisensi aset pihak ketiga |
| `.env.example`, `package.json`, `package-lock.json`, `vercel.json` | Template konfigurasi, dependensi dan deployment |

## Memperbarui versi lama

Jika Anda sudah menjalankan versi sebelumnya, gunakan folder proyek baru secara utuh. Tetap gunakan DATABASE_URL dan ADMIN_PASSWORD lama. Tidak perlu mengosongkan tabel atau menjalankan migrasi. Untuk instalasi lokal jalankan ulang `npm ci` agar Express terpasang. Untuk Vercel, deploy ulang proyek.

## 1. Siapkan Neon

1. Buat proyek Neon dan pilih database serta branch tujuan. Untuk percobaan gunakan branch terpisah dari data usaha.
2. Buka **SQL Editor** pada branch tersebut. Salin seluruh isi [schema.sql](schema.sql) dan jalankan. Skrip membuat tabel berawalan `cf_`, sembilan produk, serta tiga jenis stok dengan jumlah nol. Harga awal adalah contoh. Skrip boleh dijalankan ulang tanpa menggandakan katalog yang sudah diisi.
3. Di **Connect**, pilih database dan branch yang sama. Aktifkan **Connection pooling**. Salin URL PostgreSQL lengkap termasuk parameter SSL. Simpan sebagai rahasia. Gunakan role aplikasi dengan akses hanya ke tabel dan sequence CopyFront jika tersedia.

## 2. Hubungkan ke Vercel

1. Unggah isi folder proyek ke repositori Git. Pastikan `api/`, `database/`, `src/`, `public/`, `package.json`, `package-lock.json` dan `vercel.json` berada di direktori utama proyek. Jangan sertakan file rahasia.
2. Pilih **Add New → Project** di Vercel dan impor repositori. Jika repositori berisi folder induk, pilih **Root Directory** yang memuat `vercel.json`.
3. Gunakan **Framework Preset → Other**, Node.js 22 atau 24, dan instalasi npm bawaan. Tidak perlu perintah build. Direktori keluaran `public` telah diatur dalam `vercel.json`.
4. Tambahkan kedua **Environment Variables** di bawah ke Production. Untuk Preview gunakan database dan kata sandi terpisah.

| Nama | Nilai |
| --- | --- |
| `DATABASE_URL` | URL koneksi pooled dari Neon, lengkap dengan parameter SSL |
| `ADMIN_PASSWORD` | Kata sandi admin acak dan unik, minimal 16 karakter, disarankan 24 atau lebih |

5. Klik **Deploy**. Setelah mengubah variabel lingkungan, lakukan deploy ulang. Jangan menaruh nilai rahasia di frontend atau repositori.

## 3. Verifikasi di situs

- Buka beranda, pilih **Masuk**, lalu gunakan kata sandi admin. Dashboard baru menunjukkan transaksi nol.
- Atur nama toko di Pengaturan. Sesuaikan harga dan unggah foto sendiri melalui Produk & Harga.
- Pada branch percobaan, pilih Fotokopi A4, masukkan 10 lembar dan periksa total Rp3.000 jika harga belum diubah. Pilih Bayar lalu Konfirmasi lunas.
- Muat ulang dan periksa Riwayat Transaksi. Buka transaksi untuk mencetak nota, membatalkan transaksi, atau menghapus data. Uji Keluar. Untuk menghentikan seluruh sesi, ubah kata sandi di Vercel dan deploy ulang.
- Jika tidak dapat masuk, cek kedua variabel, branch dan tabel di Neon, lalu log fungsi di Vercel. Hindari membagikan URL database di tangkapan layar.

## Menjalankan proyek di komputer untuk pengembangan

Gunakan Node.js 24 atau 22.9 ke atas. Jalankan `npm ci` dalam folder proyek ini. Salin `.env.example` menjadi `.env.local`, isi kedua variabel dengan kredensial pengujian, lalu jalankan `npm run dev`. Buka http://127.0.0.1:3061. Perintah `npm test` memeriksa sintaks dan menjalankan lima uji HTTP Express tanpa mengubah database. Untuk menjalankan dengan variabel lingkungan yang sudah diatur di server, gunakan `npm start`. Server lokal memakai 127.0.0.1 dan port 3061 secara default, dapat diatur dengan HOST dan PORT. Server lokal juga menulis ke database yang ditunjuk oleh DATABASE_URL.

## Batas penggunaan

- Satu akses admin bersama. Sesi berlaku delapan jam. Jangan berikan akses kepada pihak yang tidak berwenang.
- Seluruh transaksi yang dikonfirmasi dianggap lunas. Tunai, QRIS dan transfer dicatat manual. Verifikasi penerimaan pembayaran sebelum konfirmasi. Stok juga diperbarui manual.
- Perlu koneksi internet. Muat ulang untuk melihat perubahan dari perangkat lain. Jika koneksi terputus saat menyimpan, cek riwayat sebelum membuat transaksi baru.
- Tampilan hari mengikuti zona waktu perangkat. Gunakan zona waktu yang sama di semua perangkat. Laporan menghitung arus kas. Belum ada perhitungan laba bersih atau pajak.
- Ditujukan untuk toko kecil. Aplikasi mengambil seluruh riwayat secara bertahap saat memuat data. Ekspor JSON melalui Pengaturan adalah arsip, belum tersedia impor otomatis. Simpan arsip dengan aman dan siapkan cadangan database di Neon.
- Versi offline terpisah. Data browser tidak diunggah ke Neon.

## Aset

[KayKit Furniture Bits](https://github.com/KayKit-Game-Assets/KayKit-Furniture-Bits-1.0) oleh Kay Lousberg memberikan mesh buku CC0 yang diadaptasi. Printer dan alat tulis dibuat di Three.js untuk CopyFront dan dirilis CC0. Katalog memakai gambar contoh fotorealistis buatan AI. Seluruh lisensi font, ikon, Three.js dan KayKit digabungkan di `docs/LICENSES.txt`.

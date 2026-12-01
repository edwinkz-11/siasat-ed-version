<div align="center">

<img src="frontend/public/images/logo-uksw.png" alt="Logo UKSW" width="110">

# SIASAT Versi Ed

**Sistem informasi akademik berbasis web untuk mahasiswa, dosen, dan admin**

![Laravel](https://img.shields.io/badge/Laravel-13-FF2D20?logo=laravel&logoColor=white)
![Node.js](https://img.shields.io/badge/Node.js-20%2B-339933?logo=nodedotjs&logoColor=white)
![Express](https://img.shields.io/badge/Express-5-000000?logo=express&logoColor=white)
![Database](https://img.shields.io/badge/Database-MySQL%20%7C%20MariaDB%20%7C%20PostgreSQL-4479A1)

</div>

> **Catatan:** proyek ini dibuat untuk tugas kuliah dan **bukan sistem resmi universitas**. Data peserta kelas pada contoh bersifat fiktif.

## Daftar Isi

[Fitur](#fitur) · [Tampilan](#tampilan) · [Arsitektur](#arsitektur) · [Instalasi](#instalasi) · [Akun Demo](#akun-demo) · [Pengujian](#pengujian) · [Struktur Folder](#struktur-folder) · [Dokumentasi](#dokumentasi)

## Fitur

| Peran | Kemampuan |
|---|---|
| **Mahasiswa** | Registrasi ulang, tagihan dan virtual account (simulasi), registrasi matakuliah, jadwal kuliah, daftar peserta kelas, presensi, link materi dan meet, kritik dan saran, hasil studi, transkrip, keaktifan, pengajuan poin KKM dengan file bukti |
| **Dosen** | Persetujuan KRS, kelola pertemuan dan presensi, unggah berkas dan RPS, input nilai, membaca kritik dan saran, melihat KKM mahasiswa bimbingan |
| **Admin** | Kelola akun dan data master, kelas dan jadwal, tagihan, keaktifan, verifikasi pengajuan KKM, rekap jadwal dan pembayaran |

Dokumen PDF (kartu studi, transkrip, tagihan, rekap jadwal, dan rekap pembayaran) dibuat langsung oleh backend.

**Keamanan:** autentikasi JWT, kata sandi di-hash dengan bcrypt, data sensitif dienkripsi AES-256-GCM, pembatasan akses per peran, header keamanan, dan pembatas permintaan.

## Tampilan

| Masuk | Jadwal Kuliah |
|---|---|
| ![Halaman masuk](docs/screenshots/login.png) | ![Jadwal kuliah](docs/screenshots/jadwal.png) |
| **Presensi** | **Daftar Peserta** |
| ![Presensi](docs/screenshots/presensi.png) | ![Daftar peserta](docs/screenshots/peserta.png) |

| **Hasil Studi** | **Pengajuan Poin KKM** |
| ![Hasil studi](docs/screenshots/hasil-studi.png) | ![Pengajuan KKM](docs/screenshots/kkm.png) |

<details>
<summary>Dasbor dan verifikasi KKM (admin)</summary>

![Verifikasi pengajuan KKM](docs/screenshots/kkm-admin.png)

![Dasbor admin](docs/screenshots/admin.png)

</details>

## Alur Pengajuan KKM

```mermaid
flowchart LR
    A["Mahasiswa mengajukan<br>dan unggah bukti"] --> B{"Admin memeriksa"}
    B -- Setuju, isi poin --> C["Masuk Transkrip KKM"]
    B -- Tolak, isi alasan --> D["Alasan tampil di mahasiswa"]
    C --> E["Dosen wali dapat melihat"]
```

- Poin diisi manual oleh admin. Aplikasi belum memuat tabel poin resmi.
- Pilihan form ada di `backend/src/services/kkmOptions.js`. Posisi bertanda `CONTOH` perlu disesuaikan dengan pedoman KKM.
- File bukti berupa PDF, JPG, atau PNG.
- Bila admin menghapus kegiatan yang berasal dari pengajuan, statusnya kembali menunggu persetujuan.

## Arsitektur

```mermaid
flowchart LR
    A[Peramban] --> B["Laravel :8000<br>tampilan"]
    B --> C["API Express :3000<br>logika dan PDF"]
    C --> D[("Database")]
```

| Lapisan | Teknologi |
|---|---|
| Frontend | Laravel 13, Blade, CSS dan JavaScript tanpa proses build |
| Backend | Node.js, Express 5, Knex, PDFKit |
| Database | MySQL 8, MariaDB, atau PostgreSQL (29 tabel) |

## Instalasi

### Kebutuhan

- Node.js 20 atau lebih baru
- PHP 8.3 atau lebih baru (ekstensi `mbstring`, `openssl`, `curl`, `fileinfo`, `dom`) dan Composer
- MySQL 8, MariaDB 10.6+, atau PostgreSQL 14+ (Laragon bisa dipakai)

### 1. Ambil kode dan buat database

```bash
git clone https://github.com/edwinkz-11/siasat-ed-version.git
cd siasat-ed-version
```

```sql
CREATE DATABASE siasat;
```

### 2. Backend

```bash
cd backend
npm install
cp .env.example .env        # Windows: copy .env.example .env
```

Sesuaikan koneksi database di `backend/.env`. Contoh untuk MySQL di Laragon:

```env
DB_CLIENT=mysql2
DB_PORT=3306
DB_USER=root
DB_PASSWORD=
```

Isi tabel dan data contoh, lalu jalankan:

```bash
npm run db:migrate
npm run db:seed
node scripts/isi-kelas.js
npm start
```

API siap bila `http://localhost:3000/api/health` menampilkan `{"status":"ok"}`.

### 3. Frontend (terminal kedua)

```bash
cd frontend
composer install
cp .env.example .env        # Windows: copy .env.example .env
php artisan key:generate
php artisan serve
```

Buka `http://localhost:8000`.

### Memperbarui pemasangan lama

```bash
git pull
cd backend
npm install
npm run db:migrate      # menambah tabel baru, data lama tetap ada
npm start               # backend wajib di-restart setelah kodenya berubah
```

## Akun Demo

Setelah `node scripts/isi-kelas.js` dijalankan, tiga akun berikut aktif (kata sandi: `password123`).

| Username | Peran | Yang bisa dicoba |
|---|---|---|
| `672025002` | Mahasiswa (Bella) | 7 matakuliah, presensi, daftar peserta |
| `dosen1` | Dosen | Mengelola ketujuh kelas |
| `admin` | Admin | Data master dan laporan |

Skrip tersebut menonaktifkan akun lain tanpa menghapus datanya, dan menambahkan 39 peserta fiktif tanpa akses login. Tanpa skrip itu, data bawaan `db:seed` berisi `dosen1` sampai `dosen3` serta mahasiswa `672025001` sampai `672025004` dalam berbagai kondisi administrasi.

> Ganti seluruh kata sandi dan kunci rahasia sebelum aplikasi dipasang di server publik.

### Alur coba cepat

1. Masuk sebagai `672025002`, buka **Jadwal Kuliah**.
2. Klik **kode** matakuliah untuk melihat peserta.
3. Klik **Presensi**, lalu **Hadir**.
4. Masuk sebagai `dosen1`, buka kelas untuk melihat rekap kehadiran.
5. Sebagai `672025002`, buka **Keaktifan Mahasiswa**, lalu **Pengajuan Poin KKM**.
6. Sebagai `admin`, buka **Pengajuan KKM**, lalu setujui atau tolak.
7. Sebagai `dosen1`, buka **Persetujuan KRS**, pilih mahasiswa, lalu gulir ke daftar KKM.

## Pengujian

Buat database `siasat_test`. **Isinya dihapus setiap kali pengujian dijalankan.**

```bash
cd backend
npm test
```

- 187 pengujian otomatis backend lolos pada PostgreSQL dan MariaDB.
- Pengujian otomatis belum dijalankan pada MySQL. Pemakaian aplikasi di MySQL 8 dan Laravel 13 dicoba secara manual.
- Contoh request tersedia di `docs/SIASAT.postman_collection.json`.

## Pemecahan Masalah

| Gejala | Solusi |
|---|---|
| "Alamat API tidak ditemukan" (404) | Backend masih versi lama. Hentikan, jalankan `npm run db:migrate`, lalu `npm start` |
| `Could not open input file: artisan` | Jalankan perintah dari folder `frontend` |
| "Backend tidak bisa dihubungi" | Pastikan `npm start` masih berjalan |
| Gagal menyambung database | Periksa `DB_CLIENT`, port, user, dan password di `backend/.env` |
| Composer menolak versi PHP | Pakai PHP 8.3 atau lebih baru, cek dengan `php -v` |
| Unggah berkas di atas 2 MB gagal | Naikkan `upload_max_filesize` dan `post_max_size` di `php.ini` (batas backend 10 MB) |

Mengulang data dari awal: `npm run db:reset` di folder `backend`. **Semua data akan terhapus.**

## Struktur Folder

```
siasat-ed-version/
├── backend/     API, migrasi, seed, skrip, dan pengujian
├── frontend/    Tampilan Laravel
├── deploy/      Konfigurasi PM2, Nginx, Apache, dan skrip cadangan
└── docs/        Analisis, panduan hosting, laporan pengujian, skema SQL
```

## Dokumentasi

- [Catatan perubahan](CHANGELOG.md)
- [Analisis SRS dan ERD](docs/ANALISIS.md)
- [Panduan hosting](docs/DEPLOY.md)
- [Laporan QA](docs/LAPORAN_QA.md)
- [Laporan uji logika](docs/LAPORAN_UJI_LOGIKA.md)

## Konfigurasi Tambahan

- Kop dokumen PDF diatur lewat `INSTITUTION_*` di `backend/.env`.
- Tautan reset kata sandi ditulis di terminal backend (mode development, belum ada server email).
- Pembayaran bank hanya simulasi, bisa dicoba lewat tombol **Simulasi bayar** pada menu Tagihan.

---

<div align="center">

Dikembangkan oleh [edwinkz-11](https://github.com/edwinkz-11) sebagai tugas kuliah.
Nama dan logo universitas milik pemiliknya masing-masing.

</div>

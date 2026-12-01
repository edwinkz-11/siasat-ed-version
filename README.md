# SIASAT (versi tugas kuliah)

Frontend **Laravel**, backend **Node.js (Express)**, database **PostgreSQL** atau **MySQL/MariaDB**.
Bukan sistem resmi universitas.

```
Peramban  ->  Laravel :8000  ->  API Node.js :3000  ->  Database
```

## Yang perlu terpasang

- Node.js 20 atau lebih baru
- PHP 8.2 atau lebih baru (ekstensi: mbstring, openssl, curl, fileinfo, dom) dan Composer
- PostgreSQL 14+ atau MySQL 8 / MariaDB 10.6+ (XAMPP atau Laragon juga bisa)

## 1. Database

Buat database kosong bernama `siasat`.

```sql
CREATE DATABASE siasat;
```

Tidak punya database terpasang tetapi ada Docker: `docker compose up -d postgres` (atau `mysql`).

## 2. Backend

```bash
cd backend
npm install
cp .env.example .env        # Windows CMD: copy .env.example .env
```

Sesuaikan `.env`. Contoh untuk **PostgreSQL** (bawaan):

```
DB_CLIENT=pg
DB_PORT=5432
DB_USER=postgres
DB_PASSWORD=password_postgres_kamu
```

Contoh untuk **MySQL / XAMPP**:

```
DB_CLIENT=mysql2
DB_PORT=3306
DB_USER=root
DB_PASSWORD=
```

Lalu:

```bash
npm run db:migrate
npm run db:seed
npm start
```

Cek `http://localhost:3000/api/health`, harus muncul `{"status":"ok"}`.

## 3. Frontend (terminal kedua)

```bash
cd frontend
composer install
cp .env.example .env        # Windows CMD: copy .env.example .env
php artisan key:generate
php artisan serve
```

Buka `http://localhost:8000`.

## Fitur jadwal dan rekap pembayaran

- Menu **Unduh Jadwal / Rekap Jadwal / Jadwal Mengajar**: filter periode, kelas, semester paket, mahasiswa, lalu **Unduh PDF**.
- Menu **Rekap Pembayaran**: mahasiswa hanya melihat miliknya, admin bisa semua atau per NIM.
- Kop surat diatur lewat `INSTITUTION_*` di `backend/.env`. Logo web ada di `frontend/public/images/`, logo PDF (hitam putih) di `backend/assets/images/`.

## Akun demo (kata sandi semua: `password123`)

| Username | Peran | Kondisi |
|---|---|---|
| admin | Admin | |
| dosen1 | Dosen | Wali 672025001, 002, 003 |
| dosen2 | Dosen | Wali 672025004 |
| 672025001 | Mahasiswa | Lunas, KRS disetujui, presensi sedang dibuka |
| 672025002 | Mahasiswa | Belum registrasi ulang |
| 672025003 | Mahasiswa | KRS menunggu persetujuan |
| 672025004 | Mahasiswa | Tagihan registrasi belum dibayar |

Jadwal registrasi ulang dan KRS pada data contoh dihitung dari hari kamu menjalankan seed, jadi tetap terbuka.

## Skenario demo satu semester

1. Login `672025002`, buka **Registrasi Ulang**, konfirmasi.
2. Buka **Tagihan**, minta VA, klik **Simulasi bayar**.
3. Buka **Registrasi Matakuliah**, tambah kelas.
4. Login `dosen1`, **Persetujuan KRS**, setujui.
5. Dosen membuka **Kelas Diampu**, buat pertemuan, buka presensi.
6. Mahasiswa menekan **Presensi** di Jadwal Kuliah.
7. Dosen mengisi nilai, mahasiswa melihat Hasil Studi dan Transkrip.

## Simulasi bank lewat API

```bash
curl -X POST http://localhost:3000/api/bank/payments \
  -H "Content-Type: application/json" -H "X-Bank-Key: ganti-kunci-rahasia-bank" \
  -d '{"va_number":"NOMOR_VA","amount":2650000,"bank_reference":"REF-001","channel":"ATM"}'
```

Kunci disesuaikan dengan `BANK_API_KEY` di `.env`.

## Lupa kata sandi

Belum ada server email. Tautan reset ditulis di terminal backend (hanya mode development).

## Menjalankan uji otomatis

Buat database kedua bernama `siasat_test` (isinya **dihapus** setiap kali uji), lalu `cd backend && npm test`.
Contoh request ada di `docs/SIASAT.postman_collection.json` (Postman atau Thunder Client).

## Reset data

`cd backend && npm run db:reset`. Perintah ini menghapus semua data.

## Masalah yang sering muncul

| Gejala | Solusi |
|---|---|
| "Backend tidak bisa dihubungi" | Pastikan `npm start` masih berjalan |
| Gagal menyambung database | Cek `DB_CLIENT`, port, user, password di `backend/.env` |
| Unggah berkas di atas 2 MB gagal | Naikkan `upload_max_filesize` dan `post_max_size` di `php.ini` (batas backend 10 MB) |
| `could not find driver` atau ekstensi hilang | Aktifkan ekstensi PHP yang disebut di atas |

## Catatan jujur soal pengujian

- Backend diuji otomatis pada PostgreSQL 16 dan MariaDB 10.11. MySQL asli belum diuji.
- Controller dan halaman Laravel diklik lewat peramban memakai **tiruan kecil Laravel**, karena Packagist tidak bisa diakses di lingkungan pembuatan. `composer install` dan `php artisan serve` dengan Laravel asli **belum pernah dijalankan**. Kalau ada galat, salin pesannya (juga isi `frontend/storage/logs/laravel.log`).
- `composer.lock` belum ada. Pertama kali jalankan `composer install` (atau `composer update`).

## Hosting

Ikuti `docs/DEPLOY.md`. Hasil pemeriksaan ada di `docs/LAPORAN_QA.md` dan `docs/LAPORAN_UJI_LOGIKA.md`.

## Struktur folder

```
backend/    API, migrasi, seed, uji, font PDF
frontend/   Laravel (tampilan)
deploy/     PM2, Nginx, Apache, skrip cadangan
docs/       ANALISIS, DEPLOY, LAPORAN_QA, LAPORAN_UJI_LOGIKA, skema SQL, koleksi Postman, dummy_data.sql
```

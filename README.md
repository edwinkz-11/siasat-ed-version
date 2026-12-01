# SIASAT Versi Ed

Sistem informasi akademik berbasis web untuk mahasiswa, dosen, dan admin. Proyek ini dibuat untuk tugas kuliah dan bukan sistem resmi universitas. Data peserta kelas pada contoh bersifat fiktif.

## Tujuan dan masalah yang diselesaikan

Layanan akademik sering tersebar di banyak tempat: registrasi ulang, pembayaran, pengisian KRS, presensi, nilai, dan keaktifan mahasiswa dikerjakan terpisah. SIASAT menyatukannya dalam satu aplikasi dengan aturan yang dijaga sistem, misalnya:

- KRS baru bisa diisi setelah tagihan registrasi lunas.
- Jadwal dosen, ruang, dan mahasiswa tidak boleh bentrok.
- Kuota kelas dan batas SKS tidak terlampaui walaupun dua mahasiswa mendaftar bersamaan.
- Satu pembayaran hanya tercatat satu kali.
- Nilai dihitung otomatis menjadi huruf, bobot, IPS, dan IPK.

## Daftar isi

1. [Fitur](#fitur)
2. [Peran dan hak akses](#peran-dan-hak-akses)
3. [Teknologi](#teknologi)
4. [Struktur folder](#struktur-folder)
5. [Struktur database](#struktur-database)
6. [Daftar endpoint API](#daftar-endpoint-api)
7. [Alur kerja sistem](#alur-kerja-sistem)
8. [Instalasi di komputer lokal](#instalasi-di-komputer-lokal)
9. [Akun contoh](#akun-contoh)
10. [Pengujian](#pengujian)
11. [Deploy ke hosting](#deploy-ke-hosting)
12. [Kendala umum](#kendala-umum)

## Fitur

### Akun dan keamanan
- Masuk dengan username atau email. Mahasiswa memakai NIM sebagai username.
- Ganti kata sandi, lupa kata sandi dengan token sekali pakai (berlaku 1 jam), dan keluar yang membatalkan token lama.
- Kata sandi di-hash dengan bcrypt, minimal 8 karakter dan memuat huruf dan angka.
- Pembatasan percobaan masuk per akun dan per alamat IP.
- NIK, nomor KK, dan nomor rekening dienkripsi AES-256-GCM dan selalu tampil disamarkan.

### Data master (admin)
- Fakultas, program studi, mata kuliah, ruang, skala nilai, periode akademik, dan kategori keaktifan.
- Akun, mahasiswa, dan dosen dibuat bersama profilnya. Hanya satu periode yang boleh aktif.

### Kelas dan jadwal
- Admin membuat kelas, menugaskan dosen, dan mengatur jadwal. Bentrok dosen, ruang, dan mahasiswa ditolak.
- Mahasiswa melihat jadwal kuliah, daftar peserta kelas (hanya NIM dan nama), dan berkas RPS.
- Rekap jadwal dalam bentuk tabel dan PDF.

### Registrasi dan keuangan
- Registrasi ulang membentuk tagihan registrasi yang terdiri dari SPP, BPP, dan layanan kemahasiswaan.
- Tagihan dibayar lewat virtual account. Mahasiswa memilih bank (BRI, BCA, BNI, Mandiri, Bank Jateng). Pembayaran dicatat oleh simulator bank.
- Tagihan pelunasan mengikuti SKS yang diambil. Admin dapat menerbitkan, mengubah, dan membatalkan tagihan.
- Rekap pembayaran dengan filter periode, status, dan tanggal, tersedia juga sebagai PDF.

### Perkuliahan
- Registrasi mata kuliah (KRS) dengan pengecekan kuota, batas SKS, dan bentrok jadwal. Dosen wali menyetujui atau menolak.
- Pertemuan per kelas lengkap dengan topik, link materi, dan link meet.
- Presensi dibuka dan ditutup dosen. Mahasiswa mengisi sendiri selama presensi terbuka. Dosen dapat mengubah kehadiran.
- Pesan dari mahasiswa per pertemuan yang dapat dibaca dosen.
- Dosen mengunggah berkas kelas dan RPS serta mengisi nilai.

### Hasil studi
- Kartu Studi, Hasil Studi (semester lalu), dan Transkrip Nilai dengan IPS dan IPK.
- Dokumen PDF dibuat di backend dan diberi nomor.

### Keaktifan mahasiswa (KKM)
- Mahasiswa mengajukan poin dengan memilih jenis kegiatan, kegiatan, dan posisi, lalu mengunggah bukti (PDF, JPG, atau PNG).
- Admin membuka bukti, lalu menyetujui dengan mengisi poin dan tanggal atau menolak dengan alasan.
- Transkrip KKM dikelompokkan per rumpun dengan subtotal dan total poin.
- Dosen wali dapat melihat pengajuan dan bukti milik mahasiswa bimbingannya.
- Pilihan form ada di `backend/src/services/kkmOptions.js`. Empat posisi yang belum dicocokkan dengan sumber aslinya ditandai di berkas itu.

### Dasbor admin
Ringkasan jumlah data, pekerjaan yang menunggu, status tagihan periode aktif, status pengajuan KKM, dan aktivitas terbaru.

## Peran dan hak akses

| Peran | Dapat mengakses |
|---|---|
| Mahasiswa | Data dirinya sendiri: registrasi ulang, tagihan dan pembayaran, KRS, jadwal, presensi, pesan, kartu studi, hasil studi, transkrip, KKM, data administrasi. Tidak dapat membuka data mahasiswa lain. |
| Dosen | Kelas yang diajarnya: pertemuan, presensi, berkas, nilai. Mahasiswa bimbingannya: persetujuan KRS dan daftar KKM. Rekap jadwal. |
| Admin | Seluruh data master, akun, kelas dan jadwal, tagihan, keaktifan, verifikasi KKM, serta rekap jadwal dan pembayaran. |

Hak akses diperiksa di backend dari token pada setiap permintaan. Tampilan Laravel hanya mengikuti hasilnya.

## Teknologi

| Bagian | Teknologi | Versi |
|---|---|---|
| Backend | Node.js | 20 atau lebih baru (diuji pada 22) |
| | Express | 5 |
| | Knex (migrasi dan query) | 3 |
| | PDFKit | 0.21 |
| | bcryptjs, jsonwebtoken, helmet, multer, express-rate-limit | lihat `backend/package.json` |
| Frontend | Laravel | 13 (butuh PHP 8.2 atau lebih baru) |
| | Blade, CSS, dan JavaScript biasa tanpa proses build | |
| Database | MySQL 8, MariaDB 10.6+, atau PostgreSQL 14+ | 31 tabel termasuk tabel migrasi |

## Struktur folder

```
siasat-ed-version/
├── backend/                API Node.js
│   ├── src/
│   │   ├── app.js          Penyusunan Express, middleware global, dan pemasangan route
│   │   ├── server.js       Titik masuk server dan penutupan yang rapi
│   │   ├── config.js       Pembacaan .env dan aturan mode production
│   │   ├── middleware.js   Autentikasi, peran, pembatas permintaan, dan penanganan galat
│   │   ├── routes/         Definisi endpoint per peran
│   │   │   ├── admin/      Dasbor, data master, akun dan orang, kelas, tagihan, keaktifan
│   │   │   ├── student/    Beranda, registrasi, tagihan, hasil studi, kelas, keaktifan
│   │   │   └── auth.js, bank.js, kkm.js, kkmAdmin.js, lecturer.js, reports.js
│   │   ├── services/       Logika bisnis: akademik, tagihan, KRS, PDF, berkas, KKM, laporan
│   │   ├── utils/          Validasi, enkripsi, format, waktu, dan galat HTTP
│   │   └── db/             Koneksi, migrasi, dan seeder
│   ├── scripts/            Buat admin, kunci rahasia, data contoh kelas, data massal
│   ├── assets/             Font dan logo untuk PDF
│   ├── tests/              Pengujian otomatis
│   └── uploads/            Berkas unggahan (tidak masuk Git)
├── frontend/               Tampilan Laravel
│   ├── app/Http/Controllers/   Satu controller per peran, hanya memanggil API
│   ├── app/Services/Api.php    Satu-satunya pintu komunikasi ke API
│   ├── app/Support/Fmt.php     Format rupiah, tanggal, dan label status
│   ├── config/siasat.php       Menu, ikon, dan konfigurasi halaman CRUD admin
│   ├── resources/views/        layouts, partials, dan halaman per peran
│   ├── routes/web.php          Route web
│   └── public/                 css, js, images, dan fonts
├── deploy/                 Konfigurasi PM2, Nginx, Apache, dan skrip cadangan
└── docs/                   Analisis, panduan hosting, laporan pengujian, skema SQL
```

## Struktur database

Semua tabel memakai kunci utama `id` auto increment. Kolom `students.nim` bersifat UNIQUE, dan username akun mahasiswa selalu sama dengan NIM. Skema lengkap ada di `docs/schema_mysql.sql` dan `docs/schema_postgresql.sql`, dibuat dari migrasi di `backend/src/db/migrations`.

| Tabel | Kolom penting | Relasi |
|---|---|---|
| `accounts` | username, email, password_hash, role, is_active, token_version | Induk dari `students` dan `lecturers` |
| `students` | nim (UNIQUE), name, intake_year, academic_status | account_id, study_program_id, advisor_id (dosen wali) |
| `lecturers` | code, national_lecturer_number, name | account_id |
| `student_administrations` | tempat dan tanggal lahir, NIK, KK, rekening (terenkripsi) | student_id |
| `faculties`, `study_programs` | kode, nama, biaya registrasi, biaya per SKS | program studi milik fakultas |
| `courses` | code, name, credits, recommended_semester | study_program_id |
| `academic_periods` | academic_year, semester_type, tanggal registrasi dan KRS, is_active | |
| `classes` | class_code, quota | course_id, academic_period_id |
| `class_lecturers`, `class_schedules` | peran dosen, hari, jam mulai dan selesai | class_id, lecturer_id, room_id |
| `rooms` | code, name, capacity | |
| `reregistrations` | semester_number, max_credits, status | student_id, academic_period_id |
| `course_enrollments` | take_type, status, approved_at | student_id, class_id, approved_by |
| `grade_scales`, `grades` | skala huruf dan bobot, skor, salinan huruf dan SKS | grades ke course_enrollments |
| `meetings`, `attendances`, `meeting_feedbacks` | nomor pertemuan, topik, link materi dan meet, status hadir, pesan | meetings ke classes |
| `class_files` | file_name, file_url, is_rps | class_id |
| `invoices`, `invoice_items` | invoice_number (UNIQUE), invoice_type, total_amount, status | student_id, academic_period_id |
| `virtual_accounts`, `payments` | va_number, bank, amount, bank_reference (UNIQUE) | invoice_id, virtual_account_id |
| `activity_categories`, `student_activities` | nama kategori, nama kegiatan, tanggal, points | student_id, category_id |
| `activity_submissions` | jenis, kegiatan, posisi, tingkat, file bukti, status | student_id, activity_id, reviewed_by |
| `report_documents` | document_number, filters | generated_by, student_id |
| `password_reset_tokens` | token_hash, expired_at, used_at | account_id |

Aturan yang dijaga di level database: foreign key dengan RESTRICT, pengecekan nilai (jumlah dan nominal harus positif), serta indeks unik pada NIM, nomor tagihan, nomor VA, dan referensi bank.

## Daftar endpoint API

Semua endpoint berawalan `/api` dan memakai JSON. Selain `/health`, `/auth/login`, `/auth/forgot-password`, `/auth/reset-password`, dan `/bank/payments`, endpoint membutuhkan header `Authorization: Bearer <token>`. Daftar yang mendukung halaman menerima `?page=`.

### Autentikasi dan umum
| Method | URL | Fungsi | Parameter |
|---|---|---|---|
| GET | `/health` | Cek API dan database | |
| POST | `/auth/login` | Masuk, mengembalikan token | identifier, password |
| POST | `/auth/logout` | Keluar dan membatalkan token | |
| GET | `/auth/me` | Data akun yang masuk | |
| POST | `/auth/forgot-password` | Minta tautan reset | email |
| POST | `/auth/reset-password` | Atur kata sandi dengan token | token, email, password, password_confirmation |
| POST | `/auth/change-password` | Ganti kata sandi | current_password, password, password_confirmation |
| POST | `/bank/payments` | Pencatatan pembayaran dari bank, memakai header `x-bank-key` | va_number, amount, bank_reference, channel, paid_at |

### Mahasiswa (`/student`)
| Method | URL | Fungsi | Parameter |
|---|---|---|---|
| GET | `/periods`, `/context`, `/home` | Periode, identitas, dan beranda | |
| PUT | `/administration` | Simpan data administrasi | tempat lahir, tanggal lahir, kontak, rekening |
| GET, POST | `/reregistration` | Lihat dan lakukan registrasi ulang | |
| GET | `/invoices` | Daftar tagihan dan pilihan bank | |
| POST | `/invoices/:id/virtual-account` | Minta nomor VA | bank |
| POST | `/virtual-accounts/:id/simulate-payment` | Simulasi bayar (bila diaktifkan) | |
| GET | `/invoices/:id/pdf` | Unduh tagihan | |
| GET | `/course-registration` | Kelas yang bisa diambil | |
| POST | `/enrollments` | Ambil kelas | class_id |
| DELETE | `/enrollments/:id` | Batalkan pengambilan | |
| GET | `/study-card`, `/study-results`, `/transcript` | Kartu studi, hasil studi, transkrip | period_id |
| GET | `/study-card/pdf`, `/study-results/pdf`, `/transcript/pdf` | Versi PDF | period_id |
| GET | `/schedule` | Jadwal kuliah | |
| GET | `/classes/:id`, `/classes/:id/participants` | Detail kelas dan peserta | |
| POST | `/meetings/:id/attend` | Isi presensi | |
| PUT | `/meetings/:id/feedback` | Simpan atau hapus pesan | content |
| GET | `/files/:id/download` | Unduh berkas kelas | |
| GET | `/activities` | Transkrip KKM | |
| GET | `/activity-submissions` | Daftar pengajuan KKM | |
| GET | `/activity-submissions/options` | Pilihan jenis, kegiatan, posisi | |
| POST | `/activity-submissions` | Ajukan poin (multipart) | activity_type, activity_group, position, activity_name, activity_time, level, file |
| GET | `/activity-submissions/:id/file` | Buka atau unduh bukti | inline=1 |

### Dosen (`/lecturer`)
| Method | URL | Fungsi | Parameter |
|---|---|---|---|
| GET | `/context`, `/periods` | Identitas dan periode | |
| GET | `/classes`, `/classes/:id` | Kelas yang diajar dan detailnya | period_id |
| POST | `/classes/:id/meetings` | Tambah pertemuan | meeting_number, meeting_date, topic |
| PUT | `/meetings/:id` | Ubah pertemuan, link materi dan meet | |
| POST | `/meetings/:id/open`, `/meetings/:id/close` | Buka dan tutup presensi | |
| GET, PUT | `/meetings/:id/attendance` | Lihat dan ubah kehadiran | |
| POST | `/classes/:id/files` | Unggah berkas (multipart) | file, is_rps |
| GET, DELETE | `/files/:id/download`, `/files/:id` | Unduh dan hapus berkas | |
| PUT | `/classes/:id/grades` | Simpan nilai | grades (id pengambilan: skor) |
| GET | `/advisees`, `/advisees/:id` | Mahasiswa bimbingan, KRS, dan KKM | |
| POST | `/advisees/:id/decisions` | Setujui atau tolak KRS | decision, enrollment_ids, note |
| GET | `/advisees/:id/kkm/:submissionId/file` | Buka bukti KKM bimbingan | inline=1 |

### Admin (`/admin`)
| Method | URL | Fungsi | Parameter |
|---|---|---|---|
| GET | `/dashboard`, `/options` | Ringkasan dasbor dan pilihan isian form | |
| GET, POST, PUT, DELETE | `/faculties`, `/study-programs`, `/courses`, `/rooms`, `/grade-scales`, `/periods`, `/activity-categories` | CRUD data master. GET dan POST pada koleksi, GET, PUT, dan DELETE pada `/:id` | sesuai kolom tabel |
| POST | `/periods/:id/activate` | Aktifkan periode | |
| GET, POST, PUT | `/accounts`, `/accounts/:id` | Kelola akun | username, email, password, role |
| GET, POST, PUT | `/students`, `/students/:id` | Kelola mahasiswa | nim, name, study_program_id, advisor_id, intake_year, academic_status, email, password |
| GET, POST, PUT | `/lecturers`, `/lecturers/:id` | Kelola dosen | code, national_lecturer_number, name, email, password |
| GET, POST, PUT, DELETE | `/classes`, `/classes/:id` | Kelola kelas | course_id, academic_period_id, class_code, quota |
| POST, DELETE | `/classes/:id/lecturers`, `/class-lecturers/:id` | Tugaskan dosen | lecturer_id, role |
| POST, DELETE | `/classes/:id/schedules`, `/schedules/:id` | Atur jadwal | room_id, day_of_week, start_time, end_time |
| GET, POST, PUT | `/invoices`, `/invoices/:id` | Kelola tagihan | student_id, invoice_type, items |
| POST | `/invoices/:id/cancel` | Batalkan tagihan | |
| GET, POST, DELETE | `/activities`, `/activities/:id` | Catatan keaktifan manual | |
| GET | `/administrations/:studentId` | Data administrasi mahasiswa (disamarkan) | |
| GET | `/activity-submissions` | Antrean pengajuan KKM | |
| GET | `/activity-submissions/:id/file` | Buka atau unduh bukti | inline=1 |
| POST | `/activity-submissions/:id/review` | Setujui atau tolak | decision, points, activity_date, note |

### Laporan (`/reports`)
| Method | URL | Fungsi | Parameter |
|---|---|---|---|
| GET | `/schedule`, `/schedule/pdf` | Rekap jadwal | period_id, filter lain |
| GET | `/payments`, `/payments/pdf` | Rekap pembayaran | period_id, status, from, to |

Kesalahan dibalas sebagai JSON `{ "message": "...", "errors": { "kolom": "..." } }` dengan kode 400, 401, 403, 404, 409, 413, 422, atau 503.

## Alur kerja sistem

1. Pengguna membuka halaman Laravel (`:8000`) dan mengisi formulir.
2. Controller Laravel memanggil API Node.js (`:3000`) lewat `App\Services\Api`. Token JWT disimpan di sesi Laravel dan dikirim pada setiap panggilan.
3. Express memeriksa token dan peran, memvalidasi input, lalu menjalankan logika di `services`.
4. Knex menyimpan atau membaca data di database. Operasi yang perlu konsisten (KRS, pembayaran, jadwal, pengajuan KKM) memakai transaksi dan penguncian baris.
5. API membalas JSON atau berkas PDF. Laravel menampilkannya lewat Blade, atau meneruskan berkas ke peramban.

Bila API atau database mati, Laravel menampilkan pesan "Backend tidak bisa dihubungi" dan API membalas 503 dengan pesan yang rapi.

## Instalasi di komputer lokal

### Prasyarat
- Node.js 20 atau lebih baru dan npm
- PHP 8.3 atau lebih baru dengan ekstensi `mbstring`, `openssl`, `curl`, `fileinfo`, `dom`, serta Composer
- MySQL 8, MariaDB 10.6+, atau PostgreSQL 14+ (Laragon dapat dipakai di Windows)

### 1. Ambil kode dan buat database

```bash
git clone https://github.com/edwinkz-11/siasat-ed-version.git
cd siasat-ed-version
```

Atau ekstrak ZIP proyek, lalu masuk ke foldernya. Buat database kosong:

```sql
CREATE DATABASE siasat CHARACTER SET utf8mb4;
```

Untuk PostgreSQL cukup `CREATE DATABASE siasat;`.

### 2. Backend

```bash
cd backend
npm install
cp .env.example .env        # Windows: copy .env.example .env
```

Atur `backend/.env`. Rahasia dibuat dengan `npm run keys`, jangan memakai nilai contoh di server publik.

| Variabel | Fungsi |
|---|---|
| `PORT`, `HOST` | Alamat API. Bawaan 3000 dan 127.0.0.1 (hanya dari komputer ini) |
| `APP_ENV` | `development` atau `production`. Mode production mewajibkan rahasia dan kata sandi database terisi |
| `APP_TIMEZONE`, `DB_TZ_OFFSET` | Zona waktu aplikasi dan offset koneksi MySQL, harus sama |
| `FRONTEND_URL` | Alamat Laravel, dipakai pada tautan reset kata sandi |
| `DB_CLIENT` | `mysql2` untuk MySQL atau MariaDB, `pg` untuk PostgreSQL |
| `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, `DB_PASSWORD` | Koneksi database |
| `JWT_SECRET` | Kunci penanda tangan token, minimal 32 karakter acak |
| `DATA_ENCRYPTION_KEY` | 64 karakter heksadesimal untuk enkripsi NIK, KK, dan rekening. Jangan diganti setelah ada data |
| `BANK_API_KEY` | Kunci yang dipakai bank saat memanggil `/bank/payments` |
| `BANK_SIMULATOR` | `true` menampilkan tombol simulasi bayar. Matikan di server publik |
| `STUDENT_SERVICE_FEE` | Biaya layanan kemahasiswaan dalam rupiah |
| `VA_VALID_HOURS` | Lama nomor VA berlaku, dalam jam |
| `RATE_LIMIT_PER_MINUTE`, `LOGIN_FAILURES_PER_IP` | Batas permintaan per menit dan percobaan masuk gagal per IP |
| `INSTITUTION_*` | Nama, unit, alamat, kota, dan logo pada kop PDF |

Contoh untuk MySQL di Laragon:

```env
DB_CLIENT=mysql2
DB_PORT=3306
DB_USER=root
DB_PASSWORD=
```

Buat tabel, isi data awal, lalu jalankan:

```bash
npm run db:migrate
npm run db:seed
node scripts/isi-kelas.js     # opsional: 7 matakuliah, 14 pertemuan, dan peserta fiktif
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

Variabel penting di `frontend/.env`:

| Variabel | Fungsi |
|---|---|
| `APP_ENV`, `APP_DEBUG`, `APP_URL` | Mode, tampilan galat rinci, dan alamat aplikasi. Production: `production` dan `false` |
| `APP_KEY` | Dibuat oleh `php artisan key:generate` |
| `SIASAT_API_URL` | Alamat API Node.js, misalnya `http://127.0.0.1:3000/api` |
| `SESSION_DRIVER`, `SESSION_LIFETIME`, `CACHE_STORE`, `QUEUE_CONNECTION`, `LOG_CHANNEL` | Pengaturan standar Laravel |

Buka `http://localhost:8000`.

### Memperbarui pemasangan lama

```bash
git pull
cd backend
npm install
npm run db:migrate      # menambah tabel baru, data lama tetap ada
npm start               # backend wajib dihidupkan ulang setelah kode berubah
```

## Akun contoh

Kata sandi semua akun contoh: `password123`.

Data bawaan `npm run db:seed`:

| Username | Peran |
|---|---|
| `admin` | Admin |
| `dosen1`, `dosen2`, `dosen3` | Dosen |
| `672025001` sampai `672025004` | Mahasiswa |

Setelah `node scripts/isi-kelas.js` dijalankan, hanya `admin`, `dosen1`, dan satu mahasiswa yang aktif untuk masuk (bawaan `672025002`). Untuk NIM lain jalankan `node scripts/isi-kelas.js <NIM>`. Akun lain dinonaktifkan tanpa menghapus datanya, dan 39 peserta fiktif ditambahkan tanpa akses masuk.

Ganti semua kata sandi dan kunci rahasia sebelum aplikasi dipasang di server publik.

## Pengujian

Buat database `siasat_test`. Isinya dihapus setiap pengujian dijalankan.

```bash
cd backend
npm test
```

- 207 pengujian otomatis mencakup validasi input, autentikasi, hak akses, KRS, pembayaran, jadwal, rekap, PDF, dan keaktifan.
- Pengujian dijalankan pada PostgreSQL, MariaDB, dan MySQL 8.
- Contoh request ada di `docs/SIASAT.postman_collection.json`.

## Deploy ke hosting

Panduan lengkap untuk VPS Ubuntu ada di `docs/DEPLOY.md`. Ringkasannya:

1. Pasang Node.js, PHP-FPM, Composer, Nginx, dan database di server.
2. Salin proyek, buat database dan penggunanya, lalu isi `backend/.env` dengan `APP_ENV=production`, rahasia baru dari `npm run keys`, kata sandi database, dan `BANK_SIMULATOR=false`.
3. Jalankan `npm install --omit=dev` dan `npm run db:migrate` di backend, lalu buat admin dengan `npm run admin:create`.
4. Jalankan backend dengan PM2 memakai `deploy/ecosystem.config.js`. Cukup satu proses karena penghitung pembatas permintaan disimpan di memori.
5. Di frontend jalankan `composer install --no-dev --optimize-autoloader`, isi `.env` dengan `APP_ENV=production`, `APP_DEBUG=false`, dan `SIASAT_API_URL`, lalu `php artisan key:generate`.
6. Pasang Nginx memakai `deploy/nginx.conf` (atau `deploy/apache.conf`), aktifkan HTTPS, dan arahkan root ke `frontend/public`.
7. Jadwalkan cadangan database dengan `deploy/backup.sh`.

Port API (3000) tidak perlu dibuka ke internet karena hanya diakses oleh Laravel di server yang sama.

## Kendala umum

| Gejala | Penyebab dan solusi |
|---|---|
| "Alamat API tidak ditemukan" (404) | Backend masih versi lama. Hentikan, jalankan `npm run db:migrate`, lalu `npm start` |
| "Backend tidak bisa dihubungi" | API belum berjalan. Jalankan `npm start` di folder `backend` |
| `Could not open input file: artisan` | Perintah dijalankan dari folder yang salah. Masuk ke `frontend` |
| Gagal menyambung database | Periksa `DB_CLIENT`, port, user, dan password di `backend/.env`, dan pastikan database sudah dibuat |
| Composer menolak versi PHP | Pakai PHP 8.3 atau lebih baru, cek dengan `php -v` |
| Unggah berkas di atas 2 MB gagal | Naikkan `upload_max_filesize` dan `post_max_size` di `php.ini` (batas backend 10 MB) |
| Berkas ditolak saat diunggah | Isi berkas harus sesuai ekstensinya (PDF, JPG, PNG, dan seterusnya) dan tidak boleh kosong |
| Perubahan tampilan tidak muncul | Muat ulang dengan Ctrl+F5 agar CSS dan JavaScript baru terbaca |
| Peringatan "Module ... is already loaded" di terminal PHP | Ekstensi dimuat dua kali di `php.ini`. Aman diabaikan, atau hapus baris yang dobel |

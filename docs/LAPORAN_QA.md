# Laporan QA SIASAT

Tanggal uji: 1 Desember 2026. Yang diuji adalah kode SIASAT versi sebelumnya. Semua temuan di bawah sudah diperbaiki kecuali yang diberi catatan.

**Lingkungan uji:** Node.js 22, PostgreSQL 16, MariaDB 10.11. Laravel asli tidak bisa dipasang (Packagist tidak bisa diakses), jadi controller, route, dan Blade dijalankan dengan tiruan kecil Laravel lalu diklik lewat Chromium. MySQL asli, domain, dan SSL belum diuji.

**Hasil tes otomatis:** 170 dari 170 lulus di PostgreSQL dan MariaDB (`npm test`, angka ini menghitung subtes). Setelah uji logika lanjutan jumlahnya 178, lihat `LAPORAN_UJI_LOGIKA.md`.

## 1. Uji database

### Yang sudah sesuai sejak awal
- Primary key hanya `id` auto increment di semua tabel, tanpa composite key.
- `students.nim` bertipe `varchar(15) NOT NULL UNIQUE`.
- Nama tabel dan kolom berbahasa Inggris, relasi memakai foreign key.

### Uji NIM duplikat
```sql
INSERT INTO students (nim, study_program_id, account_id, advisor_id, name, intake_year, academic_status)
VALUES ('672025001', 1, 1, 1, 'Duplikat', 2025, 'ACTIVE');
-- PostgreSQL: ERROR duplicate key value violates unique constraint "students_nim_unique"
-- MariaDB   : ERROR 1062 Duplicate entry '672025001'
```

### Tabel jadwal dan pembayaran
Keduanya **sudah ada**, jadi tidak dibuat ulang: `class_schedules` dan `payments`.
Foreign key langsung ke mahasiswa sengaja tidak ditambahkan. Jadwal milik kelas (dipakai banyak mahasiswa), dan pembayaran sudah terhubung ke mahasiswa lewat tagihan. Menambah `student_id` di sana membuat data ganda yang bisa saling bertentangan.

```sql
-- jadwal milik seorang mahasiswa
SELECT cs.* FROM class_schedules cs
JOIN course_enrollments e ON e.class_id = cs.class_id
JOIN students s ON s.id = e.student_id WHERE s.nim = '672025001';
-- pembayaran milik seorang mahasiswa
SELECT p.* FROM payments p
JOIN virtual_accounts va ON va.id = p.virtual_account_id
JOIN invoices i ON i.id = va.invoice_id
JOIN students s ON s.id = i.student_id WHERE s.nim = '672025001';
```
DDL lengkap ada di `docs/schema_mysql.sql` dan `docs/schema_postgresql.sql`. Kalau dosenmu mewajibkan FK langsung, itu perlu diputuskan bersama karena melanggar normalisasi.

### Temuan 1.1: tidak ada CHECK constraint
- **Masalah:** database menerima kuota -5, hari ke-9, jam selesai sebelum jam mulai, nominal negatif.
- **Lokasi:** `backend/src/db/migrations/20261201000000_init_schema.js`
- **Perbaikan:** `20261202000000_integrity.js`
```js
['classes', 'chk_classes_quota', 'quota > 0'],
['class_schedules', 'chk_schedules_day', 'day_of_week BETWEEN 1 AND 7'],
['class_schedules', 'chk_schedules_time', 'end_time > start_time'],
['payments', 'chk_payments_amount', 'amount > 0'],
// ...
await knex.raw(`ALTER TABLE ${table} ADD CONSTRAINT ${name} CHECK (${rule})`);
```

### Temuan 1.2: ON UPDATE dan ON DELETE tidak tegas
- **Masalah:** semua FK `ON UPDATE NO ACTION`, dua FK (`approved_by`, `entered_by`) tanpa aturan hapus yang jelas.
- **Lokasi:** migrasi awal.
- **Perbaikan:** semua FK kini `ON UPDATE CASCADE`. `ON DELETE CASCADE` hanya untuk data anak murni (item tagihan, jadwal, pertemuan, dan sejenisnya). Sisanya `RESTRICT`.
```js
const fk = t.foreign(column).references('id').inTable(target);
fk.onDelete(onDelete).onUpdate('CASCADE');
```

### Temuan 1.3: 23 kolom FK tanpa index (PostgreSQL)
- **Masalah:** join dan filter melambat saat data membesar.
- **Perbaikan:** index ditambahkan di migrasi yang sama.

### Temuan 1.4: dump SQL tidak memuat riwayat migrasi
- **Masalah:** impor SQL lalu `npm run db:migrate` akan mencoba membuat ulang tabel.
- **Lokasi:** `docs/schema_*.sql`
- **Perbaikan:** dump dibuat ulang beserta isi `knex_migrations`. Sudah dicoba: impor lalu migrate menjawab "Already up to date".

Tipe data (uang `decimal(12,2)`, waktu `datetime/time`, status `enum`) dan NOT NULL sudah wajar. Migrasi 2 juga sudah dicoba di atas data lama, rollback penuh, lalu dijalankan ulang.

## 2. Uji backend (API)

Test case per endpoint CRUD (valid, kosong, salah format, duplikat, id tidak ada): `backend/tests/crud.test.js`.
Contoh request dan response untuk Postman atau Thunder Client: `docs/SIASAT.postman_collection.json` (73 request, status code sudah dicocokkan dengan server).

Contoh:
```
POST /api/admin/students            Authorization: Bearer <token admin>
{"nim":"672025001","name":"Duplikat","study_program_id":1,"advisor_id":1,"intake_year":2025,
 "academic_status":"ACTIVE","email":"lain@x.test","password":"rahasia123"}
-> 409 {"message":"NIM sudah terdaftar","errors":{"nim":"NIM sudah terdaftar"}}
```
Tidak semua resource punya hapus. Mahasiswa, dosen, dan akun sengaja tidak bisa dihapus (ubah status atau nonaktifkan) agar riwayat akademik tidak hilang.

### Temuan 2.1: error 500 dari input rusak
- **Masalah:** tanggal `2030-02-31`, karakter NUL, dan `period_id=99999999999` membuat server error 500.
- **Lokasi:** `src/utils/validate.js`, `src/services/academic.js`, `src/middleware.js`
- **Perbaikan:**
```js
function isCalendarDate(value) {
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}
app.use(rejectNullBytes);                       // 400
db('academic_periods').where({ id: toId(periodId) })  // 404 bila di luar batas
```
Galat database akibat nilai tidak sah juga dipetakan ke 422.

### Temuan 2.2: status code dan pesan kurang tepat
- JSON rusak membalas pesan parser berbahasa Inggris. Sekarang 400 "Format JSON tidak valid", dan 413 bila terlalu besar.
- Hapus jadwal, pengampu, atau kegiatan yang tidak ada membalas 200. Sekarang 404.
- NIM duplikat membalas pesan umum. Sekarang menyebut NIM.
```js
if (!(await db('class_schedules').where({ id }).delete())) fail(404, 'Data tidak ditemukan');
```
- **Lokasi:** `src/middleware.js`, `src/routes/admin.js`, `src/routes/lecturer.js`

### Temuan 2.3: rate limit lemah
- **Masalah:** 200 tebakan username berbeda tidak pernah diblokir, ganti password tidak dibatasi.
- **Lokasi:** `src/middleware.js`, `src/routes/auth.js`, `src/app.js`, `frontend/app/Services/Api.php`
- **Perbaikan:** `express-rate-limit`: umum 600/menit per IP, login gagal 30 per IP dan 10 per akun per 5 menit, ganti password 8 kali gagal per 15 menit. Laravel meneruskan IP pengguna.
```js
app.set('trust proxy', 'loopback');
app.use(limiter({ max: config.rateLimitPerMinute, windowMs: 60 * 1000 }));
```
```php
->withHeaders(['X-Forwarded-For' => (string) request()->ip()]);
```

### Keamanan lain
| Cek | Hasil |
|---|---|
| SQL injection (login, pencarian, filter rekap) | Aman, query berparameter |
| CORS | Tidak ada header izin. Disengaja, API hanya dipanggil server Laravel |
| Password | Hash bcrypt |
| Token | Tanpa token 401, peran salah 403 |
| `npm audit` | 0 kerentanan |

## 3. Desain tampilan

### Warna, font, dan logo (diperbarui mengikuti lambang UKSW)
| Token | Warna | Dipakai untuk |
|---|---|---|
| Utama | `#1E3A9E`, gelap `#14246B`, terang `#E8EDFB` | navbar, tombol, kepala tabel |
| Aksen | `#D62828` | penanda menu aktif |
| Teks | `#1F2937`, redup `#606775` | isi dan keterangan |
| Latar dan garis | `#F5F7FB`, `#FFFFFF`, `#E5E7EB` | halaman, kartu, garis |
| Status | `#16A34A`, `#F59E0B`, `#DC2626` | titik dan garis status |
| Teks status | `#166534`, `#92400E`, `#B91C1C` | tulisan status agar lolos WCAG AA |

Kontras teks yang dihitung berada di antara 4,86 dan 14,68 (batas AA 4,5).

Font judul **Poppins**, isi **Inter**, file lokal (lisensi OFL). Ukuran: H1 26px/700, H2 19px/600, isi 15px/400, tabel 14px, tombol 14px/600. Semua token ada di `:root` pada `frontend/public/css/app.css`.

- **Temuan 3.1:** warna ditulis langsung di banyak tempat dan font bergantung pada sistem. Diganti variabel `:root` dan font lokal.
- **Temuan 3.2:** halaman Kelola Tagihan melebar di layar 360px (525px). Perbaikan `.inline { flex-wrap: wrap; max-width: 100%; }`.

## 4. Fitur jadwal + PDF

| Bagian | File |
|---|---|
| Query | `backend/src/services/reports.js` (`scheduleRows`) |
| Endpoint `GET /api/reports/schedule` dan `/schedule/pdf` | `backend/src/routes/reports.js` |
| Template PDF (PDFKit) | `backend/src/services/pdf.js` |
| Controller dan Blade | `frontend/app/Http/Controllers/ReportController.php`, `resources/views/reports/schedule.blade.php` |

Urut hari lalu jam. Kolom: hari, jam, kode, mata kuliah, kelas, SKS, ruang, pengampu. Filter: periode, kelas, semester paket, mahasiswa.
PDF berisi logo, nama institusi, judul, tanggal cetak, nomor halaman, dan font yang sama dengan web.
Mahasiswa hanya jadwalnya sendiri, dosen kelas yang diampu atau bimbingannya, admin semua.

```js
.orderBy(['cs.day_of_week', 'cs.start_time', 'c.code', 'k.class_code'])
```
Logo dan nama bawaan ("Universitas Contoh") sengaja fiktif. Ganti lewat `INSTITUTION_*` di `.env`.

## 5. Fitur rekap pembayaran + PDF

Query (`reports.js`), semua filter ditambahkan sebagai parameter terikat:
```sql
SELECT i.id, i.invoice_number, i.invoice_type, i.total_amount, i.status,
       COALESCE(i.paid_at, i.created_at) AS transaction_date,
       s.id AS student_id, s.nim, s.name AS student_name,
       ap.academic_year, ap.semester_type, pm.channel
FROM invoices i
JOIN students s          ON s.id = i.student_id
JOIN academic_periods ap ON ap.id = i.academic_period_id
LEFT JOIN (SELECT va.invoice_id, MAX(p.channel) AS channel
           FROM payments p JOIN virtual_accounts va ON va.id = p.virtual_account_id
           GROUP BY va.invoice_id) pm ON pm.invoice_id = i.id
WHERE i.status <> 'CANCELLED'
```
- Endpoint: `GET /api/reports/payments` dan `/payments/pdf`. Filter: `nim`, `period_id`, `month`, `from`, `to`, `status`.
- Template: `pdf.js`. Tombol dan tabel: `resources/views/reports/payments.blade.php`.
- PDF: kop, nomor `REKAP/2026/12/000001` (tercatat di tabel baru `report_documents`), tanggal cetak, tabel dengan kepala berulang, total, kolom tanda tangan.
- Format `Rp 1.000.000` dan "1 Desember 2026" di PDF (web memakai bulan singkat).
- Total tagihan, total lunas, dan belum dibayar dipisah. Tagihan batal tidak dihitung.
- Tanggal baris memakai tanggal bayar. Tagihan belum lunas memakai tanggal terbit.
- Kalau `month` diisi, rentang tanggal diabaikan.

Pembatasan akses dilakukan di backend:
```js
if (!['STUDENT', 'ADMIN'].includes(req.account.role)) fail(403, '...');
if (req.student) {
  if (q.nim && q.nim !== req.student.nim) fail(403, 'Anda hanya boleh melihat rekap milik sendiri');
  student = req.student;
}
```

## 6. Integrasi Laravel dan Node

- `tests/integration.test.js` mencocokkan semua panggilan `Api` di controller (method dan URL) dengan route Express, serta nama `route()` di view. Tidak ada yang hilang.
- Base URL, header, dan token dikirim dari satu tempat, `app/Services/Api.php`.
- Alur tambah, lihat, ubah, hapus, pesan error (NIM duplikat tampil dan isian tidak hilang), registrasi sampai nilai, semuanya jalan di tiruan.
- PDF diunduh lewat tombol: diawali `%PDF`, teks terbaca, total sama dengan layar, filter ikut terbawa. Uji 62 baris dan nama panjang berkarakter khusus: tidak terpotong, font tertanam.

**Temuan 6.1:** tidak ada `errors/403, 404, 419, 429, 500, 503`, jadi muncul halaman polos bawaan. Sudah dibuat di `resources/views/errors/`. Halaman ini **belum bisa diuji** tanpa Laravel asli.

## 7. Uji frontend

| Temuan | Lokasi | Perbaikan |
|---|---|---|
| Kolom cari dan filter status tanpa label | `views/admin/*.blade.php` | `aria-label` |
| Formulir bisa terkirim dua kali | semua form | `public/js/app.js` |
| Layar 360px melebar | Kelola Tagihan | CSS |

```js
if (form.dataset.sent) { event.preventDefault(); return; }
form.dataset.sent = '1';
```
Halaman contoh dari tiap peran dicek di 360px dan 1280px: tanpa scroll samping, font dan warna konsisten. Belum diuji di Safari, Firefox, dan HP fisik.

## 8. Persiapan hosting

### Temuan 8.1: `NODE_ENV=production` diabaikan
- **Lokasi:** `src/config.js`
```js
const isProduction = env.APP_ENV === 'production' || env.NODE_ENV === 'production';
```
### Temuan 8.2: rahasia cadangan tertulis di kode
- **Perbaikan:** dihapus. Server menolak start bila rahasia kosong, dan di production menolak nilai contoh. `npm run keys` membuat yang baru.
```js
if (!value) throw new Error(`Variabel ${name} belum diisi di file .env`);
```
### Temuan 8.3: tidak ada cara membuat admin pertama
- **Perbaikan:** `scripts/create-admin.js` (`npm run admin:create`).

Berkas baru: `.env.production.example` (backend dan frontend, `APP_DEBUG=false`, `NODE_ENV=production`), `deploy/ecosystem.config.js`, `deploy/nginx.conf`, `deploy/apache.conf`, `deploy/backup.sh`, `docs/DEPLOY.md` (langkah lengkap, izin folder, SSL, PDF, checklist).

Sudah dicoba: instal bersih dari zip, migrasi, buat admin, seed ditolak di production, start dengan PM2, unduh PDF, backup, sintaks Nginx dan Apache. Belum dicoba: Composer, PHP-FPM, certbot, server asli.

Dependensi PDF hanya paket npm `pdfkit` dan font di `backend/assets/fonts`. Tidak butuh Chromium.

## Ringkasan

| No | Pemeriksaan | Status | Catatan |
|---|---|---|---|
| 1 | PK hanya `id`, nama Inggris | Lulus | |
| 1 | NIM unik dan duplikat ditolak | Lulus | |
| 1 | CHECK, ON DELETE/UPDATE, index | Lulus | setelah diperbaiki |
| 1 | Tabel jadwal dan pembayaran | Lulus | terhubung ke mahasiswa secara tidak langsung |
| 1 | MySQL asli | Perlu perbaikan | baru diuji di MariaDB |
| 2 | CRUD, validasi, status code | Lulus | setelah diperbaiki |
| 2 | SQL injection, hash, CORS, rate limit | Lulus | setelah diperbaiki |
| 3 | Palet, font, WCAG AA, responsif | Lulus | Chromium saja |
| 4 | Jadwal + PDF | Lulus | |
| 5 | Rekap pembayaran + PDF + hak akses | Lulus | |
| 6 | Kecocokan route dan alur | Perlu perbaikan | belum dijalankan di Laravel asli |
| 7 | Form, navigasi, konsistensi | Perlu perbaikan | idem, plus peramban lain |
| 8 | Konfigurasi production dan PM2 | Lulus | setelah diperbaiki |
| 8 | `composer.lock`, domain, SSL, server asli | Perlu perbaikan | harus dikerjakan di servermu |

Tidak ada butir berstatus **Gagal** setelah perbaikan. Sebelum perbaikan, yang gagal: input rusak (500), password spraying, `NODE_ENV`, CHECK constraint.

### Yang perlu kamu lakukan
1. Jalankan `composer install` dan `php artisan serve` di laptop, klik semua menu, kirim log kalau ada galat.
2. Kalau sudah punya database lama, cukup `npm run db:migrate`. Salin variabel baru dari `.env.example` ke `.env`.
3. Ganti identitas kop surat di `.env`.

### Batasan lain
- Belum ada server email, jadi lupa password belum bisa dipakai di production.
- Pembayaran di production butuh integrasi bank sungguhan karena simulator dimatikan.
- Penghitung rate limit ada di memori, jadi jalankan satu proses PM2 saja.

# Analisis SRS dan ERD SIASAT

Dokumen ini merangkum apa yang ditemukan di SRS, apa yang diubah di database, dan apa saja yang masih berupa asumsi. Silakan dipakai sebagai bahan revisi SRS supaya dokumen dan program tidak jalan sendiri-sendiri.

## 1. Gambaran umum

SRS memuat 26 tabel, 58 kebutuhan fungsional, 15 use case, 10 aturan bisnis, dan 17 skenario uji. Alurnya sudah runtut: registrasi ulang, tagihan, pembayaran, KRS, persetujuan dosen wali, presensi, lalu nilai. Titik lemahnya ada pada beberapa data yang dibutuhkan alur tersebut, tetapi belum punya kolom di ERD.

## 2. Keputusan database sesuai permintaan

1. Setiap tabel hanya punya satu primary key, yaitu `id` auto increment.
2. NIM tidak lagi menjadi primary key, melainkan kolom `UNIQUE`.
3. Permintaan "nick unik" dibaca sebagai **NIK** yang unik. Karena NIK dienkripsi, keunikannya dijaga lewat kolom `national_id_hash`. Sebagai tambahan, username mahasiswa disamakan dengan NIM, jadi kalau maksudnya "nama panggilan login", itu pun sudah unik.
4. Nama tabel dan kolom memakai bahasa Inggris. Nilai enum juga diterjemahkan.
5. Primary key gabungan (`dosen_kelas`) dan primary key berupa teks (`matakuliah`, `dosen`, `skala_nilai`, `data_administrasi`) diganti `id`. Keunikan lamanya tetap dipertahankan dengan constraint `UNIQUE`.

Tambahan setelah tahap QA: tabel `report_documents` (arsip nomor dokumen rekap), sehingga total 27 tabel.

## 3. Pemetaan tabel

| Tabel di SRS | Tabel di program | Kolom UNIQUE utama |
|---|---|---|
| akun | accounts | username, email |
| password_reset_token | password_reset_tokens | |
| fakultas | faculties | code |
| prodi | study_programs | code |
| mahasiswa | students | **nim**, account_id |
| data_administrasi | student_administrations | student_id, national_id_hash (NIK) |
| dosen | lecturers | code, national_lecturer_number, account_id |
| matakuliah | courses | code |
| periode_akademik | academic_periods | (academic_year, semester_type) |
| kelas | classes | (course_id, academic_period_id, class_code) |
| dosen_kelas | class_lecturers | (class_id, lecturer_id) |
| ruang | rooms | code |
| jadwal_kelas | class_schedules | |
| skala_nilai | grade_scales | letter |
| registrasi_ulang | reregistrations | (student_id, academic_period_id) |
| krs | course_enrollments | (student_id, class_id) |
| nilai | grades | enrollment_id |
| pertemuan | meetings | (class_id, meeting_number) |
| presensi | attendances | (meeting_id, enrollment_id) |
| file_kelas | class_files | |
| tagihan | invoices | invoice_number |
| tagihan_detail | invoice_items | |
| virtual_account | virtual_accounts | va_number |
| pembayaran | payments | bank_reference |
| kategori_keaktifan | activity_categories | name |
| keaktifan_mahasiswa | student_activities | |

## 4. Celah yang ditemukan dan perbaikannya

| No | Temuan | Perbaikan |
|---|---|---|
| 1 | AS-01 menyebut dua jenis tagihan, tetapi tabel tagihan tidak punya pembeda. Padahal FR-35 harus tahu apakah tagihan registrasi sudah lunas. | Kolom `invoice_type` dan `due_date` |
| 2 | FR-30 meminta tagihan pelunasan mengikuti SKS, tetapi tidak ada tarif per SKS di tabel mana pun. | `study_programs.fee_per_credit` dan `registration_fee` |
| 3 | Rancangan Home menampilkan "x dari y sks", sedangkan total SKS kelulusan tidak tersimpan. | `study_programs.required_credits` |
| 4 | NIK unik sekaligus terenkripsi tidak bisa jalan (sudah disinggung di Tabel 61). | `national_id_hash` berbasis HMAC |
| 5 | Perubahan bobot atau SKS bisa mengubah IPK lama. | Salinan `letter_snapshot`, `grade_point_snapshot`, `credits_snapshot` |
| 6 | Penginput nilai tidak tercatat. | `grades.entered_by` |
| 7 | Logout (FR-07) butuh cara membatalkan token yang sudah terbit. | `accounts.token_version` |
| 8 | `tempat_lahir` dan `tanggal_lahir` ada di ERD tetapi hilang dari rancangan halaman Home. | Ditambahkan ke form Home |
| 9 | Rumus beban SKS tidak ada di ERD maupun SRS. | Aturan asumsi (bagian 5) |
| 10 | Tabel 5 (teknologi) masih kosong. | Usulan isian (bagian 7) |

## 5. Asumsi yang dibuat program

Bagian ini **bukan ketentuan resmi universitas**. Cek ke dosen pengampu sebelum dianggap final.

- Beban SKS memakai rata-rata IPS semester terakhir dan IPK: 3,00 ke atas dapat 24 sks, 2,50 dapat 21, 2,00 dapat 18, 1,50 dapat 15, di bawahnya 12. Mahasiswa tanpa nilai mendapat 20. Ubah di `backend/src/services/academic.js`.
- Tarif contoh: SPP Rp1.500.000, BPP Rp1.000.000, layanan kemahasiswaan Rp150.000, Rp225.000 per SKS. Semuanya angka karangan untuk demo.
- Pembayaran VA harus penuh (AS-06) dan VA berlaku 24 jam.
- Tagihan pelunasan yang sudah lunas tidak diubah. Menambah SKS setelah itu ditolak, dan pembatalan mata kuliah tidak mengembalikan uang.
- Semester ke dihitung dari jumlah registrasi ulang yang selesai ditambah satu.
- Kartu Studi Tetap hanya berisi mata kuliah berstatus disetujui.

## 6. Hasil uji (Tabel 63)

Diuji otomatis lewat API (`backend/tests/acceptance.test.js`) pada PostgreSQL 16 dan MariaDB 10.11. MySQL asli belum dicoba.

| No | Skenario | Hasil uji |
|---|---|---|
| 1 | Login dengan data benar | Berhasil |
| 2 | Login kata sandi salah | Berhasil (ditolak) |
| 3 | Token reset kedaluwarsa | Berhasil (ditolak) |
| 4 | Buka data mahasiswa lain | Berhasil (ditolak) |
| 5 | Jadwal ruang bentrok | Berhasil (tidak tersimpan) |
| 6 | Minta VA | Berhasil (nomor unik) |
| 7 | ref_bank dikirim dua kali | Berhasil (satu pembayaran) |
| 8 | KRS saat belum lunas | Berhasil (ditolak) |
| 9 | Ganti password, password lama salah | Berhasil (ditolak) |
| 10 | Kelas penuh | Berhasil (ditolak) |
| 11 | Melebihi beban SKS | Berhasil (ditolak) |
| 12 | Jadwal bentrok | Berhasil (ditolak) |
| 13 | Dosen PA menyetujui | Berhasil (penyetuju tercatat) |
| 14 | Presensi setelah ditutup | Berhasil (ditolak) |
| 15 | Presensi dua kali | Berhasil (ditolak) |
| 16 | Dosen mengisi nilai | Berhasil (huruf sesuai skala) |
| 17 | IPK transkrip | Berhasil (3,70 sama dengan hitungan manual) |

Hasil ini menguji backend. Halaman Laravel **belum dijalankan dengan framework Laravel asli** (lihat README), jadi ulangi skenario lewat peramban di laptopmu sebelum mengisi kolom hasil pada SRS.

Belum diuji sama sekali: NFR-04 (500 pengguna), NFR-07 (ketersediaan), NFR-08 (backup harian), NFR-09 (uji lima pengguna), NFR-10 (Firefox dan Edge). HTTPS juga baru relevan saat dipasang di server.

## 7. Usulan isian Tabel 5 SRS

| Komponen | Teknologi |
|---|---|
| Platform | Aplikasi web |
| Frontend | Laravel (Blade dan CSS) |
| Backend | Node.js, Express, Knex |
| Sistem basis data | PostgreSQL atau MySQL |
| Server | Lokal (localhost) untuk tugas |
| Alat pengembangan | VS Code, Composer, npm, Git |

## 8. ERD versi program

```mermaid
erDiagram
    academic_periods ||--o{ classes : "academic_period_id"
    academic_periods ||--o{ invoices : "academic_period_id"
    academic_periods ||--o{ reregistrations : "academic_period_id"
    accounts ||--o{ lecturers : "account_id"
    accounts ||--o{ password_reset_tokens : "account_id"
    accounts ||--o{ students : "account_id"
    activity_categories ||--o{ student_activities : "category_id"
    classes ||--o{ class_files : "class_id"
    classes ||--o{ class_lecturers : "class_id"
    classes ||--o{ class_schedules : "class_id"
    classes ||--o{ course_enrollments : "class_id"
    classes ||--o{ meetings : "class_id"
    course_enrollments ||--o{ attendances : "enrollment_id"
    course_enrollments ||--o{ grades : "enrollment_id"
    courses ||--o{ classes : "course_id"
    faculties ||--o{ study_programs : "faculty_id"
    grade_scales ||--o{ grades : "grade_scale_id"
    invoices ||--o{ invoice_items : "invoice_id"
    invoices ||--o{ virtual_accounts : "invoice_id"
    lecturers ||--o{ class_lecturers : "lecturer_id"
    lecturers ||--o{ course_enrollments : "approved_by"
    lecturers ||--o{ grades : "entered_by"
    lecturers ||--o{ students : "advisor_id"
    meetings ||--o{ attendances : "meeting_id"
    rooms ||--o{ class_schedules : "room_id"
    students ||--o{ course_enrollments : "student_id"
    students ||--o{ invoices : "student_id"
    students ||--o{ reregistrations : "student_id"
    students ||--o{ student_activities : "student_id"
    students ||--o{ student_administrations : "student_id"
    study_programs ||--o{ courses : "study_program_id"
    study_programs ||--o{ students : "study_program_id"
    virtual_accounts ||--o{ payments : "virtual_account_id"
```

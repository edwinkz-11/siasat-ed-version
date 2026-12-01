<?php

$required = fn (string $label, string $type = 'text', array $extra = []) => ['label' => $label, 'type' => $type, 'required' => true] + $extra;
$account = [
    'email' => $required('Email', 'email'),
];
$password = ['password' => $required('Kata sandi awal (min. 8 karakter)', 'password')];

return [
    'api_url' => env('SIASAT_API_URL', 'http://127.0.0.1:3000/api'),
    'timezone' => 'Asia/Jakarta',

    'labels' => [
        'SUBMITTED' => 'Diajukan', 'APPROVED' => 'Disetujui', 'REJECTED' => 'Ditolak', 'CANCELLED' => 'Batal',
        'UNPAID' => 'Belum lunas', 'PAID' => 'Lunas', 'EXPIRED' => 'Kedaluwarsa',
        'ACTIVE' => 'Aktif', 'ON_LEAVE' => 'Cuti', 'INACTIVE' => 'Nonaktif', 'GRADUATED' => 'Lulus', 'DROPPED_OUT' => 'DO',
        'PRESENT' => 'Hadir', 'EXCUSED' => 'Izin', 'SICK' => 'Sakit', 'ABSENT' => 'Alpa',
        'NEW' => 'B', 'REPEAT' => 'U', 'ODD' => 'Ganjil', 'EVEN' => 'Genap', 'SHORT' => 'Pendek',
        'COORDINATOR' => 'Koordinator', 'MEMBER' => 'Anggota', 'COMPLETED' => 'Selesai', 'NOT_COMPLETED' => 'Belum',
        'REGISTRATION' => 'Registrasi ulang', 'TUITION' => 'Pelunasan', 'STUDENT' => 'Mahasiswa', 'LECTURER' => 'Dosen', 'ADMIN' => 'Admin',
    ],

    // Ikon menu, nama simbol ada di public/images/icons.svg
    'icons' => [
        'student.home' => 'home', 'student.guide' => 'book', 'student.reregistration' => 'refresh', 'student.courses' => 'edit',
        'student.card' => 'card', 'student.results' => 'chart', 'student.schedule' => 'calendar', 'student.transcript' => 'file',
        'student.invoices' => 'wallet', 'student.activities' => 'star', 'reports.schedule' => 'download', 'reports.payments' => 'wallet',
        'password.edit' => 'lock', 'lecturer.classes' => 'cap', 'lecturer.advisees' => 'check', 'admin.dashboard' => 'grid',
        'admin.res.accounts' => 'user', 'admin.res.students' => 'users', 'admin.res.lecturers' => 'cap', 'admin.res.faculties' => 'building',
        'admin.res.study-programs' => 'book', 'admin.res.courses' => 'file', 'admin.res.rooms' => 'door', 'admin.res.grade-scales' => 'chart',
        'admin.res.periods' => 'calendar', 'admin.classes' => 'calendar', 'admin.invoices' => 'card', 'admin.res.activity-categories' => 'tag',
        'admin.activities' => 'star', 'admin.kkm' => 'check',
    ],

    'menus' => [
        'STUDENT' => [
            'student.home' => 'Home', 'student.guide' => 'Panduan', 'student.reregistration' => 'Registrasi Ulang',
            'student.courses' => 'Registrasi Matakuliah', 'student.card' => 'Kartu Studi', 'student.results' => 'Hasil Studi',
            'student.schedule' => 'Jadwal Kuliah', 'reports.schedule' => 'Unduh Jadwal', 'student.transcript' => 'Transkrip Nilai', 'student.invoices' => 'Tagihan', 'reports.payments' => 'Rekap Pembayaran',
            'student.activities' => 'Keaktifan Mahasiswa', 'password.edit' => 'Ganti Password',
        ],
        'LECTURER' => [
            'lecturer.classes' => 'Kelas Diampu', 'lecturer.advisees' => 'Persetujuan KRS', 'reports.schedule' => 'Jadwal Mengajar', 'password.edit' => 'Ganti Password',
        ],
        'ADMIN' => [
            'admin.dashboard' => 'Dasbor', 'admin.res.accounts' => 'Kelola Akun', 'admin.res.students' => 'Mahasiswa',
            'admin.res.lecturers' => 'Dosen', 'admin.res.faculties' => 'Fakultas', 'admin.res.study-programs' => 'Program Studi',
            'admin.res.courses' => 'Mata Kuliah', 'admin.res.rooms' => 'Ruang', 'admin.res.grade-scales' => 'Skala Nilai',
            'admin.res.periods' => 'Periode Akademik', 'admin.classes' => 'Kelas dan Jadwal', 'admin.invoices' => 'Kelola Tagihan',
            'reports.schedule' => 'Rekap Jadwal', 'reports.payments' => 'Rekap Pembayaran',
            'admin.res.activity-categories' => 'Kategori Keaktifan', 'admin.activities' => 'Kelola Keaktifan', 'admin.kkm' => 'Pengajuan KKM',
            'password.edit' => 'Ganti Password',
        ],
    ],

    // Konfigurasi halaman CRUD admin yang bentuknya seragam
    'resources' => [
        'faculties' => [
            'title' => 'Fakultas', 'delete' => true,
            'columns' => ['code' => 'Kode', 'name' => 'Nama fakultas'],
            'fields' => ['code' => $required('Kode'), 'name' => $required('Nama fakultas')],
        ],
        'study-programs' => [
            'title' => 'Program Studi', 'delete' => true,
            'columns' => ['code' => 'Kode', 'name' => 'Nama', 'faculty_id' => 'Fakultas', 'degree_level' => 'Jenjang', 'required_credits' => 'SKS lulus', 'fee_per_credit' => 'Biaya/SKS'],
            'fields' => [
                'faculty_id' => $required('Fakultas', 'select', ['source' => 'faculties']),
                'code' => $required('Kode'), 'name' => $required('Nama program studi'),
                'degree_level' => $required('Jenjang', 'select', ['options' => ['D3' => 'D3', 'D4' => 'D4', 'S1' => 'S1', 'S2' => 'S2', 'S3' => 'S3']]),
                'required_credits' => $required('Total SKS untuk lulus', 'number'),
                'registration_fee' => $required('Biaya SPP (Rp, angka tanpa titik)', 'number'),
                'bpp_fee' => $required('Biaya BPP (Rp, angka tanpa titik)', 'number'),
                'fee_per_credit' => $required('Biaya per SKS (Rp, angka tanpa titik)', 'number'),
            ],
        ],
        'courses' => [
            'title' => 'Mata Kuliah', 'delete' => true,
            'columns' => ['code' => 'Kode', 'name' => 'Nama', 'study_program_id' => 'Program studi', 'credits' => 'SKS', 'theory_credits' => 'Teori', 'practice_credits' => 'Praktik', 'recommended_semester' => 'Smt'],
            'fields' => [
                'code' => $required('Kode mata kuliah'), 'name' => $required('Nama mata kuliah'),
                'study_program_id' => $required('Program studi', 'select', ['source' => 'study_programs']),
                'theory_credits' => $required('SKS teori', 'number'), 'practice_credits' => $required('SKS praktik', 'number'),
                'recommended_semester' => $required('Semester paket', 'number'),
            ],
        ],
        'rooms' => [
            'title' => 'Ruang', 'delete' => true,
            'columns' => ['code' => 'Kode', 'name' => 'Nama ruang', 'capacity' => 'Kapasitas'],
            'fields' => ['code' => $required('Kode ruang'), 'name' => $required('Nama ruang'), 'capacity' => $required('Kapasitas', 'number')],
        ],
        'grade-scales' => [
            'title' => 'Skala Nilai', 'delete' => true,
            'columns' => ['letter' => 'Huruf', 'grade_point' => 'Bobot', 'min_score' => 'Min', 'max_score' => 'Maks'],
            'fields' => [
                'letter' => $required('Nilai huruf'), 'grade_point' => $required('Bobot (0 sampai 4)', 'number'),
                'min_score' => $required('Batas bawah', 'number'), 'max_score' => $required('Batas atas', 'number'),
            ],
        ],
        'periods' => [
            'title' => 'Periode Akademik', 'delete' => true,
            'columns' => ['academic_year' => 'Tahun ajaran', 'semester_type' => 'Semester', 'reregistration_open_at' => 'Reg. ulang buka', 'reregistration_close_at' => 'Reg. ulang tutup', 'course_registration_open_at' => 'KRS buka', 'course_registration_close_at' => 'KRS tutup', 'is_active' => 'Aktif'],
            'fields' => [
                'academic_year' => $required('Tahun ajaran (contoh 2026/2027)'),
                'semester_type' => $required('Semester', 'select', ['options' => ['ODD' => 'Ganjil', 'EVEN' => 'Genap', 'SHORT' => 'Pendek']]),
                'start_date' => $required('Tanggal mulai', 'date'), 'end_date' => $required('Tanggal selesai', 'date'),
                'reregistration_open_at' => $required('Registrasi ulang dibuka', 'datetime-local'),
                'reregistration_close_at' => $required('Registrasi ulang ditutup', 'datetime-local'),
                'course_registration_open_at' => $required('KRS dibuka', 'datetime-local'),
                'course_registration_close_at' => $required('KRS ditutup', 'datetime-local'),
            ],
        ],
        'activity-categories' => [
            'title' => 'Kategori Keaktifan', 'delete' => true,
            'columns' => ['name' => 'Nama kategori'],
            'fields' => ['name' => $required('Nama kategori')],
        ],
        'accounts' => [
            'title' => 'Akun', 'delete' => false, 'search' => true,
            'note' => 'Tombol tambah hanya untuk akun Admin. Akun mahasiswa dan dosen dibuat dari menu masing-masing agar peran selalu cocok dengan profil.',
            'columns' => ['username' => 'Username', 'email' => 'Email', 'role' => 'Peran', 'is_active' => 'Aktif', 'last_login_at' => 'Login terakhir'],
            'fields' => ['username' => $required('Username')] + $account,
            'create_only' => $password,
            'edit_only' => [
                'is_active' => ['label' => 'Akun aktif', 'type' => 'checkbox'],
                'password' => ['label' => 'Kata sandi baru (kosongkan jika tidak diubah)', 'type' => 'password'],
            ],
        ],
        'students' => [
            'title' => 'Mahasiswa', 'delete' => false, 'search' => true,
            'note' => 'Username login mahasiswa otomatis sama dengan NIM.',
            'columns' => ['nim' => 'NIM', 'name' => 'Nama', 'study_program' => 'Program studi', 'advisor' => 'Dosen wali', 'intake_year' => 'Angkatan', 'academic_status' => 'Status'],
            'fields' => [
                'nim' => $required('NIM'), 'name' => $required('Nama lengkap'),
                'study_program_id' => $required('Program studi', 'select', ['source' => 'study_programs']),
                'advisor_id' => $required('Dosen wali (PA)', 'select', ['source' => 'lecturers']),
                'intake_year' => $required('Angkatan', 'number'),
                'academic_status' => $required('Status akademik', 'select', ['options' => ['ACTIVE' => 'Aktif', 'ON_LEAVE' => 'Cuti', 'INACTIVE' => 'Nonaktif', 'GRADUATED' => 'Lulus', 'DROPPED_OUT' => 'DO']]),
            ] + $account,
            'create_only' => $password,
        ],
        'lecturers' => [
            'title' => 'Dosen', 'delete' => false, 'search' => true,
            'columns' => ['code' => 'Kode', 'national_lecturer_number' => 'NIDN', 'name' => 'Nama', 'username' => 'Username', 'email' => 'Email'],
            'fields' => [
                'code' => $required('Kode dosen'), 'national_lecturer_number' => $required('NIDN'),
                'name' => $required('Nama dosen'), 'username' => $required('Username'),
            ] + $account,
            'create_only' => $password,
        ],
    ],
];

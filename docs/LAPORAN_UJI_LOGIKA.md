# Laporan Uji Logika, Alur Data, dan Kestabilan

Semua perbaikan di bawah **sudah diterapkan** pada kode di paket ini. Blok kode memuat versi baru (siap tempel) beserta beberapa baris konteks. Sebagian besar perilaku diuji otomatis: `cd backend && npm test` (178 lulus di PostgreSQL dan MariaDB).

## Masalah dan perbaikan

### 1. [Tinggi] Nilai kosong atau bertipe salah tersimpan jadi angka
Penyebab: `" "`, `false`, `[]` tersimpan 0 dan `true` tersimpan 1.
Lokasi: PUT /lecturer/classes/:id/grades

`backend/src/routes/lecturer.js`
```js
router.put('/classes/:id/grades', async (req, res) => {
  const classId = toId(req.params.id);
  const klass = await ownClass(req.lecturer.id, classId);
  const input = req.body?.grades;
  if (!input || typeof input !== 'object' || Array.isArray(input)) fail(422, 'Format data nilai tidak valid');
  const blank = (v) => v === null || (typeof v === 'string' && v.trim() === '');
  const entries = Object.entries(input).filter(([, v]) => !blank(v));
  // Number(false), Number([]) dan Number(true) menghasilkan angka, jadi tipe harus diperiksa dulu
  const numeric = (v) => (typeof v === 'number' && Number.isFinite(v)) || (typeof v === 'string' && /^\d{1,3}(\.\d+)?$/.test(v.trim()));
  if (entries.some(([, v]) => !numeric(v))) fail(422, 'Nilai angka harus berupa angka 0 sampai 100');
  let keptOld = 0;
  if (!entries.length) fail(422, 'Belum ada nilai yang diisi');
  await transaction(async (trx) => {
    const valid = new Set((await participants(classId, trx)).map((p) => p.enrollment_id));
    const scales = await trx('grade_scales').orderBy('min_score', 'desc');
    const cleared = Object.keys(input).filter((k) => blank(input[k])).map(Number).filter((id) => valid.has(id));
    if (cleared.length) keptOld = (await trx('grades').whereIn('enrollment_id', cleared)).length;
    for (const [key, value] of entries) {
      const enrollmentId = Number(key);
      const score = Math.round(Number(value) * 100) / 100;
```

Uji ulang: Kirim `{"grades":{"21":false}}`, harus 422.

### 2. [Tinggi] Dosen bisa dijadwalkan di dua kelas pada jam sama, koordinator dan jadwal bisa dobel
Penyebab: Penugasan dosen tidak mengecek jam, pengecekan tidak dikunci sehingga request paralel lolos.
Lokasi: POST /admin/classes/:id/lecturers dan /schedules

`backend/src/routes/admin.js`
```js

router.delete('/classes/:id', async (req, res) => {
  const klass = await found('classes', toId(req.params.id));
  const files = await db('class_files').where({ class_id: klass.id });
  await db('classes').where({ id: klass.id }).delete();
  files.forEach((file) => removeFile(file.file_url));
  res.json({ message: 'Kelas dihapus' });
});

/** Jadwal pada periode dan hari tertentu, dipakai untuk mencari bentrok. */
const periodSlots = (trx, periodId) =>
  trx('class_schedules as s')
    .join('classes as k', 'k.id', 's.class_id')
    .join('courses as c', 'c.id', 'k.course_id')
    .where({ 'k.academic_period_id': periodId })
    .select('s.room_id', 's.class_id', 's.day_of_week', 's.start_time', 's.end_time', 'c.code', 'k.class_code');

router.post('/classes/:id/lecturers', async (req, res) => {
  const klass = await found('classes', toId(req.params.id));
  const data = validate(req.body, { lecturer_id: int(1, 2147483647, 'Dosen'), role: { required: true, in: ['COORDINATOR', 'MEMBER'], label: 'Peran' } });
  await transaction(async (trx) => {
    // Urutan kunci selalu kelas, dosen, ruang agar tidak saling tunggu
    await trx('classes').where({ id: klass.id }).forUpdate().first();
    await trx('lecturers').where({ id: data.lecturer_id }).forUpdate().first();
    if (await trx('class_lecturers').where({ class_id: klass.id, lecturer_id: data.lecturer_id }).first()) fail(409, 'Dosen sudah ditugaskan');
    if (data.role === 'COORDINATOR' && (await trx('class_lecturers').where({ class_id: klass.id, role: 'COORDINATOR' }).first())) {
      fail(409, 'Kelas sudah punya koordinator');
    }
    const slots = await periodSlots(trx, klass.academic_period_id);
    const teaching = (await trx('class_lecturers').where({ lecturer_id: data.lecturer_id })).map((r) => r.class_id);
    const clash = slots.filter((o) => teaching.includes(o.class_id))
      .find((o) => slots.some((mine) => mine.class_id === klass.id && academic.overlaps(o, mine)));
    if (clash) fail(409, `Dosen sudah mengajar ${clash.code} kelas ${clash.class_code} pada jam yang sama`);
    await insert(trx, 'class_lecturers', { ...data, class_id: klass.id });
  });
  res.status(201).json({ message: 'Dosen ditugaskan' });
});

```

`backend/src/routes/admin.js`
```js
  });
  if (data.end_time <= data.start_time) fail(422, 'Jam selesai harus setelah jam mulai');
  await transaction(async (trx) => {
    await trx('classes').where({ id: klass.id }).forUpdate().first();
    const lecturerIds = (await trx('class_lecturers').where({ class_id: klass.id })).map((r) => r.lecturer_id);
    if (lecturerIds.length) await trx('lecturers').whereIn('id', lecturerIds).orderBy('id').forUpdate();
    await trx('rooms').where({ id: data.room_id }).forUpdate().first();

    const others = (await periodSlots(trx, klass.academic_period_id)).filter((o) => academic.overlaps(o, data));
    const name = (o) => `${o.code} kelas ${o.class_code}`;
    const direct = others.find((o) => o.room_id === data.room_id || o.class_id === klass.id);
    if (direct) fail(409, `Bentrok dengan ${name(direct)}`);

    const classIds = others.map((o) => o.class_id);
    const lecturer = await trx('class_lecturers as cl').join('lecturers as l', 'l.id', 'cl.lecturer_id')
      .whereIn('cl.class_id', classIds).whereIn('cl.lecturer_id', lecturerIds).first('cl.class_id', 'l.name');
    if (lecturer) fail(409, `${lecturer.name} sudah mengajar ${name(others.find((o) => o.class_id === lecturer.class_id))} pada jam itu`);

    const student = await trx('course_enrollments as a')
      .join('course_enrollments as b', 'b.student_id', 'a.student_id')
      .join('students as s', 's.id', 'a.student_id')
      .where('a.class_id', klass.id).whereIn('b.class_id', classIds)
      .whereIn('a.status', ['SUBMITTED', 'APPROVED']).whereIn('b.status', ['SUBMITTED', 'APPROVED'])
      .first('s.nim', 'b.class_id');
    if (student) fail(409, `Mahasiswa ${student.nim} akan bentrok dengan ${name(others.find((o) => o.class_id === student.class_id))}`);

    await insert(trx, 'class_schedules', { ...data, class_id: klass.id });
  });
  res.status(201).json({ message: 'Jadwal disimpan' });
```

Uji ulang: Kelas 7, hari 1, 08:00 sampai 09:00, ruang 1, harus 409.

### 3. [Tinggi] Jadwal baru bisa menabrak KRS mahasiswa
Penyebab: Tambah jadwal tidak memeriksa peserta kelas.
Lokasi: POST /admin/classes/:id/schedules

Kode di `backend/src/routes/admin.js` untuk bagian ini ada di blok masalah 2.

Uji ulang: Kelas 8, hari 1, 07:00 sampai 08:00, harus 409 dan menyebut NIM.

### 4. [Sedang] Dua pertemuan satu kelas bisa membuka presensi bersamaan
Penyebab: Tidak ada pengecekan pertemuan lain.
Lokasi: POST /lecturer/meetings/:id/open

`backend/src/routes/lecturer.js`
```js
// UC11 (FR-41)
router.post('/meetings/:id/open', async (req, res) => {
  const meeting = await ownMeeting(req.lecturer.id, toId(req.params.id));
  await transaction(async (trx) => {
    await trx('classes').where({ id: meeting.class_id }).forUpdate().first(); // cegah dua klik bersamaan
    const other = await trx('meetings').where({ class_id: meeting.class_id }).whereNot({ id: meeting.id })
      .whereNotNull('attendance_opened_at').whereNull('attendance_closed_at').first();
    if (other) fail(409, `Tutup dulu presensi pertemuan ke-${other.meeting_number}`);
    await trx('meetings').where({ id: meeting.id }).update({ attendance_opened_at: new Date(), attendance_closed_at: null });
  });
  res.json({ message: 'Presensi dibuka' });
});

```

Uji ulang: Saat pertemuan 2 terbuka, buka meeting id 1, harus 409.

### 5. [Tinggi] Pilihan Belum diisi tidak menghapus, dan simpan form menimpa presensi mandiri mahasiswa
Penyebab: Nilai kosong dibuang di API, form mengirim semua baris.
Lokasi: PUT /lecturer/meetings/:id/attendance

`backend/src/routes/lecturer.js`
```js
  const meeting = await ownMeeting(req.lecturer.id, toId(req.params.id));
  const input = req.body?.records;
  if (!input || typeof input !== 'object' || Array.isArray(input)) fail(422, 'Format data kehadiran tidak valid');
  const records = Object.entries(input); // null atau "" berarti hapus catatan (kembali "Belum diisi")
  const valid = new Set((await participants(meeting.class_id)).map((p) => p.enrollment_id)); // BR-07
  await transaction(async (trx) => {
    for (const [key, status] of records) {
      const enrollmentId = Number(key);
      if (!valid.has(enrollmentId)) fail(422, 'Peserta tidak berasal dari kelas ini');
      const where = { meeting_id: meeting.id, enrollment_id: enrollmentId };
      if (status === null || status === '') {
        await trx('attendances').where(where).delete();
        continue;
      }
      if (!['PRESENT', 'EXCUSED', 'SICK', 'ABSENT'].includes(status)) fail(422, 'Status presensi tidak dikenal');
      if (await trx('attendances').where(where).first()) await trx('attendances').where(where).update({ status });
      else await trx('attendances').insert({ ...where, status, attended_at: new Date() });
    }
```

`frontend/app/Http/Controllers/LecturerController.php`
```php

    public function saveAttendance(Request $request, $id)
    {
        // Kirim hanya yang diubah dosen, agar presensi mandiri mahasiswa yang masuk belakangan tidak tertimpa
        $initial = $request->input('initial', []);
        $changed = array_filter(
            $request->input('records', []),
            fn ($status, $key) => (string) $status !== (string) ($initial[$key] ?? ''),
            ARRAY_FILTER_USE_BOTH
        );
        if (! $changed) {
            return back()->with('status', 'Tidak ada perubahan kehadiran.');
        }

        return $this->done($this->api->put("lecturer/meetings/$id/attendance", ['records' => (object) $changed]));
    }

    public function upload(Request $request, $id)
```

`frontend/resources/views/lecturer/attendance.blade.php`
```php
                        <tr>
                            <td>{{ $r['nim'] }}</td><td>{{ $r['name'] }}</td><td>{{ Fmt::dateTime($r['attended_at']) }}</td>
                            <td>
                                <input type="hidden" name="initial[{{ $r['enrollment_id'] }}]" value="{{ $r['status'] }}">
                                <select name="records[{{ $r['enrollment_id'] }}]" aria-label="Status {{ $r['name'] }}">
                                    <option value="">Belum diisi</option>
                                    @foreach (['PRESENT', 'EXCUSED', 'SICK', 'ABSENT'] as $status)
                                        <option value="{{ $status }}" @selected($r['status'] === $status)>{{ Fmt::label($status) }}</option>
```

Uji ulang: Ubah satu mahasiswa ke Belum diisi lalu simpan dan muat ulang. Buka halaman dosen, absen sebagai mahasiswa, simpan form dosen tanpa mengubah baris itu, status hadir harus tetap.

### 6. [Tinggi] SKS mata kuliah bisa diubah saat sedang diambil
Penyebab: Batas SKS dan tagihan jadi tidak cocok.
Lokasi: PUT /admin/courses/:id

`backend/src/routes/admin.js`
```js
    theory_credits: int(0, 12, 'SKS teori'), practice_credits: int(0, 12, 'SKS praktik'),
    recommended_semester: int(1, 14, 'Semester paket'),
  },
  check: async (data, current) => {
    data.credits = data.theory_credits + data.practice_credits; // BR-05
    if (data.credits < 1) fail(422, 'Total SKS minimal 1');
    // SKS dan prodi tidak boleh berubah saat sedang diambil: tagihan dan batas SKS jadi salah
    if (current && (data.credits !== current.credits || data.study_program_id !== current.study_program_id)) {
      const used = await db('course_enrollments as e')
        .join('classes as k', 'k.id', 'e.class_id')
        .join('academic_periods as p', 'p.id', 'k.academic_period_id')
        .where({ 'k.course_id': current.id, 'p.is_active': true })
        .whereIn('e.status', ['SUBMITTED', 'APPROVED'])
        .first('e.id');
      if (used) fail(409, 'SKS dan program studi tidak bisa diubah karena mata kuliah sedang diambil pada periode aktif');
    }
  },
});
crud('rooms', { table: 'rooms', order: 'code', rules: { code: code(20), name: code(50, 'Nama'), capacity: int(1, 1000, 'Kapasitas') } });
```

Uji ulang: PUT mata kuliah id 6 dengan SKS teori 6, harus 409.

### 7. [Sedang] Tahun ajaran ngawur diterima dan periode aktif bisa dihapus
Penyebab: Contoh 2040/2020 lolos.
Lokasi: /admin/periods

`backend/src/routes/admin.js`
```js
    reregistration_open_at: dt('Registrasi ulang dibuka'), reregistration_close_at: dt('Registrasi ulang ditutup'),
    course_registration_open_at: dt('KRS dibuka'), course_registration_close_at: dt('KRS ditutup'),
  },
  canDelete: (period) => {
    if (period.is_active) fail(409, 'Periode aktif tidak bisa dihapus. Aktifkan periode lain dulu.');
  },
  check: (data) => {
    const [first, second] = data.academic_year.split('/').map(Number);
    if (second !== first + 1) fail(422, 'Tahun ajaran harus berurutan, contoh 2026/2027');
    if (data.end_date <= data.start_date) fail(422, 'Tanggal selesai harus setelah tanggal mulai');
    if (data.reregistration_close_at <= data.reregistration_open_at) fail(422, 'Jadwal registrasi ulang tidak urut');
    if (data.course_registration_close_at <= data.course_registration_open_at) fail(422, 'Jadwal KRS tidak urut');
```

`backend/src/routes/admin.js`
```js
});

// ===== UC03: data master dengan CRUD seragam =====
function crud(path, { table, rules, order = 'id', check, canDelete }) {
  router.get(`/${path}`, async (req, res) => res.json(await db(table).orderBy(order)));
  router.get(`/${path}/:id`, async (req, res) => res.json(await found(table, toId(req.params.id))));
  router.post(`/${path}`, async (req, res) => {
```

`backend/src/routes/admin.js`
```js
  });
  router.delete(`/${path}/:id`, async (req, res) => {
    const current = await found(table, toId(req.params.id));
    if (canDelete) await canDelete(current);
    await db(table).where({ id: current.id }).delete(); // FK menolak data yang masih dipakai
    res.json({ message: 'Data dihapus' });
  });
```

Uji ulang: DELETE /admin/periods/3 harus 409. POST dengan 2040/2020 harus 422.

### 8. [Sedang] Username mahasiswa bisa beda dari NIM
Penyebab: Edit akun tidak dibatasi.
Lokasi: PUT /admin/accounts/:id

`backend/src/routes/admin.js`
```js
  const account = await found('accounts', toId(req.params.id));
  const data = validate(req.body, { ...accountRules, is_active: { type: 'bool' }, password: optionalPassword });
  if (account.id === req.account.id && !data.is_active) fail(409, 'Anda tidak bisa menonaktifkan akun sendiri');
  if (account.role === 'STUDENT' && data.username !== account.username) {
    fail(409, 'Username mahasiswa harus sama dengan NIM. Ubah NIM lewat menu Mahasiswa.');
  }
  const values = { username: data.username, email: data.email.toLowerCase(), is_active: data.is_active };
  if (data.password) values.password_hash = await bcrypt.hash(data.password, 10);
  if ((data.password && account.id !== req.account.id) || !data.is_active) values.token_version = account.token_version + 1;
```

Uji ulang: Ubah username akun 8 jadi `dina`, harus 409.

### 9. [Sedang] Tagihan Rp 0 diterima, mahasiswa tak dikenal memberi pesan menyesatkan
Penyebab: Total tidak diperiksa, hasil kunci baris diabaikan.
Lokasi: /admin/invoices

`backend/src/routes/admin.js`
```js
function parseItems(raw) {
  const list = (Array.isArray(raw) ? raw : []).filter((i) => i && (i.component_name || i.amount));
  if (!list.length) fail(422, 'Minimal satu komponen biaya');
  const items = list.map((i) => validate(i, { component_name: code(100, 'Nama komponen'), amount: money('Nominal') }));
  const total = items.reduce((sum, i) => sum + i.amount, 0);
  if (total <= 0) fail(422, 'Total tagihan harus lebih dari Rp 0');
  if (total > 9999999999) fail(422, 'Total tagihan terlalu besar');
  return items;
}

router.get('/invoices', async (req, res) => {
```

`backend/src/routes/admin.js`
```js
  });
  const items = parseItems(req.body.items);
  const id = await transaction(async (trx) => {
    if (!(await trx('students').where({ id: data.student_id }).forUpdate().first())) fail(404, 'Mahasiswa tidak ditemukan');
    const registered = await trx('reregistrations')
      .where({ student_id: data.student_id, academic_period_id: data.academic_period_id, status: 'COMPLETED' }).first();
    if (!registered) fail(409, 'Mahasiswa belum registrasi ulang pada periode tersebut');
```

Uji ulang: PUT /admin/invoices/2 nominal 0 harus 422. POST dengan student_id 999999 harus 404.

### 10. [Tinggi] Simpan sebagian data administrasi menghapus kolom lain, tanggal lahir masa depan diterima
Penyebab: Validasi bukan mode partial.
Lokasi: PUT /student/administration

`backend/src/routes/student.js`
```js
    bank_name: { max: 50, label: 'Bank' },
    bank_account_holder: { max: 100, label: 'Atas nama rekening' },
    holder_relationship: { max: 50, label: 'Hubungan pemilik rekening' },
  }, { partial: true }); // kolom yang tidak dikirim tidak boleh terhapus
  if (data.birth_date && data.birth_date >= localDate()) fail(422, 'Tanggal lahir harus sebelum hari ini');
  const { family_card_number, national_id_number, bank_account_number, ...plain } = data;
  const values = { ...plain, updated_at: new Date() };
  if (family_card_number) values.family_card_number = encrypt(family_card_number);
```

`backend/src/routes/student.js`
```js
const { validate } = require('../utils/validate');
const { fail, toId } = require('../utils/http');
const { encrypt, decrypt, mask, sha256Keyed } = require('../utils/crypto');
const { isWithin, localDate } = require('../utils/time');
const academic = require('../services/academic');
const billing = require('../services/billing');
const enrollment = require('../services/enrollment');
```

Uji ulang: Kirim hanya phone_number, kolom lain harus utuh. birth_date 2050-01-01 harus 422.

### 11. [Rendah] Pencarian % atau _ menampilkan semua data
Penyebab: Wildcard LIKE tidak di-escape.
Lokasi: GET /admin/*?q=

`backend/src/routes/admin.js`
```js
const { decrypt, mask } = require('../utils/crypto');
const academic = require('../services/academic');
const billing = require('../services/billing');
const { removeFile } = require('../services/files');

const found = async (table, id, conn = db) => (await conn(table).where({ id }).first()) || fail(404, 'Data tidak ditemukan');
const like = (builder, columns, term) => {
  if (!term) return;
  // % dan _ dari pengguna diperlakukan sebagai huruf biasa
  const value = `%${String(term).toLowerCase().replace(/[\\%_]/g, '\\$&')}%`;
  builder.where((q) => columns.forEach((c) => q.orWhereRaw('LOWER(??) LIKE ?', [c, value])));
};

const PER_PAGE = 50;
/** Tanpa ?page hasilnya utuh. Dengan ?page dipotong 50 baris dan total dikirim lewat header. */
async function paginate(req, res, query) {
  if (req.query.page === undefined) return query;
  const page = Math.min(Math.max(parseInt(req.query.page, 10) || 1, 1), 1000000);
  const { total } = await query.clone().clearSelect().clearOrder().count({ total: '*' }).first();
  res.set('X-Total-Count', String(Number(total)));
  return query.limit(PER_PAGE).offset((page - 1) * PER_PAGE);
}

router.get('/dashboard', async (req, res) => {
  const count = async (query) => Number((await query.count({ total: '*' }).first()).total);
  const period = await academic.activePeriod();
```

Uji ulang: GET /admin/students?q=%25 harus kosong.

### 12. [Rendah] Berkas yatim di disk
Penyebab: Hapus kelas atau gagal simpan database tidak menghapus berkas.
Lokasi: DELETE /admin/classes/:id, POST files

Kode di `backend/src/routes/admin.js` untuk bagian ini ada di blok masalah 2.

Kode di `backend/src/routes/admin.js` untuk bagian ini ada di blok masalah 11.

`backend/src/routes/lecturer.js`
```js
}, upload.single('file'), async (req, res) => {
  if (!req.file) fail(422, 'Pilih berkas yang akan diunggah');
  const original = Buffer.from(req.file.originalname, 'latin1').toString('utf8').slice(-150);
  try {
    await insert(db, 'class_files', {
      class_id: toId(req.params.id), file_name: original, file_url: req.file.filename, uploaded_at: new Date(),
    });
  } catch (error) {
    removeFile(req.file.filename); // jangan tinggalkan berkas yatim
    throw error;
  }
  res.status(201).json({ message: 'Berkas diunggah' });
});

```

Uji ulang: Unggah berkas, hapus kelas, cek folder backend/uploads.

### 13. [Sedang] PDF: huruf Mandarin, Arab, emoji hilang atau jadi kotak
Penyebab: Font tidak punya glifnya. Sekarang diganti tanda tanya.
Lokasi: services/pdf.js

`backend/src/services/pdf.js` (di dalam sendPdf, setelah doc.pipe dan register font)
```js
  // Huruf yang tidak ada di font (aksara Tionghoa, Arab, emoji) diganti "?" agar tidak hilang diam-diam
  const printable = (value, font = 'body') => {
    doc.font(font);
    const face = doc._font.font;
    return Array.from(String(value ?? '-').normalize('NFC'))
      .map((ch) => (ch === '\n' || face.hasGlyphForCodePoint(ch.codePointAt(0)) ? ch : '?'))
      .join('');
  };
  title = printable(title, 'title');
  meta = meta.map((m) => printable(m));
  summary = summary.map((m) => printable(m, 'strong'));
  rows = rows.map((row) => row.map((cell) => printable(cell)));
  signatures = signatures.map((s) => ({ role: printable(s.role), name: s.name && printable(s.name) }));
```

Uji ulang: Ubah nama mahasiswa jadi `Wang 王 Łukasz`, unduh PDF.

### 14. [Sedang] N+1 query
Penyebab: Daftar mahasiswa wali dengan 2.000 mahasiswa menjalankan 2.007 query (508 ms), sekarang 5 query (9 ms). Jadwal mahasiswa dan daftar kelas dosen juga query per baris.
Lokasi: GET /lecturer/advisees, /lecturer/classes, /student/schedule

`backend/src/routes/lecturer.js`
```js
router.get('/advisees', async (req, res) => {
  const period = await academic.activePeriod();
  const students = await db('students').where({ advisor_id: req.lecturer.id }).orderBy('nim').select('id', 'nim', 'name', 'academic_status');
  // Satu query terkelompok untuk semua mahasiswa (sebelumnya satu query per mahasiswa)
  const counts = period ? await db('course_enrollments as e')
    .join('classes as k', 'k.id', 'e.class_id')
    .join('students as s', 's.id', 'e.student_id')
    .where({ 's.advisor_id': req.lecturer.id, 'k.academic_period_id': period.id })
    .groupBy('e.student_id', 'e.status')
    .select('e.student_id', 'e.status')
    .count({ total: '*' }) : [];
  const totals = new Map(counts.map((c) => [`${c.student_id}:${c.status}`, Number(c.total)]));
  for (const s of students) {
    s.pending = totals.get(`${s.id}:SUBMITTED`) || 0;
    s.approved = totals.get(`${s.id}:APPROVED`) || 0;
  }
  res.json(students);
});
```

`backend/src/routes/lecturer.js`
```js
    .orderBy('c.code')
    .select('k.id as class_id', 'k.class_code', 'k.quota', 'c.code', 'c.name', 'c.credits', 'cl.role');
  await academic.decorateClasses(rows);
  const counts = await db('course_enrollments').whereIn('class_id', rows.map((r) => r.class_id))
    .where({ status: 'APPROVED' }).groupBy('class_id').select('class_id').count({ total: '*' });
  for (const row of rows) row.participant_count = Number(counts.find((c) => c.class_id === row.class_id)?.total || 0);
  res.json({ period_id: period.id, period: academic.periodLabel(period), rows });
});

```

`backend/src/routes/student.js`
```js
    .orderBy('c.code')
    .select('e.id as enrollment_id', 'e.status', 'k.id as class_id', 'k.class_code', 'c.code', 'c.name');
  await academic.decorateClasses(rows);
  const allMeetings = await db('meetings').whereIn('class_id', rows.map((r) => r.class_id));
  const attendance = await db('attendances').whereIn('enrollment_id', rows.map((r) => r.enrollment_id));
  for (const row of rows) {
    const meetings = allMeetings.filter((m) => m.class_id === row.class_id);
    const own = attendance.filter((a) => a.enrollment_id === row.enrollment_id);
    const open = meetings.find((m) => m.attendance_opened_at && !m.attendance_closed_at);
    row.held_meetings = meetings.filter((m) => m.attendance_opened_at).length;
    row.present_count = own.filter((a) => a.status === 'PRESENT').length;
    const recorded = open && own.some((a) => a.meeting_id === open.id);
    row.open_meeting_id = row.status === 'APPROVED' && open && !recorded ? open.id : null;
  }
  res.json({ period_id: period.id, period: academic.periodLabel(period), rows });
```

Uji ulang: Jalankan `node scripts/bulk-data.js 2000` lalu buka halaman perwalian dosen1.

### 15. [Sedang] Daftar admin tanpa halaman
Penyebab: 2.000 mahasiswa menghasilkan respons 562 KB.
Lokasi: API dan halaman admin

Kode di `backend/src/routes/admin.js` untuk bagian ini ada di blok masalah 11.

`backend/src/routes/admin.js`
```js
}

router.get('/accounts', async (req, res) => {
  const rows = await paginate(req, res, db('accounts')
    .modify((q) => like(q, ['username', 'email'], req.query.q))
    .orderBy(['role', 'username'])
    .select('id', 'username', 'email', 'role', 'is_active', 'last_login_at'));
  res.json(rows.map((r) => ({ ...r, is_active: Boolean(r.is_active) })));
});

```

`backend/src/routes/admin.js`
```js
};

router.get('/students', async (req, res) => {
  res.json(await paginate(req, res, db('students as s')
    .join('study_programs as sp', 'sp.id', 's.study_program_id')
    .join('lecturers as l', 'l.id', 's.advisor_id')
    .join('accounts as a', 'a.id', 's.account_id')
    .modify((q) => like(q, ['s.nim', 's.name'], req.query.q))
    .orderBy('s.nim')
    .select('s.*', 'sp.name as study_program', 'l.name as advisor', 'a.email')));
});

router.get('/students/:id', async (req, res) => {
```

`backend/src/routes/admin.js`
```js
};

router.get('/lecturers', async (req, res) => {
  res.json(await paginate(req, res, db('lecturers as l').join('accounts as a', 'a.id', 'l.account_id')
    .modify((q) => like(q, ['l.code', 'l.name'], req.query.q))
    .orderBy('l.code').select('l.*', 'a.username', 'a.email')));
});

router.get('/lecturers/:id', async (req, res) => {
```

`backend/src/routes/admin.js`
```js
    like(q, ['s.nim', 's.name', 'i.invoice_number'], req.query.q);
    if (['UNPAID', 'PAID', 'CANCELLED'].includes(req.query.status)) q.where('i.status', req.query.status);
  });
  // paginate dibungkus agar builder tidak dijalankan dua kali
  res.json(await billing.invoiceDetails(paginate(req, res, query)));
});

router.get('/invoices/:id', async (req, res) => {
```

`backend/src/routes/admin.js`
```js

// ===== UC14: keaktifan =====
router.get('/activities', async (req, res) => {
  res.json(await paginate(req, res, db('student_activities as a')
    .join('students as s', 's.id', 'a.student_id')
    .join('activity_categories as c', 'c.id', 'a.category_id')
    .modify((q) => like(q, ['s.nim', 's.name', 'a.activity_name'], req.query.q))
    .orderBy('a.id', 'desc')
    .select('a.*', 's.nim', 's.name as student_name', 'c.name as category')));
});

router.post('/activities', async (req, res) => {
```

`frontend/app/Services/Api.php`
```php
        return $this->handle(fn ($c) => $c->get($url, $query ?: null))->json() ?? [];
    }

    /** Daftar berhalaman: [baris, total]. total null bila backend tidak memotong datanya. */
    public function page(string $url, array $query): array
    {
        $response = $this->handle(fn ($c) => $c->get($url, $query));
        $total = $response->header('X-Total-Count');

        return [$response->json() ?? [], $total === '' || $total === null ? null : (int) $total];
    }

    public function post(string $url, array $data = []): array
    {
        return $this->handle(fn ($c) => $c->post($url, $data))->json() ?? [];
```

`frontend/app/Http/Controllers/AdminController.php`
```php
        return view('admin.dashboard', ['data' => $this->api->get('admin/dashboard')]);
    }

    /** Ambil satu halaman daftar beserta info untuk tombol sebelumnya dan berikutnya. */
    private function listing(Request $request, string $url, array $filters): array
    {
        $page = max((int) $request->query('page', 1), 1);
        $filters = array_filter($filters, fn ($v) => $v !== null && $v !== '');
        [$rows, $total] = $this->api->page($url, $filters + ['page' => $page]);

        return [$rows, ['page' => $page, 'last' => $total === null ? 1 : max((int) ceil($total / 50), 1), 'total' => $total, 'query' => $filters]];
    }

    // ===== CRUD seragam, diatur lewat config/siasat.php =====

    private function resource(Request $request): array
```

`frontend/resources/views/admin/resource-index.blade.php`
```php
            </tbody>
        </table>
    </div>
    @include('partials.pager')
@endsection
```

`frontend/resources/views/admin/invoices.blade.php`
```php
            </tbody>
        </table>
    </div>
    @include('partials.pager')
@endsection
```

`frontend/resources/views/admin/activities.blade.php`
```php
            </tbody>
        </table>
    </div>
    @include('partials.pager')
@endsection
```

Uji ulang: Isi 1000 data massal, buka /admin/students?page=2.

### 16. [Sedang] PDF rekap sangat besar membekukan server
Penyebab: Pembuatan PDF sinkron. Dibatasi 3.000 baris.
Lokasi: GET /reports/payments/pdf

`backend/src/routes/reports.js`
```js
const reports = require('../services/reports');
const { sendPdf } = require('../services/pdf');

const MAX_PDF_ROWS = 3000;
const TYPE = { REGISTRATION: 'Registrasi ulang', TUITION: 'Pelunasan' };
const STATUS = { PAID: 'Lunas', UNPAID: 'Belum lunas' };

```

`backend/src/routes/reports.js`
```js
router.get('/payments/pdf', async (req, res) => {
  const { filters, student, periodText, statusText } = await paymentScope(req);
  const { rows, totals } = await reports.paymentRecap(filters);
  // Pembuatan PDF memblokir proses Node, jadi ukurannya dibatasi
  if (rows.length > MAX_PDF_ROWS) fail(422, `Data ${rows.length} baris terlalu banyak untuk satu PDF. Persempit filter (maksimal ${MAX_PDF_ROWS}).`);
  const documentNumber = await reports.registerDocument({ accountId: req.account.id, studentId: student?.id, filters });
  const profile = student && (await academic.studentProfile(student.id));
  const columns = [{ label: 'No', width: 26 }, { label: 'Tanggal', width: 80 }, ...(student ? [] : [{ label: 'NIM / Nama', width: 100 }]),
```

Uji ulang: Data lebih dari 3.000 tagihan harus 422 dengan saran mempersempit filter.

### 17. [Tinggi] Database mati: health tetap ok, error 500 umum, request menggantung
Penyebab: Tidak ada timeout dan pemetaan error.
Lokasi: app.js, middleware.js, config.js

`backend/src/app.js`
```js
app.use(express.json({ limit: '200kb' }));
app.use(rejectNullBytes);

app.get('/api/health', async (req, res) => {
  await db.raw('select 1'); // gagal -> 503 lewat errorHandler
  res.json({ status: 'ok' });
});
app.use('/api/auth', require('./routes/auth'));
app.use('/api/bank', require('./routes/bank'));
app.use('/api/student', authenticate, requireRole('STUDENT'), require('./routes/student'));
```

`backend/src/app.js`
```js
const express = require('express');
const helmet = require('helmet');
const config = require('./config');
const { db } = require('./db');
const { authenticate, requireRole, limiter, rejectNullBytes, errorHandler } = require('./middleware');

const app = express();
```

`backend/src/middleware.js`
```js
  'ER_CHECK_CONSTRAINT_VIOLATED', 'ER_CONSTRAINT_FAILED', 'ER_BAD_NULL_ERROR', 'WARN_DATA_TRUNCATED',
];

// Database mati atau tidak menjawab
const UNAVAILABLE_CODES = ['ECONNREFUSED', 'ECONNRESET', 'ETIMEDOUT', 'ENOTFOUND', 'EHOSTUNREACH', 'EPIPE',
  'PROTOCOL_CONNECTION_LOST', '57P01', '57P02', '57P03', '53300', '57014', 'ER_CON_COUNT_ERROR'];
const BUSY_CODES = ['40P01', '40001', '55P03', 'ER_LOCK_DEADLOCK', 'ER_LOCK_WAIT_TIMEOUT'];

function isUnavailable(err) {
  return UNAVAILABLE_CODES.includes(err.code) || err.name === 'KnexTimeoutError'
    || /Connection terminated|timeout exceeded when trying to connect|Query read timeout/i.test(err.message || '');
}

function errorHandler(err, req, res, next) {
  if (res.headersSent) return next(err);
  const code = err.code || '';
  if (isUnavailable(err)) {
    console.error(`[DB] ${req.method} ${req.path}: ${code || err.name} ${String(err.message).split('\n')[0].slice(0, 150)}`);
    return res.status(503).json({ message: 'Database sedang tidak tersedia. Coba lagi beberapa saat.' });
  }
  if (BUSY_CODES.includes(code)) return res.status(409).json({ message: 'Data sedang diproses pengguna lain, silakan ulangi' });
  if (err.type === 'entity.parse.failed') return res.status(400).json({ message: 'Format JSON tidak valid' });
  if (err.type === 'entity.too.large') return res.status(413).json({ message: 'Data yang dikirim terlalu besar' });
  if (INVALID_VALUE_CODES.includes(code)) return res.status(422).json({ message: 'Ada nilai yang tidak valid atau di luar batas' });
```

`backend/src/config.js`
```js
  user: env.DB_USER || (isMysql ? 'root' : 'postgres'),
  password: env.DB_PASSWORD || '',
};
// Jangan menunggu selamanya bila database macet (Laravel sendiri menyerah setelah 20 detik)
if (!isMysql) Object.assign(connection, { connectionTimeoutMillis: 8000, query_timeout: 15000, statement_timeout: 15000 });
if (isMysql) {
  Object.assign(connection, {
    connectTimeout: 8000,
    timezone: env.DB_TZ_OFFSET || '+07:00',
    dateStrings: ['DATE'],
    decimalNumbers: true,
```

`backend/src/config.js`
```js
    client,
    connection,
    pool: { min: 0, max: 10 },
    acquireConnectionTimeout: 10000,
    migrations: { directory: path.join(__dirname, 'db', 'migrations') },
    seeds: { directory: path.join(__dirname, 'db', 'seeds') },
  },
```

Uji ulang: Matikan database, GET /api/health harus 503. Hidupkan lagi, harus 200.

### 18. [Tinggi] Port bentrok dilaporkan berjalan, tidak ada shutdown rapi dan penangan error global
Penyebab: Callback listen mengabaikan error (Express 5).
Lokasi: server.js

`backend/src/server.js` (seluruh berkas)
```js
const config = require('./config');
const app = require('./app');
const { db } = require('./db');
const { expireVirtualAccounts } = require('./services/billing');

async function start() {
  await db.raw('select 1'); // pastikan database tersambung
  await expireVirtualAccounts();
  setInterval(() => expireVirtualAccounts().catch(console.error), 60 * 1000).unref();
  // Express 5 mengirim galat listen (port terpakai) lewat callback ini
  const server = app.listen(config.port, config.host, (error) => {
    if (error) {
      console.error(`Gagal membuka port ${config.port}: ${error.message}`);
      process.exit(1);
    }
    console.log(`API SIASAT berjalan di http://localhost:${config.port}`);
  });

  // Matikan dengan rapi: selesaikan permintaan berjalan, lalu tutup koneksi database
  let stopping = false;
  const stop = (signal) => {
    if (stopping) return;
    stopping = true;
    console.log(`${signal} diterima, server berhenti`);
    setTimeout(() => process.exit(1), 10000).unref();
    server.close(() => db.destroy().finally(() => process.exit(0)));
    server.closeIdleConnections();
  };
  ['SIGTERM', 'SIGINT'].forEach((signal) => process.on(signal, () => stop(signal)));
}

// Galat yang lolos dicatat lalu proses diakhiri agar PM2 menghidupkan ulang dalam keadaan bersih
['unhandledRejection', 'uncaughtException'].forEach((event) => process.on(event, (error) => {
  console.error(`[${event}]`, error);
  process.exit(1);
}));

start().catch((error) => {
  console.error('Gagal menjalankan server. Periksa pengaturan database di file .env');
  console.error(error.message);
  process.exit(1);
});
```

Uji ulang: Jalankan `node src/server.js` dua kali, yang kedua harus keluar dengan pesan Gagal membuka port.

### 19. [Sedang] Logout saat API mati menampilkan error
Penyebab: Exception tidak ditangkap.
Lokasi: AuthController::logout

`frontend/app/Http/Controllers/AuthController.php`
```php

namespace App\Http\Controllers;

use App\Exceptions\ApiException;
use Illuminate\Http\Request;

class AuthController extends Controller
```

Uji ulang: Matikan API lalu klik Keluar, harus kembali ke halaman login.

Berkas baru `frontend/resources/views/partials/pager.blade.php`:
```php
@if ($pager['last'] > 1)
    <nav class="toolbar" aria-label="Halaman">
        @if ($pager['page'] > 1)
            <a class="btn btn-small" href="?{{ http_build_query($pager['query'] + ['page' => $pager['page'] - 1]) }}">Sebelumnya</a>
        @endif
        <span class="muted">Halaman {{ $pager['page'] }} dari {{ $pager['last'] }} ({{ $pager['total'] }} data)</span>
        @if ($pager['page'] < $pager['last'])
            <a class="btn btn-small" href="?{{ http_build_query($pager['query'] + ['page' => $pager['page'] + 1]) }}">Berikutnya</a>
        @endif
    </nav>
@endif
```

## Potongan pendukung lain dari perbaikan di atas

`backend/src/routes/lecturer.js`
```js
      else if (existing.score !== score) await trx('grades').where({ id: existing.id }).update(data);
    }
  });
  res.json({ message: keptOld ? `Nilai disimpan. ${keptOld} kolom yang dikosongkan tidak menghapus nilai lama.` : 'Nilai disimpan' });
});

module.exports = router;
```

`frontend/app/Http/Controllers/AdminController.php`
```php
    {
        [$name, $config] = $this->resource($request);

        [$rows, $pager] = $this->listing($request, "admin/$name", $request->only(['q']));

        return view('admin.resource-index', [
            'name' => $name,
            'config' => $config,
            'rows' => $rows,
            'pager' => $pager,
            'options' => $this->api->get('admin/options'),
            'q' => $request->query('q'),
        ]);
```

`frontend/app/Http/Controllers/AdminController.php`
```php

    public function invoices(Request $request)
    {
        [$invoices, $pager] = $this->listing($request, 'admin/invoices', $request->only(['q', 'status']));

        return view('admin.invoices', [
            'invoices' => $invoices,
            'pager' => $pager,
            'q' => $request->query('q'),
            'status' => $request->query('status'),
        ]);
```

`frontend/app/Http/Controllers/AdminController.php`
```php

    public function activities(Request $request)
    {
        [$rows, $pager] = $this->listing($request, 'admin/activities', $request->only(['q']));

        return view('admin.activities', [
            'rows' => $rows,
            'pager' => $pager,
            'options' => $this->api->get('admin/options'),
            'q' => $request->query('q'),
        ]);
```

`frontend/app/Http/Controllers/AuthController.php`
```php
    {
        try {
            $this->api->post('auth/logout');
        } catch (ApiException $e) {
            // API mati atau token sudah habis: sesi di web tetap harus berakhir
        } finally {
            $request->session()->invalidate();
            $request->session()->regenerateToken();
```

## Hasil uji yang sudah aman
| Uji | Hasil |
|---|---|
| 25 mahasiswa serentak berebut kuota 1 | tepat 1 diterima |
| 2.000 request beruntun | semua 200, koneksi pool kembali 0, memori naik 37 sampai 70 MB |
| Simpan 500 nilai | 228 ms (masih 1.008 query, dibiarkan) |
| PDF rekap 2.000 baris | sekitar 1,8 detik |

## Batasan yang belum diperbaiki atau belum teruji
- Laravel asli **belum dijalankan** (Packagist diblokir di lingkungan uji). Halaman diuji dengan router tiruan dan Playwright, PHP hanya dicek sintaks.
- MySQL asli belum diuji, yang diuji MariaDB 10.11.
- Dropdown admin masih memuat semua mahasiswa, halaman web rekap pembayaran belum berhalaman.
- PDF dibuat secara sinkron. Huruf Mandarin, Arab, dan emoji tampil sebagai tanda tanya.
- Kapasitas ruang belum dibandingkan dengan kuota kelas. Tanggal pertemuan belum dicek terhadap periode.
- Mengosongkan nilai tidak menghapus nilai lama. Logout memutus semua perangkat.
- Kunci SKS hanya berlaku untuk periode aktif.
- Bentrok pada data lama tidak otomatis terdeteksi. Query pencari bentrok dosen ada di akhir `dummy_data.sql`.

## Alat uji
```bash
cd backend
npm run db:reset                       # menghapus data, isi ulang seed
psql -U postgres -d siasat -f ../docs/dummy_data.sql      # PostgreSQL
mysql -u root -p siasat < ../docs/dummy_data.sql          # MySQL
node scripts/bulk-data.js 1000         # data massal
npm start
```
Postman atau Thunder Client: impor `docs/SIASAT.postman_collection.json`. Jalankan folder `0 Login`, lalu `12 Logika dan kestabilan` secara berurutan pada data seed baru (id di URL mengacu ke seed).


## Peta fungsi dan endpoint

Awalan API `/api`.

| Modul | Endpoint |
|---|---|
| umum | GET /health |
| auth | POST /auth/login, POST /auth/logout, GET /auth/me, POST /auth/forgot-password, POST /auth/reset-password, POST /auth/change-password |
| bank | POST /bank/payments |
| student | GET /student/periods, GET /student/context, GET /student/home, PUT /student/administration, GET /student/reregistration, POST /student/reregistration, GET /student/invoices, POST /student/invoices/:id/virtual-account, POST /student/virtual-accounts/:id/simulate-payment, GET /student/invoices/:id/pdf, GET /student/course-registration, POST /student/enrollments, DELETE /student/enrollments/:id, GET /student/study-card, GET /student/study-card/pdf, GET /student/study-results, GET /student/study-results/pdf, GET /student/transcript, GET /student/transcript/pdf, GET /student/schedule, GET /student/classes/:id, POST /student/meetings/:id/attend, GET /student/files/:id/download, GET /student/activities |
| lecturer | GET /lecturer/context, GET /lecturer/periods, GET /lecturer/advisees, GET /lecturer/advisees/:id, POST /lecturer/advisees/:id/decisions, GET /lecturer/classes, GET /lecturer/classes/:id, POST /lecturer/classes/:id/meetings, PUT /lecturer/meetings/:id, POST /lecturer/meetings/:id/open, POST /lecturer/meetings/:id/close, GET /lecturer/meetings/:id/attendance, PUT /lecturer/meetings/:id/attendance, POST /lecturer/classes/:id/files, GET /lecturer/files/:id/download, DELETE /lecturer/files/:id, PUT /lecturer/classes/:id/grades |
| reports | GET /reports/schedule, GET /reports/schedule/pdf, GET /reports/payments, GET /reports/payments/pdf |
| admin | GET /admin/dashboard, GET /admin/options, POST /admin/periods/:id/activate, GET /admin/accounts, GET /admin/accounts/:id, POST /admin/accounts, PUT /admin/accounts/:id, GET /admin/students, GET /admin/students/:id, POST /admin/students, PUT /admin/students/:id, GET /admin/lecturers, GET /admin/lecturers/:id, POST /admin/lecturers, PUT /admin/lecturers/:id, GET /admin/classes, GET /admin/classes/:id, POST /admin/classes, PUT /admin/classes/:id, DELETE /admin/classes/:id, POST /admin/classes/:id/lecturers, DELETE /admin/class-lecturers/:id, POST /admin/classes/:id/schedules, DELETE /admin/schedules/:id, GET /admin/invoices, GET /admin/invoices/:id, POST /admin/invoices, PUT /admin/invoices/:id, POST /admin/invoices/:id/cancel, GET /admin/activities, POST /admin/activities, DELETE /admin/activities/:id, GET /admin/administrations/:studentId, CRUD /admin/faculties, CRUD /admin/study-programs, CRUD /admin/courses, CRUD /admin/rooms, CRUD /admin/grade-scales, CRUD /admin/periods, CRUD /admin/activity-categories |

Route Laravel ada di `frontend/routes/web.php`. Prefiks grup: `/student`, `/lecturer`, `/admin`, ditambah `/login`, `/logout`, `/password`, `/forgot-password`, `/reset-password`, `/reports/*`.

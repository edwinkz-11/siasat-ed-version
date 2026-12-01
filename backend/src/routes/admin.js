const router = require('express').Router();
const bcrypt = require('bcryptjs');
const { db, insert, transaction } = require('../db');
const { validate } = require('../utils/validate');
const { fail, toId } = require('../utils/http');
const { decrypt, mask } = require('../utils/crypto');
const academic = require('../services/academic');
const billing = require('../services/billing');
const { removeFile } = require('../services/files');
const { removeActivity } = require('../services/kkm');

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

/** Ringkasan tambahan untuk dasbor: tagihan periode aktif, status pengajuan KKM, dan aktivitas terbaru. */
async function overview(period, count) {
  const sums = { PAID: 0, UNPAID: 0 };
  const counts = { PAID: 0, UNPAID: 0, CANCELLED: 0 };
  if (period) {
    const rows = await db('invoices').where({ academic_period_id: period.id }).groupBy('status').select('status').count({ total: '*' }).sum({ amount: 'total_amount' });
    for (const r of rows) { counts[r.status] = Number(r.total); if (r.status in sums) sums[r.status] = Number(r.amount || 0); }
  }
  const kkm = { SUBMITTED: 0, APPROVED: 0, REJECTED: 0 };
  for (const r of await db('activity_submissions').groupBy('status').select('status').count({ total: '*' })) kkm[r.status] = Number(r.total);
  const recentPayments = await db('payments as p')
    .join('virtual_accounts as v', 'v.id', 'p.virtual_account_id').join('invoices as i', 'i.id', 'v.invoice_id').join('students as s', 's.id', 'i.student_id')
    .orderBy('p.paid_at', 'desc').limit(5).select('s.nim', 's.name', 'p.amount', 'p.paid_at', 'v.bank');
  const recentSubmissions = await db('activity_submissions as a').join('students as s', 's.id', 'a.student_id')
    .orderBy('a.id', 'desc').limit(5).select('a.id', 's.nim', 's.name', 'a.activity_name', 'a.status', 'a.created_at');
  return {
    invoice_summary: { paid: counts.PAID, unpaid: counts.UNPAID, cancelled: counts.CANCELLED, paid_amount: sums.PAID, unpaid_amount: sums.UNPAID },
    kkm_summary: { pending: kkm.SUBMITTED, approved: kkm.APPROVED, rejected: kkm.REJECTED },
    recent_payments: recentPayments,
    recent_submissions: recentSubmissions,
  };
}

router.get('/dashboard', async (req, res) => {
  const count = async (query) => Number((await query.count({ total: '*' }).first()).total);
  const period = await academic.activePeriod();
  res.json({
    period: academic.periodLabel(period),
    students: await count(db('students')),
    lecturers: await count(db('lecturers')),
    courses: await count(db('courses')),
    classes: period ? await count(db('classes').where({ academic_period_id: period.id })) : 0,
    unpaid_invoices: await count(db('invoices').where({ status: 'UNPAID' })),
    pending_enrollments: await count(db('course_enrollments').where({ status: 'SUBMITTED' })),
    pending_submissions: await count(db('activity_submissions').where({ status: 'SUBMITTED' })),
    ...(await overview(period, count)),
  });
});

/** Pilihan untuk dropdown formulir admin. */
router.get('/options', async (req, res) => {
  const pick = async (query, label) => (await query).map((r) => ({ value: r.id, label: label(r) }));
  res.json({
    faculties: await pick(db('faculties').orderBy('name'), (r) => r.name),
    study_programs: await pick(db('study_programs').orderBy('name'), (r) => `${r.name} (${r.degree_level})`),
    lecturers: await pick(db('lecturers').orderBy('name'), (r) => `${r.code} - ${r.name}`),
    students: await pick(db('students').orderBy('nim'), (r) => `${r.nim} - ${r.name}`),
    courses: await pick(db('courses').orderBy('code'), (r) => `${r.code} - ${r.name}`),
    rooms: await pick(db('rooms').orderBy('code'), (r) => `${r.code} (kapasitas ${r.capacity})`),
    periods: (await db('academic_periods').orderBy('start_date', 'desc'))
      .map((p) => ({ value: p.id, label: academic.periodLabel(p) + (p.is_active ? ' (aktif)' : '') })),
    activity_categories: await pick(db('activity_categories').orderBy('name'), (r) => r.name),
  });
});

// ===== UC03: data master dengan CRUD seragam =====
function crud(path, { table, rules, order = 'id', check, canDelete }) {
  router.get(`/${path}`, async (req, res) => res.json(await db(table).orderBy(order)));
  router.get(`/${path}/:id`, async (req, res) => res.json(await found(table, toId(req.params.id))));
  router.post(`/${path}`, async (req, res) => {
    const data = validate(req.body, rules);
    if (check) await check(data, null);
    const id = await insert(db, table, data);
    res.status(201).json({ message: 'Data ditambahkan', id });
  });
  router.put(`/${path}/:id`, async (req, res) => {
    const current = await found(table, toId(req.params.id));
    const data = validate(req.body, rules);
    if (check) await check(data, current);
    await db(table).where({ id: current.id }).update(data);
    res.json({ message: 'Data diperbarui' });
  });
  router.delete(`/${path}/:id`, async (req, res) => {
    const current = await found(table, toId(req.params.id));
    if (canDelete) await canDelete(current);
    await db(table).where({ id: current.id }).delete(); // FK menolak data yang masih dipakai
    res.json({ message: 'Data dihapus' });
  });
}

const code = (max, label = 'Kode') => ({ required: true, max, label });
const int = (min, max, label) => ({ required: true, type: 'int', min, max, label });
// Rupiah selalu bilangan bulat. Batas atas mencegah salah ketik nol yang membuat tagihan meluap.
const money = (label, max = 999999999) => ({ required: true, type: 'int', min: 0, max, label });
const MAX_INVOICE_ITEMS = 50;

crud('faculties', { table: 'faculties', order: 'code', rules: { code: code(10), name: code(100, 'Nama') } });
crud('study-programs', {
  table: 'study_programs', order: 'code',
  rules: {
    faculty_id: int(1, 2147483647, 'Fakultas'), code: code(10), name: code(100, 'Nama'),
    degree_level: { required: true, in: ['D3', 'D4', 'S1', 'S2', 'S3'], label: 'Jenjang' },
    required_credits: int(1, 300, 'SKS lulus'), registration_fee: money('Biaya SPP', 100000000), bpp_fee: money('Biaya BPP', 100000000), fee_per_credit: money('Biaya per SKS', 10000000),
  },
});
crud('courses', {
  table: 'courses', order: 'code',
  rules: {
    code: code(15), study_program_id: int(1, 2147483647, 'Program studi'), name: code(150, 'Nama'),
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
const score = (label) => ({ required: true, type: 'number', min: 0, max: 100, label });
crud('grade-scales', {
  table: 'grade_scales', order: 'min_score',
  rules: { letter: code(2, 'Huruf'), grade_point: { required: true, type: 'number', min: 0, max: 4, label: 'Bobot' }, min_score: score('Nilai minimum'), max_score: score('Nilai maksimum') },
  check: async (data, current) => {
    if (data.min_score > data.max_score) fail(422, 'Nilai minimum melebihi maksimum');
    const overlap = await db('grade_scales')
      .where('min_score', '<=', data.max_score).where('max_score', '>=', data.min_score)
      .whereNot({ id: current?.id || 0 }).first();
    if (overlap) fail(409, `Rentang bertumpuk dengan nilai ${overlap.letter}`);
  },
});
const dt = (label) => ({ required: true, type: 'datetime', label });
crud('periods', {
  table: 'academic_periods', order: 'start_date',
  rules: {
    academic_year: { required: true, max: 9, pattern: /^\d{4}\/\d{4}$/, message: 'Tahun ajaran berformat 2026/2027', label: 'Tahun ajaran' },
    semester_type: { required: true, in: ['ODD', 'EVEN', 'SHORT'], label: 'Semester' },
    start_date: { required: true, type: 'date', label: 'Tanggal mulai' }, end_date: { required: true, type: 'date', label: 'Tanggal selesai' },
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
  },
});
crud('activity-categories', { table: 'activity_categories', order: 'name', rules: { name: code(50, 'Nama kategori') } });

// AS-03: hanya satu periode aktif
router.post('/periods/:id/activate', async (req, res) => {
  const period = await found('academic_periods', toId(req.params.id));
  await transaction(async (trx) => {
    await trx('academic_periods').update({ is_active: false });
    await trx('academic_periods').where({ id: period.id }).update({ is_active: true });
  });
  res.json({ message: `Periode ${academic.periodLabel(period)} diaktifkan` });
});

// ===== UC02: akun =====
const accountRules = {
  username: { required: true, min: 3, max: 50, pattern: /^[A-Za-z0-9._-]+$/, message: 'Username hanya huruf, angka, titik, garis', label: 'Username' },
  email: { required: true, type: 'email', max: 100, label: 'Email' },
};
const password = { required: true, min: 8, max: 72, raw: true, strong: true, label: 'Kata sandi' };
const optionalPassword = { ...password, required: false };

async function createAccount(trx, { username, email, password: plain }, role) {
  return insert(trx, 'accounts', {
    username, email: email.toLowerCase(), role, password_hash: await bcrypt.hash(plain, 10), created_at: new Date(),
  });
}

router.get('/accounts', async (req, res) => {
  const rows = await paginate(req, res, db('accounts')
    .modify((q) => like(q, ['username', 'email'], req.query.q))
    .orderBy(['role', 'username'])
    .select('id', 'username', 'email', 'role', 'is_active', 'last_login_at'));
  res.json(rows.map((r) => ({ ...r, is_active: Boolean(r.is_active) })));
});

router.get('/accounts/:id', async (req, res) => {
  const a = await found('accounts', toId(req.params.id));
  res.json({ id: a.id, username: a.username, email: a.email, role: a.role, is_active: Boolean(a.is_active) });
});

// Akun mahasiswa dan dosen dibuat bersama profilnya agar peran selalu cocok (BR-09)
router.post('/accounts', async (req, res) => {
  const data = validate(req.body, { ...accountRules, password });
  await createAccount(db, data, 'ADMIN');
  res.status(201).json({ message: 'Akun admin dibuat' });
});

router.put('/accounts/:id', async (req, res) => {
  const account = await found('accounts', toId(req.params.id));
  const data = validate(req.body, { ...accountRules, is_active: { type: 'bool' }, password: optionalPassword });
  if (account.id === req.account.id && !data.is_active) fail(409, 'Anda tidak bisa menonaktifkan akun sendiri');
  if (account.role === 'STUDENT' && data.username !== account.username) {
    fail(409, 'Username mahasiswa harus sama dengan NIM. Ubah NIM lewat menu Mahasiswa.');
  }
  const values = { username: data.username, email: data.email.toLowerCase(), is_active: data.is_active };
  if (data.password) values.password_hash = await bcrypt.hash(data.password, 10);
  if ((data.password && account.id !== req.account.id) || !data.is_active) values.token_version = account.token_version + 1;
  await db('accounts').where({ id: account.id }).update(values);
  res.json({ message: 'Akun diperbarui' });
});

// ===== Mahasiswa dan dosen =====
const studentRules = {
  nim: { required: true, max: 15, pattern: /^\d{5,15}$/, message: 'NIM berupa angka 5 sampai 15 digit', label: 'NIM' },
  name: code(100, 'Nama'),
  study_program_id: int(1, 2147483647, 'Program studi'),
  advisor_id: int(1, 2147483647, 'Dosen wali'),
  intake_year: int(1990, 2100, 'Angkatan'),
  academic_status: { required: true, in: ['ACTIVE', 'ON_LEAVE', 'INACTIVE', 'GRADUATED', 'DROPPED_OUT'], label: 'Status akademik' },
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
  const student = await found('students', toId(req.params.id));
  const account = await db('accounts').where({ id: student.account_id }).first();
  res.json({ ...student, email: account.email });
});

async function ensureNimFree(nim, exceptId = 0) {
  if (await db('students').where({ nim }).whereNot({ id: exceptId }).first()) fail(409, 'NIM sudah terdaftar', { nim: 'NIM sudah terdaftar' });
}

// Username akun mahasiswa = NIM, sehingga unik
router.post('/students', async (req, res) => {
  const data = validate(req.body, { ...studentRules, email: accountRules.email, password });
  const { email, password: plain, ...profile } = data;
  await ensureNimFree(profile.nim);
  await transaction(async (trx) => {
    const account_id = await createAccount(trx, { username: profile.nim, email, password: plain }, 'STUDENT');
    await insert(trx, 'students', { ...profile, account_id, created_at: new Date() });
  });
  res.status(201).json({ message: 'Mahasiswa ditambahkan. Username login = NIM.' });
});

router.put('/students/:id', async (req, res) => {
  const student = await found('students', toId(req.params.id));
  const { email, ...profile } = validate(req.body, { ...studentRules, email: accountRules.email });
  await ensureNimFree(profile.nim, student.id);
  await transaction(async (trx) => {
    await trx('students').where({ id: student.id }).update(profile);
    await trx('accounts').where({ id: student.account_id }).update({ email: email.toLowerCase(), username: profile.nim });
  });
  res.json({ message: 'Data mahasiswa diperbarui' });
});

const lecturerRules = {
  code: code(10, 'Kode dosen'),
  national_lecturer_number: code(20, 'NIDN'),
  name: code(100, 'Nama'),
};

router.get('/lecturers', async (req, res) => {
  res.json(await paginate(req, res, db('lecturers as l').join('accounts as a', 'a.id', 'l.account_id')
    .modify((q) => like(q, ['l.code', 'l.name'], req.query.q))
    .orderBy('l.code').select('l.*', 'a.username', 'a.email')));
});

router.get('/lecturers/:id', async (req, res) => {
  const lecturer = await found('lecturers', toId(req.params.id));
  const account = await db('accounts').where({ id: lecturer.account_id }).first();
  res.json({ ...lecturer, username: account.username, email: account.email });
});

router.post('/lecturers', async (req, res) => {
  const data = validate(req.body, { ...lecturerRules, ...accountRules, password });
  const { username, email, password: plain, ...profile } = data;
  await transaction(async (trx) => {
    const account_id = await createAccount(trx, { username, email, password: plain }, 'LECTURER');
    await insert(trx, 'lecturers', { ...profile, account_id });
  });
  res.status(201).json({ message: 'Dosen ditambahkan' });
});

router.put('/lecturers/:id', async (req, res) => {
  const lecturer = await found('lecturers', toId(req.params.id));
  const { username, email, ...profile } = validate(req.body, { ...lecturerRules, ...accountRules });
  await transaction(async (trx) => {
    await trx('lecturers').where({ id: lecturer.id }).update(profile);
    await trx('accounts').where({ id: lecturer.account_id }).update({ username, email: email.toLowerCase() });
  });
  res.json({ message: 'Data dosen diperbarui' });
});

// ===== UC04: kelas dan jadwal =====
const classRules = {
  course_id: int(1, 2147483647, 'Mata kuliah'), academic_period_id: int(1, 2147483647, 'Periode'),
  class_code: code(5, 'Kode kelas'), quota: int(1, 500, 'Kuota'),
};
const classQuery = () =>
  db('classes as k').join('courses as c', 'c.id', 'k.course_id')
    .select('k.id as class_id', 'k.id', 'k.course_id', 'k.academic_period_id', 'k.class_code', 'k.quota', 'c.code', 'c.name', 'c.credits');

router.get('/classes', async (req, res) => {
  const period = await academic.resolvePeriod(req.query.period_id);
  const rows = await classQuery().where('k.academic_period_id', period.id).orderBy(['c.code', 'k.class_code']);
  res.json({ period_id: period.id, period: academic.periodLabel(period), rows: await academic.decorateClasses(rows) });
});

router.get('/classes/:id', async (req, res) => {
  const row = await classQuery().where('k.id', toId(req.params.id)).first();
  if (!row) fail(404, 'Kelas tidak ditemukan');
  const [decorated] = await academic.decorateClasses([row]);
  res.json(decorated);
});

router.post('/classes', async (req, res) => {
  const data = validate(req.body, classRules);
  const duplicate = await db('classes').where({ course_id: data.course_id, academic_period_id: data.academic_period_id, class_code: data.class_code }).first();
  if (duplicate) fail(409, 'Kode kelas sudah dipakai untuk mata kuliah dan periode ini'); // BR-04
  const id = await insert(db, 'classes', data);
  res.status(201).json({ message: 'Kelas dibuka', id });
});

router.put('/classes/:id', async (req, res) => {
  const klass = await found('classes', toId(req.params.id));
  const { class_code, quota } = validate(req.body, { class_code: classRules.class_code, quota: classRules.quota });
  const { total } = await db('course_enrollments').where({ class_id: klass.id })
    .whereIn('status', ['SUBMITTED', 'APPROVED']).count({ total: '*' }).first();
  if (quota < Number(total)) fail(409, `Kuota tidak boleh di bawah jumlah peserta (${total})`);
  await db('classes').where({ id: klass.id }).update({ class_code, quota });
  res.json({ message: 'Kelas diperbarui' });
});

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

router.delete('/class-lecturers/:id', async (req, res) => {
  if (!(await db('class_lecturers').where({ id: toId(req.params.id) }).delete())) fail(404, 'Data tidak ditemukan');
  res.json({ message: 'Penugasan dihapus' });
});

// FR-19 dan FR-20
router.post('/classes/:id/schedules', async (req, res) => {
  const klass = await found('classes', toId(req.params.id));
  const data = validate(req.body, {
    room_id: int(1, 2147483647, 'Ruang'), day_of_week: int(1, 7, 'Hari'),
    start_time: { required: true, type: 'time', label: 'Jam mulai' }, end_time: { required: true, type: 'time', label: 'Jam selesai' },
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
});

router.delete('/schedules/:id', async (req, res) => {
  if (!(await db('class_schedules').where({ id: toId(req.params.id) }).delete())) fail(404, 'Data tidak ditemukan');
  res.json({ message: 'Jadwal dihapus' });
});

// ===== UC05: tagihan =====
function parseItems(raw) {
  const list = (Array.isArray(raw) ? raw : []).filter((i) => i && (i.component_name || i.amount));
  if (!list.length) fail(422, 'Minimal satu komponen biaya');
  if (list.length > MAX_INVOICE_ITEMS) fail(422, `Maksimal ${MAX_INVOICE_ITEMS} komponen biaya`);
  const items = list.map((i) => validate(i, { component_name: code(100, 'Nama komponen'), amount: money('Nominal') }));
  const total = items.reduce((sum, i) => sum + i.amount, 0);
  if (total <= 0) fail(422, 'Total tagihan harus lebih dari Rp 0');
  if (total > 9999999999) fail(422, 'Total tagihan terlalu besar');
  return items;
}

router.get('/invoices', async (req, res) => {
  await billing.expireVirtualAccounts();
  const query = billing.invoiceQuery().modify((q) => {
    like(q, ['s.nim', 's.name', 'i.invoice_number'], req.query.q);
    if (['UNPAID', 'PAID', 'CANCELLED'].includes(req.query.status)) q.where('i.status', req.query.status);
  });
  // paginate dibungkus agar builder tidak dijalankan dua kali
  res.json(await billing.invoiceDetails(paginate(req, res, query)));
});

router.get('/invoices/:id', async (req, res) => {
  const [invoice] = await billing.invoiceDetails(billing.invoiceQuery().where('i.id', toId(req.params.id)));
  if (!invoice) fail(404, 'Tagihan tidak ditemukan');
  res.json(invoice);
});

router.post('/invoices', async (req, res) => {
  const data = validate(req.body, {
    student_id: int(1, 2147483647, 'Mahasiswa'), academic_period_id: int(1, 2147483647, 'Periode'),
    invoice_type: { required: true, in: ['REGISTRATION', 'TUITION'], label: 'Jenis tagihan' },
    due_date: { type: 'date', label: 'Jatuh tempo' },
  });
  const items = parseItems(req.body.items);
  const id = await transaction(async (trx) => {
    if (!(await trx('students').where({ id: data.student_id }).forUpdate().first())) fail(404, 'Mahasiswa tidak ditemukan');
    const registered = await trx('reregistrations')
      .where({ student_id: data.student_id, academic_period_id: data.academic_period_id, status: 'COMPLETED' }).first();
    if (!registered) fail(409, 'Mahasiswa belum registrasi ulang pada periode tersebut');
    return billing.createInvoice(trx, {
      studentId: data.student_id, periodId: data.academic_period_id, type: data.invoice_type, items, dueDate: data.due_date,
    });
  });
  res.status(201).json({ message: 'Tagihan diterbitkan', id });
});

router.put('/invoices/:id', async (req, res) => {
  const id = toId(req.params.id);
  const { due_date } = validate(req.body, { due_date: { type: 'date', label: 'Jatuh tempo' } });
  const items = parseItems(req.body.items);
  await transaction(async (trx) => {
    const invoice = await trx('invoices').where({ id }).forUpdate().first();
    if (!invoice) fail(404, 'Tagihan tidak ditemukan');
    if (invoice.status !== 'UNPAID') fail(409, 'Hanya tagihan belum lunas yang bisa diubah');
    await trx('invoice_items').where({ invoice_id: id }).delete();
    await trx('invoice_items').insert(items.map((i) => ({ ...i, invoice_id: id })));
    await billing.recalculate(trx, id);
    await trx('invoices').where({ id }).update({ due_date });
    await billing.cancelActiveVa(trx, id);
  });
  res.json({ message: 'Tagihan diperbarui' });
});

// FR-29
router.post('/invoices/:id/cancel', async (req, res) => {
  const id = toId(req.params.id);
  await transaction(async (trx) => {
    const invoice = await trx('invoices').where({ id }).forUpdate().first();
    if (!invoice) fail(404, 'Tagihan tidak ditemukan');
    if (invoice.status !== 'UNPAID') fail(409, 'Hanya tagihan belum lunas yang bisa dibatalkan');
    await trx('invoices').where({ id }).update({ status: 'CANCELLED' });
    await billing.cancelActiveVa(trx, id);
  });
  res.json({ message: 'Tagihan dibatalkan' });
});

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
  await insert(db, 'student_activities', {
    ...validate(req.body, {
      student_id: int(1, 2147483647, 'Mahasiswa'), category_id: int(1, 2147483647, 'Kategori'),
      activity_name: code(150, 'Nama kegiatan'), activity_date: { required: true, type: 'date', label: 'Tanggal' },
      points: int(1, 1000, 'Poin'), note: { max: 255, label: 'Keterangan' },
    }),
    created_at: new Date(),
  });
  res.status(201).json({ message: 'Kegiatan dicatat' });
});

router.delete('/activities/:id', async (req, res) => {
  await removeActivity(toId(req.params.id));
  res.json({ message: 'Kegiatan dihapus' });
});

// FR-58: data administrasi, kolom sensitif selalu disamarkan
router.get('/administrations/:studentId', async (req, res) => {
  const student = await academic.studentProfile(toId(req.params.studentId));
  if (!student) fail(404, 'Mahasiswa tidak ditemukan');
  const row = (await db('student_administrations').where({ student_id: student.id }).first()) || {};
  const { national_id_hash, family_card_number, national_id_number, bank_account_number, id, student_id, ...rest } = row;
  res.json({
    student,
    administration: {
      ...rest,
      family_card_number: mask(decrypt(family_card_number)),
      national_id_number: mask(decrypt(national_id_number)),
      bank_account_number: mask(decrypt(bank_account_number)),
    },
  });
});

router.use('/activity-submissions', require('./kkmAdmin'));

module.exports = router;

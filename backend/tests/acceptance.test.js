/**
 * Uji penerimaan black box mengikuti Tabel 63 pada SRS (skenario 1 sampai 17)
 * ditambah beberapa uji aturan bisnis.
 * PERHATIAN: memakai database terpisah (TEST_DB_NAME, bawaan siasat_test) yang DIKOSONGKAN setiap uji.
 */
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '..', '.env'), quiet: true });
process.env.DB_NAME = process.env.TEST_DB_NAME || 'siasat_test';
process.env.APP_ENV = 'development';
process.env.BANK_SIMULATOR = 'true';

const test = require('node:test');
const assert = require('node:assert');
const config = require('../src/config');
const app = require('../src/app');
const { db } = require('../src/db');
const { sha256 } = require('../src/utils/crypto');

let server;
let base;
const tokens = {};

async function api(method, url, { as, body, headers = {} } = {}) {
  const res = await fetch(base + url, {
    method,
    headers: {
      ...(body ? { 'Content-Type': 'application/json' } : {}),
      ...(as ? { Authorization: `Bearer ${tokens[as]}` } : {}),
      ...headers,
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const type = res.headers.get('content-type') || '';
  const data = type.includes('json') ? await res.json() : Buffer.from(await res.arrayBuffer());
  return { status: res.status, data, type };
}

async function login(name, password = 'password123') {
  const res = await api('POST', '/api/auth/login', { body: { identifier: name, password } });
  if (res.status === 200) tokens[name] = res.data.token;
  return res;
}
const A = '672025001';
const B = '672025002';
const C = '672025003';
const D = '672025004';

const classId = async (code, classCode = 'A') =>
  (await db('classes as k').join('courses as c', 'c.id', 'k.course_id')
    .join('academic_periods as p', 'p.id', 'k.academic_period_id')
    .where({ 'c.code': code, 'k.class_code': classCode, 'p.is_active': true }).first('k.id')).id;
const studentId = async (nim) => (await db('students').where({ nim }).first()).id;
const expectStatus = (res, status) => assert.strictEqual(res.status, status, JSON.stringify(res.data));
const bankPay = (va, ref) =>
  api('POST', '/api/bank/payments', {
    headers: { 'X-Bank-Key': config.bankApiKey },
    body: { va_number: va.va_number, amount: va.amount, bank_reference: ref, channel: 'ATM' },
  });

test.before(async () => {
  await db.migrate.rollback(undefined, true);
  await db.migrate.latest();
  await db.seed.run();
  server = app.listen(0);
  base = `http://127.0.0.1:${server.address().port}`;
});
test.after(async () => {
  server.close();
  await db.destroy();
});

test('S01 login benar masuk sesuai peran (username atau email)', async () => {
  for (const [name, role] of [['admin', 'ADMIN'], ['dosen1', 'LECTURER'], ['dosen2', 'LECTURER'], [A, 'STUDENT'], [B, 'STUDENT'], [C, 'STUDENT'], [D, 'STUDENT']]) {
    const res = await login(name);
    expectStatus(res, 200);
    assert.strictEqual(res.data.account.role, role);
  }
  expectStatus(await api('POST', '/api/auth/login', { body: { identifier: 'admin@siasat.test', password: 'password123' } }), 200);
});

test('S02 kata sandi salah ditolak', async () => {
  expectStatus(await api('POST', '/api/auth/login', { body: { identifier: A, password: 'salah-sekali' } }), 401);
});

test('S03 token reset kedaluwarsa ditolak, token sah hanya sekali pakai', async () => {
  const account = await db('accounts').where({ username: B }).first();
  const body = { email: account.email, token: 'token-lama', password: 'password123', password_confirmation: 'password123' };
  await db('password_reset_tokens').insert({ account_id: account.id, token_hash: sha256('token-lama'), expired_at: new Date(Date.now() - 1000), created_at: new Date() });
  expectStatus(await api('POST', '/api/auth/reset-password', { body }), 422);
  await db('password_reset_tokens').insert({ account_id: account.id, token_hash: sha256('token-baru'), expired_at: new Date(Date.now() + 60000), created_at: new Date() });
  expectStatus(await api('POST', '/api/auth/reset-password', { body: { ...body, token: 'token-baru' } }), 200);
  expectStatus(await api('POST', '/api/auth/reset-password', { body: { ...body, token: 'token-baru' } }), 422);
  await login(B);
});

test('S04 mahasiswa tidak bisa membuka data mahasiswa lain', async () => {
  expectStatus(await api('GET', `/api/admin/students/${await studentId(B)}`, { as: A }), 403);
  const other = await db('invoices').where({ student_id: await studentId(D) }).first();
  expectStatus(await api('GET', `/api/student/invoices/${other.id}/pdf`, { as: A }), 404);
  expectStatus(await api('POST', `/api/student/invoices/${other.id}/virtual-account`, { as: A }), 404);
  expectStatus(await api('GET', '/api/student/home'), 401);
});

test('S05 jadwal pada ruang yang bentrok tidak tersimpan', async () => {
  const room = await db('rooms').where({ code: 'LAB-RPL' }).first();
  const before = await db('class_schedules');
  const res = await api('POST', `/api/admin/classes/${await classId('TC304')}/schedules`, {
    as: 'admin', body: { room_id: room.id, day_of_week: 1, start_time: '09:00', end_time: '11:00' },
  });
  expectStatus(res, 409);
  assert.strictEqual((await db('class_schedules')).length, before.length);
});

test('S08 KRS tidak bisa diisi saat tagihan registrasi belum lunas', async () => {
  const res = await api('POST', '/api/student/enrollments', { as: D, body: { class_id: await classId('TC301') } });
  expectStatus(res, 409);
  assert.match(res.data.message, /belum lunas/);
});

let vaD;
test('S06 meminta VA untuk tagihan belum lunas menghasilkan nomor unik', async () => {
  const { data } = await api('GET', '/api/student/invoices', { as: D });
  const res = await api('POST', `/api/student/invoices/${data.invoices[0].id}/virtual-account`, { as: D });
  expectStatus(res, 201);
  vaD = res.data.virtual_account;
  assert.match(vaD.va_number, /^8808\d{12}$/);
  const again = await api('POST', `/api/student/invoices/${data.invoices[0].id}/virtual-account`, { as: D });
  assert.strictEqual(again.data.virtual_account.va_number, vaD.va_number);
});

test('S07 ref_bank yang sama dua kali hanya tercatat satu pembayaran', async () => {
  expectStatus(await api('POST', '/api/bank/payments', { body: {} }), 401);
  const wrong = await bankPay({ ...vaD, amount: vaD.amount - 1 }, 'REF-SALAH');
  expectStatus(wrong, 422);
  const [first, second] = await Promise.all([bankPay(vaD, 'REF-001'), bankPay(vaD, 'REF-001')]);
  assert.deepStrictEqual([first.status, second.status].sort(), [200, 201]);
  assert.strictEqual((await db('payments').where({ bank_reference: 'REF-001' })).length, 1);
  assert.strictEqual((await db('invoices').where({ id: vaD.invoice_id }).first()).status, 'PAID');
  expectStatus(await api('POST', '/api/student/enrollments', { as: D, body: { class_id: await classId('TC304') } }), 201);
});

test('S09 ganti password dengan password lama salah ditolak', async () => {
  expectStatus(await api('POST', '/api/auth/change-password', {
    as: A, body: { current_password: 'keliru123', password: 'passwordbaru1', password_confirmation: 'passwordbaru1' },
  }), 422);
});

test('S10 kelas yang penuh ditolak', async () => {
  const full = await classId('TC305', 'B');
  expectStatus(await api('POST', '/api/student/enrollments', { as: A, body: { class_id: full } }), 201);
  const res = await api('POST', '/api/student/enrollments', { as: C, body: { class_id: full } });
  expectStatus(res, 409);
  assert.match(res.data.message, /penuh/);
});

test('S11 mengambil kelas melebihi beban SKS ditolak', async () => {
  const where = { student_id: await studentId(C) };
  const periodId = (await db('academic_periods').where({ is_active: true }).first()).id;
  await db('reregistrations').where({ ...where, academic_period_id: periodId }).update({ max_credits: 8 });
  const res = await api('POST', '/api/student/enrollments', { as: C, body: { class_id: await classId('TC304') } });
  expectStatus(res, 409);
  assert.match(res.data.message, /beban SKS/);
  await db('reregistrations').where({ ...where, academic_period_id: periodId }).update({ max_credits: 21 });
});

test('S12 mengambil kelas yang jadwalnya bentrok ditolak', async () => {
  const res = await api('POST', '/api/student/enrollments', { as: C, body: { class_id: await classId('TC305') } });
  expectStatus(res, 409);
  assert.match(res.data.message, /bentrok/);
});

test('S13 dosen PA menyetujui KRS, status dan penyetuju tercatat', async () => {
  const id = await studentId(C);
  expectStatus(await api('GET', `/api/lecturer/advisees/${id}`, { as: 'dosen2' }), 403);
  const { data } = await api('GET', `/api/lecturer/advisees/${id}`, { as: 'dosen1' });
  const ids = data.rows.filter((r) => r.status === 'SUBMITTED').map((r) => r.id);
  expectStatus(await api('POST', `/api/lecturer/advisees/${id}/decisions`, { as: 'dosen1', body: { enrollment_ids: ids, decision: 'REJECTED' } }), 422);
  expectStatus(await api('POST', `/api/lecturer/advisees/${id}/decisions`, { as: 'dosen1', body: { enrollment_ids: ids, decision: 'APPROVED' } }), 200);
  const rows = await db('course_enrollments').whereIn('id', ids);
  assert.ok(rows.every((r) => r.status === 'APPROVED' && r.approved_by && r.approved_at));
});

const openMeeting = async () => (await db('meetings').where({ class_id: await classId('TC301'), meeting_number: 2 }).first()).id;

test('S15 presensi dua kali pada satu pertemuan ditolak', async () => {
  const id = await openMeeting();
  expectStatus(await api('POST', `/api/student/meetings/${id}/attend`, { as: A }), 201);
  expectStatus(await api('POST', `/api/student/meetings/${id}/attend`, { as: A }), 409);
});

test('S14 presensi setelah ditutup ditolak', async () => {
  const id = await openMeeting();
  expectStatus(await api('POST', `/api/lecturer/meetings/${id}/close`, { as: 'dosen1' }), 200);
  const res = await api('POST', `/api/student/meetings/${id}/attend`, { as: C });
  expectStatus(res, 409);
  assert.match(res.data.message, /ditutup/);
});

test('S17 IPK pada transkrip sesuai perhitungan manual', async () => {
  // TC101 A(4)x4 + TC102 B(3)x3 + TC103 A(4)x2 + TC201 AB(3,5)x3 + TC202 A(4)x3 = 55,5 / 15 = 3,70
  const { data } = await api('GET', '/api/student/transcript', { as: A });
  assert.strictEqual(data.credits, 15);
  assert.strictEqual(data.quality_points, 55.5);
  assert.strictEqual(data.gpa, 3.7);
});

test('S16 nilai angka menghasilkan nilai huruf sesuai skala', async () => {
  const kelas = await classId('TC301');
  const { data } = await api('GET', `/api/lecturer/classes/${kelas}`, { as: 'dosen1' });
  const target = data.participants.find((p) => p.nim === C);
  expectStatus(await api('PUT', `/api/lecturer/classes/${kelas}/grades`, { as: 'dosen1', body: { grades: { [target.enrollment_id]: 101 } } }), 422);
  expectStatus(await api('PUT', `/api/lecturer/classes/${kelas}/grades`, { as: 'dosen1', body: { grades: { [target.enrollment_id]: 82 } } }), 200);
  assert.strictEqual((await db('grades').where({ enrollment_id: target.enrollment_id }).first()).letter_snapshot, 'AB');
  expectStatus(await api('GET', `/api/lecturer/classes/${kelas}`, { as: 'dosen2' }), 403);
});

test('NFR-05 kuota tidak terlampaui saat dua mahasiswa mengambil bersamaan', async () => {
  const course = await db('courses').where({ code: 'TC304' }).first();
  const periodId = (await db('academic_periods').where({ is_active: true }).first()).id;
  const created = await api('POST', '/api/admin/classes', { as: 'admin', body: { course_id: course.id, academic_period_id: periodId, class_code: 'Z', quota: 1 } });
  expectStatus(created, 201);
  const results = await Promise.all([A, C].map((as) => api('POST', '/api/student/enrollments', { as, body: { class_id: created.data.id } })));
  assert.deepStrictEqual(results.map((r) => r.status).sort(), [201, 409], JSON.stringify(results.map((r) => r.data)));
});

test('UC07 registrasi ulang membentuk tagihan dan hanya sekali (BR-01)', async () => {
  expectStatus(await api('POST', '/api/student/reregistration', { as: B }), 201);
  expectStatus(await api('POST', '/api/student/reregistration', { as: B }), 409);
  const { data } = await api('GET', '/api/student/invoices', { as: B });
  assert.strictEqual(data.invoices[0].invoice_type, 'REGISTRATION');
  assert.strictEqual(data.invoices[0].total_amount, 2650000);
});

test('FR-30 tagihan pelunasan mengikuti SKS yang diambil', async () => {
  const tuition = async () => (await db('invoices').where({ student_id: await studentId(D), invoice_type: 'TUITION' }).whereNot('status', 'CANCELLED').first());
  assert.strictEqual((await tuition()).total_amount, 3 * 225000);
  const own = await db('course_enrollments').where({ student_id: await studentId(D), class_id: await classId('TC304') }).first();
  expectStatus(await api('DELETE', `/api/student/enrollments/${own.id}`, { as: D }), 200);
  assert.strictEqual(await tuition(), undefined);
  expectStatus(await api('POST', '/api/student/enrollments', { as: D, body: { class_id: await classId('TC304') } }), 201); // BR-10 baris yang sama dipakai lagi
  assert.strictEqual((await db('course_enrollments').where({ id: own.id }).first()).status, 'SUBMITTED');
});

test('NFR-02 NIK dienkripsi, disamarkan, dan unik', async () => {
  const body = { national_id_number: '3300000000000099', family_card_number: '3300000000000098' };
  expectStatus(await api('PUT', '/api/student/administration', { as: C, body }), 200);
  expectStatus(await api('PUT', '/api/student/administration', { as: D, body }), 409);
  const row = await db('student_administrations').where({ student_id: await studentId(C) }).first();
  assert.ok(!row.national_id_number.includes('3300000000000099'));
  const { data } = await api('GET', `/api/admin/administrations/${await studentId(C)}`, { as: 'admin' });
  assert.strictEqual(data.administration.national_id_number, '************0099');
});

test('Semua halaman baca dan unduhan PDF merespons normal', async () => {
  const kelas = await classId('TC301');
  const file = await db('class_files').first();
  const urls = {
    [A]: ['context', 'home', 'periods', 'reregistration', 'invoices', 'course-registration', 'study-card', 'study-results', 'transcript', 'schedule', `classes/${kelas}`, 'activities'].map((u) => `/api/student/${u}`),
    dosen1: ['context', 'periods', 'advisees', 'classes', `classes/${kelas}`, `meetings/${await openMeeting()}/attendance`].map((u) => `/api/lecturer/${u}`),
    admin: ['dashboard', 'options', 'faculties', 'study-programs', 'courses', 'rooms', 'grade-scales', 'periods', 'activity-categories', 'accounts?q=ad', 'students?q=Andreas', 'lecturers', 'classes', 'invoices?status=UNPAID', 'activities'].map((u) => `/api/admin/${u}`),
  };
  for (const [as, list] of Object.entries(urls)) {
    for (const url of list) expectStatus(await api('GET', url, { as }), 200);
  }
  const invoice = await db('invoices').where({ student_id: await studentId(A) }).first();
  for (const url of ['study-card/pdf', 'study-results/pdf', 'transcript/pdf', `invoices/${invoice.id}/pdf`]) {
    const res = await api('GET', `/api/student/${url}`, { as: A });
    assert.strictEqual(res.status, 200, url);
    assert.match(res.type, /pdf/);
  }
  expectStatus(await api('GET', `/api/student/files/${file.id}/download`, { as: A }), 200);
});

test('Admin mengelola data master, akun, dan jadwal', async () => {
  const post = (url, body) => api('POST', `/api/admin/${url}`, { as: 'admin', body });
  const faculty = await post('faculties', { code: 'FEB', name: 'Fakultas Ekonomika dan Bisnis' });
  expectStatus(faculty, 201);
  expectStatus(await post('faculties', { code: 'FEB', name: 'Ganda' }), 409);
  expectStatus(await api('DELETE', `/api/admin/faculties/${faculty.data.id}`, { as: 'admin' }), 200);
  const used = await db('faculties').where({ code: 'FTI' }).first();
  expectStatus(await api('DELETE', `/api/admin/faculties/${used.id}`, { as: 'admin' }), 409);
  expectStatus(await post('lecturers', { code: 'D009', national_lecturer_number: '0600000009', name: 'Dosen Baru', username: 'dosen9', email: 'dosen9@siasat.test', password: 'password123' }), 201);
  const program = await db('study_programs').first();
  const lecturer = await db('lecturers').first();
  const student = { nim: '672025099', name: 'Mahasiswa Baru', study_program_id: program.id, advisor_id: lecturer.id, intake_year: 2025, academic_status: 'ACTIVE', email: 'baru@siasat.test', password: 'password123' };
  expectStatus(await post('students', student), 201);
  expectStatus(await post('students', { ...student, email: 'lain@siasat.test' }), 409);
});

test('FR-02 akun nonaktif ditolak dan FR-07 logout mematikan sesi', async () => {
  await login('672025099');
  const account = await db('accounts').where({ username: '672025099' }).first();
  expectStatus(await api('PUT', `/api/admin/accounts/${account.id}`, { as: 'admin', body: { username: account.username, email: account.email, is_active: false } }), 200);
  expectStatus(await api('GET', '/api/student/context', { as: '672025099' }), 401);
  expectStatus(await api('POST', '/api/auth/login', { body: { identifier: '672025099', password: 'password123' } }), 403);
  expectStatus(await api('POST', '/api/auth/logout', { as: B }), 200);
  expectStatus(await api('GET', '/api/student/context', { as: B }), 401);
});

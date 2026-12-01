/** Riwayat studi contoh: 75 sks, semester 5, Hasil Studi mengikuti semester lalu. */
const path = require('path');
const { execFileSync } = require('child_process');
const { test, assert, api, setup, expect, db } = require('./helper');

setup(['admin', '672025002']);

const run = () => execFileSync(process.execPath, [path.join(__dirname, '..', 'scripts', 'isi-kelas.js')], { env: process.env, encoding: 'utf8' });
const get = async (url) => { const res = await api('GET', url, { as: '672025002' }); expect(res, 200); return res.data; };

test('transkrip Bella: 75 sks, IPK sesuai hitungan manual, matakuliah baru 2 atau 3 sks', async () => {
  run();
  run(); // aman diulang
  const t = await get('/api/student/transcript');
  assert.strictEqual(t.earned_credits, 75);
  assert.strictEqual(t.credits, 75);
  const manual = t.rows.reduce((s, r) => s + r.credits * r.grade_point, 0) / 75;
  assert.ok(Math.abs(t.gpa - Math.round(manual * 100) / 100) < 0.005, `IPK ${t.gpa} vs ${manual}`);
  assert.strictEqual(new Set(t.rows.map((r) => r.course_id)).size, t.rows.length, 'matakuliah ganda');
  for (const row of t.rows.filter((r) => /^TC(11|12|13|24)\d$/.test(r.code))) assert.ok([2, 3].includes(row.credits), `${row.code} ${row.credits} sks`);
  const home = await get('/api/student/home');
  assert.strictEqual(home.earned_credits, 75);
});

test('Bella berada di semester 5 dan riwayat semesternya berurutan 1 sampai 5', async () => {
  const student = await db('students').where({ nim: '672025002' }).first();
  const rows = await db('reregistrations as r').join('academic_periods as p', 'p.id', 'r.academic_period_id')
    .where('r.student_id', student.id).orderBy('p.start_date').select('r.semester_number', 'r.status');
  assert.deepStrictEqual(rows.map((r) => r.semester_number), [1, 2, 3, 4, 5]);
  assert.ok(rows.every((r) => r.status === 'COMPLETED'));
  assert.strictEqual((await get('/api/student/reregistration')).semester_number, 5);
});

test('Hasil Studi memakai semester lalu, dan kosong otomatis saat admin mengaktifkan semester baru', async () => {
  const before = await get('/api/student/study-results');
  const active = await db('academic_periods').where({ is_active: true }).first();
  const previous = await db('academic_periods').where('start_date', '<', active.start_date).orderBy('start_date', 'desc').first();
  assert.strictEqual(before.period_id, previous.id);
  assert.ok(before.rows.length > 0);
  assert.strictEqual(before.credits, before.rows.reduce((s, r) => s + r.credits, 0));

  // admin membuka semester baru
  const next = await api('POST', '/api/admin/periods', { as: 'admin', body: {
    academic_year: '2026/2027', semester_type: 'EVEN', start_date: '2027-03-01', end_date: '2027-07-30',
    reregistration_open_at: '2027-02-01T00:00', reregistration_close_at: '2027-02-20T00:00',
    course_registration_open_at: '2027-02-05T00:00', course_registration_close_at: '2027-03-10T00:00',
  } });
  expect(next, 201);
  expect(await api('POST', `/api/admin/periods/${next.data.id}/activate`, { as: 'admin' }), 200);
  const after = await get('/api/student/study-results');
  assert.strictEqual(after.period_id, active.id, 'semester lalu harus bergeser ke periode yang tadinya aktif');
  assert.strictEqual(after.rows.length, 0);
  assert.strictEqual(after.credits, 0);
  // riwayat lama tetap bisa dibuka lewat pilihan periode
  const old = await get(`/api/student/study-results?period_id=${previous.id}`);
  assert.ok(old.rows.length > 0);
});

test('data contoh tetap jalan setelah NIM mahasiswa diubah admin, asal NIM baru disebut', async () => {
  const student = await db('students').where({ nim: '672025002' }).first();
  await db('students').where({ id: student.id }).update({ nim: '672024238', name: 'Mahasiswa Uji' });
  await db('accounts').where({ id: student.account_id }).update({ username: '672024238' });
  const script = path.join(__dirname, '..', 'scripts', 'isi-kelas.js');
  assert.throws(() => execFileSync(process.execPath, [script], { env: process.env, encoding: 'utf8', stdio: 'pipe' }), /tidak ditemukan/);
  execFileSync(process.execPath, [script, '672024238'], { env: process.env, encoding: 'utf8' });
  const login = await db('accounts').where({ id: student.account_id }).first();
  assert.ok(login.is_active, 'akun mahasiswa harus tetap aktif');
  assert.strictEqual((await require('../src/services/academic').transcript(student.id)).earned_credits, 75);
});

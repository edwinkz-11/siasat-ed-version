/** Regresi temuan logika dan kestabilan. */
const fs = require('fs');
const path = require('path');
const { test, assert, api, login, setup, expect, db, config } = require('./helper');

setup(['admin', 'dosen1', '672025001']);

const first = (table, where = {}) => db(table).where(where).orderBy('id').first();
const openClass = async () => (await db('meetings').whereNotNull('attendance_opened_at').whereNull('attendance_closed_at').first()).class_id;

test('nilai bukan angka ditolak, tidak diam-diam menjadi 0', async () => {
  const classId = await openClass();
  const e = await first('course_enrollments', { class_id: classId, status: 'APPROVED' });
  const put = (v) => api('PUT', `/api/lecturer/classes/${classId}/grades`, { as: 'dosen1', body: { grades: { [e.id]: v } } });
  for (const bad of [false, true, [], '8,5', 'abc', 101, -1]) expect(await put(bad), 422);
  expect(await put('  '), 422); // kosong semua = belum ada nilai
  assert.strictEqual(await db('grades').where({ enrollment_id: e.id }).first(), undefined);
  expect(await put('85.5'), 200);
  assert.match((await put(null)).data.message || '', /Belum ada nilai/);
});

test('hanya satu presensi terbuka per kelas, dan kehadiran bisa dikosongkan', async () => {
  const classId = await openClass();
  const meetings = await db('meetings').where({ class_id: classId }).orderBy('meeting_number');
  const closed = meetings.find((m) => m.attendance_closed_at);
  expect(await api('POST', `/api/lecturer/meetings/${closed.id}/open`, { as: 'dosen1' }), 409);
  const e = await first('course_enrollments', { class_id: classId, status: 'APPROVED' });
  const put = (v) => api('PUT', `/api/lecturer/meetings/${closed.id}/attendance`, { as: 'dosen1', body: { records: { [e.id]: v } } });
  expect(await put('SICK'), 200);
  expect(await put(null), 200);
  assert.strictEqual(await db('attendances').where({ meeting_id: closed.id, enrollment_id: e.id }).first(), undefined);
});

test('dosen, mahasiswa, ruang, dan kelas tidak bisa bentrok, termasuk saat bersamaan', async () => {
  const period = await first('academic_periods', { is_active: true });
  const taken = await db('class_schedules as s').join('classes as k', 'k.id', 's.class_id')
    .join('class_lecturers as cl', 'cl.class_id', 'k.id').where('k.academic_period_id', period.id)
    .first('s.*', 'cl.lecturer_id', 'k.id as class_id');
  const make = async (class_code) => (await api('POST', '/api/admin/classes', { as: 'admin', body: { course_id: (await first('courses')).id, academic_period_id: period.id, class_code, quota: 5 } })).data.id;
  const assign = (id, lecturer_id) => api('POST', `/api/admin/classes/${id}/lecturers`, { as: 'admin', body: { lecturer_id, role: 'COORDINATOR' } });
  await api('POST', '/api/admin/rooms', { as: 'admin', body: { code: 'UJI-1', name: 'Uji', capacity: 40 } });
  const room = (await first('rooms', { code: 'UJI-1' })).id;
  const slot = { room_id: room, day_of_week: taken.day_of_week, start_time: taken.start_time.slice(0, 5), end_time: taken.end_time.slice(0, 5) };

  const k1 = await make('Q1');
  expect(await assign(k1, taken.lecturer_id), 201);
  const lecturerClash = await api('POST', `/api/admin/classes/${k1}/schedules`, { as: 'admin', body: slot });
  expect(lecturerClash, 409);
  assert.match(lecturerClash.data.message, /sudah mengajar/);

  const k2 = await make('Q2');
  const answers = await Promise.all((await db('lecturers').orderBy('id')).map((l) => assign(k2, l.id)));
  assert.strictEqual(answers.filter((r) => r.status === 201).length, 1, 'koordinator ganda');

  const rooms = await db('rooms').orderBy('id').limit(4);
  const parallel = await Promise.all(rooms.map((r) => api('POST', `/api/admin/classes/${k2}/schedules`, { as: 'admin', body: { room_id: r.id, day_of_week: 7, start_time: '18:00', end_time: '20:00' } })));
  assert.strictEqual(parallel.filter((r) => r.status === 201).length, 1, 'jadwal kelas ganda');
});

test('data master tidak bisa dirusak', async () => {
  const period = await first('academic_periods', { is_active: true });
  expect(await api('DELETE', `/api/admin/periods/${period.id}`, { as: 'admin' }), 409);
  const course = await db('courses as c').join('classes as k', 'k.course_id', 'c.id')
    .join('course_enrollments as e', 'e.class_id', 'k.id').where('k.academic_period_id', period.id)
    .whereIn('e.status', ['SUBMITTED', 'APPROVED']).first('c.*');
  expect(await api('PUT', `/api/admin/courses/${course.id}`, { as: 'admin', body: { ...course, theory_credits: 6, practice_credits: 0 } }), 409);
  const student = await first('accounts', { username: '672025004' });
  expect(await api('PUT', `/api/admin/accounts/${student.id}`, { as: 'admin', body: { username: 'dina', email: student.email, is_active: true } }), 409);
  const invoice = await first('invoices', { status: 'UNPAID' });
  expect(await api('PUT', `/api/admin/invoices/${invoice.id}`, { as: 'admin', body: { items: [{ component_name: 'x', amount: 0 }] } }), 422);
  expect(await api('POST', '/api/admin/invoices', { as: 'admin', body: { student_id: 99999, academic_period_id: period.id, invoice_type: 'TUITION', items: [{ component_name: 'x', amount: 1 }] } }), 404);
});

test('ubah administrasi sebagian tidak menghapus kolom lain', async () => {
  const as = '672025001';
  expect(await api('PUT', '/api/student/administration', { as, body: { phone_number: '081211112222' } }), 200);
  const row = await first('student_administrations');
  assert.strictEqual(row.birth_place, 'Salatiga');
  assert.strictEqual(row.phone_number, '081211112222');
  expect(await api('PUT', '/api/student/administration', { as, body: { birth_date: '2050-01-01' } }), 422);
});

test('wildcard pencarian dianggap huruf biasa, daftar bisa dipotong per halaman', async () => {
  for (const q of ['%25', '_', '%5C']) assert.deepStrictEqual((await api('GET', `/api/admin/students?q=${q}`, { as: 'admin' })).data, []);
  const res = await api('GET', '/api/admin/students?page=1', { as: 'admin' });
  assert.strictEqual(res.headers.get('x-total-count'), '4');
  assert.strictEqual((await api('GET', '/api/admin/students?page=2', { as: 'admin' })).data.length, 0);
  for (const url of ['accounts', 'lecturers', 'invoices', 'activities']) expect(await api('GET', `/api/admin/${url}?page=abc`, { as: 'admin' }), 200);
});

test('hapus kelas ikut menghapus berkas di disk', async () => {
  const res = await api('POST', '/api/admin/classes', { as: 'admin', body: { course_id: (await first('courses')).id, academic_period_id: 1, class_code: 'F', quota: 5 } });
  const file = path.join(config.uploadDir, 'uji-yatim.txt');
  fs.writeFileSync(file, 'x');
  await db('class_files').insert({ class_id: res.data.id, file_name: 'a.txt', file_url: 'uji-yatim.txt', uploaded_at: new Date() });
  expect(await api('DELETE', `/api/admin/classes/${res.data.id}`, { as: 'admin' }), 200);
  await new Promise((r) => setTimeout(r, 200));
  assert.strictEqual(fs.existsSync(file), false);
});

test('PDF dengan aksara di luar font tetap terbentuk', async () => {
  await db('students').where({ nim: '672025001' }).update({ name: 'Nguyễn Łukasz 王伟 😀' });
  const res = await api('GET', '/api/reports/payments/pdf', { as: '672025001' });
  expect(res, 200);
  assert.strictEqual(res.data.subarray(0, 4).toString(), '%PDF');
});

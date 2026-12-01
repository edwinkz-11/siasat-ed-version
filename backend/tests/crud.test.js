/**
 * Poin 2: setiap resource CRUD diuji dengan data valid, kosong, salah format,
 * duplikat, dan id tidak ditemukan.
 */
const { test, assert, api, setup, expect, db } = require('./helper');

setup(['admin']);
const as = 'admin';
const url = (path, id) => `/api/admin/${path}${id ? `/${id}` : ''}`;
const idOf = async (table, where = {}) => (await db(table).where(where).orderBy('id').first()).id;

/** valid/update/wrong berupa fungsi karena id referensi baru diketahui setelah seed. */
async function exercise(t, path, { valid, update, wrong, duplicate = true, remove = false }) {
  const body = await valid();
  let id;
  await t.test('data kosong -> 422', async () => expect(await api('POST', url(path), { as, body: {} }), 422));
  await t.test('salah format -> 422', async () => expect(await api('POST', url(path), { as, body: { ...body, ...wrong } }), 422));
  await t.test('data valid -> 201', async () => {
    const res = await api('POST', url(path), { as, body });
    expect(res, 201);
    id = res.data.id;
  });
  if (duplicate) await t.test('duplikat -> 409', async () => expect(await api('POST', url(path), { as, body }), 409));
  await t.test('daftar -> 200', async () => {
    const res = await api('GET', url(path), { as });
    expect(res, 200);
    const list = res.data.rows || res.data;
    id ||= Math.max(...list.map((r) => r.id));
    assert.ok(list.some((r) => r.id === id));
  });
  await t.test('detail -> 200', async () => expect(await api('GET', url(path, id), { as }), 200));
  await t.test('ubah valid -> 200', async () => expect(await api('PUT', url(path, id), { as, body: { ...body, ...update } }), 200));
  await t.test('ubah kosong -> 422', async () => expect(await api('PUT', url(path, id), { as, body: {} }), 422));
  await t.test('id tidak ditemukan -> 404', async () => {
    expect(await api('GET', url(path, 999999), { as }), 404);
    expect(await api('PUT', url(path, 999999), { as, body }), 404);
    expect(await api('GET', url(path, 'abc'), { as }), 404);
    expect(await api('GET', url(path, '99999999999'), { as }), 404);
    if (remove) expect(await api('DELETE', url(path, 999999), { as }), 404);
  });
  if (remove) {
    await t.test('hapus -> 200 lalu 404', async () => {
      expect(await api('DELETE', url(path, id), { as }), 200);
      expect(await api('GET', url(path, id), { as }), 404);
    });
  }
}

test('fakultas', (t) => exercise(t, 'faculties', {
  valid: () => ({ code: 'FT', name: 'Fakultas Teknik' }), update: { name: 'Fakultas Teknik Baru' },
  wrong: { code: 'KODE-TERLALU-PANJANG' }, remove: true,
}));

test('program studi', async (t) => exercise(t, 'study-programs', {
  valid: async () => ({ faculty_id: await idOf('faculties'), code: '699', name: 'Prodi Uji', degree_level: 'S1', required_credits: 144, registration_fee: 1000000, bpp_fee: 500000, fee_per_credit: 100000 }),
  update: { name: 'Prodi Uji Baru' }, wrong: { degree_level: 'S9' }, remove: true,
}));

test('mata kuliah', async (t) => exercise(t, 'courses', {
  valid: async () => ({ study_program_id: await idOf('study_programs'), code: 'UJ101', name: 'Uji', theory_credits: 2, practice_credits: 1, recommended_semester: 1 }),
  update: { name: 'Uji Lanjut' }, wrong: { theory_credits: 'dua' }, remove: true,
}));

test('ruang', (t) => exercise(t, 'rooms', {
  valid: () => ({ code: 'R-UJI', name: 'Ruang Uji', capacity: 30 }), update: { capacity: 40 }, wrong: { capacity: -1 }, remove: true,
}));

test('skala nilai', async (t) => {
  await db('grades').delete();
  await db('grade_scales').delete();
  await exercise(t, 'grade-scales', {
    valid: () => ({ letter: 'A', grade_point: 4, min_score: 85, max_score: 100 }), update: { max_score: 99 }, wrong: { grade_point: 9 }, remove: true,
  });
});

test('periode akademik', (t) => exercise(t, 'periods', {
  valid: () => ({
    academic_year: '2031/2032', semester_type: 'ODD', start_date: '2031-09-01', end_date: '2032-01-31',
    reregistration_open_at: '2031-08-01T08:00', reregistration_close_at: '2031-08-10T08:00',
    course_registration_open_at: '2031-08-11T08:00', course_registration_close_at: '2031-08-20T08:00',
  }),
  update: { end_date: '2032-02-15' }, wrong: { start_date: '2031-02-31' }, remove: true,
}));

test('kategori kegiatan', (t) => exercise(t, 'activity-categories', {
  valid: () => ({ name: 'Kategori Uji' }), update: { name: 'Kategori Ubah' }, wrong: { name: 'x'.repeat(60) }, remove: true,
}));

test('akun admin', (t) => exercise(t, 'accounts', {
  valid: () => ({ username: 'admin2', email: 'admin2@siasat.test', password: 'rahasia123' }),
  update: { is_active: true, password: '' }, wrong: { email: 'bukan-email' },
}));

test('mahasiswa', async (t) => {
  const body = async () => ({
    nim: '672025999', name: 'Mahasiswa Uji', study_program_id: await idOf('study_programs'), advisor_id: await idOf('lecturers'),
    intake_year: 2025, academic_status: 'ACTIVE', email: 'uji@student.siasat.test', password: 'rahasia123',
  });
  await exercise(t, 'students', { valid: body, update: { name: 'Nama Baru' }, wrong: { nim: 'ABC' } });
  await t.test('nim duplikat dengan email lain -> 409 dengan pesan NIM', async () => {
    const res = await api('POST', url('students'), { as, body: { ...(await body()), email: 'lain@student.siasat.test' } });
    expect(res, 409);
    assert.match(res.data.message, /NIM/);
  });
  await t.test('ubah ke nim milik orang lain -> 409', async () => {
    const id = await idOf('students', { nim: '672025999' });
    expect(await api('PUT', url('students', id), { as, body: { ...(await body()), nim: '672025001' } }), 409);
  });
});

test('dosen', (t) => exercise(t, 'lecturers', {
  valid: () => ({ code: 'D099', national_lecturer_number: '0600000099', name: 'Dosen Uji', username: 'dosen99', email: 'd99@siasat.test', password: 'rahasia123' }),
  update: { name: 'Dosen Uji Baru' }, wrong: { email: 'salah' },
}));

test('kelas', async (t) => exercise(t, 'classes', {
  valid: async () => ({ course_id: await idOf('courses'), academic_period_id: await idOf('academic_periods', { is_active: true }), class_code: 'Z', quota: 30 }),
  update: { quota: 35 }, wrong: { quota: 0 }, remove: true,
}));

test('jadwal kelas dan pengampu', async () => {
  const klass = await idOf('classes');
  const room = await idOf('rooms');
  const slot = { room_id: room, day_of_week: 7, start_time: '07:00', end_time: '09:00' };
  const path = `/api/admin/classes/${klass}/schedules`;
  expect(await api('POST', path, { as, body: {} }), 422);
  expect(await api('POST', path, { as, body: { ...slot, start_time: '25:00' } }), 422);
  expect(await api('POST', path, { as, body: slot }), 201);
  expect(await api('POST', path, { as, body: slot }), 409); // bentrok
  expect(await api('POST', '/api/admin/classes/999999/schedules', { as, body: slot }), 404);
  expect(await api('POST', `/api/admin/classes/${klass}/lecturers`, { as, body: {} }), 422);
  expect(await api('DELETE', '/api/admin/schedules/999999', { as }), 404);
  expect(await api('DELETE', '/api/admin/class-lecturers/999999', { as }), 404);
});

test('tagihan', async () => {
  const student_id = await idOf('students', { nim: '672025001' });
  const academic_period_id = await idOf('academic_periods', { is_active: true });
  const body = { student_id, academic_period_id, invoice_type: 'TUITION', items: [{ component_name: 'Biaya uji', amount: 100000 }] };
  expect(await api('POST', '/api/admin/invoices', { as, body: {} }), 422);
  expect(await api('POST', '/api/admin/invoices', { as, body: { ...body, items: [{ component_name: 'x', amount: -5 }] } }), 422);
  const res = await api('POST', '/api/admin/invoices', { as, body });
  assert.ok([201, 409].includes(res.status), JSON.stringify(res.data));
  expect(await api('GET', '/api/admin/invoices/999999', { as }), 404);
  expect(await api('PUT', '/api/admin/invoices/999999', { as, body }), 404);
  expect(await api('POST', '/api/admin/invoices/999999/cancel', { as }), 404);
});

test('keaktifan', async () => {
  const body = { student_id: await idOf('students'), category_id: await idOf('activity_categories'), activity_name: 'Seminar', activity_date: '2026-11-01', points: 10 };
  expect(await api('POST', '/api/admin/activities', { as, body: {} }), 422);
  expect(await api('POST', '/api/admin/activities', { as, body: { ...body, activity_date: '2026-02-30' } }), 422);
  expect(await api('POST', '/api/admin/activities', { as, body }), 201);
  expect(await api('DELETE', `/api/admin/activities/${await idOf('student_activities')}`, { as }), 200);
  expect(await api('DELETE', '/api/admin/activities/999999', { as }), 404);
});

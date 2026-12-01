/** Alur lintas peran: yang dikerjakan satu peran harus terlihat di peran lain. */
const { test, assert, api, setup, expect, db } = require('./helper');

setup(['admin', 'dosen1', '672025001']);

const STUDENT = '672025001';
const get = async (url, as) => {
  const res = await api('GET', url, { as });
  expect(res, 200);
  return res.data;
};

async function submission(name) {
  const student = await db('students').where({ nim: STUDENT }).first();
  await db('activity_submissions').insert({
    student_id: student.id, activity_type: 'KETERAMPILAN BERSIFAT KEMANUSIAAN', activity_group: 'KEPANITIAAN',
    position: 'KETUA', activity_name: name, activity_time: '2026', level: 'Universitas',
    file_name: 'a.pdf', file_url: 'tidak-ada.pdf', created_at: new Date(),
  });
  return { student, row: await db('activity_submissions').where({ activity_name: name }).first() };
}

test('KKM: mahasiswa mengajukan, admin menyetujui, transkrip dan dosen wali ikut berubah', async () => {
  const { student, row } = await submission('Panitia Sinkron');
  const before = (await get('/api/student/activities', STUDENT)).total_points;
  assert.strictEqual((await get('/api/admin/dashboard', 'admin')).pending_submissions, 1);
  const review = (body) => api('POST', `/api/admin/activity-submissions/${row.id}/review`, { as: 'admin', body });
  expect(await review({ decision: 'APPROVED' }), 422);
  expect(await api('POST', `/api/admin/activity-submissions/${row.id}/review`, { as: STUDENT, body: { decision: 'APPROVED', points: 5, activity_date: '2026-11-01' } }), 403);
  expect(await review({ decision: 'APPROVED', points: 25, activity_date: '2026-11-01' }), 200);
  expect(await review({ decision: 'APPROVED', points: 25, activity_date: '2026-11-01' }), 409);

  const after = await get('/api/student/activities', STUDENT);
  assert.strictEqual(after.total_points, before + 25);
  assert.strictEqual((await get('/api/student/activity-submissions', STUDENT)).rows[0].status, 'APPROVED');
  assert.strictEqual((await get('/api/admin/dashboard', 'admin')).pending_submissions, 0);

  await db('students').where({ id: student.id }).update({ advisor_id: (await db('lecturers as l').join('accounts as a', 'a.id', 'l.account_id').where('a.username', 'dosen1').first('l.id')).id });
  const advisee = await get(`/api/lecturer/advisees/${student.id}`, 'dosen1');
  assert.strictEqual(advisee.kkm.total_points, before + 25);
  assert.strictEqual(advisee.kkm.submissions[0].points, 25);

  // Admin menghapus kegiatannya: poin hilang dan pengajuan kembali menunggu
  const activity = (await db('activity_submissions').where({ id: row.id }).first()).activity_id;
  expect(await api('DELETE', `/api/admin/activities/${activity}`, { as: 'admin' }), 200);
  assert.strictEqual((await get('/api/student/activities', STUDENT)).total_points, before);
  assert.strictEqual((await get('/api/student/activity-submissions', STUDENT)).rows[0].status, 'SUBMITTED');
});

test('KKM: penolakan wajib beralasan dan alasannya sampai ke mahasiswa', async () => {
  const { row } = await submission('Panitia Ditolak');
  const review = (body) => api('POST', `/api/admin/activity-submissions/${row.id}/review`, { as: 'admin', body });
  expect(await review({ decision: 'REJECTED' }), 422);
  expect(await review({ decision: 'REJECTED', note: 'Bukti tidak terbaca' }), 200);
  const mine = (await get('/api/student/activity-submissions', STUDENT)).rows.find((r) => r.id === row.id);
  assert.deepStrictEqual([mine.status, mine.review_note, mine.points], ['REJECTED', 'Bukti tidak terbaca', null]);
});

test('Presensi: pertemuan dari dosen tampil di mahasiswa, kehadiran kembali ke dosen', async () => {
  const mine = await db('course_enrollments as e').join('students as s', 's.id', 'e.student_id')
    .join('classes as k', 'k.id', 'e.class_id').join('class_lecturers as cl', 'cl.class_id', 'k.id')
    .join('lecturers as l', 'l.id', 'cl.lecturer_id').join('accounts as a', 'a.id', 'l.account_id')
    .join('academic_periods as p', 'p.id', 'k.academic_period_id')
    .where({ 's.nim': STUDENT, 'e.status': 'APPROVED', 'a.username': 'dosen1', 'p.is_active': true })
    .first('k.id as class_id', 'e.id as enrollment_id');
  await db('meetings').where({ class_id: mine.class_id }).update({ attendance_closed_at: new Date() }); // seed menyisakan presensi terbuka
  expect(await api('POST', `/api/lecturer/classes/${mine.class_id}/meetings`, { as: 'dosen1', body: { meeting_number: 20, meeting_date: '2026-11-20', topic: 'Uji sinkron', material_url: 'https://contoh.test/m' } }), 201);
  const meeting = await db('meetings').where({ class_id: mine.class_id, meeting_number: 20 }).first();
  expect(await api('POST', `/api/lecturer/meetings/${meeting.id}/open`, { as: 'dosen1', body: {} }), 200);
  const seen = (await get(`/api/student/classes/${mine.class_id}`, STUDENT)).meetings.find((m) => m.id === meeting.id);
  assert.strictEqual(seen.material_url, 'https://contoh.test/m');
  expect(await api('POST', `/api/student/meetings/${meeting.id}/attend`, { as: STUDENT, body: {} }), 201);
  const list = await get(`/api/lecturer/meetings/${meeting.id}/attendance`, 'dosen1');
  assert.strictEqual(list.rows.find((r) => r.enrollment_id === mine.enrollment_id).status, 'PRESENT');
});

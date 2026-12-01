/** Jadwal mahasiswa: link materi, kritik & saran, berkas RPS, dan daftar peserta. */
const { test, assert, api, setup, expect, db } = require('./helper');

setup(['admin', 'dosen1', '672025001', '672025004']);

const classOf = async (nim) => (await db('course_enrollments as e').join('students as s', 's.id', 'e.student_id')
  .join('meetings as m', 'm.class_id', 'e.class_id').where({ 's.nim': nim, 'e.status': 'APPROVED' })
  .first('e.class_id', 'e.id as enrollment_id', 'm.id as meeting_id', 'm.meeting_number', 'm.meeting_date', 'm.topic'));

test('link materi disimpan, hanya http/https, dan tidak terhapus bila tidak dikirim', async () => {
  const c = await classOf('672025001');
  const base = { meeting_number: c.meeting_number, meeting_date: c.meeting_date, topic: c.topic };
  const put = (extra) => api('PUT', `/api/lecturer/meetings/${c.meeting_id}`, { as: 'dosen1', body: { ...base, ...extra } });
  const url = () => db('meetings').where({ id: c.meeting_id }).first().then((m) => m.material_url);
  expect(await put({ material_url: 'javascript:alert(1)' }), 422);
  expect(await put({ material_url: 'https://contoh.test/materi' }), 200);
  expect(await put({}), 200);
  assert.strictEqual(await url(), 'https://contoh.test/materi');
  expect(await put({ material_url: '' }), 200);
  assert.strictEqual(await url(), null);
});

test('kritik dan saran tersimpan, bisa diubah dan dihapus, hanya untuk peserta kelas', async () => {
  const c = await classOf('672025001');
  const put = (content, as = '672025001') => api('PUT', `/api/student/meetings/${c.meeting_id}/feedback`, { as, body: { content } });
  expect(await put('Materi jelas'), 200);
  expect(await put('Suara kurang keras'), 200);
  const detail = await api('GET', `/api/student/classes/${c.class_id}`, { as: '672025001' });
  assert.strictEqual(detail.data.meetings.find((m) => m.id === c.meeting_id).feedback, 'Suara kurang keras');
  const seen = await api('GET', `/api/lecturer/meetings/${c.meeting_id}/attendance`, { as: 'dosen1' });
  assert.strictEqual(seen.data.rows.find((r) => r.enrollment_id === c.enrollment_id).feedback, 'Suara kurang keras');
  expect(await put('x'.repeat(501)), 422);
  expect(await put('bukan peserta', '672025004'), 403);
  expect(await put(''), 200);
  assert.strictEqual(await db('meeting_feedbacks').where({ meeting_id: c.meeting_id }).first(), undefined);
});

test('daftar peserta hanya NIM dan nama, tertutup bagi yang tidak mengambil', async () => {
  const c = await classOf('672025001');
  const res = await api('GET', `/api/student/classes/${c.class_id}/participants`, { as: '672025001' });
  expect(res, 200);
  const members = res.data.classes.flatMap((k) => k.participants);
  assert.ok(members.some((m) => m.nim === '672025001'));
  for (const m of members) assert.deepStrictEqual(Object.keys(m).sort(), ['name', 'nim']);
  expect(await api('GET', `/api/student/classes/${c.class_id}/participants`, { as: '672025004' }), 403);
});

test('jadwal memuat kode dosen dan berkas RPS terbaru', async () => {
  const c = await classOf('672025001');
  const [one, two] = [1, 2].map((n) => ({ class_id: c.class_id, file_name: `rps${n}.pdf`, file_url: `x${n}.pdf`, uploaded_at: new Date(), is_rps: true }));
  await db('class_files').insert(one);
  await db('class_files').insert(two);
  const latest = await db('class_files').where({ file_url: 'x2.pdf' }).first();
  const row = (await api('GET', '/api/student/schedule', { as: '672025001' })).data.rows.find((r) => r.class_id === c.class_id);
  assert.strictEqual(row.rps_file_id, latest.id);
  assert.ok(row.lecturers.every((l) => l.code));
});

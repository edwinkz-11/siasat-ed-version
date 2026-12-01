/** Pengajuan poin KKM: validasi, unggah bukti, dan batas akses antar mahasiswa. */
const { test, assert, api, setup, expect, db } = require('./helper');

setup(['admin', '672025001', '672025004']);

const valid = {
  activity_type: 'KETERAMPILAN BERSIFAT KEMANUSIAAN', activity_group: 'KEPANITIAAN', position: 'KETUA',
  activity_name: 'Panitia Contoh', activity_time: '6 Desember 2026', level: 'Universitas',
};

test('pengajuan ditolak bila bukti kosong atau pilihan tidak sesuai', async () => {
  const post = (body) => api('POST', '/api/student/activity-submissions', { as: '672025001', body });
  expect(await post(valid), 422);
  expect(await post({ ...valid, position: 'PESERTA' }), 422);
  expect(await post({ ...valid, activity_type: 'constructor' }), 422);
  expect(await post({ ...valid, level: 'Desa' }), 422);
  assert.strictEqual((await db('activity_submissions')).length, 0);
});

test('daftar kosong, pilihan tersedia, dan bukti milik orang lain tidak bisa dibuka', async () => {
  const options = await api('GET', '/api/student/activity-submissions/options', { as: '672025001' });
  assert.strictEqual(options.data.levels.length, 7);
  const owner = await db('students').where({ nim: '672025001' }).first();
  await db('activity_submissions').insert({ ...valid, student_id: owner.id, file_name: 'a.pdf', file_url: 'tidak-ada.pdf', created_at: new Date() });
  const row = await db('activity_submissions').first();
  assert.strictEqual(row.status, 'SUBMITTED');
  const other = await api('GET', '/api/student/activity-submissions', { as: '672025004' });
  assert.strictEqual(other.data.rows.length, 0);
  expect(await api('GET', `/api/student/activity-submissions/${row.id}/file`, { as: '672025004' }), 404);
  expect(await api('GET', '/api/student/activity-submissions', { as: 'admin' }), 403);
});

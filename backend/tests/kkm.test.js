/** Pengajuan poin KKM: validasi, unggah bukti, dan batas akses antar mahasiswa. */
const { test, assert, api, setup, expect, db, config } = require('./helper');
const { tree, levels, levelCode } = require('../src/services/kkmOptions');

setup(['admin', 'dosen1', 'dosen2', '672025001', '672025004']);
const fs = require('fs');
const path = require('path');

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

test('daftar pilihan KKM utuh: setiap jenis, kegiatan, dan posisi muat di kolom database', () => {
  assert.ok(Object.keys(tree).length >= 4);
  for (const [type, groups] of Object.entries(tree)) {
    assert.ok(type.length <= 150, type);
    assert.ok(Object.keys(groups).length > 0, type);
    for (const [group, positions] of Object.entries(groups)) {
      assert.ok(group.length <= 150, group);
      assert.ok(positions.length > 0, group);
      for (const position of positions) assert.ok(position.length <= 150, position);
    }
  }
  for (const level of levels) assert.ok(levelCode[level], level);
});

test('bukti dibuka di tab browser untuk admin, dosen wali, dan pemilik, tetapi tidak oleh dosen lain', async () => {
  const owner = await db('students').where({ nim: '672025001' }).first();
  const stored = 'bukti-uji.pdf';
  fs.writeFileSync(path.join(config.uploadDir, stored), '%PDF-1.4 uji');
  await db('activity_submissions').insert({ ...valid, student_id: owner.id, file_name: 'Sertifikat Uji.pdf', file_url: stored, created_at: new Date() });
  const rowId = (await db('activity_submissions').where({ file_url: stored }).first()).id;
  const urls = [
    ['admin', `/api/admin/activity-submissions/${rowId}/file`],
    ['dosen1', `/api/lecturer/advisees/${owner.id}/kkm/${rowId}/file`],
    ['672025001', `/api/student/activity-submissions/${rowId}/file`],
  ];
  for (const [who, url] of urls) {
    const open = await api('GET', `${url}?inline=1`, { as: who });
    expect(open, 200);
    assert.match(open.headers.get('content-disposition'), /^inline;/, who);
    const download = await api('GET', url, { as: who });
    assert.match(download.headers.get('content-disposition'), /^attachment;/, who);
  }
  expect(await api('GET', `/api/lecturer/advisees/${owner.id}/kkm/${rowId}/file?inline=1`, { as: 'dosen2' }), 403);
  expect(await api('GET', `/api/lecturer/advisees/${owner.id}/kkm/999999/file`, { as: 'dosen1' }), 404);
  expect(await api('GET', `/api/student/activity-submissions/${rowId}/file?inline=1`, { as: '672025004' }), 404);
  fs.rmSync(path.join(config.uploadDir, stored), { force: true });
});

test('transkrip KKM memuat rumpun dan huruf tingkat, dasbor admin memuat ringkasan baru', async () => {
  const activities = await api('GET', '/api/student/activities', { as: '672025001' });
  expect(activities, 200);
  assert.deepStrictEqual(activities.data.rumpun, Object.keys(tree));
  assert.strictEqual(activities.data.level_codes.Nasional, 'N');
  const dash = await api('GET', '/api/admin/dashboard', { as: 'admin' });
  expect(dash, 200);
  for (const key of ['paid', 'unpaid', 'cancelled', 'paid_amount', 'unpaid_amount']) assert.strictEqual(typeof dash.data.invoice_summary[key], 'number', key);
  for (const key of ['pending', 'approved', 'rejected']) assert.strictEqual(typeof dash.data.kkm_summary[key], 'number', key);
  assert.ok(Array.isArray(dash.data.recent_payments));
  assert.ok(Array.isArray(dash.data.recent_submissions));
});

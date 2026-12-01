/** Poin 4 dan 5: jadwal, rekap pembayaran, hak akses, dan PDF. */
const { test, assert, api, setup, expect, db } = require('./helper');

setup(['admin', 'dosen1', '672025001', '672025004']);
const idOf = async (nim) => (await db('students').where({ nim }).first()).id;
const isPdf = (res) => {
  expect(res, 200);
  assert.strictEqual(res.type, 'application/pdf');
  assert.strictEqual(res.data.subarray(0, 5).toString(), '%PDF-');
};

test('jadwal urut hari lalu jam, hanya milik mahasiswa', async () => {
  const res = await api('GET', '/api/reports/schedule', { as: '672025001' });
  expect(res, 200);
  assert.ok(res.data.rows.length >= 3);
  const keys = res.data.rows.map((r) => `${r.day_of_week}${r.start_time}`);
  assert.deepStrictEqual(keys, [...keys].sort());
  assert.ok(res.data.rows.every((r) => r.day_name && r.room && r.lecturer));
});

test('mahasiswa tidak boleh melihat jadwal mahasiswa lain', async () => {
  expect(await api('GET', `/api/reports/schedule?student_id=${await idOf('672025003')}`, { as: '672025001' }), 403);
  expect(await api('GET', `/api/reports/schedule/pdf?student_id=${await idOf('672025003')}`, { as: '672025001' }), 403);
});

test('filter jadwal per kelas dan semester', async () => {
  const all = (await api('GET', '/api/reports/schedule', { as: 'admin' })).data;
  const one = (await api('GET', `/api/reports/schedule?class_id=${all.rows[0].class_id}`, { as: 'admin' })).data;
  assert.ok(one.rows.length && one.rows.every((r) => r.class_id === all.rows[0].class_id));
  const semester = all.rows[0].recommended_semester;
  const bySemester = (await api('GET', `/api/reports/schedule?semester=${semester}`, { as: 'admin' })).data;
  assert.ok(bySemester.rows.every((r) => r.recommended_semester === semester));
  expect(await api('GET', '/api/reports/schedule?semester=abc', { as: 'admin' }), 422);
  isPdf(await api('GET', '/api/reports/schedule/pdf', { as: 'admin' }));
  isPdf(await api('GET', '/api/reports/schedule/pdf', { as: 'dosen1' }));
});

test('rekap: mahasiswa hanya miliknya, admin semua, dosen ditolak', async () => {
  const mine = await api('GET', '/api/reports/payments', { as: '672025001' });
  expect(mine, 200);
  assert.ok(mine.data.rows.length);
  assert.ok(mine.data.rows.every((r) => r.nim === '672025001'));
  expect(await api('GET', '/api/reports/payments?nim=672025004', { as: '672025001' }), 403);
  expect(await api('GET', '/api/reports/payments/pdf?nim=672025004', { as: '672025001' }), 403);
  expect(await api('GET', '/api/reports/payments', { as: 'dosen1' }), 403);
  expect(await api('GET', '/api/reports/payments'), 401);
  const all = await api('GET', '/api/reports/payments', { as: 'admin' });
  assert.ok(new Set(all.data.rows.map((r) => r.nim)).size > 1);
});

test('total dan filter rekap benar', async () => {
  const { data } = await api('GET', '/api/reports/payments', { as: 'admin' });
  const expected = Number((await db('invoices').whereNot({ status: 'CANCELLED' }).sum({ s: 'total_amount' }).first()).s);
  assert.strictEqual(data.totals.billed, expected);
  assert.strictEqual(data.totals.paid + data.totals.unpaid, data.totals.billed);
  const paid = (await api('GET', '/api/reports/payments?status=PAID', { as: 'admin' })).data;
  assert.ok(paid.rows.every((r) => r.status === 'PAID'));
  const future = (await api('GET', '/api/reports/payments?month=2035-01', { as: 'admin' })).data;
  assert.deepStrictEqual([future.rows.length, future.totals.billed], [0, 0]);
  const range = (await api('GET', '/api/reports/payments?from=2000-01-01&to=2099-12-31', { as: 'admin' })).data;
  assert.strictEqual(range.rows.length, data.rows.length);
  const empty = await api('GET', '/api/reports/payments?nim=&month=&from=&to=&status=&period_id=', { as: 'admin' });
  assert.strictEqual(empty.data.rows.length, data.rows.length);
  for (const bad of ['month=2026-13', 'from=2026-02-31', 'status=LUNAS', 'from=2026-12-02&to=2026-12-01', "nim=1' OR 1=1", 'nim=12345&nim=67890']) {
    expect(await api('GET', `/api/reports/payments?${bad}`, { as: 'admin' }), 422);
  }
  expect(await api('GET', '/api/reports/payments?nim=999999999', { as: 'admin' }), 404);
});

test('PDF rekap bernomor dan tercatat', async () => {
  isPdf(await api('GET', '/api/reports/payments/pdf', { as: '672025001' }));
  isPdf(await api('GET', '/api/reports/payments/pdf?month=2035-01', { as: 'admin' }));
  const docs = await db('report_documents').orderBy('id');
  assert.strictEqual(docs.length, 2);
  assert.match(docs[0].document_number, /^REKAP\/\d{4}\/\d{2}\/\d{6}$/);
});

test('empat PDF lama tetap jalan', async () => {
  const as = '672025001';
  for (const path of ['study-card', 'study-results', 'transcript']) isPdf(await api('GET', `/api/student/${path}/pdf`, { as }));
  const invoices = (await api('GET', '/api/student/invoices', { as })).data;
  const list = Array.isArray(invoices) ? invoices : invoices.invoices || invoices.rows;
  isPdf(await api('GET', `/api/student/invoices/${list[0].id}/pdf`, { as }));
});

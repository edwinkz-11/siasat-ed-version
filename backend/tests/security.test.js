/** Poin 2: keamanan dasar. */
process.env.LOGIN_FAILURES_PER_IP = '30';
const { test, assert, api, login, setup, expect, db } = require('./helper');

setup(['admin', '672025001']);

test('SQL injection tidak lolos', async () => {
  expect(await api('POST', '/api/auth/login', { body: { identifier: "admin' OR '1'='1", password: 'x' } }), 401);
  const res = await api('GET', `/api/admin/students?q=${encodeURIComponent("'; DROP TABLE students;--")}`, { as: 'admin' });
  expect(res, 200);
  assert.deepStrictEqual(res.data, []);
  assert.ok(await db('students').first());
});

test('kata sandi disimpan sebagai hash bcrypt', async () => {
  const rows = await db('accounts');
  rows.forEach((a) => assert.match(a.password_hash, /^\$2[aby]\$\d{2}\$/));
});

test('tanpa token 401, peran salah 403', async () => {
  expect(await api('GET', '/api/admin/students'), 401);
  expect(await api('GET', '/api/admin/students', { as: '672025001' }), 403);
});

test('tidak ada header CORS yang mengizinkan situs lain', async () => {
  const res = await api('GET', '/api/health', { headers: { Origin: 'https://jahat.example' } });
  assert.strictEqual(res.headers.get('access-control-allow-origin'), null);
});

test('input rusak dibalas 4xx, bukan 500', async () => {
  const as = 'admin';
  expect(await api('POST', '/api/auth/login', { raw: '{rusak' }), 400);
  expect(await api('POST', '/api/auth/login', { body: { identifier: 'a\u0000b', password: 'x' } }), 400);
  expect(await api('GET', '/api/admin/students?q=%00', { as }), 400);
  expect(await api('GET', '/api/admin/classes?period_id=99999999999', { as }), 404);
  expect(await api('POST', '/api/admin/activities', { as, body: { student_id: 1, category_id: 1, activity_name: 'x', activity_date: '2030-02-31', points: 1 } }), 422);
  expect(await api('POST', '/api/auth/login', { raw: JSON.stringify({ identifier: 'x'.repeat(300000) }) }), 413);
});

test('password spraying dibatasi per IP', async () => {
  let blocked = 0;
  for (let i = 0; i < 45; i += 1) {
    const res = await api('POST', '/api/auth/login', { body: { identifier: `tebak${i}`, password: 'password123' }, headers: { 'X-Forwarded-For': '203.0.113.9' } });
    if (res.status === 429) blocked += 1;
  }
  assert.ok(blocked >= 10, `hanya ${blocked} yang diblokir`);
  expect(await login('dosen1'), 200); // pengguna dari IP lain tidak ikut terblokir
});

test('ganti kata sandi dibatasi', async () => {
  let last;
  for (let i = 0; i < 10; i += 1) {
    last = await api('POST', '/api/auth/change-password', { as: '672025001', body: { current_password: 'salah-terus', password: 'katasandibaru1', password_confirmation: 'katasandibaru1' } });
  }
  expect(last, 429);
});

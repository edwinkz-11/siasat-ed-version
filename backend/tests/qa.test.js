/** Hasil audit SQA: email, kata sandi, isi berkas, pengajuan kembar, dan pembayaran ganda. */
const { test, assert, api, setup, expect, db, config } = require('./helper');
const fs = require('fs');
const path = require('path');

setup(['admin', '672025001', '672025004']);

const student = (o = {}) => ({
  nim: '672025801', name: 'Uji Audit', study_program_id: 1, advisor_id: 1, intake_year: 2025,
  academic_status: 'ACTIVE', email: 'audit1@siasat.test', password: 'Rahasia123', ...o,
});
const create = async (o) => {
  const programs = await db('study_programs').first('id');
  const lecturer = await db('lecturers').first('id');
  return api('POST', '/api/admin/students', { as: 'admin', body: student({ study_program_id: programs.id, advisor_id: lecturer.id, ...o }) });
};

test('email yang janggal ditolak, email biasa diterima', async () => {
  for (const email of ['x@y..z', '<x>@y.zz', 'a b@c.de', 'a@b', '.a@b.co', 'a.@b.co', 'a@-b.co']) {
    expect(await create({ nim: '672025802', email }), 422);
  }
  expect(await create({ nim: '672025803', email: 'nama.baru@uksw.ac.id' }), 201);
  expect(await create({ nim: '672025804', email: "o'brien@mail.co" }), 201);
});

test('kata sandi lemah ditolak di pembuatan akun, ganti, dan reset', async () => {
  for (const password of ['        ', '12345678', 'abcdefgh', 'password1', 'qwerty123', 'a1']) {
    expect(await create({ nim: '672025805', email: 'lemah@siasat.test', password }), 422);
  }
  expect(await create({ nim: '672025805', email: 'kuat@siasat.test', password: 'Rahasia123' }), 201);
  const change = (password) => api('POST', '/api/auth/change-password', { as: '672025001', body: { current_password: 'password123', password, password_confirmation: password } });
  assert.strictEqual((await change('abcdefgh')).status, 422);
  assert.strictEqual((await change('        ')).status, 422);
});

test('berkas bukti kosong atau isinya tidak cocok dengan ekstensi ditolak, berkas sah diterima', async () => {
  const fields = {
    activity_type: 'KETERAMPILAN BERSIFAT KEMANUSIAAN', activity_group: 'KEPANITIAAN', position: 'KETUA',
    activity_name: 'Panitia Audit', activity_time: '1 Mei 2026', level: 'Universitas',
  };
  const send = (name, content, extra = {}) => {
    const form = new FormData();
    for (const [k, v] of Object.entries({ ...fields, ...extra })) form.append(k, v);
    form.append('file', new Blob([content]), name);
    return api('POST', '/api/student/activity-submissions', { as: '672025001', form });
  };
  const before = fs.readdirSync(config.uploadDir).length;
  assert.strictEqual((await send('kosong.pdf', '')).status, 422);
  assert.strictEqual((await send('palsu.pdf', '<html><script>alert(1)</script></html>')).status, 422);
  assert.strictEqual((await send('palsu.png', 'bukan gambar')).status, 422);
  assert.strictEqual(fs.readdirSync(config.uploadDir).length, before, 'berkas ditolak tidak boleh tersisa di disk');
  assert.strictEqual((await send('sah.pdf', '%PDF-1.4 isi')).status, 201);
});

test('pengajuan KKM kembar saat klik ganda hanya tersimpan sekali, tanggal mustahil ditolak', async () => {
  const fields = {
    activity_type: 'KETERAMPILAN BERSIFAT KEMANUSIAAN', activity_group: 'KEPANITIAAN', position: 'KETUA',
    activity_name: 'Klik Ganda', activity_time: '2 Mei 2026', level: 'Universitas',
  };
  const send = (extra = {}) => {
    const form = new FormData();
    for (const [k, v] of Object.entries({ ...fields, ...extra })) form.append(k, v);
    form.append('file', new Blob(['%PDF-1.4 x']), 'a.pdf');
    return api('POST', '/api/student/activity-submissions', { as: '672025004', form });
  };
  const results = await Promise.all([1, 2, 3, 4].map(() => send()));
  assert.strictEqual(results.filter((r) => r.status === 201).length, 1, results.map((r) => r.status).join());
  assert.strictEqual((await send({ activity_time: '30 Februari 2026', activity_name: 'Tanggal Palsu' })).status, 422);
  assert.strictEqual((await send({ activity_time: '29 Februari 2028', activity_name: 'Kabisat' })).status, 201);
  assert.strictEqual((await send({ activity_time: 'Semester ganjil 2026', activity_name: 'Teks Bebas' })).status, 201);
});

test('simulasi bayar berkali-kali bersamaan hanya mencatat satu pembayaran', async () => {
  const dina = await db('students').where({ nim: '672025004' }).first();
  const invoice = await db('invoices').where({ student_id: dina.id, status: 'UNPAID' }).first();
  assert.ok(invoice, 'seed harus punya tagihan belum bayar untuk Dina');
  const va = await api('POST', `/api/student/invoices/${invoice.id}/virtual-account`, { as: '672025004', body: {} });
  expect(va, 201);
  const id = va.data.virtual_account.id;
  await Promise.all([1, 2, 3].map(() => api('POST', `/api/student/virtual-accounts/${id}/simulate-payment`, { as: '672025004' })));
  assert.strictEqual((await db('payments').where({ virtual_account_id: id })).length, 1);
  assert.strictEqual((await db('invoices').where({ id: invoice.id }).first()).status, 'PAID');
});

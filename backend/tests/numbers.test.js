/** Regresi pengujian angka: nominal, bobot, nilai, tagihan. */
const path = require('path');
const { execFileSync } = require('child_process');
const { test, assert, api, setup, expect, db } = require('./helper');

setup(['admin', 'dosen1', '672025001']);

const first = (table, where = {}) => db(table).where(where).orderBy('id').first();
const bills = async () => ({
  student_id: (await first('reregistrations', { status: 'COMPLETED' })).student_id,
  academic_period_id: (await first('academic_periods', { is_active: true })).id,
});
const programBody = async (code, extra) => ({
  faculty_id: (await first('faculties')).id, code, name: `Prodi ${code}`, degree_level: 'S1',
  required_credits: 144, registration_fee: 1000000, bpp_fee: 500000, fee_per_credit: 100000, ...extra,
});
const addProgram = async (code, extra) => api('POST', '/api/admin/study-programs', { as: 'admin', body: await programBody(code, extra) });

test('rupiah wajib angka bulat, tanpa titik, desimal, atau bentuk aneh', async () => {
  for (const bad of ['1.000', '1000.5', 1000.555, '1e3', '0x100', true, -1, '1,000']) {
    expect(await addProgram('N1', { fee_per_credit: bad }), 422);
  }
  expect(await addProgram('N1', { fee_per_credit: ' 250000 ' }), 201);
});

test('biaya per SKS dan biaya registrasi dibatasi', async () => {
  expect(await addProgram('N2', { fee_per_credit: 10000001 }), 422);
  expect(await addProgram('N2', { registration_fee: 100000001 }), 422);
  expect(await addProgram('N2', { fee_per_credit: 10000000, registration_fee: 100000000 }), 201);
});

test('bilangan bulat lain menolak true, heksadesimal, dan notasi e', async () => {
  const course_id = (await first('courses')).id;
  const { academic_period_id } = await bills();
  for (const quota of [true, '0x10', '1e1', '2.0', 1.5]) {
    expect(await api('POST', '/api/admin/classes', { as: 'admin', body: { course_id, academic_period_id, class_code: 'N3', quota } }), 422);
  }
});

test('komponen tagihan: tanpa desimal dan paling banyak 50', async () => {
  const base = { ...(await bills()), invoice_type: 'TUITION' };
  await db('invoices').where({ student_id: base.student_id, academic_period_id: base.academic_period_id, invoice_type: 'TUITION' })
    .update({ status: 'CANCELLED' });
  const post = (items) => api('POST', '/api/admin/invoices', { as: 'admin', body: { ...base, items } });
  const many = (n) => Array.from({ length: n }, (_, i) => ({ component_name: `K${i}`, amount: '1000' }));
  expect(await post([{ component_name: 'x', amount: '1.000' }]), 422);
  expect(await post([{ component_name: 'x', amount: 1000.5 }]), 422);
  expect(await post(many(51)), 422);
  const ok = await post(many(50));
  expect(ok, 201);
  assert.strictEqual((await db('invoices').where({ id: ok.data.id }).first()).total_amount, 50000);
});

test('nilai di luar 0 sampai 100 ditolak sebelum dibulatkan', async () => {
  const classId = (await db('meetings').whereNotNull('attendance_opened_at').whereNull('attendance_closed_at').first()).class_id;
  const e = await first('course_enrollments', { class_id: classId, status: 'APPROVED' });
  const put = (v) => api('PUT', `/api/lecturer/classes/${classId}/grades`, { as: 'dosen1', body: { grades: { [e.id]: v } } });
  for (const bad of [-0.001, 100.004, '100.004']) expect(await put(bad), 422);
  expect(await put(100), 200);
  expect(await put(0), 200);
});

test('data administrasi: tempat lahir, nama rekening, bank, dan hubungan divalidasi', async () => {
  const put = (body) => api('PUT', '/api/student/administration', { as: '672025001', body });
  expect(await put({ birth_place: 'Jakarta 11 April 2006' }), 422);
  expect(await put({ bank_account_holder: '1sjjdd' }), 422);
  expect(await put({ holder_relationship: 'pribadi1' }), 422);
  expect(await put({ bank_name: 'Bank Antah Berantah' }), 422);
  expect(await put({ bank_account_number: '1234' }), 422);
  expect(await put({ birth_place: 'Salatiga', bank_account_holder: "Edwin K. Papa", holder_relationship: 'Pribadi', bank_name: 'Bank Jateng', bank_account_number: '1234567890' }), 200);
});

test('tagihan registrasi terdiri dari SPP, BPP, layanan, dan VA mencatat bank pilihan', async () => {
  const student = await first('students', { nim: '672025001' });
  const data = (await api('GET', '/api/student/invoices', { as: '672025001' })).data;
  assert.deepStrictEqual(data.banks, ['BRI', 'BCA', 'BNI', 'Mandiri', 'Bank Jateng']);
  let invoice = data.invoices.find((i) => i.invoice_type === 'REGISTRATION' && i.status === 'UNPAID');
  if (!invoice) {
    const period = await first('academic_periods', { is_active: true });
    await db('reregistrations').where({ student_id: student.id, academic_period_id: period.id }).delete();
    await api('POST', '/api/student/reregistration', { as: '672025001' });
    invoice = (await api('GET', '/api/student/invoices', { as: '672025001' })).data.invoices.find((i) => i.invoice_type === 'REGISTRATION');
  }
  if (invoice) assert.deepStrictEqual(invoice.items.map((i) => i.component_name).slice(0, 3), ['SPP', 'BPP', 'Layanan kemahasiswaan']);
  if (invoice?.status === 'UNPAID') {
    const va = (b) => api('POST', `/api/student/invoices/${invoice.id}/virtual-account`, { as: '672025001', body: { bank: b } });
    expect(await va('Bank Palsu'), 422);
    const bri = await va('BRI');
    const bca = await va('BCA');
    expect(bca, 201);
    assert.strictEqual(bca.data.virtual_account.bank, 'BCA');
    assert.notStrictEqual(bca.data.virtual_account.va_number, bri.data.virtual_account.va_number);
  }
});

test('data contoh: tagihan registrasi Bella lunas sehingga KRS terbuka, aman diulang', async () => {
  const script = path.join(__dirname, '..', 'scripts', 'isi-kelas.js');
  const run = () => execFileSync(process.execPath, [script], { env: process.env, encoding: 'utf8' });
  const student = await first('students', { nim: '672025002' });
  const where = { student_id: student.id, academic_period_id: (await bills()).academic_period_id, invoice_type: 'REGISTRATION' };
  run();
  run();
  const rows = await db('invoices').where(where).whereNot({ status: 'CANCELLED' });
  assert.strictEqual(rows.length, 1);
  assert.strictEqual(rows[0].status, 'PAID');
  const { eligibility } = require('../src/services/enrollment');
  const result = await eligibility(student);
  assert.notStrictEqual(result.reason, 'Tagihan registrasi ulang belum lunas.');
});

const router = require('express').Router();
const bcrypt = require('bcryptjs');
const { db, insert, transaction } = require('../../db');
const { validate } = require('../../utils/validate');
const { fail, toId } = require('../../utils/http');
const { found, like, paginate, code, int } = require('./helpers');

// UC02: akun
const accountRules = {
  username: { required: true, min: 3, max: 50, pattern: /^[A-Za-z0-9._-]+$/, message: 'Username hanya huruf, angka, titik, garis', label: 'Username' },
  email: { required: true, type: 'email', max: 100, label: 'Email' },
};
const password = { required: true, min: 8, max: 72, raw: true, strong: true, label: 'Kata sandi' };
const optionalPassword = { ...password, required: false };

async function createAccount(trx, { username, email, password: plain }, role) {
  return insert(trx, 'accounts', {
    username, email: email.toLowerCase(), role, password_hash: await bcrypt.hash(plain, 10), created_at: new Date(),
  });
}

router.get('/accounts', async (req, res) => {
  const rows = await paginate(req, res, db('accounts')
    .modify((q) => like(q, ['username', 'email'], req.query.q))
    .orderBy(['role', 'username'])
    .select('id', 'username', 'email', 'role', 'is_active', 'last_login_at'));
  res.json(rows.map((r) => ({ ...r, is_active: Boolean(r.is_active) })));
});

router.get('/accounts/:id', async (req, res) => {
  const a = await found('accounts', toId(req.params.id));
  res.json({ id: a.id, username: a.username, email: a.email, role: a.role, is_active: Boolean(a.is_active) });
});

// Akun mahasiswa dan dosen dibuat bersama profilnya agar peran selalu cocok (BR-09)
router.post('/accounts', async (req, res) => {
  const data = validate(req.body, { ...accountRules, password });
  await createAccount(db, data, 'ADMIN');
  res.status(201).json({ message: 'Akun admin dibuat' });
});

router.put('/accounts/:id', async (req, res) => {
  const account = await found('accounts', toId(req.params.id));
  const data = validate(req.body, { ...accountRules, is_active: { type: 'bool' }, password: optionalPassword });
  if (account.id === req.account.id && !data.is_active) fail(409, 'Anda tidak bisa menonaktifkan akun sendiri');
  if (account.role === 'STUDENT' && data.username !== account.username) {
    fail(409, 'Username mahasiswa harus sama dengan NIM. Ubah NIM lewat menu Mahasiswa.');
  }
  const values = { username: data.username, email: data.email.toLowerCase(), is_active: data.is_active };
  if (data.password) values.password_hash = await bcrypt.hash(data.password, 10);
  if ((data.password && account.id !== req.account.id) || !data.is_active) values.token_version = account.token_version + 1;
  await db('accounts').where({ id: account.id }).update(values);
  res.json({ message: 'Akun diperbarui' });
});

// Mahasiswa dan dosen
const studentRules = {
  nim: { required: true, max: 15, pattern: /^\d{5,15}$/, message: 'NIM berupa angka 5 sampai 15 digit', label: 'NIM' },
  name: code(100, 'Nama'),
  study_program_id: int(1, 2147483647, 'Program studi'),
  advisor_id: int(1, 2147483647, 'Dosen wali'),
  intake_year: int(1990, 2100, 'Angkatan'),
  academic_status: { required: true, in: ['ACTIVE', 'ON_LEAVE', 'INACTIVE', 'GRADUATED', 'DROPPED_OUT'], label: 'Status akademik' },
};

router.get('/students', async (req, res) => {
  res.json(await paginate(req, res, db('students as s')
    .join('study_programs as sp', 'sp.id', 's.study_program_id')
    .join('lecturers as l', 'l.id', 's.advisor_id')
    .join('accounts as a', 'a.id', 's.account_id')
    .modify((q) => like(q, ['s.nim', 's.name'], req.query.q))
    .orderBy('s.nim')
    .select('s.*', 'sp.name as study_program', 'l.name as advisor', 'a.email')));
});

router.get('/students/:id', async (req, res) => {
  const student = await found('students', toId(req.params.id));
  const account = await db('accounts').where({ id: student.account_id }).first();
  res.json({ ...student, email: account.email });
});

async function ensureNimFree(nim, exceptId = 0) {
  if (await db('students').where({ nim }).whereNot({ id: exceptId }).first()) fail(409, 'NIM sudah terdaftar', { nim: 'NIM sudah terdaftar' });
}

// Username akun mahasiswa = NIM, sehingga unik
router.post('/students', async (req, res) => {
  const data = validate(req.body, { ...studentRules, email: accountRules.email, password });
  const { email, password: plain, ...profile } = data;
  await ensureNimFree(profile.nim);
  await transaction(async (trx) => {
    const account_id = await createAccount(trx, { username: profile.nim, email, password: plain }, 'STUDENT');
    await insert(trx, 'students', { ...profile, account_id, created_at: new Date() });
  });
  res.status(201).json({ message: 'Mahasiswa ditambahkan. Username login = NIM.' });
});

router.put('/students/:id', async (req, res) => {
  const student = await found('students', toId(req.params.id));
  const { email, ...profile } = validate(req.body, { ...studentRules, email: accountRules.email });
  await ensureNimFree(profile.nim, student.id);
  await transaction(async (trx) => {
    await trx('students').where({ id: student.id }).update(profile);
    await trx('accounts').where({ id: student.account_id }).update({ email: email.toLowerCase(), username: profile.nim });
  });
  res.json({ message: 'Data mahasiswa diperbarui' });
});

const lecturerRules = {
  code: code(10, 'Kode dosen'),
  national_lecturer_number: code(20, 'NIDN'),
  name: code(100, 'Nama'),
};

router.get('/lecturers', async (req, res) => {
  res.json(await paginate(req, res, db('lecturers as l').join('accounts as a', 'a.id', 'l.account_id')
    .modify((q) => like(q, ['l.code', 'l.name'], req.query.q))
    .orderBy('l.code').select('l.*', 'a.username', 'a.email')));
});

router.get('/lecturers/:id', async (req, res) => {
  const lecturer = await found('lecturers', toId(req.params.id));
  const account = await db('accounts').where({ id: lecturer.account_id }).first();
  res.json({ ...lecturer, username: account.username, email: account.email });
});

router.post('/lecturers', async (req, res) => {
  const data = validate(req.body, { ...lecturerRules, ...accountRules, password });
  const { username, email, password: plain, ...profile } = data;
  await transaction(async (trx) => {
    const account_id = await createAccount(trx, { username, email, password: plain }, 'LECTURER');
    await insert(trx, 'lecturers', { ...profile, account_id });
  });
  res.status(201).json({ message: 'Dosen ditambahkan' });
});

router.put('/lecturers/:id', async (req, res) => {
  const lecturer = await found('lecturers', toId(req.params.id));
  const { username, email, ...profile } = validate(req.body, { ...lecturerRules, ...accountRules });
  await transaction(async (trx) => {
    await trx('lecturers').where({ id: lecturer.id }).update(profile);
    await trx('accounts').where({ id: lecturer.account_id }).update({ username, email: email.toLowerCase() });
  });
  res.json({ message: 'Data dosen diperbarui' });
});

module.exports = router;

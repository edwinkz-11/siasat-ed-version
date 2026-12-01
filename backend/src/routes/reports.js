const router = require('express').Router();
const { db } = require('../db');
const config = require('../config');
const { validate } = require('../utils/validate');
const { fail } = require('../utils/http');
const { rupiah, dateId } = require('../utils/format');
const academic = require('../services/academic');
const reports = require('../services/reports');
const { sendPdf } = require('../services/pdf');

const MAX_PDF_ROWS = 3000;
const TYPE = { REGISTRATION: 'Registrasi ulang', TUITION: 'Pelunasan' };
const STATUS = { PAID: 'Lunas', UNPAID: 'Belum lunas' };

// Pasang profil sesuai peran
router.use(async (req, res, next) => {
  if (req.account.role === 'STUDENT') {
    req.student = await db('students').where({ account_id: req.account.id }).first();
    if (!req.student) fail(403, 'Profil mahasiswa tidak ditemukan');
  }
  if (req.account.role === 'LECTURER') {
    req.lecturer = await db('lecturers').where({ account_id: req.account.id }).first();
    if (!req.lecturer) fail(403, 'Profil dosen tidak ditemukan');
  }
  next();
});

const id = (label) => ({ type: 'int', min: 1, label });

/** Mahasiswa hanya miliknya, dosen hanya kelasnya atau bimbingannya, admin bebas. */
async function scheduleScope(req) {
  const q = validate(req.query, {
    period_id: id('Periode'), class_id: id('Kelas'), semester: { type: 'int', min: 1, max: 14, label: 'Semester' }, student_id: id('Mahasiswa'),
  });
  const period = await academic.resolvePeriod(q.period_id);
  const filters = { periodId: period.id, classId: q.class_id, semester: q.semester, studentId: q.student_id };
  if (req.student) {
    if (q.student_id && q.student_id !== req.student.id) fail(403, 'Anda hanya boleh melihat jadwal sendiri');
    filters.studentId = req.student.id;
  }
  if (req.lecturer) {
    if (q.student_id) {
      const advisee = await db('students').where({ id: q.student_id, advisor_id: req.lecturer.id }).first();
      if (!advisee) fail(403, 'Mahasiswa ini bukan bimbingan Anda');
    } else filters.lecturerId = req.lecturer.id;
  }
  const student = filters.studentId ? await academic.studentProfile(filters.studentId) : null;
  if (filters.studentId && !student) fail(404, 'Mahasiswa tidak ditemukan');
  return { period, filters, student };
}

router.get('/schedule', async (req, res) => {
  const { period, filters, student } = await scheduleScope(req);
  // Pilihan filter kelas mengikuti cakupan hak akses
  const all = await reports.scheduleRows({ ...filters, classId: null, semester: null });
  const classes = [...new Map(all.map((r) => [r.class_id, { value: r.class_id, label: `${r.code} ${r.name} (${r.class_code})` }])).values()];
  const periods = await db('academic_periods').orderBy('start_date', 'desc');
  let students = [];
  if (!req.student) {
    students = (await db('students').modify((q) => req.lecturer && q.where({ advisor_id: req.lecturer.id })).orderBy('nim'))
      .map((s) => ({ value: s.id, label: `${s.nim} - ${s.name}` }));
  }
  res.json({
    period_id: period.id,
    period: academic.periodLabel(period),
    student: student && { nim: student.nim, name: student.name },
    rows: await reports.scheduleRows(filters),
    options: {
      periods: periods.map((p) => ({ value: p.id, label: academic.periodLabel(p) })),
      classes,
      semesters: [...new Set(all.map((r) => r.recommended_semester))].sort((a, b) => a - b),
      students,
    },
  });
});

router.get('/schedule/pdf', async (req, res) => {
  const { period, filters, student } = await scheduleScope(req);
  const rows = await reports.scheduleRows(filters);
  const meta = [`Periode: ${academic.periodLabel(period)}`];
  if (student) meta.push(`Mahasiswa: ${student.nim} - ${student.name} (${student.study_program})`);
  else if (req.lecturer) meta.push(`Pengampu: ${req.lecturer.name}`);
  if (filters.semester) meta.push(`Semester paket: ${filters.semester}`);
  if (filters.classId && rows[0]) meta.push(`Kelas: ${rows[0].code} ${rows[0].name} (${rows[0].class_code})`);
  sendPdf(res, {
    filename: `jadwal-${student?.nim || 'kuliah'}-${period.id}.pdf`,
    title: 'JADWAL KULIAH',
    landscape: true,
    meta,
    columns: [{ label: 'Hari', width: 60 }, { label: 'Jam', width: 80 }, { label: 'Kode', width: 55 },
      { label: 'Mata kuliah / kegiatan', width: 220 }, { label: 'Kelas', width: 40, align: 'center' },
      { label: 'SKS', width: 35, align: 'center' }, { label: 'Ruang', width: 70 }, { label: 'Pengampu', width: 170 }],
    rows: rows.map((r) => [r.day_name, `${r.start_time} - ${r.end_time}`, r.code, r.name, r.class_code, r.credits, r.room, r.lecturer]),
    summary: [`Jumlah jadwal: ${rows.length}`],
    emptyText: 'Tidak ada jadwal untuk filter ini.',
  });
});

/** Mahasiswa dikunci ke NIM miliknya. Admin bebas. Peran lain ditolak. */
async function paymentScope(req) {
  if (!['STUDENT', 'ADMIN'].includes(req.account.role)) fail(403, 'Anda tidak memiliki akses ke rekap pembayaran');
  const q = validate(req.query, {
    nim: { max: 15, pattern: /^\d{5,15}$/, message: 'NIM berupa angka 5 sampai 15 digit', label: 'NIM' },
    period_id: id('Semester'),
    month: { pattern: /^\d{4}-(0[1-9]|1[0-2])$/, message: 'Bulan berformat YYYY-MM', label: 'Bulan' },
    from: { type: 'date', label: 'Tanggal awal' },
    to: { type: 'date', label: 'Tanggal akhir' },
    status: { in: ['PAID', 'UNPAID'], label: 'Status' },
  });
  let student = null;
  if (req.student) {
    if (q.nim && q.nim !== req.student.nim) fail(403, 'Anda hanya boleh melihat rekap milik sendiri');
    student = req.student;
  } else if (q.nim) {
    student = await db('students').where({ nim: q.nim }).first();
    if (!student) fail(404, 'NIM tidak ditemukan');
  }
  const period = q.period_id ? await academic.resolvePeriod(q.period_id) : null;
  const filters = { studentId: student?.id, periodId: period?.id, month: q.month, from: q.from, to: q.to, status: q.status };

  const description = [];
  if (period) description.push(`Semester ${academic.periodLabel(period)}`);
  if (q.month) description.push(`Bulan ${dateId(`${q.month}-01`).replace(/^1 /, '')}`);
  else if (q.from || q.to) description.push(`Tanggal ${q.from ? dateId(q.from) : 'awal'} sampai ${q.to ? dateId(q.to) : 'sekarang'}`);
  const periodText = description.join(', ') || 'Semua periode';
  return { filters, student, periodText, statusText: q.status ? STATUS[q.status] : 'Semua status' };
}

router.get('/payments', async (req, res) => {
  const { filters, student, periodText, statusText } = await paymentScope(req);
  const recap = await reports.paymentRecap(filters);
  const periods = await db('academic_periods').orderBy('start_date', 'desc');
  res.json({
    ...recap,
    student: student && { nim: student.nim, name: student.name },
    period_text: periodText,
    status_text: statusText,
    periods: periods.map((p) => ({ value: p.id, label: academic.periodLabel(p) })),
  });
});

router.get('/payments/pdf', async (req, res) => {
  const { filters, student, periodText, statusText } = await paymentScope(req);
  const { rows, totals } = await reports.paymentRecap(filters);
  // Pembuatan PDF memblokir proses Node, jadi ukurannya dibatasi
  if (rows.length > MAX_PDF_ROWS) fail(422, `Data ${rows.length} baris terlalu banyak untuk satu PDF. Persempit filter (maksimal ${MAX_PDF_ROWS}).`);
  const documentNumber = await reports.registerDocument({ accountId: req.account.id, studentId: student?.id, filters });
  const profile = student && (await academic.studentProfile(student.id));
  const columns = [{ label: 'No', width: 26 }, { label: 'Tanggal', width: 80 }, ...(student ? [] : [{ label: 'NIM / Nama', width: 100 }]),
    { label: 'Jenis pembayaran', width: 95 }, { label: 'Nominal', width: 82, align: 'right' },
    { label: 'Metode', width: 105 }, { label: 'Status', width: 58 }];
  sendPdf(res, {
    filename: `rekap-pembayaran-${student?.nim || 'semua'}.pdf`,
    title: 'REKAP PEMBAYARAN MAHASISWA',
    documentNumber,
    meta: [
      ...(profile ? [`NIM: ${profile.nim}`, `Nama: ${profile.name}`, `Program studi: ${profile.study_program}`] : ['Mahasiswa: Semua']),
      `Periode: ${periodText}`, `Status: ${statusText}`,
    ],
    columns,
    rows: rows.map((r, i) => [i + 1, dateId(r.transaction_date), ...(student ? [] : [`${r.nim}\n${r.student_name}`]),
      TYPE[r.invoice_type], rupiah(r.total_amount), r.method, STATUS[r.status]]),
    summary: [`Total tagihan: ${rupiah(totals.billed)}`, `Total pembayaran (lunas): ${rupiah(totals.paid)}`, `Belum dibayar: ${rupiah(totals.unpaid)}`],
    signatures: [{ role: student ? 'Mahasiswa' : 'Disiapkan oleh', name: profile?.name }, { role: 'Bagian Keuangan' }],
    emptyText: 'Tidak ada transaksi untuk filter ini.',
  });
});

module.exports = router;

const router = require('express').Router();
const crypto = require('crypto');
const { db, insert, transaction } = require('../db');
const config = require('../config');
const { validate } = require('../utils/validate');
const { fail, toId } = require('../utils/http');
const { encrypt, decrypt, mask, sha256Keyed } = require('../utils/crypto');
const { isWithin, localDate } = require('../utils/time');
const { rupiah } = require('../utils/format');
const academic = require('../services/academic');
const { tree, levelCode } = require('../services/kkmOptions');
const billing = require('../services/billing');
const enrollment = require('../services/enrollment');
const { sendClassFile } = require('../services/files');
const { sendPdf } = require('../services/pdf');

const identity = (p) => [`NIM: ${p.nim}`, `Nama: ${p.name}`, `Program Studi: ${p.study_program} (${p.faculty})`];

router.get('/periods', async (req, res) => {
  const periods = await db('academic_periods').orderBy('start_date', 'desc');
  res.json(periods.map((p) => ({ id: p.id, label: academic.periodLabel(p), is_active: Boolean(p.is_active) })));
});

// Identitas di bagian atas setiap halaman mahasiswa
router.get('/context', async (req, res) => {
  const profile = await academic.studentProfile(req.student.id);
  const period = await academic.activePeriod();
  const registration = period && (await db('reregistrations')
    .where({ student_id: req.student.id, academic_period_id: period.id }).first());
  res.json({
    ...profile,
    period: period ? academic.periodLabel(period) : null,
    semester_number: registration?.semester_number ?? null,
    max_credits: registration?.max_credits ?? null,
  });
});

// FR-53 dan FR-57
router.get('/home', async (req, res) => {
  const profile = await academic.studentProfile(req.student.id);
  const summary = await academic.transcript(req.student.id);
  const row = (await db('student_administrations').where({ student_id: req.student.id }).first()) || {};
  res.json({
    earned_credits: summary.earned_credits,
    required_credits: profile.required_credits,
    gpa: summary.gpa,
    advisor: profile.advisor,
    administration: {
      bank_options: config.banks, holder_relation_options: HOLDER_RELATIONS,
      birth_place: row.birth_place || null,
      birth_date: row.birth_date || null,
      family_card_number_masked: mask(decrypt(row.family_card_number)),
      national_id_number_masked: mask(decrypt(row.national_id_number)),
      phone_number: row.phone_number || null,
      contact_email: row.contact_email || null,
      bank_account_number_masked: mask(decrypt(row.bank_account_number)),
      bank_name: row.bank_name || null,
      bank_account_holder: row.bank_account_holder || null,
      holder_relationship: row.holder_relationship || null,
    },
  });
});

// Huruf (termasuk beraksen), spasi, titik, koma, apostrof, dan tanda hubung
const NAME_ONLY = /^[\p{L}][\p{L} .,'-]*$/u;
const HOLDER_RELATIONS = ['Pribadi', 'Orang tua', 'Wali', 'Saudara', 'Lainnya'];

// UC15: kolom sensitif dikosongkan berarti tidak diubah
router.put('/administration', async (req, res) => {
  const digits16 = { pattern: /^\d{16}$/, message: 'NIK dan No KK harus 16 digit angka' };
  const data = validate(req.body, {
    birth_place: { max: 50, pattern: NAME_ONLY, message: 'Tempat lahir hanya berisi huruf (nama kota), tanpa angka atau tanggal', label: 'Tempat lahir' },
    birth_date: { type: 'date', label: 'Tanggal lahir' },
    family_card_number: { ...digits16, label: 'Nomor Kartu Keluarga' },
    national_id_number: { ...digits16, label: 'NIK' },
    phone_number: { max: 20, pattern: /^\+?\d{8,19}$/, message: 'Nomor handphone tidak valid', label: 'Nomor handphone' },
    contact_email: { type: 'email', max: 100, label: 'Email' },
    bank_account_number: { pattern: /^\d{8,20}$/, message: 'Nomor rekening harus angka (8 sampai 20 digit)', label: 'Nomor rekening' },
    bank_name: { in: config.banks, label: 'Bank' },
    bank_account_holder: { max: 100, pattern: NAME_ONLY, message: 'Atas nama rekening hanya berisi huruf', label: 'Atas nama rekening' },
    holder_relationship: { in: HOLDER_RELATIONS, label: 'Hubungan pemilik rekening' },
  }, { partial: true }); // kolom yang tidak dikirim tidak boleh terhapus
  if (data.birth_date && data.birth_date >= localDate()) fail(422, 'Tanggal lahir harus sebelum hari ini');
  const { family_card_number, national_id_number, bank_account_number, ...plain } = data;
  const values = { ...plain, updated_at: new Date() };
  if (family_card_number) values.family_card_number = encrypt(family_card_number);
  if (bank_account_number) values.bank_account_number = encrypt(bank_account_number);
  if (national_id_number) {
    values.national_id_number = encrypt(national_id_number);
    values.national_id_hash = sha256Keyed(national_id_number);
    const used = await db('student_administrations')
      .where({ national_id_hash: values.national_id_hash })
      .whereNot({ student_id: req.student.id })
      .first();
    if (used) fail(409, 'NIK sudah dipakai mahasiswa lain');
  }
  const existing = await db('student_administrations').where({ student_id: req.student.id }).first();
  if (existing) await db('student_administrations').where({ id: existing.id }).update(values);
  else await db('student_administrations').insert({ ...values, student_id: req.student.id });
  res.json({ message: 'Data administrasi tersimpan' });
});

// UC07
router.get('/reregistration', async (req, res) => {
  const period = await academic.activePeriod();
  if (!period) return res.json({ period: null });
  const record = await db('reregistrations').where({ student_id: req.student.id, academic_period_id: period.id }).first();
  const { total } = await db('reregistrations')
    .where({ student_id: req.student.id, status: 'COMPLETED' })
    .whereNot({ academic_period_id: period.id })
    .count({ total: '*' })
    .first();
  let reason = null;
  if (record?.status === 'COMPLETED') reason = 'Registrasi ulang periode ini sudah selesai.';
  else if (req.student.academic_status !== 'ACTIVE') reason = 'Status akademik Anda tidak aktif. Hubungi Administrasi Akademik.';
  else if (!isWithin(period.reregistration_open_at, period.reregistration_close_at)) {
    reason = 'Di luar jadwal registrasi ulang. Hubungi Administrasi Akademik.';
  }
  return res.json({
    period: { ...period, label: academic.periodLabel(period) },
    semester_number: record?.semester_number ?? Number(total) + 1,
    max_credits: record?.max_credits ?? (await academic.maxCredits(req.student.id, period)),
    status: record?.status ?? 'NOT_COMPLETED',
    registered_at: record?.registered_at ?? null,
    can_register: !reason,
    reason,
  });
});

router.post('/reregistration', async (req, res) => {
  await transaction(async (trx) => {
    const student = await trx('students').where({ id: req.student.id }).forUpdate().first();
    const period = await academic.activePeriod(trx);
    if (!period) fail(409, 'Belum ada periode aktif');
    if (student.academic_status !== 'ACTIVE') fail(409, 'Status akademik Anda tidak aktif. Hubungi Administrasi Akademik.');
    if (!isWithin(period.reregistration_open_at, period.reregistration_close_at)) {
      fail(409, 'Di luar jadwal registrasi ulang. Hubungi Administrasi Akademik.');
    }
    const record = await trx('reregistrations').where({ student_id: student.id, academic_period_id: period.id }).first();
    if (record?.status === 'COMPLETED') fail(409, 'Anda sudah registrasi ulang pada periode ini'); // BR-01
    const { total } = await trx('reregistrations')
      .where({ student_id: student.id, status: 'COMPLETED' }).count({ total: '*' }).first();
    const values = {
      status: 'COMPLETED', semester_number: Number(total) + 1,
      max_credits: await academic.maxCredits(student.id, period, trx), registered_at: new Date(),
    };
    if (record) await trx('reregistrations').where({ id: record.id }).update(values);
    else await insert(trx, 'reregistrations', { ...values, student_id: student.id, academic_period_id: period.id });

    const existing = await trx('invoices')
      .where({ student_id: student.id, academic_period_id: period.id, invoice_type: 'REGISTRATION' })
      .whereNot('status', 'CANCELLED').first();
    if (!existing) {
      const program = await trx('study_programs').where({ id: student.study_program_id }).first();
      await billing.createInvoice(trx, {
        studentId: student.id, periodId: period.id, type: 'REGISTRATION',
        items: [
          { component_name: 'SPP', amount: program.registration_fee },
          { component_name: 'BPP', amount: program.bpp_fee },
          { component_name: 'Layanan kemahasiswaan', amount: config.studentServiceFee },
        ],
      });
    }
  });
  res.status(201).json({ message: 'Registrasi ulang selesai. Tagihan sudah terbentuk.' });
});

// UC06
router.get('/invoices', async (req, res) => {
  await billing.expireVirtualAccounts();
  const invoices = await billing.invoiceDetails(billing.invoiceQuery().where('i.student_id', req.student.id));
  res.json({ invoices, banks: config.banks, simulator: config.bankSimulator });
});

router.post('/invoices/:id/virtual-account', async (req, res) => {
  const { bank } = validate(req.body, { bank: { in: config.banks, label: 'Bank' } });
  const va = await billing.requestVirtualAccount(req.student.id, toId(req.params.id), bank);
  res.status(201).json({ message: `Nomor VA ${va.va_number} siap dibayar`, virtual_account: va });
});

router.post('/virtual-accounts/:id/simulate-payment', async (req, res) => {
  if (!config.bankSimulator) fail(404, 'Simulator bank tidak diaktifkan');
  const va = await db('virtual_accounts as v')
    .join('invoices as i', 'i.id', 'v.invoice_id')
    .where({ 'v.id': toId(req.params.id), 'i.student_id': req.student.id })
    .first('v.*');
  if (!va) fail(404, 'VA tidak ditemukan');
  await billing.recordPayment({
    va_number: va.va_number, amount: va.amount, channel: 'SIMULATOR',
    bank_reference: `SIM-${crypto.randomUUID().slice(0, 18)}`,
  });
  res.json({ message: 'Simulasi pembayaran berhasil' });
});

router.get('/invoices/:id/pdf', async (req, res) => {
  const [invoice] = await billing.invoiceDetails(
    billing.invoiceQuery().where({ 'i.id': toId(req.params.id), 'i.student_id': req.student.id }),
  );
  if (!invoice) fail(404, 'Tagihan tidak ditemukan');
  sendPdf(res, {
    filename: `${invoice.invoice_number}.pdf`,
    title: `Rincian Tagihan ${invoice.invoice_number}`,
    meta: [...identity(await academic.studentProfile(req.student.id)), `Periode: ${academic.periodLabel(invoice)}`,
      `Status: ${{ UNPAID: 'Belum lunas', PAID: 'Lunas', CANCELLED: 'Batal' }[invoice.status]}`],
    columns: [{ label: 'No', width: 35 }, { label: 'Komponen', width: 320 }, { label: 'Jumlah', width: 160, align: 'right' }],
    rows: invoice.items.map((item, i) => [i + 1, item.component_name, rupiah(item.amount)]),
    summary: [`Total tagihan: ${rupiah(invoice.total_amount)}`, `Terbayar: ${rupiah(invoice.paid_amount)}`,
      `Harus dibayar: ${rupiah(invoice.outstanding_amount)}`],
  });
});

// UC08
router.get('/course-registration', async (req, res) => {
  const check = await enrollment.eligibility(req.student);
  let classes = [];
  let taken = [];
  if (check.period) {
    taken = await enrollment.activeEnrollments(req.student.id, check.period.id);
    classes = await db('classes as k')
      .join('courses as c', 'c.id', 'k.course_id')
      .where({ 'k.academic_period_id': check.period.id, 'c.study_program_id': req.student.study_program_id })
      .orderBy(['c.code', 'k.class_code'])
      .select('k.id as class_id', 'k.class_code', 'k.quota', 'c.id as course_id', 'c.code', 'c.name', 'c.credits', 'c.recommended_semester');
    const counts = await db('course_enrollments')
      .whereIn('class_id', classes.map((c) => c.class_id))
      .whereIn('status', ['SUBMITTED', 'APPROVED'])
      .groupBy('class_id')
      .select('class_id')
      .count({ total: '*' });
    await academic.decorateClasses(classes);
    for (const c of classes) {
      c.remaining = c.quota - Number(counts.find((x) => x.class_id === c.class_id)?.total || 0);
      c.is_taken = taken.some((t) => t.class_id === c.class_id);
      c.course_taken = taken.some((t) => t.course_id === c.course_id);
    }
  }
  res.json({
    allowed: check.allowed,
    reason: check.reason,
    period: academic.periodLabel(check.period),
    taken_credits: taken.reduce((s, t) => s + t.credits, 0),
    max_credits: check.registration?.max_credits ?? 0,
    classes,
  });
});

router.post('/enrollments', async (req, res) => {
  const { class_id } = validate(req.body, { class_id: { required: true, type: 'int', min: 1, label: 'Kelas' } });
  await enrollment.enroll(req.student.id, class_id);
  res.status(201).json({ message: 'Mata kuliah diajukan, menunggu persetujuan dosen wali' });
});

router.delete('/enrollments/:id', async (req, res) => {
  await enrollment.cancel(req.student.id, toId(req.params.id));
  res.json({ message: 'Mata kuliah dibatalkan' });
});

// Kartu Studi
async function studyCard(studentId, periodId) {
  const period = await academic.resolvePeriod(periodId);
  const rows = await db('course_enrollments as e')
    .join('classes as k', 'k.id', 'e.class_id')
    .join('courses as c', 'c.id', 'k.course_id')
    .where({ 'e.student_id': studentId, 'k.academic_period_id': period.id })
    .whereNot('e.status', 'CANCELLED')
    .orderBy('c.code')
    .select('e.id', 'e.status', 'e.take_type', 'e.note', 'k.id as class_id', 'k.class_code', 'c.code', 'c.name', 'c.credits');
  await academic.decorateClasses(rows);
  const total = rows.filter((r) => r.status !== 'REJECTED').reduce((s, r) => s + r.credits, 0);
  return {
    period_id: period.id,
    period: academic.periodLabel(period),
    can_cancel: Boolean(period.is_active) && isWithin(period.course_registration_open_at, period.course_registration_close_at),
    rows,
    total_credits: total,
  };
}
router.get('/study-card', async (req, res) => res.json(await studyCard(req.student.id, req.query.period_id)));

// FR-39: Kartu Studi Tetap hanya berisi mata kuliah yang sudah disetujui
router.get('/study-card/pdf', async (req, res) => {
  const card = await studyCard(req.student.id, req.query.period_id);
  const approved = card.rows.filter((r) => r.status === 'APPROVED');
  if (!approved.length) fail(409, 'Belum ada mata kuliah yang disetujui');
  const profile = await academic.studentProfile(req.student.id);
  sendPdf(res, {
    filename: `kartu-studi-tetap-${profile.nim}.pdf`,
    title: 'Kartu Studi Tetap',
    meta: [...identity(profile), `Periode: ${card.period}`, `Dosen wali: ${profile.advisor}`],
    columns: [{ label: 'Kode', width: 55 }, { label: 'Mata Kuliah', width: 175 }, { label: 'Kls', width: 30 },
      { label: 'SKS', width: 35, align: 'center' }, { label: 'Dosen, ruang, waktu', width: 220 }],
    rows: approved.map((r) => [r.code, r.name, r.class_code, r.credits,
      `${r.lecturers.map((l) => l.name).join(', ')}\n${r.schedules.map((s) => `${s.day_name} ${s.start_time}-${s.end_time} ${s.room}`).join('\n')}`]),
    summary: [`Total SKS: ${approved.reduce((s, r) => s + r.credits, 0)}`],
  });
});

// KHS (FR-50)
async function studyResults(studentId, periodId) {
  const all = await academic.gradedRows(studentId);
  const taken = [...new Set(all.map((r) => r.period_id))];
  // Hasil Studi = semester lalu, yaitu periode tepat sebelum periode aktif. Saat admin mengaktifkan
  // semester baru, "semester lalu" bergeser dan halaman otomatis kosong sampai nilainya masuk.
  const active = await academic.activePeriod();
  const previous = active ? await db('academic_periods').where('start_date', '<', active.start_date).orderBy('start_date', 'desc').first() : null;
  const periods = (await db('academic_periods').whereIn('id', previous ? [...taken, previous.id] : taken).orderBy('start_date', 'desc'))
    .map((p) => ({ id: p.id, label: academic.periodLabel(p) }));
  const selected = Number(periodId) || previous?.id || periods[0]?.id || null;
  const rows = all.filter((r) => r.period_id === selected)
    .map((r) => ({ ...r, quality_points: r.credits * r.grade_point }));
  return {
    periods,
    period_id: selected,
    period: periods.find((p) => p.id === selected)?.label || '-',
    rows,
    ...academic.gradePointAverage(rows),
  };
}
router.get('/study-results', async (req, res) => res.json(await studyResults(req.student.id, req.query.period_id)));

const gradeColumns = [{ label: 'Kode', width: 60 }, { label: 'Mata Kuliah', width: 255 }, { label: 'B/U', width: 40 },
  { label: 'SKS', width: 45, align: 'center' }, { label: 'Nilai', width: 45, align: 'center' }, { label: 'AK', width: 70, align: 'right' }];
const gradeRow = (r) => [r.code, r.name, r.take_type === 'REPEAT' ? 'U' : 'B', r.credits, r.letter, (r.credits * r.grade_point).toFixed(2)];

router.get('/study-results/pdf', async (req, res) => {
  const result = await studyResults(req.student.id, req.query.period_id);
  const profile = await academic.studentProfile(req.student.id);
  sendPdf(res, {
    filename: `khs-${profile.nim}.pdf`, title: 'Kartu Hasil Studi',
    meta: [...identity(profile), `Periode: ${result.period}`],
    columns: gradeColumns, rows: result.rows.map(gradeRow),
    summary: [`Total SKS: ${result.credits}`, `IPS: ${result.gpa.toFixed(2)}`],
  });
});

router.get('/transcript', async (req, res) => res.json(await academic.transcript(req.student.id)));

router.get('/transcript/pdf', async (req, res) => {
  const data = await academic.transcript(req.student.id);
  const profile = await academic.studentProfile(req.student.id);
  sendPdf(res, {
    filename: `transkrip-${profile.nim}.pdf`, title: 'Transkrip Nilai', meta: identity(profile),
    columns: gradeColumns, rows: data.rows.map(gradeRow),
    summary: [`Total SKS: ${data.credits}`, `IPK: ${data.gpa.toFixed(2)}`],
  });
});

// Jadwal Kuliah (FR-21, FR-44)
router.get('/schedule', async (req, res) => {
  const period = await academic.resolvePeriod(req.query.period_id);
  const rows = await db('course_enrollments as e')
    .join('classes as k', 'k.id', 'e.class_id')
    .join('courses as c', 'c.id', 'k.course_id')
    .where({ 'e.student_id': req.student.id, 'k.academic_period_id': period.id })
    .whereIn('e.status', ['SUBMITTED', 'APPROVED'])
    .orderBy('c.code')
    .select('e.id as enrollment_id', 'e.status', 'k.id as class_id', 'k.class_code', 'c.code', 'c.name');
  await academic.decorateClasses(rows);
  const allMeetings = await db('meetings').whereIn('class_id', rows.map((r) => r.class_id));
  const attendance = await db('attendances').whereIn('enrollment_id', rows.map((r) => r.enrollment_id));
  for (const row of rows) {
    const meetings = allMeetings.filter((m) => m.class_id === row.class_id);
    const own = attendance.filter((a) => a.enrollment_id === row.enrollment_id);
    const open = meetings.find((m) => m.attendance_opened_at && !m.attendance_closed_at);
    row.held_meetings = meetings.filter((m) => m.attendance_opened_at).length;
    row.present_count = own.filter((a) => a.status === 'PRESENT').length;
    row.rps_file_id = null;
    const recorded = open && own.some((a) => a.meeting_id === open.id);
    row.open_meeting_id = row.status === 'APPROVED' && open && !recorded ? open.id : null;
  }
  // Berkas RPS terbaru tiap kelas, hanya untuk KRS yang disetujui
  const rps = await db('class_files').whereIn('class_id', rows.map((r) => r.class_id)).where({ is_rps: true }).orderBy('id');
  for (const row of rows) {
    if (row.status !== 'APPROVED') continue;
    row.rps_file_id = rps.filter((f) => f.class_id === row.class_id).pop()?.id ?? null;
  }
  res.json({ period_id: period.id, period: academic.periodLabel(period), rows });
});

/** Daftar peserta semua kelas paralel. Hanya NIM dan nama, hanya untuk pengambil mata kuliah tersebut. */
router.get('/classes/:id/participants', async (req, res) => {
  const klass = await db('classes as k').join('courses as c', 'c.id', 'k.course_id')
    .where('k.id', toId(req.params.id)).first('k.course_id', 'k.academic_period_id', 'c.code', 'c.name');
  if (!klass) fail(404, 'Kelas tidak ditemukan');
  const parallel = await db('classes').where({ course_id: klass.course_id, academic_period_id: klass.academic_period_id })
    .orderBy('class_code').select('id', 'class_code');
  const ids = parallel.map((k) => k.id);
  const taken = await db('course_enrollments').where({ student_id: req.student.id })
    .whereIn('class_id', ids).whereIn('status', ['SUBMITTED', 'APPROVED']).first();
  if (!taken) fail(403, 'Anda tidak mengambil mata kuliah ini');
  const members = await db('course_enrollments as e').join('students as s', 's.id', 'e.student_id')
    .whereIn('e.class_id', ids).where('e.status', 'APPROVED').orderBy('s.nim').select('e.class_id', 's.nim', 's.name');
  res.json({
    course: { code: klass.code, name: klass.name },
    own_nim: (await academic.studentProfile(req.student.id)).nim,
    classes: parallel.map((k) => ({
      class_code: k.class_code,
      participants: members.filter((m) => m.class_id === k.id).map(({ nim, name }) => ({ nim, name })),
    })),
  });
});

/** Mahasiswa hanya boleh membuka kelas yang KRS-nya disetujui (NFR-03). */
async function approvedEnrollment(studentId, classId) {
  const row = await db('course_enrollments').where({ student_id: studentId, class_id: classId, status: 'APPROVED' }).first();
  if (!row) fail(403, 'Anda bukan peserta kelas ini');
  return row;
}

router.get('/classes/:id', async (req, res) => {
  const classId = toId(req.params.id);
  const own = await approvedEnrollment(req.student.id, classId);
  const klass = await db('classes as k').join('courses as c', 'c.id', 'k.course_id')
    .where('k.id', classId).first('k.id as class_id', 'k.class_code', 'k.academic_period_id', 'c.code', 'c.name');
  await academic.decorateClasses([klass]);
  klass.period = academic.periodLabel(await db('academic_periods').where({ id: klass.academic_period_id }).first());
  const meetings = await db('meetings as m')
    .leftJoin('attendances as a', function joinOwn() {
      this.on('a.meeting_id', 'm.id').andOn('a.enrollment_id', db.raw('?', [own.id]));
    })
    .where('m.class_id', classId)
    .orderBy('m.meeting_number')
    .select('m.*', 'a.status', 'a.attended_at');
  const feedbacks = await db('meeting_feedbacks').where({ enrollment_id: own.id });
  for (const m of meetings) {
    m.feedback = feedbacks.find((f) => f.meeting_id === m.id)?.content ?? null;
    m.is_open = Boolean(m.attendance_opened_at && !m.attendance_closed_at);
    if (!m.status && m.attendance_closed_at) m.status = 'ABSENT';
  }
  const files = await db('class_files').where({ class_id: classId }).orderBy('id', 'desc')
    .select('id', 'file_name', 'uploaded_at', 'is_rps');
  res.json({ class: klass, meetings, files });
});

// UC11 (FR-42), BR-03, BR-07
router.post('/meetings/:id/attend', async (req, res) => {
  const meetingId = toId(req.params.id);
  await transaction(async (trx) => {
    const meeting = await trx('meetings').where({ id: meetingId }).forUpdate().first();
    if (!meeting) fail(404, 'Pertemuan tidak ditemukan');
    const own = await trx('course_enrollments')
      .where({ student_id: req.student.id, class_id: meeting.class_id, status: 'APPROVED' }).first();
    if (!own) fail(403, 'KRS Anda untuk kelas ini belum disetujui');
    if (!meeting.attendance_opened_at || meeting.attendance_closed_at) fail(409, 'Presensi sudah ditutup atau belum dibuka');
    if (await trx('attendances').where({ meeting_id: meeting.id, enrollment_id: own.id }).first()) {
      fail(409, 'Anda sudah mengisi presensi pertemuan ini');
    }
    await trx('attendances').insert({ meeting_id: meeting.id, enrollment_id: own.id, status: 'PRESENT', attended_at: new Date() });
  });
  res.status(201).json({ message: 'Presensi tercatat HADIR' });
});

// Kritik & saran per pertemuan. Isi kosong berarti dihapus.
router.put('/meetings/:id/feedback', async (req, res) => {
  const { content } = validate(req.body, { content: { max: 500, label: 'Kritik dan saran' } });
  const meeting = await db('meetings').where({ id: toId(req.params.id) }).first();
  if (!meeting) fail(404, 'Pertemuan tidak ditemukan');
  const own = await approvedEnrollment(req.student.id, meeting.class_id);
  const where = { meeting_id: meeting.id, enrollment_id: own.id };
  await transaction(async (trx) => {
    await trx('meetings').where({ id: meeting.id }).forUpdate().first(); // cegah dua kiriman bersamaan
    if (!content) await trx('meeting_feedbacks').where(where).delete();
    else if (await trx('meeting_feedbacks').where(where).first()) {
      await trx('meeting_feedbacks').where(where).update({ content, updated_at: new Date() });
    } else await trx('meeting_feedbacks').insert({ ...where, content, updated_at: new Date() });
  });
  res.json({ message: content ? 'Kritik dan saran disimpan' : 'Kritik dan saran dihapus' });
});

router.get('/files/:id/download', async (req, res) => {
  const record = await db('class_files').where({ id: toId(req.params.id) }).first();
  if (!record) fail(404, 'Berkas tidak ditemukan');
  await approvedEnrollment(req.student.id, record.class_id);
  sendClassFile(res, record);
});

router.get('/activities', async (req, res) => {
  const rows = await db('student_activities as a')
    .join('activity_categories as c', 'c.id', 'a.category_id')
    .where('a.student_id', req.student.id)
    .orderBy('a.activity_date', 'desc')
    .select('a.*', 'c.name as category');
  res.json({ rows, rumpun: Object.keys(tree), level_codes: levelCode, total_points: rows.reduce((s, r) => s + r.points, 0) });
});

module.exports = router;

// Pengajuan Poin KKM
router.use('/activity-submissions', require('./kkm'));

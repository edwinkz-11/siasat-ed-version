const router = require('express').Router();
const config = require('../../config');
const { validate } = require('../../utils/validate');
const academic = require('../../services/academic');
const billing = require('../../services/billing');
const enrollment = require('../../services/enrollment');
const { db, insert, transaction } = require('../../db');
const { fail, toId } = require('../../utils/http');
const { isWithin } = require('../../utils/time');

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

module.exports = router;

const { db, insert, transaction } = require('../db');
const { fail } = require('../utils/http');
const { isWithin } = require('../utils/time');
const { activePeriod, decorateClasses, overlaps, gradedRows } = require('./academic');
const billing = require('./billing');

/** Syarat mengisi KRS (UC08). Mengembalikan alasan penolakan bila belum memenuhi. */
async function eligibility(student, conn = db) {
  const period = await activePeriod(conn);
  if (!period) return { allowed: false, reason: 'Belum ada periode akademik aktif.' };
  const registration = await conn('reregistrations')
    .where({ student_id: student.id, academic_period_id: period.id, status: 'COMPLETED' })
    .first();
  const base = { period, registration };
  const deny = (reason) => ({ ...base, allowed: false, reason });
  if (student.academic_status !== 'ACTIVE') return deny('Status akademik Anda tidak aktif.');
  if (!registration) return deny('Registrasi ulang belum dilakukan.');
  const paid = await conn('invoices')
    .where({ student_id: student.id, academic_period_id: period.id, invoice_type: 'REGISTRATION', status: 'PAID' })
    .first();
  if (!paid) return deny('Tagihan registrasi ulang belum lunas.');
  if (!isWithin(period.course_registration_open_at, period.course_registration_close_at)) {
    return deny('Waktu pengisian KRS berada di luar jadwal.');
  }
  return { ...base, allowed: true, reason: null };
}

/** Kelas yang sedang diambil mahasiswa pada satu periode. */
function activeEnrollments(studentId, periodId, conn = db) {
  return conn('course_enrollments as e')
    .join('classes as k', 'k.id', 'e.class_id')
    .join('courses as c', 'c.id', 'k.course_id')
    .where({ 'e.student_id': studentId, 'k.academic_period_id': periodId })
    .whereIn('e.status', ['SUBMITTED', 'APPROVED'])
    .select('e.id', 'e.class_id', 'c.id as course_id', 'c.code', 'c.name', 'c.credits', 'k.class_code');
}

/** FR-35, FR-36, BR-02, BR-08, BR-10, NFR-05. */
async function enroll(studentId, classId) {
  return transaction(async (trx) => {
    // Kunci baris mahasiswa dan kelas: kuota dan SKS aman dari klik bersamaan
    const student = await trx('students').where({ id: studentId }).forUpdate().first();
    const klass = await trx('classes').where({ id: classId }).forUpdate().first();
    const check = await eligibility(student, trx);
    if (!check.allowed) fail(409, check.reason);
    if (!klass || klass.academic_period_id !== check.period.id) fail(404, 'Kelas tidak dibuka pada periode aktif');
    const course = await trx('courses').where({ id: klass.course_id }).first();
    if (course.study_program_id !== student.study_program_id) fail(403, 'Kelas ini bukan milik program studi Anda');

    const taken = await decorateClasses(await activeEnrollments(student.id, check.period.id, trx), 'class_id', trx);
    if (taken.some((t) => t.course_id === course.id)) fail(409, 'Mata kuliah ini sudah Anda ambil');

    const { total } = await trx('course_enrollments')
      .where({ class_id: klass.id })
      .whereIn('status', ['SUBMITTED', 'APPROVED'])
      .count({ total: '*' })
      .first();
    if (Number(total) >= klass.quota) fail(409, 'Kelas sudah penuh');

    const credits = taken.reduce((s, t) => s + t.credits, 0) + course.credits;
    if (credits > check.registration.max_credits) {
      fail(409, `Melebihi beban SKS maksimum (${check.registration.max_credits} sks)`);
    }

    const [target] = await decorateClasses([{ class_id: klass.id }], 'class_id', trx);
    const clash = taken.find((t) => t.schedules.some((a) => target.schedules.some((b) => overlaps(a, b))));
    if (clash) fail(409, `Jadwal bentrok dengan ${clash.code} ${clash.name}`);

    const previous = await gradedRows(student.id, trx)
      .where('c.id', course.id)
      .where('p.start_date', '<', check.period.start_date);
    const data = {
      status: 'SUBMITTED', take_type: previous.length ? 'REPEAT' : 'NEW', enrolled_at: new Date(),
      approved_by: null, approved_at: null, note: null,
    };
    const existing = await trx('course_enrollments').where({ student_id: student.id, class_id: klass.id }).first();
    if (existing) await trx('course_enrollments').where({ id: existing.id }).update(data);
    else await insert(trx, 'course_enrollments', { ...data, student_id: student.id, class_id: klass.id });

    await billing.syncTuitionInvoice(trx, student, check.period.id);
  });
}

/** FR-38: batal selama masa KRS. */
async function cancel(studentId, enrollmentId) {
  return transaction(async (trx) => {
    const student = await trx('students').where({ id: studentId }).forUpdate().first();
    const enrollment = await trx('course_enrollments').where({ id: enrollmentId, student_id: studentId }).first();
    if (!enrollment) fail(404, 'Data KRS tidak ditemukan');
    const klass = await trx('classes').where({ id: enrollment.class_id }).first();
    const period = await trx('academic_periods').where({ id: klass.academic_period_id }).first();
    if (!period.is_active || !isWithin(period.course_registration_open_at, period.course_registration_close_at)) {
      fail(409, 'Pembatalan hanya bisa dilakukan selama masa KRS');
    }
    if (!['SUBMITTED', 'APPROVED'].includes(enrollment.status)) fail(409, 'Mata kuliah ini tidak sedang diambil');
    if (await trx('grades').where({ enrollment_id: enrollment.id }).first()) fail(409, 'Mata kuliah sudah memiliki nilai');
    await trx('course_enrollments').where({ id: enrollment.id }).update({ status: 'CANCELLED' });
    await billing.syncTuitionInvoice(trx, student, period.id);
  });
}

module.exports = { eligibility, activeEnrollments, enroll, cancel };

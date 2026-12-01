const router = require('express').Router();
const { db } = require('../../db');
const academic = require('../../services/academic');

/** Ringkasan tambahan untuk dasbor: tagihan periode aktif, status pengajuan KKM, dan aktivitas terbaru. */
async function overview(period, count) {
  const sums = { PAID: 0, UNPAID: 0 };
  const counts = { PAID: 0, UNPAID: 0, CANCELLED: 0 };
  if (period) {
    const rows = await db('invoices').where({ academic_period_id: period.id }).groupBy('status').select('status').count({ total: '*' }).sum({ amount: 'total_amount' });
    for (const r of rows) { counts[r.status] = Number(r.total); if (r.status in sums) sums[r.status] = Number(r.amount || 0); }
  }
  const kkm = { SUBMITTED: 0, APPROVED: 0, REJECTED: 0 };
  for (const r of await db('activity_submissions').groupBy('status').select('status').count({ total: '*' })) kkm[r.status] = Number(r.total);
  const recentPayments = await db('payments as p')
    .join('virtual_accounts as v', 'v.id', 'p.virtual_account_id').join('invoices as i', 'i.id', 'v.invoice_id').join('students as s', 's.id', 'i.student_id')
    .orderBy('p.paid_at', 'desc').limit(5).select('s.nim', 's.name', 'p.amount', 'p.paid_at', 'v.bank');
  const recentSubmissions = await db('activity_submissions as a').join('students as s', 's.id', 'a.student_id')
    .orderBy('a.id', 'desc').limit(5).select('a.id', 's.nim', 's.name', 'a.activity_name', 'a.status', 'a.created_at');
  return {
    invoice_summary: { paid: counts.PAID, unpaid: counts.UNPAID, cancelled: counts.CANCELLED, paid_amount: sums.PAID, unpaid_amount: sums.UNPAID },
    kkm_summary: { pending: kkm.SUBMITTED, approved: kkm.APPROVED, rejected: kkm.REJECTED },
    recent_payments: recentPayments,
    recent_submissions: recentSubmissions,
  };
}

router.get('/dashboard', async (req, res) => {
  const count = async (query) => Number((await query.count({ total: '*' }).first()).total);
  const period = await academic.activePeriod();
  res.json({
    period: academic.periodLabel(period),
    students: await count(db('students')),
    lecturers: await count(db('lecturers')),
    courses: await count(db('courses')),
    classes: period ? await count(db('classes').where({ academic_period_id: period.id })) : 0,
    unpaid_invoices: await count(db('invoices').where({ status: 'UNPAID' })),
    pending_enrollments: await count(db('course_enrollments').where({ status: 'SUBMITTED' })),
    pending_submissions: await count(db('activity_submissions').where({ status: 'SUBMITTED' })),
    ...(await overview(period, count)),
  });
});

/** Pilihan untuk dropdown formulir admin. */
router.get('/options', async (req, res) => {
  const pick = async (query, label) => (await query).map((r) => ({ value: r.id, label: label(r) }));
  res.json({
    faculties: await pick(db('faculties').orderBy('name'), (r) => r.name),
    study_programs: await pick(db('study_programs').orderBy('name'), (r) => `${r.name} (${r.degree_level})`),
    lecturers: await pick(db('lecturers').orderBy('name'), (r) => `${r.code} - ${r.name}`),
    students: await pick(db('students').orderBy('nim'), (r) => `${r.nim} - ${r.name}`),
    courses: await pick(db('courses').orderBy('code'), (r) => `${r.code} - ${r.name}`),
    rooms: await pick(db('rooms').orderBy('code'), (r) => `${r.code} (kapasitas ${r.capacity})`),
    periods: (await db('academic_periods').orderBy('start_date', 'desc'))
      .map((p) => ({ value: p.id, label: academic.periodLabel(p) + (p.is_active ? ' (aktif)' : '') })),
    activity_categories: await pick(db('activity_categories').orderBy('name'), (r) => r.name),
  });
});

module.exports = router;

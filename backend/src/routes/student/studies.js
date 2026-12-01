const router = require('express').Router();
const academic = require('../../services/academic');
const { db } = require('../../db');
const { fail } = require('../../utils/http');
const { isWithin } = require('../../utils/time');
const { sendPdf } = require('../../services/pdf');
const { identity } = require('./helpers');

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

module.exports = router;

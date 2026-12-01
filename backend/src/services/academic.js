const { db } = require('../db');
const { fail, toId } = require('../utils/http');

const DAY_NAMES = ['', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu', 'Minggu'];
const SEMESTER_NAMES = { ODD: 'Ganjil', EVEN: 'Genap', SHORT: 'Pendek' };
const periodLabel = (p) => (p ? `${SEMESTER_NAMES[p.semester_type]} ${p.academic_year}` : '-');

const activePeriod = (conn = db) => conn('academic_periods').where({ is_active: true }).first();

async function resolvePeriod(periodId) {
  const period = periodId
    ? await db('academic_periods').where({ id: toId(periodId) }).first()
    : await activePeriod();
  if (!period) fail(404, 'Periode akademik tidak ditemukan');
  return period;
}

const round2 = (n) => Math.round((n + Number.EPSILON) * 100) / 100;

/** IP = jumlah (SKS x bobot) / jumlah SKS */
function gradePointAverage(rows) {
  const credits = rows.reduce((s, r) => s + r.credits, 0);
  const points = rows.reduce((s, r) => s + r.credits * r.grade_point, 0);
  return { credits, quality_points: round2(points), gpa: credits ? round2(points / credits) : 0 };
}

/** Semua nilai mahasiswa memakai salinan SKS dan bobot saat nilai disahkan. */
function gradedRows(studentId, conn = db) {
  return conn('grades as g')
    .join('course_enrollments as e', 'e.id', 'g.enrollment_id')
    .join('classes as k', 'k.id', 'e.class_id')
    .join('courses as c', 'c.id', 'k.course_id')
    .join('academic_periods as p', 'p.id', 'k.academic_period_id')
    .where({ 'e.student_id': studentId, 'e.status': 'APPROVED' })
    .orderBy(['p.start_date', 'c.code'])
    .select(
      'c.id as course_id', 'c.code', 'c.name', 'e.take_type', 'p.id as period_id', 'p.start_date',
      'p.academic_year', 'p.semester_type', 'g.score', 'g.letter_snapshot as letter',
      'g.grade_point_snapshot as grade_point', 'g.credits_snapshot as credits',
    );
}

/** AS-05: IPK memakai nilai terbaik dari mata kuliah yang diulang. */
function bestPerCourse(rows) {
  const best = new Map();
  for (const row of rows) {
    const current = best.get(row.course_id);
    if (!current || row.grade_point >= current.grade_point) best.set(row.course_id, row);
  }
  return [...best.values()].sort((a, b) => a.code.localeCompare(b.code));
}

async function transcript(studentId, conn = db) {
  const rows = bestPerCourse(await gradedRows(studentId, conn));
  const summary = gradePointAverage(rows);
  const earned = rows.filter((r) => r.grade_point > 0).reduce((s, r) => s + r.credits, 0);
  return { rows, ...summary, earned_credits: earned };
}

/**
 * Aturan beban SKS. ERD tidak punya tabelnya, jadi ini ASUMSI yang bisa diubah di sini.
 * Dasar = rata-rata IPS semester terakhir dan IPK.
 */
async function maxCredits(studentId, period, conn = db) {
  const rows = await gradedRows(studentId, conn).where('p.start_date', '<', period.start_date);
  if (!rows.length) return 20;
  const lastStart = rows[rows.length - 1].start_date;
  const ips = gradePointAverage(rows.filter((r) => r.start_date === lastStart)).gpa;
  const ipk = gradePointAverage(bestPerCourse(rows)).gpa;
  const basis = (ips + ipk) / 2;
  if (basis >= 3) return 24;
  if (basis >= 2.5) return 21;
  if (basis >= 2) return 18;
  if (basis >= 1.5) return 15;
  return 12;
}

async function studentProfile(studentId) {
  return db('students as s')
    .join('study_programs as sp', 'sp.id', 's.study_program_id')
    .join('faculties as f', 'f.id', 'sp.faculty_id')
    .join('lecturers as l', 'l.id', 's.advisor_id')
    .where('s.id', studentId)
    .first(
      's.id', 's.nim', 's.name', 's.intake_year', 's.academic_status', 'sp.name as study_program',
      'sp.required_credits', 'f.name as faculty', 'l.name as advisor',
    );
}

/** Lengkapi daftar kelas dengan jadwal dan dosen pengampu (hindari query berulang). */
async function decorateClasses(rows, key = 'class_id', conn = db) {
  const ids = [...new Set(rows.map((r) => r[key]))];
  if (!ids.length) return rows;
  const schedules = await conn('class_schedules as s')
    .join('rooms as r', 'r.id', 's.room_id')
    .whereIn('s.class_id', ids)
    .orderBy(['s.day_of_week', 's.start_time'])
    .select('s.id', 's.class_id', 's.day_of_week', 's.start_time', 's.end_time', 'r.code as room');
  const lecturers = await conn('class_lecturers as cl')
    .join('lecturers as l', 'l.id', 'cl.lecturer_id')
    .whereIn('cl.class_id', ids)
    .orderBy('cl.role')
    .select('cl.id', 'cl.class_id', 'cl.role', 'l.name', 'l.code', 'l.id as lecturer_id');
  for (const row of rows) {
    row.schedules = schedules
      .filter((s) => s.class_id === row[key])
      .map((s) => ({
        ...s,
        day_name: DAY_NAMES[s.day_of_week],
        start_time: s.start_time.slice(0, 5),
        end_time: s.end_time.slice(0, 5),
      }));
    row.lecturers = lecturers.filter((l) => l.class_id === row[key]);
  }
  return rows;
}

/** Dua jadwal bentrok bila harinya sama dan rentang jamnya beririsan. */
const overlaps = (a, b) =>
  a.day_of_week === b.day_of_week && a.start_time.slice(0, 5) < b.end_time.slice(0, 5) && b.start_time.slice(0, 5) < a.end_time.slice(0, 5);

module.exports = {
  DAY_NAMES, periodLabel, activePeriod, resolvePeriod, gradedRows, gradePointAverage,
  transcript, maxCredits, studentProfile, decorateClasses, overlaps,
};

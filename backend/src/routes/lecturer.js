const router = require('express').Router();
const { db, insert, transaction } = require('../db');
const { validate } = require('../utils/validate');
const { fail, toId } = require('../utils/http');
const academic = require('../services/academic');
const billing = require('../services/billing');
const { upload, sendClassFile, removeFile } = require('../services/files');
const { submissions } = require('../services/kkm');

async function ownClass(lecturerId, classId, conn = db) {
  const link = await conn('class_lecturers').where({ lecturer_id: lecturerId, class_id: classId }).first();
  if (!link) fail(403, 'Anda bukan pengampu kelas ini');
  return conn('classes as k').join('courses as c', 'c.id', 'k.course_id')
    .join('academic_periods as p', 'p.id', 'k.academic_period_id')
    .where('k.id', classId)
    .first('k.id as class_id', 'k.class_code', 'k.quota', 'c.code', 'c.name', 'c.credits', 'p.academic_year', 'p.semester_type');
}

async function ownMeeting(lecturerId, meetingId) {
  const meeting = await db('meetings').where({ id: meetingId }).first();
  if (!meeting) fail(404, 'Pertemuan tidak ditemukan');
  await ownClass(lecturerId, meeting.class_id);
  return meeting;
}

async function ownAdvisee(lecturerId, studentId) {
  const student = await db('students').where({ id: studentId, advisor_id: lecturerId }).first();
  if (!student) fail(403, 'Mahasiswa ini bukan bimbingan Anda');
  return student;
}

const participants = (classId, conn = db) =>
  conn('course_enrollments as e')
    .join('students as s', 's.id', 'e.student_id')
    .leftJoin('grades as g', 'g.enrollment_id', 'e.id')
    .where({ 'e.class_id': classId, 'e.status': 'APPROVED' })
    .orderBy('s.nim')
    .select('e.id as enrollment_id', 's.nim', 's.name', 'g.score', 'g.letter_snapshot as letter', 'g.updated_at');

router.get('/context', async (req, res) => {
  const period = await academic.activePeriod();
  res.json({ code: req.lecturer.code, name: req.lecturer.name, nidn: req.lecturer.national_lecturer_number, period: academic.periodLabel(period) });
});

router.get('/periods', async (req, res) => {
  const periods = await db('academic_periods').orderBy('start_date', 'desc');
  res.json(periods.map((p) => ({ id: p.id, label: academic.periodLabel(p), is_active: Boolean(p.is_active) })));
});

// UC09
router.get('/advisees', async (req, res) => {
  const period = await academic.activePeriod();
  const students = await db('students').where({ advisor_id: req.lecturer.id }).orderBy('nim').select('id', 'nim', 'name', 'academic_status');
  // Satu query terkelompok untuk semua mahasiswa (sebelumnya satu query per mahasiswa)
  const counts = period ? await db('course_enrollments as e')
    .join('classes as k', 'k.id', 'e.class_id')
    .join('students as s', 's.id', 'e.student_id')
    .where({ 's.advisor_id': req.lecturer.id, 'k.academic_period_id': period.id })
    .groupBy('e.student_id', 'e.status')
    .select('e.student_id', 'e.status')
    .count({ total: '*' }) : [];
  const totals = new Map(counts.map((c) => [`${c.student_id}:${c.status}`, Number(c.total)]));
  for (const s of students) {
    s.pending = totals.get(`${s.id}:SUBMITTED`) || 0;
    s.approved = totals.get(`${s.id}:APPROVED`) || 0;
  }
  res.json(students);
});

router.get('/advisees/:id', async (req, res) => {
  const student = await ownAdvisee(req.lecturer.id, toId(req.params.id));
  const period = await academic.resolvePeriod();
  const rows = await db('course_enrollments as e')
    .join('classes as k', 'k.id', 'e.class_id')
    .join('courses as c', 'c.id', 'k.course_id')
    .where({ 'e.student_id': student.id, 'k.academic_period_id': period.id })
    .whereNot('e.status', 'CANCELLED')
    .orderBy('c.code')
    .select('e.id', 'e.status', 'e.take_type', 'e.note', 'k.id as class_id', 'k.class_code', 'c.code', 'c.name', 'c.credits');
  await academic.decorateClasses(rows);
  const registration = await db('reregistrations').where({ student_id: student.id, academic_period_id: period.id }).first();
  const summary = await academic.transcript(student.id);
  res.json({
    student: await academic.studentProfile(student.id),
    period: academic.periodLabel(period),
    max_credits: registration?.max_credits ?? null,
    gpa: summary.gpa,
    earned_credits: summary.earned_credits,
    rows,
    kkm: {
      total_points: Number((await db('student_activities').where({ student_id: student.id }).sum({ total: 'points' }).first()).total || 0),
      submissions: await submissions().where('v.student_id', student.id).orderBy('v.id', 'desc'),
    },
  });
});

// Dosen wali membuka bukti KKM milik mahasiswa bimbingannya sendiri
router.get('/advisees/:id/kkm/:submissionId/file', async (req, res) => {
  const student = await ownAdvisee(req.lecturer.id, toId(req.params.id));
  const record = await db('activity_submissions').where({ id: toId(req.params.submissionId), student_id: student.id }).first();
  if (!record) fail(404, 'Berkas tidak ditemukan');
  sendClassFile(res, record, { inline: req.query.inline === '1' });
});

router.post('/advisees/:id/decisions', async (req, res) => {
  const student = await ownAdvisee(req.lecturer.id, toId(req.params.id));
  const { decision, note } = validate(req.body, {
    decision: { required: true, in: ['APPROVED', 'REJECTED'], label: 'Keputusan' },
    note: { max: 100, label: 'Keterangan' },
  });
  const ids = (Array.isArray(req.body.enrollment_ids) ? req.body.enrollment_ids : []).map(Number).filter(Number.isInteger);
  if (!ids.length) fail(422, 'Pilih minimal satu mata kuliah');
  if (decision === 'REJECTED' && !note) fail(422, 'Keterangan wajib diisi bila menolak');
  await transaction(async (trx) => {
    const locked = await trx('students').where({ id: student.id }).forUpdate().first();
    const period = await academic.activePeriod(trx);
    const rows = await trx('course_enrollments as e').join('classes as k', 'k.id', 'e.class_id')
      .whereIn('e.id', ids)
      .where({ 'e.student_id': student.id, 'e.status': 'SUBMITTED', 'k.academic_period_id': period?.id || 0 })
      .select('e.id');
    if (rows.length !== ids.length) fail(409, 'Sebagian data tidak berstatus diajukan, muat ulang halaman');
    await trx('course_enrollments').whereIn('id', ids).update({
      status: decision, note, approved_by: req.lecturer.id, approved_at: new Date(),
    });
    if (decision === 'REJECTED') await billing.syncTuitionInvoice(trx, locked, period.id);
  });
  res.json({ message: decision === 'APPROVED' ? 'KRS disetujui' : 'KRS ditolak' });
});

// Kelas diampu
router.get('/classes', async (req, res) => {
  const period = await academic.resolvePeriod(req.query.period_id);
  const rows = await db('class_lecturers as cl')
    .join('classes as k', 'k.id', 'cl.class_id')
    .join('courses as c', 'c.id', 'k.course_id')
    .where({ 'cl.lecturer_id': req.lecturer.id, 'k.academic_period_id': period.id })
    .orderBy('c.code')
    .select('k.id as class_id', 'k.class_code', 'k.quota', 'c.code', 'c.name', 'c.credits', 'cl.role');
  await academic.decorateClasses(rows);
  const counts = await db('course_enrollments').whereIn('class_id', rows.map((r) => r.class_id))
    .where({ status: 'APPROVED' }).groupBy('class_id').select('class_id').count({ total: '*' });
  for (const row of rows) row.participant_count = Number(counts.find((c) => c.class_id === row.class_id)?.total || 0);
  res.json({ period_id: period.id, period: academic.periodLabel(period), rows });
});

router.get('/classes/:id', async (req, res) => {
  const classId = toId(req.params.id);
  const klass = await ownClass(req.lecturer.id, classId);
  const meetings = await db('meetings').where({ class_id: classId }).orderBy('meeting_number');
  const list = await participants(classId);
  const attendance = await db('attendances').whereIn('meeting_id', meetings.map((m) => m.id));
  for (const p of list) {
    p.present_count = attendance.filter((a) => a.enrollment_id === p.enrollment_id && a.status === 'PRESENT').length;
  }
  for (const m of meetings) {
    m.is_open = Boolean(m.attendance_opened_at && !m.attendance_closed_at);
    m.present_count = attendance.filter((a) => a.meeting_id === m.id && a.status === 'PRESENT').length;
  }
  const files = await db('class_files').where({ class_id: classId }).orderBy('id', 'desc').select('id', 'file_name', 'uploaded_at', 'is_rps');
  res.json({
    class: { ...klass, period: academic.periodLabel(klass) },
    participants: list,
    meetings,
    held_meetings: meetings.filter((m) => m.attendance_opened_at).length,
    files,
  });
});

// UC10
const meetingRules = {
  meeting_number: { required: true, type: 'int', min: 1, max: 32, label: 'Pertemuan ke' },
  meeting_date: { required: true, type: 'date', label: 'Tanggal' },
  topic: { required: true, max: 200, label: 'Materi' },
};
// Hanya http/https agar tidak bisa disisipi tautan berbahaya
const link = (label) => ({ max: 500, label, pattern: /^https?:\/\/\S+$/i, message: `${label} harus diawali http:// atau https://` });
const linkRules = { material_url: link('Link materi'), meet_url: link('Link meet') };
/** Link yang tidak dikirim tidak diubah, link yang dikirim kosong dihapus. */
const meetingData = (body) => ({ ...validate(body, meetingRules), ...validate(body, linkRules, { partial: true }) });

router.post('/classes/:id/meetings', async (req, res) => {
  const classId = toId(req.params.id);
  await ownClass(req.lecturer.id, classId);
  const data = meetingData(req.body);
  if (await db('meetings').where({ class_id: classId, meeting_number: data.meeting_number }).first()) {
    fail(409, 'Nomor pertemuan sudah ada');
  }
  await insert(db, 'meetings', { ...data, class_id: classId });
  res.status(201).json({ message: 'Pertemuan ditambahkan' });
});

router.put('/meetings/:id', async (req, res) => {
  const meeting = await ownMeeting(req.lecturer.id, toId(req.params.id));
  await db('meetings').where({ id: meeting.id }).update(meetingData(req.body));
  res.json({ message: 'Pertemuan diperbarui' });
});

// UC11 (FR-41)
router.post('/meetings/:id/open', async (req, res) => {
  const meeting = await ownMeeting(req.lecturer.id, toId(req.params.id));
  await transaction(async (trx) => {
    await trx('classes').where({ id: meeting.class_id }).forUpdate().first(); // cegah dua klik bersamaan
    const other = await trx('meetings').where({ class_id: meeting.class_id }).whereNot({ id: meeting.id })
      .whereNotNull('attendance_opened_at').whereNull('attendance_closed_at').first();
    if (other) fail(409, `Tutup dulu presensi pertemuan ke-${other.meeting_number}`);
    await trx('meetings').where({ id: meeting.id }).update({ attendance_opened_at: new Date(), attendance_closed_at: null });
  });
  res.json({ message: 'Presensi dibuka' });
});

router.post('/meetings/:id/close', async (req, res) => {
  const meeting = await ownMeeting(req.lecturer.id, toId(req.params.id));
  if (!meeting.attendance_opened_at || meeting.attendance_closed_at) fail(409, 'Presensi tidak sedang dibuka');
  await db('meetings').where({ id: meeting.id }).update({ attendance_closed_at: new Date() });
  res.json({ message: 'Presensi ditutup' });
});

router.get('/meetings/:id/attendance', async (req, res) => {
  const meeting = await ownMeeting(req.lecturer.id, toId(req.params.id));
  const list = await participants(meeting.class_id);
  const records = await db('attendances').where({ meeting_id: meeting.id });
  const feedbacks = await db('meeting_feedbacks').where({ meeting_id: meeting.id });
  res.json({
    meeting,
    rows: list.map((p) => {
      const record = records.find((r) => r.enrollment_id === p.enrollment_id);
      return { enrollment_id: p.enrollment_id, nim: p.nim, name: p.name, status: record?.status || null, attended_at: record?.attended_at || null,
        feedback: feedbacks.find((f) => f.enrollment_id === p.enrollment_id)?.content ?? null };
    }),
  });
});

// FR-43: koreksi status kehadiran
router.put('/meetings/:id/attendance', async (req, res) => {
  const meeting = await ownMeeting(req.lecturer.id, toId(req.params.id));
  const input = req.body?.records;
  if (!input || typeof input !== 'object' || Array.isArray(input)) fail(422, 'Format data kehadiran tidak valid');
  const records = Object.entries(input); // null atau "" berarti hapus catatan (kembali "Belum diisi")
  const valid = new Set((await participants(meeting.class_id)).map((p) => p.enrollment_id)); // BR-07
  await transaction(async (trx) => {
    for (const [key, status] of records) {
      const enrollmentId = Number(key);
      if (!valid.has(enrollmentId)) fail(422, 'Peserta tidak berasal dari kelas ini');
      const where = { meeting_id: meeting.id, enrollment_id: enrollmentId };
      if (status === null || status === '') {
        await trx('attendances').where(where).delete();
        continue;
      }
      if (!['PRESENT', 'EXCUSED', 'SICK', 'ABSENT'].includes(status)) fail(422, 'Status presensi tidak dikenal');
      if (await trx('attendances').where(where).first()) await trx('attendances').where(where).update({ status });
      else await trx('attendances').insert({ ...where, status, attended_at: new Date() });
    }
  });
  res.json({ message: 'Kehadiran disimpan' });
});

// FR-45
router.post('/classes/:id/files', async (req, res, next) => {
  await ownClass(req.lecturer.id, toId(req.params.id));
  next();
}, upload.single('file'), async (req, res) => {
  if (!req.file) fail(422, 'Pilih berkas yang akan diunggah');
  const original = Buffer.from(req.file.originalname, 'latin1').toString('utf8').slice(-150);
  try {
    await insert(db, 'class_files', {
      class_id: toId(req.params.id), file_name: original, file_url: req.file.filename, uploaded_at: new Date(),
      is_rps: ['1', 'on', 'true'].includes(req.body?.is_rps),
    });
  } catch (error) {
    removeFile(req.file.filename); // jangan tinggalkan berkas yatim
    throw error;
  }
  res.status(201).json({ message: 'Berkas diunggah' });
});

async function ownFile(lecturerId, fileId) {
  const record = await db('class_files').where({ id: fileId }).first();
  if (!record) fail(404, 'Berkas tidak ditemukan');
  await ownClass(lecturerId, record.class_id);
  return record;
}
router.get('/files/:id/download', async (req, res) => sendClassFile(res, await ownFile(req.lecturer.id, toId(req.params.id))));
router.delete('/files/:id', async (req, res) => {
  const record = await ownFile(req.lecturer.id, toId(req.params.id));
  await db('class_files').where({ id: record.id }).delete();
  removeFile(record.file_url);
  res.json({ message: 'Berkas dihapus' });
});

// UC12 (FR-47, FR-48, FR-49)
router.put('/classes/:id/grades', async (req, res) => {
  const classId = toId(req.params.id);
  const klass = await ownClass(req.lecturer.id, classId);
  const input = req.body?.grades;
  if (!input || typeof input !== 'object' || Array.isArray(input)) fail(422, 'Format data nilai tidak valid');
  const blank = (v) => v === null || (typeof v === 'string' && v.trim() === '');
  const entries = Object.entries(input).filter(([, v]) => !blank(v));
  // Number(false), Number([]) dan Number(true) menghasilkan angka, jadi tipe harus diperiksa dulu
  const numeric = (v) => (typeof v === 'number' && Number.isFinite(v)) || (typeof v === 'string' && /^\d{1,3}(\.\d+)?$/.test(v.trim()));
  if (entries.some(([, v]) => !numeric(v))) fail(422, 'Nilai angka harus berupa angka 0 sampai 100');
  let keptOld = 0;
  if (!entries.length) fail(422, 'Belum ada nilai yang diisi');
  await transaction(async (trx) => {
    const valid = new Set((await participants(classId, trx)).map((p) => p.enrollment_id));
    const scales = await trx('grade_scales').orderBy('min_score', 'desc');
    const cleared = Object.keys(input).filter((k) => blank(input[k])).map(Number).filter((id) => valid.has(id));
    if (cleared.length) keptOld = (await trx('grades').whereIn('enrollment_id', cleared)).length;
    for (const [key, value] of entries) {
      const enrollmentId = Number(key);
      const raw = Number(value);
      const score = Math.round(raw * 100) / 100;
      if (!valid.has(enrollmentId)) fail(422, 'Peserta tidak terdaftar disetujui di kelas ini');
      if (!Number.isFinite(raw) || raw < 0 || raw > 100) fail(422, 'Nilai angka harus antara 0 dan 100');
      const scale = scales.find((s) => score >= s.min_score);
      if (!scale) fail(409, 'Skala nilai belum lengkap, hubungi Admin');
      const data = {
        grade_scale_id: scale.id, score, letter_snapshot: scale.letter,
        grade_point_snapshot: scale.grade_point, credits_snapshot: klass.credits,
        entered_by: req.lecturer.id, updated_at: new Date(),
      };
      const existing = await trx('grades').where({ enrollment_id: enrollmentId }).first();
      if (!existing) await trx('grades').insert({ ...data, enrollment_id: enrollmentId });
      else if (existing.score !== score) await trx('grades').where({ id: existing.id }).update(data);
    }
  });
  res.json({ message: keptOld ? `Nilai disimpan. ${keptOld} kolom yang dikosongkan tidak menghapus nilai lama.` : 'Nilai disimpan' });
});

module.exports = router;

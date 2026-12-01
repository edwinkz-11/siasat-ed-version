const router = require('express').Router();
const { validate } = require('../../utils/validate');
const academic = require('../../services/academic');
const { db, transaction } = require('../../db');
const { fail, toId } = require('../../utils/http');
const { sendClassFile } = require('../../services/files');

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

module.exports = router;

const router = require('express').Router();
const { db, insert, transaction } = require('../../db');
const { validate } = require('../../utils/validate');
const { fail, toId } = require('../../utils/http');
const academic = require('../../services/academic');
const { removeFile } = require('../../services/files');
const { found, code, int } = require('./helpers');

// UC04: kelas dan jadwal
const classRules = {
  course_id: int(1, 2147483647, 'Mata kuliah'), academic_period_id: int(1, 2147483647, 'Periode'),
  class_code: code(5, 'Kode kelas'), quota: int(1, 500, 'Kuota'),
};
const classQuery = () =>
  db('classes as k').join('courses as c', 'c.id', 'k.course_id')
    .select('k.id as class_id', 'k.id', 'k.course_id', 'k.academic_period_id', 'k.class_code', 'k.quota', 'c.code', 'c.name', 'c.credits');

router.get('/classes', async (req, res) => {
  const period = await academic.resolvePeriod(req.query.period_id);
  const rows = await classQuery().where('k.academic_period_id', period.id).orderBy(['c.code', 'k.class_code']);
  res.json({ period_id: period.id, period: academic.periodLabel(period), rows: await academic.decorateClasses(rows) });
});

router.get('/classes/:id', async (req, res) => {
  const row = await classQuery().where('k.id', toId(req.params.id)).first();
  if (!row) fail(404, 'Kelas tidak ditemukan');
  const [decorated] = await academic.decorateClasses([row]);
  res.json(decorated);
});

router.post('/classes', async (req, res) => {
  const data = validate(req.body, classRules);
  const duplicate = await db('classes').where({ course_id: data.course_id, academic_period_id: data.academic_period_id, class_code: data.class_code }).first();
  if (duplicate) fail(409, 'Kode kelas sudah dipakai untuk mata kuliah dan periode ini'); // BR-04
  const id = await insert(db, 'classes', data);
  res.status(201).json({ message: 'Kelas dibuka', id });
});

router.put('/classes/:id', async (req, res) => {
  const klass = await found('classes', toId(req.params.id));
  const { class_code, quota } = validate(req.body, { class_code: classRules.class_code, quota: classRules.quota });
  const { total } = await db('course_enrollments').where({ class_id: klass.id })
    .whereIn('status', ['SUBMITTED', 'APPROVED']).count({ total: '*' }).first();
  if (quota < Number(total)) fail(409, `Kuota tidak boleh di bawah jumlah peserta (${total})`);
  await db('classes').where({ id: klass.id }).update({ class_code, quota });
  res.json({ message: 'Kelas diperbarui' });
});

router.delete('/classes/:id', async (req, res) => {
  const klass = await found('classes', toId(req.params.id));
  const files = await db('class_files').where({ class_id: klass.id });
  await db('classes').where({ id: klass.id }).delete();
  files.forEach((file) => removeFile(file.file_url));
  res.json({ message: 'Kelas dihapus' });
});

/** Jadwal pada periode dan hari tertentu, dipakai untuk mencari bentrok. */
const periodSlots = (trx, periodId) =>
  trx('class_schedules as s')
    .join('classes as k', 'k.id', 's.class_id')
    .join('courses as c', 'c.id', 'k.course_id')
    .where({ 'k.academic_period_id': periodId })
    .select('s.room_id', 's.class_id', 's.day_of_week', 's.start_time', 's.end_time', 'c.code', 'k.class_code');

router.post('/classes/:id/lecturers', async (req, res) => {
  const klass = await found('classes', toId(req.params.id));
  const data = validate(req.body, { lecturer_id: int(1, 2147483647, 'Dosen'), role: { required: true, in: ['COORDINATOR', 'MEMBER'], label: 'Peran' } });
  await transaction(async (trx) => {
    // Urutan kunci selalu kelas, dosen, ruang agar tidak saling tunggu
    await trx('classes').where({ id: klass.id }).forUpdate().first();
    await trx('lecturers').where({ id: data.lecturer_id }).forUpdate().first();
    if (await trx('class_lecturers').where({ class_id: klass.id, lecturer_id: data.lecturer_id }).first()) fail(409, 'Dosen sudah ditugaskan');
    if (data.role === 'COORDINATOR' && (await trx('class_lecturers').where({ class_id: klass.id, role: 'COORDINATOR' }).first())) {
      fail(409, 'Kelas sudah punya koordinator');
    }
    const slots = await periodSlots(trx, klass.academic_period_id);
    const teaching = (await trx('class_lecturers').where({ lecturer_id: data.lecturer_id })).map((r) => r.class_id);
    const clash = slots.filter((o) => teaching.includes(o.class_id))
      .find((o) => slots.some((mine) => mine.class_id === klass.id && academic.overlaps(o, mine)));
    if (clash) fail(409, `Dosen sudah mengajar ${clash.code} kelas ${clash.class_code} pada jam yang sama`);
    await insert(trx, 'class_lecturers', { ...data, class_id: klass.id });
  });
  res.status(201).json({ message: 'Dosen ditugaskan' });
});

router.delete('/class-lecturers/:id', async (req, res) => {
  if (!(await db('class_lecturers').where({ id: toId(req.params.id) }).delete())) fail(404, 'Data tidak ditemukan');
  res.json({ message: 'Penugasan dihapus' });
});

// FR-19 dan FR-20
router.post('/classes/:id/schedules', async (req, res) => {
  const klass = await found('classes', toId(req.params.id));
  const data = validate(req.body, {
    room_id: int(1, 2147483647, 'Ruang'), day_of_week: int(1, 7, 'Hari'),
    start_time: { required: true, type: 'time', label: 'Jam mulai' }, end_time: { required: true, type: 'time', label: 'Jam selesai' },
  });
  if (data.end_time <= data.start_time) fail(422, 'Jam selesai harus setelah jam mulai');
  await transaction(async (trx) => {
    await trx('classes').where({ id: klass.id }).forUpdate().first();
    const lecturerIds = (await trx('class_lecturers').where({ class_id: klass.id })).map((r) => r.lecturer_id);
    if (lecturerIds.length) await trx('lecturers').whereIn('id', lecturerIds).orderBy('id').forUpdate();
    await trx('rooms').where({ id: data.room_id }).forUpdate().first();

    const others = (await periodSlots(trx, klass.academic_period_id)).filter((o) => academic.overlaps(o, data));
    const name = (o) => `${o.code} kelas ${o.class_code}`;
    const direct = others.find((o) => o.room_id === data.room_id || o.class_id === klass.id);
    if (direct) fail(409, `Bentrok dengan ${name(direct)}`);

    const classIds = others.map((o) => o.class_id);
    const lecturer = await trx('class_lecturers as cl').join('lecturers as l', 'l.id', 'cl.lecturer_id')
      .whereIn('cl.class_id', classIds).whereIn('cl.lecturer_id', lecturerIds).first('cl.class_id', 'l.name');
    if (lecturer) fail(409, `${lecturer.name} sudah mengajar ${name(others.find((o) => o.class_id === lecturer.class_id))} pada jam itu`);

    const student = await trx('course_enrollments as a')
      .join('course_enrollments as b', 'b.student_id', 'a.student_id')
      .join('students as s', 's.id', 'a.student_id')
      .where('a.class_id', klass.id).whereIn('b.class_id', classIds)
      .whereIn('a.status', ['SUBMITTED', 'APPROVED']).whereIn('b.status', ['SUBMITTED', 'APPROVED'])
      .first('s.nim', 'b.class_id');
    if (student) fail(409, `Mahasiswa ${student.nim} akan bentrok dengan ${name(others.find((o) => o.class_id === student.class_id))}`);

    await insert(trx, 'class_schedules', { ...data, class_id: klass.id });
  });
  res.status(201).json({ message: 'Jadwal disimpan' });
});

router.delete('/schedules/:id', async (req, res) => {
  if (!(await db('class_schedules').where({ id: toId(req.params.id) }).delete())) fail(404, 'Data tidak ditemukan');
  res.json({ message: 'Jadwal dihapus' });
});

module.exports = router;

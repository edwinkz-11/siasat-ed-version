const router = require('express').Router();
const { db, insert, transaction } = require('../../db');
const { validate } = require('../../utils/validate');
const { fail, toId } = require('../../utils/http');
const academic = require('../../services/academic');
const { found, code, int, money, score, dt } = require('./helpers');

// UC03: data master dengan CRUD seragam
function crud(path, { table, rules, order = 'id', check, canDelete }) {
  router.get(`/${path}`, async (req, res) => res.json(await db(table).orderBy(order)));
  router.get(`/${path}/:id`, async (req, res) => res.json(await found(table, toId(req.params.id))));
  router.post(`/${path}`, async (req, res) => {
    const data = validate(req.body, rules);
    if (check) await check(data, null);
    const id = await insert(db, table, data);
    res.status(201).json({ message: 'Data ditambahkan', id });
  });
  router.put(`/${path}/:id`, async (req, res) => {
    const current = await found(table, toId(req.params.id));
    const data = validate(req.body, rules);
    if (check) await check(data, current);
    await db(table).where({ id: current.id }).update(data);
    res.json({ message: 'Data diperbarui' });
  });
  router.delete(`/${path}/:id`, async (req, res) => {
    const current = await found(table, toId(req.params.id));
    if (canDelete) await canDelete(current);
    await db(table).where({ id: current.id }).delete(); // FK menolak data yang masih dipakai
    res.json({ message: 'Data dihapus' });
  });
}


crud('faculties', { table: 'faculties', order: 'code', rules: { code: code(10), name: code(100, 'Nama') } });
crud('study-programs', {
  table: 'study_programs', order: 'code',
  rules: {
    faculty_id: int(1, 2147483647, 'Fakultas'), code: code(10), name: code(100, 'Nama'),
    degree_level: { required: true, in: ['D3', 'D4', 'S1', 'S2', 'S3'], label: 'Jenjang' },
    required_credits: int(1, 300, 'SKS lulus'), registration_fee: money('Biaya SPP', 100000000), bpp_fee: money('Biaya BPP', 100000000), fee_per_credit: money('Biaya per SKS', 10000000),
  },
});
crud('courses', {
  table: 'courses', order: 'code',
  rules: {
    code: code(15), study_program_id: int(1, 2147483647, 'Program studi'), name: code(150, 'Nama'),
    theory_credits: int(0, 12, 'SKS teori'), practice_credits: int(0, 12, 'SKS praktik'),
    recommended_semester: int(1, 14, 'Semester paket'),
  },
  check: async (data, current) => {
    data.credits = data.theory_credits + data.practice_credits; // BR-05
    if (data.credits < 1) fail(422, 'Total SKS minimal 1');
    // SKS dan prodi tidak boleh berubah saat sedang diambil: tagihan dan batas SKS jadi salah
    if (current && (data.credits !== current.credits || data.study_program_id !== current.study_program_id)) {
      const used = await db('course_enrollments as e')
        .join('classes as k', 'k.id', 'e.class_id')
        .join('academic_periods as p', 'p.id', 'k.academic_period_id')
        .where({ 'k.course_id': current.id, 'p.is_active': true })
        .whereIn('e.status', ['SUBMITTED', 'APPROVED'])
        .first('e.id');
      if (used) fail(409, 'SKS dan program studi tidak bisa diubah karena mata kuliah sedang diambil pada periode aktif');
    }
  },
});
crud('rooms', { table: 'rooms', order: 'code', rules: { code: code(20), name: code(50, 'Nama'), capacity: int(1, 1000, 'Kapasitas') } });
crud('grade-scales', {
  table: 'grade_scales', order: 'min_score',
  rules: { letter: code(2, 'Huruf'), grade_point: { required: true, type: 'number', min: 0, max: 4, label: 'Bobot' }, min_score: score('Nilai minimum'), max_score: score('Nilai maksimum') },
  check: async (data, current) => {
    if (data.min_score > data.max_score) fail(422, 'Nilai minimum melebihi maksimum');
    const overlap = await db('grade_scales')
      .where('min_score', '<=', data.max_score).where('max_score', '>=', data.min_score)
      .whereNot({ id: current?.id || 0 }).first();
    if (overlap) fail(409, `Rentang bertumpuk dengan nilai ${overlap.letter}`);
  },
});
crud('periods', {
  table: 'academic_periods', order: 'start_date',
  rules: {
    academic_year: { required: true, max: 9, pattern: /^\d{4}\/\d{4}$/, message: 'Tahun ajaran berformat 2026/2027', label: 'Tahun ajaran' },
    semester_type: { required: true, in: ['ODD', 'EVEN', 'SHORT'], label: 'Semester' },
    start_date: { required: true, type: 'date', label: 'Tanggal mulai' }, end_date: { required: true, type: 'date', label: 'Tanggal selesai' },
    reregistration_open_at: dt('Registrasi ulang dibuka'), reregistration_close_at: dt('Registrasi ulang ditutup'),
    course_registration_open_at: dt('KRS dibuka'), course_registration_close_at: dt('KRS ditutup'),
  },
  canDelete: (period) => {
    if (period.is_active) fail(409, 'Periode aktif tidak bisa dihapus. Aktifkan periode lain dulu.');
  },
  check: (data) => {
    const [first, second] = data.academic_year.split('/').map(Number);
    if (second !== first + 1) fail(422, 'Tahun ajaran harus berurutan, contoh 2026/2027');
    if (data.end_date <= data.start_date) fail(422, 'Tanggal selesai harus setelah tanggal mulai');
    if (data.reregistration_close_at <= data.reregistration_open_at) fail(422, 'Jadwal registrasi ulang tidak urut');
    if (data.course_registration_close_at <= data.course_registration_open_at) fail(422, 'Jadwal KRS tidak urut');
  },
});
crud('activity-categories', { table: 'activity_categories', order: 'name', rules: { name: code(50, 'Nama kategori') } });

// AS-03: hanya satu periode aktif
router.post('/periods/:id/activate', async (req, res) => {
  const period = await found('academic_periods', toId(req.params.id));
  await transaction(async (trx) => {
    await trx('academic_periods').update({ is_active: false });
    await trx('academic_periods').where({ id: period.id }).update({ is_active: true });
  });
  res.json({ message: `Periode ${academic.periodLabel(period)} diaktifkan` });
});

module.exports = router;

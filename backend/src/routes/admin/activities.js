const router = require('express').Router();
const { db, insert } = require('../../db');
const { validate } = require('../../utils/validate');
const { fail, toId } = require('../../utils/http');
const { decrypt, mask } = require('../../utils/crypto');
const academic = require('../../services/academic');
const { removeActivity } = require('../../services/kkm');
const { like, paginate, code, int } = require('./helpers');

// UC14: keaktifan
router.get('/activities', async (req, res) => {
  res.json(await paginate(req, res, db('student_activities as a')
    .join('students as s', 's.id', 'a.student_id')
    .join('activity_categories as c', 'c.id', 'a.category_id')
    .modify((q) => like(q, ['s.nim', 's.name', 'a.activity_name'], req.query.q))
    .orderBy('a.id', 'desc')
    .select('a.*', 's.nim', 's.name as student_name', 'c.name as category')));
});

router.post('/activities', async (req, res) => {
  await insert(db, 'student_activities', {
    ...validate(req.body, {
      student_id: int(1, 2147483647, 'Mahasiswa'), category_id: int(1, 2147483647, 'Kategori'),
      activity_name: code(150, 'Nama kegiatan'), activity_date: { required: true, type: 'date', label: 'Tanggal' },
      points: int(1, 1000, 'Poin'), note: { max: 255, label: 'Keterangan' },
    }),
    created_at: new Date(),
  });
  res.status(201).json({ message: 'Kegiatan dicatat' });
});

router.delete('/activities/:id', async (req, res) => {
  await removeActivity(toId(req.params.id));
  res.json({ message: 'Kegiatan dihapus' });
});

// FR-58: data administrasi, kolom sensitif selalu disamarkan
router.get('/administrations/:studentId', async (req, res) => {
  const student = await academic.studentProfile(toId(req.params.studentId));
  if (!student) fail(404, 'Mahasiswa tidak ditemukan');
  const row = (await db('student_administrations').where({ student_id: student.id }).first()) || {};
  const { national_id_hash, family_card_number, national_id_number, bank_account_number, id, student_id, ...rest } = row;
  res.json({
    student,
    administration: {
      ...rest,
      family_card_number: mask(decrypt(family_card_number)),
      national_id_number: mask(decrypt(national_id_number)),
      bank_account_number: mask(decrypt(bank_account_number)),
    },
  });
});

module.exports = router;

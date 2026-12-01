const path = require('path');
const router = require('express').Router();
const { db, insert } = require('../db');
const { validate } = require('../utils/validate');
const { fail, toId } = require('../utils/http');
const { upload, sendClassFile, removeFile } = require('../services/files');
const { tree, levels } = require('../services/kkmOptions');

const PROOF = ['.pdf', '.png', '.jpg', '.jpeg'];

router.get('/', async (req, res) => {
  const rows = await db('activity_submissions').where({ student_id: req.student.id }).orderBy('id', 'desc')
    .select('id', 'activity_type', 'activity_group', 'position', 'activity_name', 'activity_time', 'level', 'status');
  res.json({ rows });
});

router.get('/options', (req, res) => res.json({ tree, levels }));

router.post('/', upload.single('file'), async (req, res) => {
  try {
    const data = validate(req.body, {
      activity_type: { required: true, max: 60, label: 'Jenis kegiatan' },
      activity_group: { required: true, max: 150, label: 'Kegiatan' },
      position: { required: true, max: 150, label: 'Posisi' },
      activity_name: { required: true, max: 250, label: 'Nama kegiatan' },
      activity_time: { required: true, max: 100, label: 'Waktu kegiatan' },
      level: { required: true, in: levels, label: 'Kategori' },
    });
    const groups = Object.hasOwn(tree, data.activity_type) ? tree[data.activity_type] : null;
    if (!groups || !Object.hasOwn(groups, data.activity_group) || !groups[data.activity_group].includes(data.position)) {
      fail(422, 'Pilihan jenis kegiatan, kegiatan, dan posisi tidak sesuai');
    }
    if (!req.file) fail(422, 'File bukti wajib diunggah');
    if (!PROOF.includes(path.extname(req.file.filename))) fail(422, 'File bukti harus berupa PDF, JPG, atau PNG');
    await insert(db, 'activity_submissions', {
      ...data,
      student_id: req.student.id,
      file_name: Buffer.from(req.file.originalname, 'latin1').toString('utf8').slice(-150),
      file_url: req.file.filename,
      status: 'SUBMITTED',
      created_at: new Date(),
    });
  } catch (error) {
    if (req.file) removeFile(req.file.filename); // jangan tinggalkan berkas yatim
    throw error;
  }
  res.status(201).json({ message: 'Pengajuan poin KKM disimpan' });
});

// Mahasiswa hanya bisa membuka bukti miliknya sendiri
router.get('/:id/file', async (req, res) => {
  const record = await db('activity_submissions').where({ id: toId(req.params.id), student_id: req.student.id }).first();
  if (!record) fail(404, 'Berkas tidak ditemukan');
  sendClassFile(res, record);
});

module.exports = router;

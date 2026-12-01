const path = require('path');
const router = require('express').Router();
const { db, insert, transaction } = require('../db');
const { validate } = require('../utils/validate');
const { fail, toId } = require('../utils/http');
const { upload, sendClassFile, removeFile } = require('../services/files');
const { tree, levels } = require('../services/kkmOptions');
const { submissions } = require('../services/kkm');

const PROOF = ['.pdf', '.png', '.jpg', '.jpeg'];

router.get('/', async (req, res) => {
  res.json({ rows: await submissions().where('v.student_id', req.student.id).orderBy('v.id', 'desc') });
});

router.get('/options', (req, res) => res.json({ tree, levels }));

const MONTHS = ['januari', 'februari', 'maret', 'april', 'mei', 'juni', 'juli', 'agustus', 'september', 'oktober', 'november', 'desember'];

/** Teks waktu bebas, tetapi bila berbentuk "30 Februari 2026" tanggalnya harus ada di kalender. */
function assertRealDate(text) {
  const m = /^(\d{1,2})\s+([A-Za-z]+)\s+(\d{4})$/.exec(text);
  const month = m ? MONTHS.indexOf(m[2].toLowerCase()) : -1;
  if (month < 0) return;
  const [day, year] = [Number(m[1]), Number(m[3])];
  const d = new Date(Date.UTC(year, month, day));
  if (d.getUTCMonth() !== month || d.getUTCDate() !== day) fail(422, 'Waktu kegiatan bukan tanggal yang valid');
}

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
    assertRealDate(data.activity_time);
    await transaction(async (trx) => {
      // Kunci baris mahasiswa agar klik ganda tidak membuat pengajuan kembar
      await trx('students').where({ id: req.student.id }).forUpdate().first();
      const same = await trx('activity_submissions').where({
        student_id: req.student.id, activity_type: data.activity_type, activity_group: data.activity_group,
        position: data.position, activity_name: data.activity_name, activity_time: data.activity_time, level: data.level,
      }).whereIn('status', ['SUBMITTED', 'APPROVED']).first();
      if (same) fail(409, 'Pengajuan yang sama sudah ada');
      await insert(trx, 'activity_submissions', {
        ...data,
        student_id: req.student.id,
        file_name: Buffer.from(req.file.originalname, 'latin1').toString('utf8').slice(-150),
        file_url: req.file.filename,
        status: 'SUBMITTED',
        created_at: new Date(),
      });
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
  sendClassFile(res, record, { inline: req.query.inline === '1' });
});

module.exports = router;

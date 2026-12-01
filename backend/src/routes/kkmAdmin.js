const router = require('express').Router();
const { db } = require('../db');
const { validate } = require('../utils/validate');
const { fail, toId } = require('../utils/http');
const { sendClassFile } = require('../services/files');
const { submissions, review } = require('../services/kkm');

const STATUSES = ['SUBMITTED', 'APPROVED', 'REJECTED'];

router.get('/', async (req, res) => {
  const status = STATUSES.includes(req.query.status) ? req.query.status : null;
  const rows = await submissions()
    .join('students as s', 's.id', 'v.student_id')
    .select('s.nim', 's.name as student_name')
    .modify((q) => status && q.where('v.status', status))
    .orderBy('v.id', 'desc')
    .limit(200);
  res.json({ rows });
});

router.get('/:id/file', async (req, res) => {
  const record = await db('activity_submissions').where({ id: toId(req.params.id) }).first();
  if (!record) fail(404, 'Berkas tidak ditemukan');
  sendClassFile(res, record, { inline: req.query.inline === '1' });
});

router.post('/:id/review', async (req, res) => {
  const approve = req.body?.decision === 'APPROVED';
  const data = validate(req.body, {
    decision: { required: true, in: ['APPROVED', 'REJECTED'], label: 'Keputusan' },
    points: { required: approve, type: 'int', min: 1, max: 1000, label: 'Poin' },
    activity_date: { required: approve, type: 'date', label: 'Tanggal kegiatan' },
    note: { required: !approve, max: 255, label: 'Alasan penolakan' },
  });
  await review(toId(req.params.id), req.account.id, data);
  res.json({ message: approve ? 'Pengajuan disetujui, poin masuk ke Transkrip KKM' : 'Pengajuan ditolak' });
});

module.exports = router;

const router = require('express').Router();
const { db } = require('../../db');
const { tree, levelCode } = require('../../services/kkmOptions');

router.get('/activities', async (req, res) => {
  const rows = await db('student_activities as a')
    .join('activity_categories as c', 'c.id', 'a.category_id')
    .where('a.student_id', req.student.id)
    .orderBy('a.activity_date', 'desc')
    .select('a.*', 'c.name as category');
  res.json({ rows, rumpun: Object.keys(tree), level_codes: levelCode, total_points: rows.reduce((s, r) => s + r.points, 0) });
});

module.exports = router;

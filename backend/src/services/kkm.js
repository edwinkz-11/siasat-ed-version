/** Aturan pengajuan KKM yang dipakai bersama oleh mahasiswa, dosen wali, dan admin. */
const { db, insert, transaction } = require('../db');
const { fail } = require('../utils/http');

/** Daftar pengajuan beserta poin yang diberikan (kosong bila belum disetujui). */
const submissions = (conn = db) => conn('activity_submissions as v')
  .leftJoin('student_activities as a', 'a.id', 'v.activity_id')
  .select('v.id', 'v.activity_type', 'v.activity_group', 'v.position', 'v.activity_name', 'v.activity_time',
    'v.level', 'v.status', 'v.review_note', 'a.points');

async function categoryId(trx, name) {
  const row = await trx('activity_categories').where({ name }).first();
  return row ? row.id : insert(trx, 'activity_categories', { name });
}

/** Disetujui: kegiatan masuk ke Transkrip KKM. Ditolak: alasan dikembalikan ke mahasiswa. */
function review(id, accountId, { decision, points, activity_date: date, note }) {
  return transaction(async (trx) => {
    const row = await trx('activity_submissions').where({ id }).forUpdate().first();
    if (!row) fail(404, 'Pengajuan tidak ditemukan');
    if (row.status !== 'SUBMITTED') fail(409, 'Pengajuan ini sudah diproses');
    let activityId = null;
    if (decision === 'APPROVED') {
      activityId = await insert(trx, 'student_activities', {
        student_id: row.student_id,
        category_id: await categoryId(trx, row.activity_type),
        activity_name: row.activity_name.slice(0, 150),
        activity_date: date,
        points,
        note: `${row.position} - ${row.level}`.slice(0, 255),
        created_at: new Date(),
      });
    }
    await trx('activity_submissions').where({ id }).update({
      status: decision, activity_id: activityId, review_note: note, reviewed_by: accountId, reviewed_at: new Date(),
    });
  });
}

/** Kegiatan dihapus admin: pengajuan asalnya kembali menunggu agar tidak tertulis "Disetujui" tanpa poin. */
function removeActivity(id) {
  return transaction(async (trx) => {
    await trx('activity_submissions').where({ activity_id: id })
      .update({ status: 'SUBMITTED', activity_id: null, review_note: null, reviewed_by: null, reviewed_at: null });
    if (!(await trx('student_activities').where({ id }).delete())) fail(404, 'Data tidak ditemukan');
  });
}

module.exports = { submissions, review, removeActivity };

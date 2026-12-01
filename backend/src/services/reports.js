const crypto = require('crypto');
const { db, insert, transaction } = require('../db');
const config = require('../config');
const { fail } = require('../utils/http');
const { addDays } = require('../utils/time');
const { decorateClasses, DAY_NAMES } = require('./academic');

/**
 * Jadwal kuliah urut hari lalu jam.
 * filters: periodId, classId, semester (semester paket), studentId, lecturerId
 */
async function scheduleRows({ periodId, classId, semester, studentId, lecturerId }) {
  const rows = await db('class_schedules as cs')
    .join('classes as k', 'k.id', 'cs.class_id')
    .join('courses as c', 'c.id', 'k.course_id')
    .join('rooms as r', 'r.id', 'cs.room_id')
    .where('k.academic_period_id', periodId)
    .modify((q) => {
      if (classId) q.where('k.id', classId);
      if (semester) q.where('c.recommended_semester', semester);
      if (studentId) {
        q.whereExists(db('course_enrollments as e').select(db.raw('1')).whereRaw('e.class_id = k.id')
          .where('e.student_id', studentId).whereIn('e.status', ['SUBMITTED', 'APPROVED']));
      }
      if (lecturerId) {
        q.whereExists(db('class_lecturers as cl').select(db.raw('1')).whereRaw('cl.class_id = k.id').where('cl.lecturer_id', lecturerId));
      }
    })
    .orderBy(['cs.day_of_week', 'cs.start_time', 'c.code', 'k.class_code'])
    .select('cs.day_of_week', 'cs.start_time', 'cs.end_time', 'r.code as room', 'k.id as class_id', 'k.class_code',
      'c.code', 'c.name', 'c.credits', 'c.recommended_semester');
  // decorateClasses menimpa "schedules", yang dipakai di sini hanya daftar pengampunya
  const decorated = await decorateClasses(rows.map((r) => ({ ...r })));
  return decorated.map(({ schedules, lecturers, ...row }) => ({
    ...row,
    day_name: DAY_NAMES[row.day_of_week],
    start_time: row.start_time.slice(0, 5),
    end_time: row.end_time.slice(0, 5),
    lecturer: lecturers.map((l) => l.name).join(', ') || '-',
  }));
}

/** Satu baris per tagihan (kecuali batal) beserta metode pembayarannya. */
const PAYMENT_RECAP_SQL = `
SELECT i.id, i.invoice_number, i.invoice_type, i.total_amount, i.status,
       COALESCE(i.paid_at, i.created_at) AS transaction_date,
       s.id AS student_id, s.nim, s.name AS student_name,
       ap.academic_year, ap.semester_type, pm.channel
FROM invoices i
JOIN students s          ON s.id = i.student_id
JOIN academic_periods ap ON ap.id = i.academic_period_id
LEFT JOIN (
    SELECT va.invoice_id, MAX(p.channel) AS channel
    FROM payments p
    JOIN virtual_accounts va ON va.id = p.virtual_account_id
    GROUP BY va.invoice_id
) pm ON pm.invoice_id = i.id
WHERE i.status <> 'CANCELLED'`;

/** Rentang tanggal dari filter bulan atau dari-sampai. Batas atas bersifat eksklusif. */
function dateRange({ month, from, to }) {
  if (month) {
    const [year, m] = month.split('-').map(Number);
    return [new Date(year, m - 1, 1), new Date(year, m, 1)];
  }
  const start = from ? new Date(`${from}T00:00:00`) : null;
  const end = to ? addDays(new Date(`${to}T00:00:00`), 1) : null;
  if (start && end && start >= end) fail(422, 'Tanggal awal tidak boleh setelah tanggal akhir');
  return [start, end];
}

async function paymentRecap(filters) {
  let sql = PAYMENT_RECAP_SQL;
  const params = [];
  const where = (clause, value) => {
    sql += ` AND ${clause}`;
    params.push(value);
  };
  if (filters.studentId) where('s.id = ?', filters.studentId);
  if (filters.periodId) where('i.academic_period_id = ?', filters.periodId);
  if (filters.status) where('i.status = ?', filters.status);
  const [start, end] = dateRange(filters);
  if (start) where('COALESCE(i.paid_at, i.created_at) >= ?', start);
  if (end) where('COALESCE(i.paid_at, i.created_at) < ?', end);
  sql += ' ORDER BY s.nim, transaction_date, i.id';

  const result = await db.raw(sql, params); // parameter terikat, aman dari SQL injection
  const rows = config.isMysql ? result[0] : result.rows;
  const sum = (list) => list.reduce((s, r) => s + Number(r.total_amount), 0);
  const data = rows.map((r) => ({
    ...r,
    total_amount: Number(r.total_amount),
    method: r.status === 'PAID' ? `Virtual Account${r.channel ? ` (${r.channel.replace(/_/g, ' ')})` : ''}` : '-',
  }));
  return {
    rows: data,
    totals: {
      billed: sum(data),
      paid: sum(data.filter((r) => r.status === 'PAID')),
      unpaid: sum(data.filter((r) => r.status === 'UNPAID')),
    },
  };
}

/** Nomor dokumen berurutan dari id arsip, contoh REKAP/2026/12/000001. */
function registerDocument({ accountId, studentId, filters }) {
  return transaction(async (trx) => {
    const now = new Date();
    const id = await insert(trx, 'report_documents', {
      document_number: `TMP-${crypto.randomUUID().slice(0, 30)}`, generated_by: accountId,
      student_id: studentId || null, filters: JSON.stringify(filters).slice(0, 255), generated_at: now,
    });
    const number = `REKAP/${now.getFullYear()}/${String(now.getMonth() + 1).padStart(2, '0')}/${String(id).padStart(6, '0')}`;
    await trx('report_documents').where({ id }).update({ document_number: number });
    return number;
  });
}

module.exports = { scheduleRows, paymentRecap, registerDocument, PAYMENT_RECAP_SQL };

/**
 * Data contoh kelas semester berjalan. Semua nama dan NIM FIKTIF. Aman dijalankan berulang.
 * Jalankan dari folder backend:  node scripts/isi-kelas.js
 */
const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const config = require('../src/config');
const { db, insert, transaction } = require('../src/db');
const academic = require('../src/services/academic');
const billing = require('../src/services/billing');
const { localDate } = require('../src/utils/time');

const LOGIN_NIM = '672025001'; // akun mahasiswa yang dipakai login

// 39 peserta fiktif. Awalan NIM 672099 sengaja dibuat agar tidak sama dengan NIM sungguhan.
const MEMBERS = Array.from({ length: 39 }, (_, i) => {
  const number = String(i + 1).padStart(2, '0');
  return [`6720990${number}`, `Mahasiswa Contoh ${number}`];
});

/** Peserta tanpa login yang masih memakai identitas lain diganti dengan identitas fiktif. */
async function anonymize(trx) {
  const rows = await trx('students as s').join('accounts as a', 'a.id', 's.account_id')
    .where({ 'a.role': 'STUDENT', 'a.is_active': false }).where('a.email', 'like', '%@data.invalid')
    .orderBy('s.id').select('s.id', 's.nim', 's.account_id');
  const used = new Set(rows.map((r) => r.nim));
  const free = MEMBERS.filter(([nim]) => !used.has(nim));
  const targets = rows.filter((r) => !MEMBERS.some(([nim]) => nim === r.nim));
  for (const row of targets) {
    const next = free.shift();
    if (!next) throw new Error('Data lama lebih banyak dari data contoh');
    const [nim, name] = next;
    await trx('students').where({ id: row.id }).update({ nim, name, intake_year: 2024 });
    await trx('accounts').where({ id: row.account_id }).update({ username: nim, email: `${nim}@data.invalid` });
  }
  return targets.length;
}

// kode, kelas, nama, sks, hari (1=Senin), mulai, selesai, ruang, dosen (fiktif), akun dosen pengelola
const CLASSES = [
  ['TC025', 'D', 'AST Riset Operasi', 1, 5, '15:00', '17:00', 'FTI308', 'Hendra Wijaya, M.Kom.', 'dosen1'],
  ['TC367', 'A', 'Kapita Selekta Software Engineering', 3, 6, '08:00', '12:00', 'FTI451', 'Ratna Kusumawati, M.T.', 'dosen2'],
  ['TC714', 'A', 'Software Quality Assurance', 3, 3, '13:00', '16:00', 'FTI464', 'Agus Setiabudi, M.Cs.', 'dosen1'],
  ['TC715', 'B', 'Manajemen Proyek', 3, 1, '13:00', '16:00', 'FTI300', 'Lestari Puspita, M.Kom.', 'dosen2'],
  ['TC719', 'B', 'Pemrograman Berorientasi Platform', 3, 2, '07:00', '10:00', 'FTI464', 'Doni Prasetya, M.T.', 'dosen1'],
  ['TC733', 'G', 'Deep Learning', 3, 1, '10:00', '13:00', 'FTI333', 'Sari Anggraini, Ph.D.', 'dosen2'],
  ['TC739', 'E', 'Riset Operasi', 3, 2, '13:00', '15:00', 'FTI329', 'Bambang Nugraha, M.Si.', 'dosen1'],
];

async function main() {
  if (config.isProduction) throw new Error('Tidak boleh dijalankan di production');
  const period = await academic.activePeriod();
  if (!period) throw new Error('Belum ada periode aktif');
  const student = await db('students').where({ nim: LOGIN_NIM }).first();
  if (!student) throw new Error(`Mahasiswa ${LOGIN_NIM} tidak ditemukan`);
  // Sandi acak yang tidak disimpan, akun juga nonaktif: data ini tidak bisa dipakai login
  const locked = await bcrypt.hash(crypto.randomBytes(32).toString('hex'), 10);

  let replaced = 0;
  await transaction(async (trx) => {
    replaced = await anonymize(trx);
    const now = new Date();
    const one = (table, where) => trx(table).where(where).first();
    const ensure = async (table, where, extra = {}) =>
      (await one(table, where))?.id ?? insert(trx, table, { ...where, ...extra });
    const account = (username, role) => ensure('accounts', { username }, {
      email: `${username}@data.invalid`, role, password_hash: locked, is_active: false, created_at: now,
    });

    const lecturers = [];
    for (let i = 0; i < CLASSES.length; i++) {
      const code = `D10${i + 1}`;
      let row = await one('lecturers', { code });
      if (!row) {
        const account_id = await account(`data-${code.toLowerCase()}`, 'LECTURER');
        row = { id: await insert(trx, 'lecturers', { account_id, code, national_lecturer_number: `99000000${i + 1}`, name: CLASSES[i][8] }) };
      }
      lecturers.push(row.id);
    }

    const memberIds = [];
    for (const [nim, name] of MEMBERS) {
      let row = await one('students', { nim });
      if (!row) {
        const account_id = await account(nim, 'STUDENT');
        row = { id: await insert(trx, 'students', {
          nim, name, account_id, study_program_id: student.study_program_id, advisor_id: lecturers[0],
          intake_year: 2024, academic_status: 'ACTIVE', created_at: now,
        }) };
      }
      memberIds.push(row.id);
    }

    const newClasses = [];
    for (let i = 0; i < CLASSES.length; i++) {
      const [code, class_code, name, credits, day, start, end, roomCode, , manager] = CLASSES[i];
      const course_id = await ensure('courses', { code }, {
        name, study_program_id: student.study_program_id, credits, theory_credits: credits, practice_credits: 0, recommended_semester: 5,
      });
      const class_id = await ensure('classes', { course_id, academic_period_id: period.id, class_code }, { quota: 50 });
      newClasses.push(class_id);
      const room_id = await ensure('rooms', { code: roomCode }, { name: `Ruang ${roomCode}`, capacity: 50 });
      if (!(await one('class_schedules', { class_id }))) {
        await insert(trx, 'class_schedules', { class_id, room_id, day_of_week: day, start_time: start, end_time: end });
      }
      const owner = await trx('lecturers as l').join('accounts as a', 'a.id', 'l.account_id')
        .where('a.username', manager).first('l.id');
      if (!owner) throw new Error(`Akun ${manager} tidak ditemukan`);
      await ensure('class_lecturers', { class_id, lecturer_id: lecturers[i] }, { role: 'COORDINATOR' });
      await ensure('class_lecturers', { class_id, lecturer_id: owner.id }, { role: 'MEMBER' });

      for (const student_id of [student.id, ...memberIds]) {
        await ensure('course_enrollments', { student_id, class_id }, {
          status: 'APPROVED', approved_by: owner.id, approved_at: now, enrolled_at: now,
        });
      }
      if (!(await one('meetings', { class_id }))) {
        await insert(trx, 'meetings', {
          class_id, meeting_number: 1, meeting_date: localDate(now), topic: 'Pendahuluan', attendance_opened_at: now,
        });
      }
    }

    // Mata kuliah contoh lama milik akun login disembunyikan dari semester berjalan
    const old = await trx('course_enrollments as e').join('classes as k', 'k.id', 'e.class_id')
      .where({ 'e.student_id': student.id, 'k.academic_period_id': period.id })
      .whereNotIn('e.class_id', newClasses).whereIn('e.status', ['SUBMITTED', 'APPROVED']).select('e.id');
    if (old.length) await trx('course_enrollments').whereIn('id', old.map((r) => r.id)).update({ status: 'CANCELLED' });

    await billing.syncTuitionInvoice(trx, student, period.id);
  });
  console.log(`Selesai: ${CLASSES.length} matakuliah, ${MEMBERS.length} mahasiswa contoh, presensi pertemuan 1 dibuka.`);
  if (replaced) console.log(`${replaced} data lama sudah disamarkan.`);
}

main().catch((error) => { console.error('GAGAL:', error.message); process.exitCode = 1; }).finally(() => db.destroy());

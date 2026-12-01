/**
 * Data contoh kelas semester berjalan dengan tiga akun login: admin, dosen1, 672025002 (Bella).
 * Akun lain DINONAKTIFKAN (tidak dihapus). Semua peserta tambahan FIKTIF. Aman dijalankan berulang.
 * Jalankan dari folder backend:  node scripts/isi-kelas.js
 */
const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const config = require('../src/config');
const { db, insert, transaction } = require('../src/db');
const academic = require('../src/services/academic');
const billing = require('../src/services/billing');
const { localDate } = require('../src/utils/time');

// Hanya tiga akun ini yang bisa login
const ADMIN = 'admin';
const LECTURER = 'dosen1';
const STUDENT = '672025002';

const MEETINGS = 14; // jumlah pertemuan tiap matakuliah

// 39 peserta fiktif. Awalan NIM 672099 sengaja dibuat agar tidak sama dengan NIM sungguhan.
const MEMBERS = Array.from({ length: 39 }, (_, i) => {
  const number = String(i + 1).padStart(2, '0');
  return [`6720990${number}`, 'Mahasiswa'];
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

// kode, kelas, nama, sks, hari (1=Senin), mulai, selesai, ruang, nama dosen (fiktif, tanpa login)
const CLASSES = [
  ['TC025', 'D', 'AST Riset Operasi', 1, 5, '15:00', '17:00', 'FTI308', 'Hendra Wijaya, M.Kom.'],
  ['TC367', 'A', 'Kapita Selekta Software Engineering', 3, 6, '08:00', '12:00', 'FTI451', 'Ratna Kusumawati, M.T.'],
  ['TC714', 'A', 'Software Quality Assurance', 3, 3, '13:00', '16:00', 'FTI464', 'Agus Setiabudi, M.Cs.'],
  ['TC715', 'B', 'Manajemen Proyek', 3, 1, '13:00', '16:00', 'FTI300', 'Lestari Puspita, M.Kom.'],
  ['TC719', 'B', 'Pemrograman Berorientasi Platform', 3, 2, '07:00', '10:00', 'FTI464', 'Doni Prasetya, M.T.'],
  ['TC733', 'G', 'Deep Learning', 3, 1, '10:00', '13:00', 'FTI333', 'Sari Anggraini, Ph.D.'],
  ['TC739', 'E', 'Riset Operasi', 3, 2, '13:00', '15:00', 'FTI329', 'Bambang Nugraha, M.Si.'],
];

/**
 * KRS hanya bisa diisi kalau tagihan registrasi ulang lunas. Data contoh dilengkapi lewat alur
 * VA dan pembayaran yang sama dengan aplikasi. Tagihan yang sudah ada tidak diubah.
 */
async function ensureRegistrationPaid(student, periodId) {
  const where = { student_id: student.id, academic_period_id: periodId, invoice_type: 'REGISTRATION' };
  if (await db('invoices').where(where).whereNot('status', 'CANCELLED').first()) return false;
  const program = await db('study_programs').where({ id: student.study_program_id }).first();
  const invoiceId = await transaction((trx) => billing.createInvoice(trx, {
    studentId: student.id, periodId, type: 'REGISTRATION',
    items: [
      { component_name: 'SPP', amount: program.registration_fee },
      { component_name: 'BPP', amount: program.bpp_fee },
      { component_name: 'Layanan kemahasiswaan', amount: config.studentServiceFee },
    ],
  }));
  const va = await billing.requestVirtualAccount(student.id, invoiceId, 'BNI');
  await billing.recordPayment({ va_number: va.va_number, amount: va.amount, channel: 'SIMULASI', bank_reference: `CONTOH-REG-${invoiceId}` });
  return true;
}

async function main() {
  if (config.isProduction) throw new Error('Tidak boleh dijalankan di production');
  const period = await academic.activePeriod();
  if (!period) throw new Error('Belum ada periode aktif');
  const student = await db('students').where({ nim: STUDENT }).first();
  if (!student) throw new Error(`Mahasiswa ${STUDENT} tidak ditemukan`);
  const owner = await db('lecturers as l').join('accounts as a', 'a.id', 'l.account_id')
    .where('a.username', LECTURER).first('l.id');
  if (!owner) throw new Error(`Akun ${LECTURER} tidak ditemukan`);
  if (!(await db('accounts').where({ username: ADMIN }).first())) throw new Error(`Akun ${ADMIN} tidak ditemukan`);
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
      if (row.name !== name) await trx('students').where({ id: row.id }).update({ name });
      memberIds.push(row.id);
    }

    const newClasses = [];
    for (let i = 0; i < CLASSES.length; i++) {
      const [code, class_code, name, credits, day, start, end, roomCode] = CLASSES[i];
      const course_id = await ensure('courses', { code }, {
        name, study_program_id: student.study_program_id, credits, theory_credits: credits, practice_credits: 0, recommended_semester: 5,
      });
      const class_id = await ensure('classes', { course_id, academic_period_id: period.id, class_code }, { quota: 50 });
      newClasses.push(class_id);
      const room_id = await ensure('rooms', { code: roomCode }, { name: `Ruang ${roomCode}`, capacity: 50 });
      if (!(await one('class_schedules', { class_id }))) {
        await insert(trx, 'class_schedules', { class_id, room_id, day_of_week: day, start_time: start, end_time: end });
      }
      await ensure('class_lecturers', { class_id, lecturer_id: lecturers[i] }, { role: 'COORDINATOR' });
      await ensure('class_lecturers', { class_id, lecturer_id: owner.id }, { role: 'MEMBER' });
      // Pengelola kelas hanya dosen1, dosen berakun lain dilepas
      await trx('class_lecturers').where({ class_id }).whereNotIn('lecturer_id', [lecturers[i], owner.id]).delete();

      for (const student_id of [student.id, ...memberIds]) {
        await ensure('course_enrollments', { student_id, class_id }, {
          status: 'APPROVED', approved_by: owner.id, approved_at: now, enrolled_at: now,
        });
      }
    }

    // Registrasi ulang periode aktif harus selesai agar semester dan beban SKS tampil
    const where = { student_id: student.id, academic_period_id: period.id };
    const registration = await one('reregistrations', where);
    const done = { status: 'COMPLETED', max_credits: Math.max(registration?.max_credits || 0, 21), registered_at: registration?.registered_at || now };
    if (!registration) await insert(trx, 'reregistrations', { ...where, ...done, semester_number: 3 });
    else if (registration.status !== 'COMPLETED') await trx('reregistrations').where({ id: registration.id }).update(done);

    // Bella hanya memegang 7 matakuliah di atas pada semester berjalan
    const old = await trx('course_enrollments as e').join('classes as k', 'k.id', 'e.class_id')
      .where({ 'e.student_id': student.id, 'k.academic_period_id': period.id })
      .whereNotIn('e.class_id', newClasses).whereIn('e.status', ['SUBMITTED', 'APPROVED']).select('e.id');
    if (old.length) await trx('course_enrollments').whereIn('id', old.map((r) => r.id)).update({ status: 'CANCELLED' });
    await trx('course_enrollments').where({ student_id: student.id }).whereIn('class_id', newClasses)
      .whereNot('status', 'APPROVED').update({ status: 'APPROVED', approved_at: now });
    await trx('course_enrollments').where({ student_id: student.id }).whereIn('class_id', newClasses).update({ approved_by: owner.id });
    await billing.syncTuitionInvoice(trx, student, period.id);

    // 14 pertemuan per matakuliah: 1 sampai 13 sudah selesai (Bella hadir), ke-14 sedang dibuka.
    // Kelas yang sudah punya 14 pertemuan tidak diubah, agar buka/tutup dari dosen tetap berlaku.
    for (let i = 0; i < newClasses.length; i++) {
      const class_id = newClasses[i];
      const [, , , , day, start] = CLASSES[i];
      // Hari kuliah terakhir sebelum hari ini, dipakai untuk pertemuan ke-13
      const sinceClass = ((((now.getDay() + 6) % 7) + 1 - day + 7) % 7) || 7;
      const existing = await trx('meetings').where({ class_id });
      if (existing.length >= MEETINGS) continue;
      const enrollment = await one('course_enrollments', { class_id, student_id: student.id });
      for (let number = 1; number <= MEETINGS; number++) {
        const last = number === MEETINGS;
        const daysAgo = last ? 0 : sinceClass + (MEETINGS - 1 - number) * 7;
        const date = last ? now : new Date(`${localDate(new Date(now.getTime() - daysAgo * 86400000))}T${start}:00`);
        const closed = last ? null : new Date(date.getTime() + 30 * 60000);
        const found = existing.find((m) => m.meeting_number === number);
        const schedule = { meeting_date: localDate(date), attendance_opened_at: date, attendance_closed_at: closed };
        let id = found?.id;
        if (found) await trx('meetings').where({ id }).update(schedule);
        else id = await insert(trx, 'meetings', { class_id, meeting_number: number, topic: number === 1 ? 'Pendahuluan' : `Materi pertemuan ${number}`, ...schedule });
        const where = { meeting_id: id, enrollment_id: enrollment.id };
        if (!last && !(await one('attendances', where))) {
          await insert(trx, 'attendances', { ...where, status: 'PRESENT', attended_at: date });
        }
      }
    }

    // Mahasiswa lain di luar peserta contoh dikeluarkan dari kelas
    const outsiders = await trx('course_enrollments').whereIn('class_id', newClasses)
      .whereNotIn('student_id', [student.id, ...memberIds]).whereIn('status', ['SUBMITTED', 'APPROVED']).select('id', 'student_id');
    if (outsiders.length) {
      await trx('course_enrollments').whereIn('id', outsiders.map((r) => r.id)).update({ status: 'CANCELLED' });
      for (const id of new Set(outsiders.map((r) => r.student_id))) {
        await billing.syncTuitionInvoice(trx, await one('students', { id }), period.id);
      }
    }

    // Hanya tiga akun yang aktif. Sesi akun lain langsung berakhir.
    const keep = [ADMIN, LECTURER, STUDENT];
    await trx('accounts').whereIn('username', keep).update({ is_active: true });
    await trx('accounts').whereNotIn('username', keep).where({ is_active: true })
      .update({ is_active: false, token_version: trx.raw('token_version + 1') });
  });
  const paidNow = await ensureRegistrationPaid(student, period.id);
  if (paidNow) console.log('Tagihan registrasi ulang Bella dibuat dan ditandai lunas (data contoh).');
  console.log(`Selesai: ${CLASSES.length} matakuliah, ${MEMBERS.length} peserta, ${MEETINGS} pertemuan per matakuliah, pertemuan ${MEETINGS} dibuka.`);
  console.log(`Akun yang bisa login: ${ADMIN}, ${LECTURER}, ${STUDENT}`);
  if (replaced) console.log(`${replaced} data lama sudah disamarkan.`);
}

main().catch((error) => { console.error('GAGAL:', error.message); process.exitCode = 1; }).finally(() => db.destroy());

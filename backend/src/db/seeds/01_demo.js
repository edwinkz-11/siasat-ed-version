/**
 * Data contoh (fiktif). Jadwal registrasi ulang dan KRS dihitung relatif dari hari
 * seed dijalankan, jadi demo selalu berada di dalam masa yang terbuka.
 * Semua akun memakai kata sandi: password123
 */
const bcrypt = require('bcryptjs');
const { insert } = require('../index');
const config = require('../../config');
const { encrypt, sha256Keyed } = require('../../utils/crypto');
const { localDate, addDays } = require('../../utils/time');

exports.seed = async (knex) => {
  if (config.isProduction) throw new Error('Seed demo tidak boleh dijalankan di production');
  const existing = await knex('accounts').first();
  if (existing) {
    console.log('Data sudah ada. Jalankan "npm run db:reset" untuk mengulang dari awal.');
    return;
  }

  const now = new Date();
  const passwordHash = await bcrypt.hash('password123', 10);
  const add = (table, data) => insert(knex, table, data);
  const account = (username, email, role) =>
    add('accounts', { username, email, role, password_hash: passwordHash, created_at: now });

  await account('admin', 'admin@siasat.test', 'ADMIN');

  const fti = await add('faculties', { code: 'FTI', name: 'Fakultas Teknologi Informasi' });
  const fiskom = await add('faculties', { code: 'FISKOM', name: 'Fakultas Ilmu Sosial dan Ilmu Komunikasi' });
  const program = (faculty_id, code, name) =>
    add('study_programs', {
      faculty_id, code, name, degree_level: 'S1', required_credits: 144,
      registration_fee: 1500000, bpp_fee: 1000000, fee_per_credit: 225000,
    });
  const ti = await program(fti, '672', 'Teknik Informatika');
  await program(fiskom, '362', 'Ilmu Komunikasi');

  const lecturers = [];
  for (const [username, code, nidn, name] of [
    ['dosen1', 'D001', '0600000001', 'Budi Santoso, M.Kom.'],
    ['dosen2', 'D002', '0600000002', 'Maria Wulandari, M.T.'],
    ['dosen3', 'D003', '0600000003', 'Yohanes Prakoso, M.Cs.'],
  ]) {
    const account_id = await account(username, `${username}@siasat.test`, 'LECTURER');
    lecturers.push(await add('lecturers', { account_id, code, national_lecturer_number: nidn, name }));
  }

  const students = [];
  for (const [nim, name, advisor] of [
    ['672025001', 'Andreas Nugroho', 0], // sudah registrasi, lunas, KRS disetujui
    ['672025002', 'Bella Kristiani', 0], // belum registrasi ulang
    ['672025003', 'Christian Wijaya', 0], // sudah registrasi, lunas, KRS diajukan
    ['672025004', 'Dina Maharani', 1], // sudah registrasi, belum bayar
  ]) {
    // username mahasiswa = NIM (unik)
    const account_id = await account(nim, `${nim}@student.siasat.test`, 'STUDENT');
    students.push(await add('students', {
      nim, account_id, name, study_program_id: ti, advisor_id: lecturers[advisor],
      intake_year: 2025, academic_status: 'ACTIVE', created_at: now,
    }));
  }

  await add('student_administrations', {
    student_id: students[0], birth_place: 'Salatiga', birth_date: '2006-04-12',
    family_card_number: encrypt('3300000000000001'),
    national_id_number: encrypt('3300000000000011'),
    national_id_hash: sha256Keyed('3300000000000011'),
    phone_number: '081200000001', contact_email: 'andreas@contoh.test',
    bank_account_number: encrypt('1234567890'), bank_name: 'BNI',
    bank_account_holder: 'Andreas Nugroho', holder_relationship: 'Pribadi', updated_at: now,
  });

  const scales = {};
  for (const [letter, grade_point, min_score, max_score] of [
    ['A', 4.0, 85, 100], ['AB', 3.5, 80, 84.99], ['B', 3.0, 70, 79.99], ['BC', 2.5, 65, 69.99],
    ['C', 2.0, 55, 64.99], ['D', 1.0, 40, 54.99], ['E', 0.0, 0, 39.99],
  ]) {
    scales[letter] = await add('grade_scales', { letter, grade_point, min_score, max_score });
  }

  const course = {};
  for (const [code, name, theory, practice, semester] of [
    ['TC101', 'Algoritma dan Pemrograman', 2, 2, 1],
    ['TC102', 'Matematika Diskrit', 3, 0, 1],
    ['TC103', 'Pengantar Teknologi Informasi', 2, 0, 1],
    ['TC201', 'Struktur Data', 2, 1, 2],
    ['TC202', 'Basis Data', 2, 1, 2],
    ['TC301', 'Pemrograman Berbasis Platform', 2, 2, 3],
    ['TC302', 'Rekayasa Perangkat Lunak', 3, 0, 3],
    ['TC303', 'Jaringan Komputer', 2, 1, 3],
    ['TC304', 'Sistem Operasi', 3, 0, 3],
    ['TC305', 'Interaksi Manusia dan Komputer', 3, 0, 3],
  ]) {
    course[code] = {
      credits: theory + practice,
      id: await add('courses', {
        code, name, study_program_id: ti, credits: theory + practice,
        theory_credits: theory, practice_credits: practice, recommended_semester: semester,
      }),
    };
  }

  const rooms = [];
  for (const [code, name, capacity] of [
    ['FTI-401', 'Ruang Teori 401', 40], ['FTI-402', 'Ruang Teori 402', 40], ['LAB-RPL', 'Laboratorium RPL', 30],
  ]) {
    rooms.push(await add('rooms', { code, name, capacity }));
  }

  const period = (academic_year, semester_type, startOffset, regFrom, regTo, krsFrom, krsTo, is_active) =>
    add('academic_periods', {
      academic_year, semester_type, is_active,
      start_date: localDate(addDays(now, startOffset)),
      end_date: localDate(addDays(now, startOffset + 150)),
      reregistration_open_at: addDays(now, regFrom), reregistration_close_at: addDays(now, regTo),
      course_registration_open_at: addDays(now, krsFrom), course_registration_close_at: addDays(now, krsTo),
    });
  const past1 = await period('2025/2026', 'ODD', -460, -475, -465, -470, -455, false);
  const past2 = await period('2025/2026', 'EVEN', -290, -305, -295, -300, -285, false);
  const current = await period('2026/2027', 'ODD', -14, -30, 60, -30, 60, true);

  const makeClass = async (code, periodId, lecturerIndex, day, start, end, roomIndex, quota = 30, classCode = 'A') => {
    const class_id = await add('classes', {
      course_id: course[code].id, academic_period_id: periodId, class_code: classCode, quota,
    });
    await add('class_lecturers', { class_id, lecturer_id: lecturers[lecturerIndex], role: 'COORDINATOR' });
    await add('class_schedules', {
      class_id, room_id: rooms[roomIndex], day_of_week: day, start_time: start, end_time: end,
    });
    return { id: class_id, code };
  };

  // Riwayat dua semester sebelumnya
  const history = [
    [past1, [['TC101', 1, 1], ['TC102', 2, 1], ['TC103', 3, 0]], 1],
    [past2, [['TC201', 1, 0], ['TC202', 2, 2]], 2],
  ];
  const scoreTable = [
    [88, 78, 90, 82, 86], [74, 66, 80, 72, 70], [81, 72, 85, 77, 84], [68, 57, 75, 62, 71],
  ];
  const letterOf = (s) =>
    s >= 85 ? ['A', 4] : s >= 80 ? ['AB', 3.5] : s >= 70 ? ['B', 3] : s >= 65 ? ['BC', 2.5] : s >= 55 ? ['C', 2] : ['D', 1];
  let scoreIndex = 0;
  for (const [periodId, courses, semester] of history) {
    for (const s of students) {
      await add('reregistrations', {
        student_id: s, academic_period_id: periodId, semester_number: semester,
        max_credits: 20, status: 'COMPLETED', registered_at: addDays(now, semester === 1 ? -470 : -300),
      });
    }
    for (const [code, day, roomIndex] of courses) {
      const klass = await makeClass(code, periodId, day % 3, day, '07:00', '09:30', roomIndex);
      for (let i = 0; i < students.length; i++) {
        const enrollment_id = await add('course_enrollments', {
          student_id: students[i], class_id: klass.id, status: 'APPROVED',
          approved_by: lecturers[i === 3 ? 1 : 0], approved_at: addDays(now, -280), enrolled_at: addDays(now, -285),
        });
        const score = scoreTable[i][scoreIndex];
        const [letter, point] = letterOf(score);
        await add('grades', {
          enrollment_id, grade_scale_id: scales[letter], score, letter_snapshot: letter,
          grade_point_snapshot: point, credits_snapshot: course[code].credits,
          entered_by: lecturers[day % 3], updated_at: addDays(now, -200),
        });
      }
      scoreIndex += 1;
    }
  }

  // Semester berjalan
  const pbp = await makeClass('TC301', current, 0, 1, '07:00', '10:00', 2);
  const rpl = await makeClass('TC302', current, 1, 2, '09:00', '11:30', 0);
  const jarkom = await makeClass('TC303', current, 2, 3, '13:00', '15:30', 1);
  await makeClass('TC304', current, 2, 4, '07:00', '09:30', 0);
  await makeClass('TC305', current, 1, 1, '08:00', '10:30', 1); // sengaja bentrok dengan TC301
  await makeClass('TC305', current, 1, 5, '09:00', '11:30', 1, 1, 'B'); // kuota 1, untuk uji kelas penuh

  const totalCredits = (list) => list.reduce((sum, k) => sum + course[k.code].credits, 0);
  const invoice = async (studentId, type, items, status, suffix) => {
    const total = items.reduce((s, [, a]) => s + a, 0);
    const id = await add('invoices', {
      student_id: studentId, academic_period_id: current, invoice_type: type,
      invoice_number: `INV-DEMO-${suffix}`, due_date: localDate(addDays(now, 30)),
      total_amount: total, status, paid_at: status === 'PAID' ? addDays(now, -5) : null, created_at: addDays(now, -7),
    });
    for (const [component_name, amount] of items) await add('invoice_items', { invoice_id: id, component_name, amount });
    if (status === 'PAID') {
      const va = await add('virtual_accounts', {
        invoice_id: id, va_number: `8808${String(id).padStart(12, '0')}`, amount: total,
        expired_at: addDays(now, -4), status: 'PAID', created_at: addDays(now, -5),
      });
      await add('payments', {
        virtual_account_id: va, paid_at: addDays(now, -5), amount: total,
        channel: 'MOBILE_BANKING', bank_reference: `SEED-${suffix}`, created_at: addDays(now, -5),
      });
    }
  };
  const registrationItems = [['SPP', 1500000], ['BPP', 1000000], ['Layanan kemahasiswaan', config.studentServiceFee]];

  const enrollments = {};
  for (const [index, paid, classes, status] of [
    [0, true, [pbp, rpl, jarkom], 'APPROVED'],
    [2, true, [pbp, rpl], 'SUBMITTED'],
    [3, false, [], null],
  ]) {
    const studentId = students[index];
    await add('reregistrations', {
      student_id: studentId, academic_period_id: current, semester_number: 3,
      max_credits: 21, status: 'COMPLETED', registered_at: addDays(now, -7),
    });
    await invoice(studentId, 'REGISTRATION', registrationItems, paid ? 'PAID' : 'UNPAID', `R${index + 1}`);
    for (const klass of classes) {
      const id = await add('course_enrollments', {
        student_id: studentId, class_id: klass.id, status, enrolled_at: addDays(now, -4),
        approved_by: status === 'APPROVED' ? lecturers[0] : null,
        approved_at: status === 'APPROVED' ? addDays(now, -3) : null,
      });
      if (index === 0) enrollments[klass.code] = id;
    }
    if (classes.length) {
      await invoice(studentId, 'TUITION', [[`Uang kuliah (${totalCredits(classes)} sks)`, totalCredits(classes) * 225000]], 'UNPAID', `T${index + 1}`);
    }
  }

  const meeting1 = await add('meetings', {
    class_id: pbp.id, meeting_number: 1, meeting_date: localDate(addDays(now, -7)),
    topic: 'Pengantar arsitektur client server', attendance_opened_at: addDays(now, -7), attendance_closed_at: addDays(now, -7),
  });
  await add('attendances', { meeting_id: meeting1, enrollment_id: enrollments.TC301, status: 'PRESENT', attended_at: addDays(now, -7) });
  await add('meetings', {
    class_id: pbp.id, meeting_number: 2, meeting_date: localDate(now),
    topic: 'REST API dengan Node.js', attendance_opened_at: now,
  });

  const fs = require('fs');
  const path = require('path');
  fs.mkdirSync(config.uploadDir, { recursive: true });
  fs.writeFileSync(path.join(config.uploadDir, 'demo-rps.txt'), 'RPS Pemrograman Berbasis Platform (berkas contoh)\n');
  await add('class_files', { class_id: pbp.id, file_name: 'RPS-Pemrograman-Berbasis-Platform.txt', file_url: 'demo-rps.txt', uploaded_at: now });

  const categories = [];
  for (const name of ['Penalaran', 'Organisasi', 'Minat dan Bakat', 'Pengabdian Masyarakat']) {
    categories.push(await add('activity_categories', { name }));
  }
  for (const [c, activity_name, offset, points] of [
    [0, 'Seminar Keamanan Siber', -120, 10], [1, 'Panitia Dies Natalis Fakultas', -90, 20], [3, 'Bakti sosial desa binaan', -40, 15],
  ]) {
    await add('student_activities', {
      student_id: students[0], category_id: categories[c], activity_name,
      activity_date: localDate(addDays(now, offset)), points, created_at: now,
    });
  }
  console.log('Seed selesai. Login: admin / dosen1 / 672025001, kata sandi: password123');
};

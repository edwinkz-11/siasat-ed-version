/**
 * Skema SIASAT: 26 tabel sesuai ERD pada SRS, nama dalam bahasa Inggris.
 * Aturan: setiap tabel hanya punya satu primary key `id` (auto increment).
 * NIM, NIK (lewat hash), kode dosen, kode mata kuliah, dsb. dibuat UNIQUE.
 * Kolom bertanda (+) adalah tambahan untuk menutup celah ERD (lihat docs/ANALISIS.md).
 */
const TABLES = [
  'accounts', 'password_reset_tokens', 'faculties', 'study_programs', 'lecturers', 'students',
  'student_administrations', 'courses', 'academic_periods', 'classes', 'class_lecturers', 'rooms',
  'class_schedules', 'grade_scales', 'reregistrations', 'course_enrollments', 'grades', 'meetings',
  'attendances', 'class_files', 'invoices', 'invoice_items', 'virtual_accounts', 'payments',
  'activity_categories', 'student_activities',
];

exports.up = async (knex) => {
  const create = (name, build) =>
    knex.schema.createTable(name, (t) => {
      t.increments('id');
      build(t);
    });
  const ref = (t, column, table, onDelete = 'RESTRICT') =>
    t.integer(column).unsigned().notNullable().references('id').inTable(table).onDelete(onDelete);
  const createdAt = (t, name = 'created_at') => t.dateTime(name).notNullable().defaultTo(knex.fn.now());
  const money = (t, name) => t.decimal(name, 12, 2).notNullable().defaultTo(0);

  await create('accounts', (t) => {
    t.string('username', 50).notNullable().unique();
    t.string('email', 100).notNullable().unique();
    t.string('password_hash', 255).notNullable();
    t.enu('role', ['STUDENT', 'LECTURER', 'ADMIN']).notNullable();
    t.boolean('is_active').notNullable().defaultTo(true);
    t.dateTime('last_login_at');
    t.integer('token_version').notNullable().defaultTo(0); // (+) mengakhiri sesi saat logout
    createdAt(t);
  });
  await create('password_reset_tokens', (t) => {
    ref(t, 'account_id', 'accounts', 'CASCADE');
    t.string('token_hash', 255).notNullable().index();
    t.dateTime('expired_at').notNullable();
    t.dateTime('used_at');
    createdAt(t);
  });
  await create('faculties', (t) => {
    t.string('code', 10).notNullable().unique();
    t.string('name', 100).notNullable();
  });
  await create('study_programs', (t) => {
    ref(t, 'faculty_id', 'faculties');
    t.string('code', 10).notNullable().unique();
    t.string('name', 100).notNullable();
    t.enu('degree_level', ['D3', 'D4', 'S1', 'S2', 'S3']).notNullable();
    t.smallint('required_credits').notNullable().defaultTo(144); // (+) "Masa studi x dari y sks"
    money(t, 'registration_fee'); // (+) dasar tagihan registrasi ulang
    money(t, 'fee_per_credit'); // (+) dasar tagihan pelunasan
  });
  await create('lecturers', (t) => {
    ref(t, 'account_id', 'accounts');
    t.unique(['account_id']);
    t.string('code', 10).notNullable().unique();
    t.string('national_lecturer_number', 20).notNullable().unique();
    t.string('name', 100).notNullable();
  });
  await create('students', (t) => {
    t.string('nim', 15).notNullable().unique();
    ref(t, 'study_program_id', 'study_programs');
    ref(t, 'account_id', 'accounts');
    t.unique(['account_id']);
    ref(t, 'advisor_id', 'lecturers');
    t.string('name', 100).notNullable();
    t.smallint('intake_year').notNullable();
    t.enu('academic_status', ['ACTIVE', 'ON_LEAVE', 'INACTIVE', 'GRADUATED', 'DROPPED_OUT']).notNullable().defaultTo('ACTIVE');
    createdAt(t);
  });
  await create('student_administrations', (t) => {
    ref(t, 'student_id', 'students', 'CASCADE');
    t.unique(['student_id']);
    t.string('birth_place', 50);
    t.date('birth_date');
    t.text('family_card_number'); // terenkripsi AES-256-GCM
    t.text('national_id_number'); // NIK terenkripsi
    t.string('national_id_hash', 64).unique(); // (+) menjaga NIK tetap unik
    t.string('phone_number', 20);
    t.string('contact_email', 100);
    t.text('bank_account_number'); // terenkripsi
    t.string('bank_name', 50);
    t.string('bank_account_holder', 100);
    t.string('holder_relationship', 50);
    createdAt(t, 'updated_at');
  });
  await create('courses', (t) => {
    t.string('code', 15).notNullable().unique();
    ref(t, 'study_program_id', 'study_programs');
    t.string('name', 150).notNullable();
    t.smallint('credits').notNullable();
    t.smallint('theory_credits').notNullable();
    t.smallint('practice_credits').notNullable();
    t.smallint('recommended_semester').notNullable();
    t.check('?? = ?? + ??', ['credits', 'theory_credits', 'practice_credits'], 'courses_credits_sum');
  });
  await create('academic_periods', (t) => {
    t.string('academic_year', 9).notNullable();
    t.enu('semester_type', ['ODD', 'EVEN', 'SHORT']).notNullable();
    t.date('start_date').notNullable();
    t.date('end_date').notNullable();
    t.dateTime('reregistration_open_at').notNullable();
    t.dateTime('reregistration_close_at').notNullable();
    t.dateTime('course_registration_open_at').notNullable();
    t.dateTime('course_registration_close_at').notNullable();
    t.boolean('is_active').notNullable().defaultTo(false);
    t.unique(['academic_year', 'semester_type']);
  });
  await create('classes', (t) => {
    ref(t, 'course_id', 'courses');
    ref(t, 'academic_period_id', 'academic_periods');
    t.string('class_code', 5).notNullable();
    t.smallint('quota').notNullable();
    t.unique(['course_id', 'academic_period_id', 'class_code']);
  });
  await create('class_lecturers', (t) => {
    ref(t, 'class_id', 'classes', 'CASCADE');
    ref(t, 'lecturer_id', 'lecturers');
    t.enu('role', ['COORDINATOR', 'MEMBER']).notNullable();
    t.unique(['class_id', 'lecturer_id']);
  });
  await create('rooms', (t) => {
    t.string('code', 20).notNullable().unique();
    t.string('name', 50).notNullable();
    t.smallint('capacity').notNullable();
  });
  await create('class_schedules', (t) => {
    ref(t, 'class_id', 'classes', 'CASCADE');
    ref(t, 'room_id', 'rooms');
    t.smallint('day_of_week').notNullable(); // 1 = Senin ... 7 = Minggu
    t.time('start_time').notNullable();
    t.time('end_time').notNullable();
  });
  await create('grade_scales', (t) => {
    t.string('letter', 2).notNullable().unique();
    t.decimal('grade_point', 3, 2).notNullable();
    t.decimal('min_score', 5, 2).notNullable();
    t.decimal('max_score', 5, 2).notNullable();
  });
  await create('reregistrations', (t) => {
    ref(t, 'student_id', 'students');
    ref(t, 'academic_period_id', 'academic_periods');
    t.smallint('semester_number').notNullable();
    t.smallint('max_credits').notNullable();
    t.enu('status', ['NOT_COMPLETED', 'COMPLETED']).notNullable().defaultTo('NOT_COMPLETED');
    t.dateTime('registered_at');
    t.unique(['student_id', 'academic_period_id']);
  });
  await create('course_enrollments', (t) => {
    ref(t, 'student_id', 'students');
    ref(t, 'class_id', 'classes');
    t.enu('take_type', ['NEW', 'REPEAT']).notNullable().defaultTo('NEW');
    t.enu('status', ['SUBMITTED', 'APPROVED', 'REJECTED', 'CANCELLED']).notNullable().defaultTo('SUBMITTED');
    t.integer('approved_by').unsigned().references('id').inTable('lecturers');
    t.dateTime('approved_at');
    t.string('note', 100);
    createdAt(t, 'enrolled_at');
    t.unique(['student_id', 'class_id']);
  });
  await create('grades', (t) => {
    ref(t, 'enrollment_id', 'course_enrollments');
    t.unique(['enrollment_id']);
    ref(t, 'grade_scale_id', 'grade_scales');
    t.decimal('score', 5, 2).notNullable();
    // (+) salinan saat nilai disahkan, agar IPK lama tidak berubah bila data master diubah
    t.string('letter_snapshot', 2).notNullable();
    t.decimal('grade_point_snapshot', 3, 2).notNullable();
    t.smallint('credits_snapshot').notNullable();
    t.integer('entered_by').unsigned().references('id').inTable('lecturers'); // (+) jejak penginput
    createdAt(t, 'updated_at');
  });
  await create('meetings', (t) => {
    ref(t, 'class_id', 'classes', 'CASCADE');
    t.smallint('meeting_number').notNullable();
    t.date('meeting_date').notNullable();
    t.string('topic', 200).notNullable();
    t.dateTime('attendance_opened_at');
    t.dateTime('attendance_closed_at');
    t.unique(['class_id', 'meeting_number']);
  });
  await create('attendances', (t) => {
    ref(t, 'meeting_id', 'meetings', 'CASCADE');
    ref(t, 'enrollment_id', 'course_enrollments');
    t.enu('status', ['PRESENT', 'EXCUSED', 'SICK', 'ABSENT']).notNullable();
    t.dateTime('attended_at');
    t.unique(['meeting_id', 'enrollment_id']);
  });
  await create('class_files', (t) => {
    ref(t, 'class_id', 'classes', 'CASCADE');
    t.string('file_name', 150).notNullable();
    t.string('file_url', 255).notNullable();
    createdAt(t, 'uploaded_at');
  });
  await create('invoices', (t) => {
    ref(t, 'student_id', 'students');
    ref(t, 'academic_period_id', 'academic_periods');
    t.string('invoice_number', 30).notNullable().unique();
    t.enu('invoice_type', ['REGISTRATION', 'TUITION']).notNullable(); // (+) AS-01
    t.date('due_date'); // (+) jatuh tempo
    money(t, 'total_amount');
    t.enu('status', ['UNPAID', 'PAID', 'CANCELLED']).notNullable().defaultTo('UNPAID');
    t.dateTime('paid_at');
    createdAt(t);
  });
  await create('invoice_items', (t) => {
    ref(t, 'invoice_id', 'invoices', 'CASCADE');
    t.string('component_name', 100).notNullable();
    money(t, 'amount');
  });
  await create('virtual_accounts', (t) => {
    ref(t, 'invoice_id', 'invoices');
    t.string('va_number', 20).notNullable().unique();
    money(t, 'amount');
    t.dateTime('expired_at').notNullable();
    t.enu('status', ['ACTIVE', 'EXPIRED', 'PAID', 'CANCELLED']).notNullable().defaultTo('ACTIVE');
    createdAt(t);
  });
  await create('payments', (t) => {
    ref(t, 'virtual_account_id', 'virtual_accounts');
    t.dateTime('paid_at').notNullable();
    money(t, 'amount');
    t.string('channel', 50).notNullable();
    t.string('bank_reference', 50).notNullable().unique();
    createdAt(t);
  });
  await create('activity_categories', (t) => {
    t.string('name', 50).notNullable().unique();
  });
  await create('student_activities', (t) => {
    ref(t, 'student_id', 'students');
    ref(t, 'category_id', 'activity_categories');
    t.string('activity_name', 150).notNullable();
    t.date('activity_date').notNullable();
    t.integer('points').notNullable();
    t.string('note', 255);
    createdAt(t);
  });
};

exports.down = async (knex) => {
  for (const table of [...TABLES].reverse()) {
    await knex.schema.dropTableIfExists(table);
  }
};

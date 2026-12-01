/**
 * Temuan QA: tambah CHECK, index kolom foreign key (PostgreSQL tidak membuatnya otomatis),
 * dan aturan ON DELETE / ON UPDATE yang tertulis eksplisit pada semua foreign key.
 */
// [tabel, kolom, tabel rujukan, ON DELETE]
const FOREIGN_KEYS = [
  ['password_reset_tokens', 'account_id', 'accounts', 'CASCADE'],
  ['study_programs', 'faculty_id', 'faculties', 'RESTRICT'],
  ['lecturers', 'account_id', 'accounts', 'RESTRICT'],
  ['students', 'study_program_id', 'study_programs', 'RESTRICT'],
  ['students', 'account_id', 'accounts', 'RESTRICT'],
  ['students', 'advisor_id', 'lecturers', 'RESTRICT'],
  ['student_administrations', 'student_id', 'students', 'CASCADE'],
  ['courses', 'study_program_id', 'study_programs', 'RESTRICT'],
  ['classes', 'course_id', 'courses', 'RESTRICT'],
  ['classes', 'academic_period_id', 'academic_periods', 'RESTRICT'],
  ['class_lecturers', 'class_id', 'classes', 'CASCADE'],
  ['class_lecturers', 'lecturer_id', 'lecturers', 'RESTRICT'],
  ['class_schedules', 'class_id', 'classes', 'CASCADE'],
  ['class_schedules', 'room_id', 'rooms', 'RESTRICT'],
  ['reregistrations', 'student_id', 'students', 'RESTRICT'],
  ['reregistrations', 'academic_period_id', 'academic_periods', 'RESTRICT'],
  ['course_enrollments', 'student_id', 'students', 'RESTRICT'],
  ['course_enrollments', 'class_id', 'classes', 'RESTRICT'],
  ['course_enrollments', 'approved_by', 'lecturers', 'RESTRICT'],
  ['grades', 'enrollment_id', 'course_enrollments', 'RESTRICT'],
  ['grades', 'grade_scale_id', 'grade_scales', 'RESTRICT'],
  ['grades', 'entered_by', 'lecturers', 'RESTRICT'],
  ['meetings', 'class_id', 'classes', 'CASCADE'],
  ['attendances', 'meeting_id', 'meetings', 'CASCADE'],
  ['attendances', 'enrollment_id', 'course_enrollments', 'RESTRICT'],
  ['class_files', 'class_id', 'classes', 'CASCADE'],
  ['invoices', 'student_id', 'students', 'RESTRICT'],
  ['invoices', 'academic_period_id', 'academic_periods', 'RESTRICT'],
  ['invoice_items', 'invoice_id', 'invoices', 'CASCADE'],
  ['virtual_accounts', 'invoice_id', 'invoices', 'RESTRICT'],
  ['payments', 'virtual_account_id', 'virtual_accounts', 'RESTRICT'],
  ['student_activities', 'student_id', 'students', 'RESTRICT'],
  ['student_activities', 'category_id', 'activity_categories', 'RESTRICT'],
];

const CHECKS = [
  ['study_programs', 'chk_programs_values', 'required_credits > 0 AND registration_fee >= 0 AND fee_per_credit >= 0'],
  ['classes', 'chk_classes_quota', 'quota > 0'],
  ['rooms', 'chk_rooms_capacity', 'capacity > 0'],
  ['class_schedules', 'chk_schedules_day', 'day_of_week BETWEEN 1 AND 7'],
  ['class_schedules', 'chk_schedules_time', 'end_time > start_time'],
  ['grade_scales', 'chk_scales_range', 'grade_point BETWEEN 0 AND 4 AND min_score >= 0 AND max_score <= 100 AND min_score <= max_score'],
  ['grades', 'chk_grades_score', 'score BETWEEN 0 AND 100'],
  ['academic_periods', 'chk_periods_order', 'end_date > start_date AND reregistration_close_at > reregistration_open_at AND course_registration_close_at > course_registration_open_at'],
  ['invoices', 'chk_invoices_total', 'total_amount >= 0'],
  ['invoice_items', 'chk_items_amount', 'amount >= 0'],
  ['virtual_accounts', 'chk_va_amount', 'amount > 0'],
  ['payments', 'chk_payments_amount', 'amount > 0'],
  ['student_activities', 'chk_activities_points', 'points > 0'],
];

// Index untuk FK yang belum tertutup oleh UNIQUE
const INDEXES = [
  'password_reset_tokens.account_id', 'study_programs.faculty_id', 'students.study_program_id', 'students.advisor_id',
  'courses.study_program_id', 'classes.academic_period_id', 'class_lecturers.lecturer_id', 'class_schedules.class_id',
  'class_schedules.room_id', 'reregistrations.academic_period_id', 'course_enrollments.class_id',
  'course_enrollments.approved_by', 'grades.grade_scale_id', 'grades.entered_by', 'attendances.enrollment_id',
  'class_files.class_id', 'invoices.student_id', 'invoices.academic_period_id', 'invoice_items.invoice_id',
  'virtual_accounts.invoice_id', 'payments.virtual_account_id', 'student_activities.student_id', 'student_activities.category_id',
].map((s) => s.split('.'));

async function replaceForeignKey(knex, [table, column, target, onDelete], onUpdate) {
  await knex.schema.alterTable(table, (t) => t.dropForeign([column]));
  await knex.schema.alterTable(table, (t) => {
    const fk = t.foreign(column).references('id').inTable(target);
    if (onDelete) fk.onDelete(onDelete);
    if (onUpdate) fk.onUpdate(onUpdate);
  });
}

exports.up = async (knex) => {
  for (const fk of FOREIGN_KEYS) await replaceForeignKey(knex, fk, 'CASCADE');
  for (const [table, column] of INDEXES) {
    await knex.schema.alterTable(table, (t) => t.index([column], `idx_${table}_${column}`.slice(0, 63)));
  }
  for (const [table, name, rule] of CHECKS) {
    await knex.raw(`ALTER TABLE ${table} ADD CONSTRAINT ${name} CHECK (${rule})`);
  }
};

exports.down = async (knex) => {
  const mysql = String(knex.client.config.client).startsWith('mysql');
  for (const [table, name] of CHECKS) {
    // MariaDB dan PostgreSQL memakai DROP CONSTRAINT (MySQL 8.0.19+ juga mendukung)
    await knex.raw(`ALTER TABLE ${table} DROP CONSTRAINT ${name}`);
  }
  // MySQL menolak menghapus index yang sedang dipakai FK, dan index ini hilang bersama tabelnya saat rollback awal
  if (!mysql) {
    for (const [table, column] of INDEXES) {
      await knex.schema.alterTable(table, (t) => t.dropIndex([column], `idx_${table}_${column}`.slice(0, 63)));
    }
  }
  for (const [table, column, target, onDelete] of FOREIGN_KEYS) {
    await replaceForeignKey(knex, [table, column, target, onDelete], null);
  }
};

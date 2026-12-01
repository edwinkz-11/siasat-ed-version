/** Arsip nomor dokumen PDF rekap pembayaran agar bisa ditelusuri. */
exports.up = (knex) =>
  knex.schema.createTable('report_documents', (t) => {
    t.increments('id');
    t.string('document_number', 40).notNullable().unique();
    t.integer('generated_by').unsigned().notNullable().references('id').inTable('accounts').onDelete('RESTRICT').onUpdate('CASCADE');
    t.integer('student_id').unsigned().references('id').inTable('students').onDelete('RESTRICT').onUpdate('CASCADE');
    t.string('filters', 255);
    t.dateTime('generated_at').notNullable();
    t.index(['generated_by']);
    t.index(['student_id']);
  });
exports.down = (knex) => knex.schema.dropTableIfExists('report_documents');

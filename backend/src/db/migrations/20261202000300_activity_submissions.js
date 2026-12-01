/** Pengajuan poin KKM oleh mahasiswa beserta berkas bukti. */
exports.up = async (knex) => {
  await knex.schema.createTable('activity_submissions', (t) => {
    t.increments('id');
    t.integer('student_id').unsigned().notNullable().references('id').inTable('students').onDelete('RESTRICT').onUpdate('CASCADE');
    t.string('activity_type', 60).notNullable();
    t.string('activity_group', 150).notNullable();
    t.string('position', 150).notNullable();
    t.string('activity_name', 250).notNullable();
    t.string('activity_time', 100).notNullable();
    t.string('level', 40).notNullable();
    t.string('file_name', 150).notNullable();
    t.string('file_url', 100).notNullable();
    t.string('status', 20).notNullable().defaultTo('SUBMITTED');
    t.dateTime('created_at').notNullable();
    t.index(['student_id']);
  });
};

exports.down = async (knex) => {
  await knex.schema.dropTableIfExists('activity_submissions');
};

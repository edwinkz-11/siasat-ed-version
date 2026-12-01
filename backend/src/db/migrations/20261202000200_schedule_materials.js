/** Link materi dan meet per pertemuan, penanda berkas RPS, serta kritik & saran mahasiswa. */
exports.up = async (knex) => {
  await knex.schema.alterTable('meetings', (t) => {
    t.string('material_url', 500);
    t.string('meet_url', 500);
  });
  await knex.schema.alterTable('class_files', (t) => {
    t.boolean('is_rps').notNullable().defaultTo(false);
  });
  await knex.schema.createTable('meeting_feedbacks', (t) => {
    t.increments('id');
    t.integer('meeting_id').unsigned().notNullable().references('id').inTable('meetings').onDelete('CASCADE').onUpdate('CASCADE');
    t.integer('enrollment_id').unsigned().notNullable().references('id').inTable('course_enrollments').onDelete('RESTRICT').onUpdate('CASCADE');
    t.string('content', 500).notNullable();
    t.dateTime('updated_at').notNullable();
    t.unique(['meeting_id', 'enrollment_id']);
    t.index(['enrollment_id']);
  });
};

exports.down = async (knex) => {
  await knex.schema.dropTableIfExists('meeting_feedbacks');
  await knex.schema.alterTable('class_files', (t) => t.dropColumn('is_rps'));
  await knex.schema.alterTable('meetings', (t) => {
    t.dropColumn('material_url');
    t.dropColumn('meet_url');
  });
};

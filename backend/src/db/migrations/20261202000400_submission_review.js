/** Hasil verifikasi pengajuan KKM oleh admin, dan tautannya ke kegiatan yang dicatat. */
exports.up = async (knex) => {
  await knex.schema.alterTable('activity_submissions', (t) => {
    t.integer('activity_id').unsigned().references('id').inTable('student_activities').onDelete('RESTRICT').onUpdate('CASCADE');
    t.integer('reviewed_by').unsigned().references('id').inTable('accounts').onDelete('RESTRICT').onUpdate('CASCADE');
    t.dateTime('reviewed_at');
    t.string('review_note', 255);
    t.index(['activity_id']);
    t.index(['reviewed_by']);
  });
};

exports.down = async (knex) => {
  await knex.schema.alterTable('activity_submissions', (t) => {
    t.dropForeign(['activity_id']);
    t.dropForeign(['reviewed_by']);
    t.dropColumn('activity_id');
    t.dropColumn('reviewed_by');
    t.dropColumn('reviewed_at');
    t.dropColumn('review_note');
  });
};

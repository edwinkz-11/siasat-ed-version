/**
 * Biaya registrasi dipisah jadi SPP (kolom registration_fee) dan BPP (kolom baru bpp_fee).
 * Data lama: Rp 1.000.000 dari biaya registrasi dipindah menjadi BPP, total tetap sama.
 * Virtual account juga mencatat bank yang dipilih mahasiswa.
 */
const BPP = 1000000;

exports.up = async (knex) => {
  await knex.schema.alterTable('study_programs', (t) => {
    t.decimal('bpp_fee', 12, 2).notNullable().defaultTo(0);
  });
  await knex.schema.alterTable('virtual_accounts', (t) => {
    t.string('bank', 30);
  });
  const programs = await knex('study_programs').where('registration_fee', '>', BPP);
  for (const program of programs) {
    await knex('study_programs').where({ id: program.id })
      .update({ registration_fee: program.registration_fee - BPP, bpp_fee: BPP });
    // Rincian lama "SPP / BPP" dipecah agar tagihan yang sudah terbit ikut berubah
    const items = await knex('invoice_items as i')
      .join('invoices as v', 'v.id', 'i.invoice_id').join('students as s', 's.id', 'v.student_id')
      .where({ 's.study_program_id': program.id, 'i.component_name': 'SPP / BPP' }).select('i.id', 'i.invoice_id', 'i.amount');
    for (const item of items) {
      const bpp = Math.min(BPP, item.amount);
      await knex('invoice_items').where({ id: item.id }).update({ component_name: 'SPP', amount: item.amount - bpp });
      await knex('invoice_items').insert({ invoice_id: item.invoice_id, component_name: 'BPP', amount: bpp });
    }
  }
};

exports.down = async (knex) => {
  const programs = await knex('study_programs').where('bpp_fee', '>', 0);
  for (const program of programs) {
    await knex('study_programs').where({ id: program.id }).update({ registration_fee: program.registration_fee + program.bpp_fee });
  }
  await knex.schema.alterTable('virtual_accounts', (t) => t.dropColumn('bank'));
  await knex.schema.alterTable('study_programs', (t) => t.dropColumn('bpp_fee'));
};

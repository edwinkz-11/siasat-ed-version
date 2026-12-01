/** Poin 1: aturan skema, penolakan data tidak sah, dan perilaku foreign key. */
const { test, assert, setup, db, config } = require('./helper');

setup([]);

const query = async (sql) => {
  const result = await db.raw(sql);
  return config.isMysql ? result[0] : result.rows;
};
const schema = () => (config.isMysql ? 'DATABASE()' : "'public'");
const own = "NOT IN ('knex_migrations','knex_migrations_lock')";

test('primary key setiap tabel hanya kolom id (auto increment)', async () => {
  const rows = await query(`
    SELECT k.table_name AS t, k.column_name AS c
    FROM information_schema.table_constraints tc
    JOIN information_schema.key_column_usage k
      ON k.constraint_name = tc.constraint_name AND k.table_name = tc.table_name AND k.table_schema = tc.table_schema
    WHERE tc.constraint_type = 'PRIMARY KEY' AND tc.table_schema = ${schema()} AND k.table_name ${own}`);
  const tables = await query(`SELECT table_name AS t FROM information_schema.tables
    WHERE table_schema = ${schema()} AND table_type = 'BASE TABLE' AND table_name ${own}`);
  assert.strictEqual(tables.length, 29);
  assert.strictEqual(rows.length, tables.length, 'tidak boleh ada composite key atau tabel tanpa PK');
  rows.forEach((r) => assert.strictEqual(r.c, 'id', r.t));
});

test('nim duplikat ditolak database', async () => {
  const first = await db('students').where({ nim: '672025001' }).first();
  await assert.rejects(
    db('students').insert({ ...first, id: undefined, account_id: (await db('accounts').where({ username: 'admin' }).first()).id }),
    (e) => ['23505', 'ER_DUP_ENTRY'].includes(e.code) && /nim/i.test(e.message),
  );
});

test('CHECK menolak nilai mustahil', async () => {
  const bad = [
    () => db('classes').update({ quota: -5 }),
    () => db('class_schedules').update({ day_of_week: 9 }),
    () => db('class_schedules').update({ end_time: '00:01' }),
    () => db('invoice_items').update({ amount: -1 }),
    () => db('rooms').update({ capacity: 0 }),
  ];
  for (const run of bad) await assert.rejects(run());
});

test('semua foreign key punya aturan ON UPDATE CASCADE', async () => {
  const rows = await query(`SELECT constraint_name AS n, update_rule AS u, delete_rule AS d
    FROM information_schema.referential_constraints WHERE constraint_schema = ${schema()}`);
  assert.strictEqual(rows.length, 40);
  rows.forEach((r) => {
    assert.strictEqual(r.u, 'CASCADE', r.n);
    assert.ok(['CASCADE', 'RESTRICT'].includes(r.d), `${r.n}: ${r.d}`);
  });
});

test('ON DELETE: data induk terpakai ditolak, anak murni ikut terhapus', async () => {
  await assert.rejects(db('students').where({ nim: '672025001' }).delete());
  const invoice = await db('invoices').where({ status: 'UNPAID' })
    .whereNotExists(db('virtual_accounts').whereRaw('virtual_accounts.invoice_id = invoices.id')).first();
  await db('invoices').where({ id: invoice.id }).delete();
  assert.strictEqual((await db('invoice_items').where({ invoice_id: invoice.id })).length, 0);
});

test('migrasi bisa di-rollback penuh lalu dijalankan ulang', async () => {
  await db.migrate.rollback(undefined, true);
  const [batch, files] = await db.migrate.latest();
  assert.strictEqual(batch, 1);
  assert.strictEqual(files.length, 6);
});

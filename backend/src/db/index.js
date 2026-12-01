const knexLib = require('knex');
const pg = require('pg');
const config = require('../config');

// Samakan tipe data hasil query antara PostgreSQL dan MySQL
pg.types.setTypeParser(1082, (v) => v); // DATE tetap string YYYY-MM-DD
pg.types.setTypeParser(1700, (v) => Number(v)); // DECIMAL
pg.types.setTypeParser(20, (v) => Number(v)); // BIGINT (hasil COUNT)

const db = knexLib(config.knex);

/** Insert satu baris lalu kembalikan id auto increment-nya. */
async function insert(conn, table, data) {
  if (config.isMysql) {
    const [id] = await conn(table).insert(data);
    return id;
  }
  const [row] = await conn(table).insert(data).returning('id');
  return row.id;
}

/** Transaksi READ COMMITTED supaya hitungan setelah kunci baris selalu data terbaru. */
function transaction(work) {
  return db.transaction(work, { isolationLevel: 'read committed' });
}

module.exports = { db, insert, transaction };

/** Data massal untuk uji beban. Pemakaian: node scripts/bulk-data.js 1000  (ditolak di production) */
const bcrypt = require('bcryptjs');
const config = require('../src/config');
const { db, insert, transaction } = require('../src/db');

async function main() {
  if (config.isProduction) throw new Error('Tidak boleh dijalankan di production');
  const count = Math.min(Number(process.argv[2]) || 1000, 20000);
  const hash = await bcrypt.hash('password123', 8);
  const program = await db('study_programs').orderBy('id').first();
  const advisor = await db('lecturers').orderBy('id').first();
  const stamp = String(Date.now()).slice(-6);
  await transaction(async (trx) => {
    for (let i = 0; i < count; i += 1) {
      const nim = `9${stamp}${String(i).padStart(5, '0')}`;
      const account_id = await insert(trx, 'accounts', { username: nim, email: `${nim}@bulk.test`, password_hash: hash, role: 'STUDENT', created_at: new Date() });
      await insert(trx, 'students', { nim, account_id, name: `Mahasiswa Massal ${i + 1}`, study_program_id: program.id, advisor_id: advisor.id, intake_year: 2025, academic_status: 'ACTIVE', created_at: new Date() });
    }
  });
  console.log(`${count} mahasiswa ditambahkan (NIM diawali 9${stamp}, kata sandi password123)`);
}
main().catch((e) => { console.error(e.message); process.exitCode = 1; }).finally(() => db.destroy());

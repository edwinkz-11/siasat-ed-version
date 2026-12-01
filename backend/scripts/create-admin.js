/**
 * Membuat akun admin pertama di server (seed demo ditolak pada mode production).
 * Pemakaian: ADMIN_PASSWORD='kata-sandi-kuat' npm run admin:create -- username email
 */
const bcrypt = require('bcryptjs');
const { db, insert } = require('../src/db');

async function main() {
  const [username, email] = process.argv.slice(2);
  const password = process.env.ADMIN_PASSWORD || '';
  if (!username || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email || '')) throw new Error('Pemakaian: npm run admin:create -- username email');
  if (password.length < 12) throw new Error('Isi ADMIN_PASSWORD minimal 12 karakter');
  await insert(db, 'accounts', {
    username, email: email.toLowerCase(), role: 'ADMIN',
    password_hash: await bcrypt.hash(password, 12), created_at: new Date(),
  });
  console.log(`Akun admin "${username}" dibuat.`);
}

main().catch((e) => { console.error(e.message); process.exitCode = 1; }).finally(() => db.destroy());

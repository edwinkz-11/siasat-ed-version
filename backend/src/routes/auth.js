const router = require('express').Router();
const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { db, transaction } = require('../db');
const config = require('../config');
const { validate } = require('../utils/validate');
const { fail } = require('../utils/http');
const { sha256 } = require('../utils/crypto');
const { addHours } = require('../utils/time');
const { authenticate, limiter } = require('../middleware');

const DUMMY_HASH = bcrypt.hashSync('bukan-kata-sandi', 10);
const MINUTE = 60 * 1000;
const identifierOf = (req) => String(req.body?.identifier || '').toLowerCase();
// Per akun (tebak kata sandi) dan per IP (password spraying ke banyak akun)
const loginLimit = [
  limiter({ max: config.loginFailuresPerIp, windowMs: 5 * MINUTE, failuresOnly: true }),
  limiter({ max: 10, windowMs: 5 * MINUTE, key: identifierOf, failuresOnly: true }),
];
const resetLimit = limiter({ max: 8, windowMs: 15 * MINUTE, key: (req) => String(req.body?.email || '').toLowerCase() });
const changeLimit = limiter({ max: 8, windowMs: 15 * MINUTE, key: (req) => String(req.account.id), failuresOnly: true });
const passwordRule = { required: true, min: 8, max: 72, raw: true, strong: true, label: 'Kata sandi' };

async function profileName(account) {
  if (account.role === 'STUDENT') return (await db('students').where({ account_id: account.id }).first())?.name;
  if (account.role === 'LECTURER') return (await db('lecturers').where({ account_id: account.id }).first())?.name;
  return 'Administrator';
}

const publicAccount = async (a) => ({
  id: a.id, username: a.username, email: a.email, role: a.role, name: (await profileName(a)) || a.username,
});

// FR-01, FR-02, FR-03
router.post('/login', loginLimit, async (req, res) => {
  const { identifier, password } = validate(req.body, {
    identifier: { required: true, max: 100, label: 'Username atau email' },
    password: { required: true, max: 72, raw: true, label: 'Kata sandi' },
  });
  const account = await db('accounts').where('username', identifier).orWhere('email', identifier.toLowerCase()).first();
  const ok = await bcrypt.compare(password, account?.password_hash || DUMMY_HASH);
  if (!account || !ok) fail(401, 'Username/email atau kata sandi salah');
  if (!account.is_active) fail(403, 'Akun tidak aktif, hubungi Admin');
  await db('accounts').where({ id: account.id }).update({ last_login_at: new Date() });
  const token = jwt.sign({ ver: account.token_version }, config.jwtSecret, { subject: String(account.id), expiresIn: '2h' });
  res.json({ token, account: await publicAccount(account) });
});

// FR-07
router.post('/logout', authenticate, async (req, res) => {
  await db('accounts').where({ id: req.account.id }).increment('token_version', 1);
  res.json({ message: 'Anda sudah keluar' });
});

router.get('/me', authenticate, async (req, res) => res.json(await publicAccount(req.account)));

// FR-05: token sekali pakai, berlaku 1 jam, hanya hash yang disimpan
router.post('/forgot-password', resetLimit, async (req, res) => {
  const { email } = validate(req.body, { email: { required: true, type: 'email', max: 100, label: 'Email' } });
  const account = await db('accounts').where({ email: email.toLowerCase(), is_active: true }).first();
  if (account) {
    const token = crypto.randomBytes(32).toString('hex');
    await db('password_reset_tokens').insert({
      account_id: account.id, token_hash: sha256(token), expired_at: addHours(new Date(), 1), created_at: new Date(),
    });
    // Tugas kuliah belum memakai server email, jadi tautan ditulis di terminal backend (hanya mode development)
    if (!config.isProduction) {
      console.log(`[RESET PASSWORD] ${account.email}: ${config.frontendUrl}/reset-password?token=${token}&email=${encodeURIComponent(account.email)}`);
    }
  }
  res.json({ message: 'Jika email terdaftar, tautan atur ulang kata sandi sudah dikirim.' });
});

router.post('/reset-password', resetLimit, async (req, res) => {
  const data = validate(req.body, {
    email: { required: true, type: 'email', label: 'Email' },
    token: { required: true, max: 200, label: 'Token' },
    password: { ...passwordRule, label: 'Kata sandi baru' },
    password_confirmation: { ...passwordRule, label: 'Konfirmasi kata sandi' },
  });
  if (data.password !== data.password_confirmation) fail(422, 'Konfirmasi kata sandi tidak sama');
  const hash = await bcrypt.hash(data.password, 10);
  await transaction(async (trx) => {
    const account = await trx('accounts').where({ email: data.email.toLowerCase() }).first();
    const record = account && (await trx('password_reset_tokens')
      .where({ account_id: account.id, token_hash: sha256(data.token) })
      .forUpdate()
      .first());
    if (!record || record.used_at || new Date(record.expired_at) < new Date()) {
      fail(422, 'Token tidak valid atau sudah kedaluwarsa');
    }
    await trx('password_reset_tokens').where({ account_id: account.id, used_at: null }).update({ used_at: new Date() });
    await trx('accounts').where({ id: account.id }).update({ password_hash: hash, token_version: account.token_version + 1 });
  });
  res.json({ message: 'Kata sandi berhasil diubah, login dengan kata sandi baru' });
});

// FR-08
router.post('/change-password', authenticate, changeLimit, async (req, res) => {
  const data = validate(req.body, {
    current_password: { required: true, raw: true, max: 72, label: 'Kata sandi lama' },
    password: { ...passwordRule, label: 'Kata sandi baru' },
    password_confirmation: { ...passwordRule, label: 'Konfirmasi kata sandi' },
  });
  if (!(await bcrypt.compare(data.current_password, req.account.password_hash))) fail(422, 'Password lama salah');
  if (data.password !== data.password_confirmation) fail(422, 'Konfirmasi password tidak sama');
  await db('accounts').where({ id: req.account.id }).update({
    password_hash: await bcrypt.hash(data.password, 10),
    token_version: req.account.token_version + 1,
  });
  res.json({ message: 'Kata sandi berhasil diubah, login ulang' });
});

module.exports = router;

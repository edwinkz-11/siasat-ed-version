const jwt = require('jsonwebtoken');
const { rateLimit, ipKeyGenerator } = require('express-rate-limit');
const { db } = require('./db');
const config = require('./config');
const { fail } = require('./utils/http');

/** Periksa token, status akun, dan versi token (logout membatalkan token lama). */
async function authenticate(req, res, next) {
  const header = req.get('authorization') || '';
  let payload;
  try {
    payload = jwt.verify(header.replace(/^Bearer /, ''), config.jwtSecret, { algorithms: ['HS256'] });
  } catch {
    fail(401, 'Sesi tidak valid, silakan login kembali');
  }
  const account = await db('accounts').where({ id: payload.sub }).first();
  if (!account || !account.is_active || account.token_version !== payload.ver) {
    fail(401, 'Sesi sudah berakhir, silakan login kembali');
  }
  req.account = account;
  next();
}

/** Batasi akses sesuai peran dan pasang profil mahasiswa atau dosen. */
const requireRole = (role) => async (req, res, next) => {
  if (req.account.role !== role) fail(403, 'Anda tidak memiliki akses ke halaman ini');
  if (role === 'STUDENT') {
    req.student = await db('students').where({ account_id: req.account.id }).first();
    if (!req.student) fail(403, 'Profil mahasiswa tidak ditemukan');
  }
  if (role === 'LECTURER') {
    req.lecturer = await db('lecturers').where({ account_id: req.account.id }).first();
    if (!req.lecturer) fail(403, 'Profil dosen tidak ditemukan');
  }
  next();
};

/** Pembatas percobaan. Hanya permintaan gagal yang dihitung bila failuresOnly. */
function limiter({ max, windowMs, key, failuresOnly = false }) {
  return rateLimit({
    windowMs,
    limit: max,
    skipSuccessfulRequests: failuresOnly,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    keyGenerator: (req) => `${ipKeyGenerator(req.ip)}|${key ? key(req) : ''}`,
    message: { message: 'Terlalu banyak percobaan, coba lagi beberapa menit lagi' },
  });
}

/** Tolak karakter NUL yang membuat database melempar error 500. */
function rejectNullBytes(req, res, next) {
  const dirty = (value) =>
    typeof value === 'string' ? value.includes('\u0000')
      : Boolean(value && typeof value === 'object') && Object.entries(value).some(([k, v]) => dirty(k) || dirty(v));
  if (dirty(req.body) || dirty(req.query)) fail(400, 'Input mengandung karakter yang tidak diizinkan');
  next();
}

// Galat database akibat nilai yang tidak sah: balas 422, bukan 500
const INVALID_VALUE_CODES = [
  '22001', '22003', '22007', '22008', '22021', '22P02', '23502', '23514',
  'ER_TRUNCATED_WRONG_VALUE', 'ER_TRUNCATED_WRONG_VALUE_FOR_FIELD', 'ER_DATA_TOO_LONG', 'ER_WARN_DATA_OUT_OF_RANGE',
  'ER_CHECK_CONSTRAINT_VIOLATED', 'ER_CONSTRAINT_FAILED', 'ER_BAD_NULL_ERROR', 'WARN_DATA_TRUNCATED',
];

// Database mati atau tidak menjawab
const UNAVAILABLE_CODES = ['ECONNREFUSED', 'ECONNRESET', 'ETIMEDOUT', 'ENOTFOUND', 'EHOSTUNREACH', 'EPIPE',
  'PROTOCOL_CONNECTION_LOST', '57P01', '57P02', '57P03', '53300', '57014', 'ER_CON_COUNT_ERROR'];
const BUSY_CODES = ['40P01', '40001', '55P03', 'ER_LOCK_DEADLOCK', 'ER_LOCK_WAIT_TIMEOUT'];

function isUnavailable(err) {
  return UNAVAILABLE_CODES.includes(err.code) || err.name === 'KnexTimeoutError'
    || /Connection terminated|timeout exceeded when trying to connect|Query read timeout/i.test(err.message || '');
}

function errorHandler(err, req, res, next) {
  if (res.headersSent) return next(err);
  const code = err.code || '';
  if (isUnavailable(err)) {
    console.error(`[DB] ${req.method} ${req.path}: ${code || err.name} ${String(err.message).split('\n')[0].slice(0, 150)}`);
    return res.status(503).json({ message: 'Database sedang tidak tersedia. Coba lagi beberapa saat.' });
  }
  if (BUSY_CODES.includes(code)) return res.status(409).json({ message: 'Data sedang diproses pengguna lain, silakan ulangi' });
  if (err.type === 'entity.parse.failed') return res.status(400).json({ message: 'Format JSON tidak valid' });
  if (err.type === 'entity.too.large') return res.status(413).json({ message: 'Data yang dikirim terlalu besar' });
  if (INVALID_VALUE_CODES.includes(code)) return res.status(422).json({ message: 'Ada nilai yang tidak valid atau di luar batas' });
  if (err.status) return res.status(err.status).json({ message: err.message, errors: err.errors });
  if (code === '23505' || code === 'ER_DUP_ENTRY') {
    return res.status(409).json({ message: 'Data sudah dipakai (harus unik)' });
  }
  if (['23503', '23001', 'ER_ROW_IS_REFERENCED_2', 'ER_NO_REFERENCED_ROW_2'].includes(code)) {
    return res.status(409).json({ message: 'Data masih dipakai atau rujukan tidak ditemukan' });
  }
  if (code.startsWith('LIMIT_')) return res.status(422).json({ message: 'Berkas terlalu besar (maksimal 10 MB)' });
  console.error(err);
  return res.status(500).json({ message: 'Terjadi kesalahan pada server' });
}

module.exports = { authenticate, requireRole, limiter, rejectNullBytes, errorHandler };

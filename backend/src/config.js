const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '..', '.env'), quiet: true });

process.env.TZ = process.env.APP_TIMEZONE || 'Asia/Jakarta';

const env = process.env;
const client = env.DB_CLIENT || 'pg';
const isMysql = client.startsWith('mysql');
// Mode production aktif bila APP_ENV atau NODE_ENV bernilai production
const isProduction = env.APP_ENV === 'production' || env.NODE_ENV === 'production';
const EXAMPLE_ENCRYPTION_KEY = '0123456789abcdef'.repeat(4);

/** Tidak ada rahasia cadangan di kode: semua wajib berasal dari .env */
function secret(name, minLength = 8) {
  const value = env[name];
  if (!value) throw new Error(`Variabel ${name} belum diisi di file .env`);
  if (isProduction && (value.startsWith('ganti') || value === EXAMPLE_ENCRYPTION_KEY || value.length < minLength)) {
    throw new Error(`Variabel ${name} masih nilai contoh atau terlalu pendek. Jalankan: npm run keys`);
  }
  return value;
}

const encryptionKey = secret('DATA_ENCRYPTION_KEY', 64);
if (!/^[0-9a-fA-F]{64}$/.test(encryptionKey)) {
  throw new Error('DATA_ENCRYPTION_KEY harus 64 karakter heksadesimal');
}
if (isProduction && !env.DB_PASSWORD) throw new Error('DB_PASSWORD wajib diisi di mode production');

const connection = {
  host: env.DB_HOST || '127.0.0.1',
  port: Number(env.DB_PORT || (isMysql ? 3306 : 5432)),
  database: env.DB_NAME || 'siasat',
  user: env.DB_USER || (isMysql ? 'root' : 'postgres'),
  password: env.DB_PASSWORD || '',
};
// Jangan menunggu selamanya bila database macet (Laravel sendiri menyerah setelah 20 detik)
if (!isMysql) Object.assign(connection, { connectionTimeoutMillis: 8000, query_timeout: 15000, statement_timeout: 15000 });
if (isMysql) {
  Object.assign(connection, {
    connectTimeout: 8000,
    timezone: env.DB_TZ_OFFSET || '+07:00',
    dateStrings: ['DATE'],
    decimalNumbers: true,
    charset: 'utf8mb4',
  });
}

module.exports = {
  port: Number(env.PORT || 3000),
  host: env.HOST || '127.0.0.1',
  isProduction,
  isMysql,
  frontendUrl: env.FRONTEND_URL || 'http://localhost:8000',
  jwtSecret: secret('JWT_SECRET', 32),
  encryptionKey: Buffer.from(encryptionKey, 'hex'),
  bankApiKey: secret('BANK_API_KEY', 24),
  bankSimulator: env.BANK_SIMULATOR === 'true' && !isProduction,
  banks: ['BRI', 'BCA', 'BNI', 'Mandiri', 'Bank Jateng'],
  studentServiceFee: Number(env.STUDENT_SERVICE_FEE || 150000),
  vaValidHours: Number(env.VA_VALID_HOURS || 24),
  rateLimitPerMinute: Number(env.RATE_LIMIT_PER_MINUTE || 600),
  loginFailuresPerIp: Number(env.LOGIN_FAILURES_PER_IP || 30),
  institution: {
    name: env.INSTITUTION_NAME || 'Universitas Kristen Satya Wacana',
    unit: env.INSTITUTION_UNIT || 'Biro Administrasi Akademik dan Keuangan',
    address: env.INSTITUTION_ADDRESS || 'Jl. Diponegoro 52-60, Salatiga 50711',
    city: env.INSTITUTION_CITY || 'Salatiga',
    logo: env.INSTITUTION_LOGO || '',
  },
  uploadDir: path.join(__dirname, '..', 'uploads'),
  knex: {
    client,
    connection,
    pool: { min: 0, max: 10 },
    acquireConnectionTimeout: 10000,
    migrations: { directory: path.join(__dirname, 'db', 'migrations') },
    seeds: { directory: path.join(__dirname, 'db', 'seeds') },
  },
};

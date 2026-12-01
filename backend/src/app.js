const express = require('express');
const helmet = require('helmet');
const config = require('./config');
const { db } = require('./db');
const { authenticate, requireRole, limiter, rejectNullBytes, errorHandler } = require('./middleware');

const app = express();
// Hanya percaya X-Forwarded-For dari proses di server yang sama (Laravel / Nginx)
app.set('trust proxy', 'loopback');
app.use(helmet());
// Sengaja tanpa header CORS: API hanya dipanggil Laravel (server ke server),
// sehingga peramban dari situs lain tidak dapat membaca responsnya.
app.use(limiter({ max: config.rateLimitPerMinute, windowMs: 60 * 1000 }));
app.use(express.json({ limit: '200kb' }));
app.use(rejectNullBytes);

app.get('/api/health', async (req, res) => {
  await db.raw('select 1'); // gagal -> 503 lewat errorHandler
  res.json({ status: 'ok' });
});
app.use('/api/auth', require('./routes/auth'));
app.use('/api/bank', require('./routes/bank'));
app.use('/api/student', authenticate, requireRole('STUDENT'), require('./routes/student'));
app.use('/api/lecturer', authenticate, requireRole('LECTURER'), require('./routes/lecturer'));
app.use('/api/reports', authenticate, require('./routes/reports'));
app.use('/api/admin', authenticate, requireRole('ADMIN'), require('./routes/admin'));

app.use((req, res) => res.status(404).json({ message: 'Alamat API tidak ditemukan' }));
app.use(errorHandler);

module.exports = app;

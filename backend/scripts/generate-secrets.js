/** Cetak rahasia acak untuk disalin ke .env production. */
const crypto = require('crypto');
console.log(`JWT_SECRET=${crypto.randomBytes(48).toString('base64url')}`);
console.log(`DATA_ENCRYPTION_KEY=${crypto.randomBytes(32).toString('hex')}`);
console.log(`BANK_API_KEY=${crypto.randomBytes(24).toString('base64url')}`);

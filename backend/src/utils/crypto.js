const crypto = require('crypto');
const config = require('../config');

/** Enkripsi AES-256-GCM. Format: iv.tag.ciphertext (base64). */
function encrypt(plain) {
  if (plain === null || plain === undefined || plain === '') return null;
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', config.encryptionKey, iv);
  const data = Buffer.concat([cipher.update(String(plain), 'utf8'), cipher.final()]);
  return [iv, cipher.getAuthTag(), data].map((b) => b.toString('base64')).join('.');
}

function decrypt(payload) {
  if (!payload) return null;
  const [iv, tag, data] = payload.split('.').map((p) => Buffer.from(p, 'base64'));
  const decipher = crypto.createDecipheriv('aes-256-gcm', config.encryptionKey, iv);
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(data), decipher.final()]).toString('utf8');
}

/** Samarkan data sensitif: hanya 4 digit terakhir terlihat. */
function mask(plain) {
  if (!plain) return null;
  return '*'.repeat(Math.max(plain.length - 4, 0)) + plain.slice(-4);
}

const sha256 = (value) => crypto.createHash('sha256').update(String(value)).digest('hex');
const sha256Keyed = (value) => crypto.createHmac('sha256', config.encryptionKey).update(String(value)).digest('hex');

function safeEqual(a, b) {
  return crypto.timingSafeEqual(Buffer.from(sha256(a)), Buffer.from(sha256(b)));
}

module.exports = { encrypt, decrypt, mask, sha256, sha256Keyed, safeEqual };

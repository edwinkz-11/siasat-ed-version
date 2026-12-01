const { HttpError } = require('./http');

/** Menolak tanggal mustahil seperti 2030-02-31. */
function isCalendarDate(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value && value >= '1900';
}

// Teks angka hanya boleh ditulis biasa. "1.000", "1e3", "0x10" dan true tidak dianggap angka bulat.
const NUMBER_FORMAT = { int: /^-?\d+$/, number: /^-?(\d+(\.\d*)?|\.\d+)$/ };

// Bagian depan dan domain tanpa titik ganda, tanpa spasi atau tanda kurung sudut
const EMAIL = /^[A-Za-z0-9!#$%&'*+/=?^_`{|}~-]+(\.[A-Za-z0-9!#$%&'*+/=?^_`{|}~-]+)*@([A-Za-z0-9]([A-Za-z0-9-]*[A-Za-z0-9])?\.)+[A-Za-z]{2,}$/;

function toNumber(value, type) {
  if (typeof value === 'number') return value;
  return typeof value === 'string' && NUMBER_FORMAT[type].test(value) ? Number(value) : NaN;
}

/**
 * Validator kecil. Contoh:
 * validate(req.body, { name: { required: true, max: 100 }, quota: { type: 'int', min: 1 } })
 * type: string (default) | int | number | date | datetime | time | bool | email
 */
function validate(input, rules, { partial = false } = {}) {
  const body = input || {};
  const out = {};
  const errors = {};
  for (const [field, rule] of Object.entries(rules)) {
    const label = rule.label || field;
    let value = body[field];
    if (partial && value === undefined) continue;
    if (typeof value === 'string' && !rule.raw) value = value.trim();
    if (value === undefined || value === null || value === '') {
      if (rule.required) errors[field] = `${label} wajib diisi`;
      else out[field] = rule.type === 'bool' ? false : null;
      continue;
    }
    if (typeof value === 'object') {
      errors[field] = `${label} tidak valid`;
      continue;
    }
    const type = rule.type || 'string';
    if (type === 'int' || type === 'number') {
      value = toNumber(value, type);
      if (!Number.isFinite(value) || (type === 'int' && !Number.isInteger(value))) {
        errors[field] = type === 'int' ? `${label} harus berupa angka bulat tanpa titik atau koma` : `${label} harus berupa angka`;
      }
      else if (rule.min !== undefined && value < rule.min) errors[field] = `${label} minimal ${rule.min}`;
      else if (value > (rule.max ?? 2147483647)) errors[field] = `${label} maksimal ${rule.max ?? 2147483647}`;
    } else if (type === 'bool') {
      value = [true, 1, '1', 'true', 'on'].includes(value);
    } else if (type === 'date') {
      if (!isCalendarDate(value)) errors[field] = `${label} bukan tanggal yang valid (YYYY-MM-DD)`;
    } else if (type === 'datetime') {
      const date = new Date(value);
      if (Number.isNaN(date.getTime()) || (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}/.test(value) && !isCalendarDate(value.slice(0, 10)))) errors[field] = `${label} harus berformat tanggal dan jam`;
      else value = date;
    } else if (type === 'time') {
      if (!/^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/.test(value)) errors[field] = `${label} harus berformat jam (HH:MM)`;
      else value = value.slice(0, 5);
    } else {
      value = String(value);
      if (type === 'email' && !EMAIL.test(value)) errors[field] = `${label} bukan email yang valid`;
      else if (rule.min !== undefined && value.length < rule.min) errors[field] = `${label} minimal ${rule.min} karakter`;
      else if (value.length > (rule.max ?? 255)) errors[field] = `${label} maksimal ${rule.max ?? 255} karakter`;
      else if (rule.pattern && !rule.pattern.test(value)) errors[field] = rule.message || `${label} tidak sesuai format`;
      else if (rule.strong && passwordProblem(value)) errors[field] = passwordProblem(value);
    }
    if (rule.in && !errors[field] && !rule.in.includes(value)) errors[field] = `${label} tidak dikenal`;
    out[field] = value;
  }
  if (Object.keys(errors).length) throw new HttpError(422, Object.values(errors)[0], errors);
  return out;
}

// Kata sandi yang terlalu mudah ditebak. Kata sandi contoh untuk demo (password123) sengaja tidak masuk daftar.
const COMMON_PASSWORDS = new Set(['password1', 'qwerty123', 'admin123', 'admin1234', 'abc12345', 'abcd1234', 'qwerty12', 'iloveyou1', 'welcome1', 'letmein1', 'siasat123', 'uksw1234', 'user1234', 'test1234', 'passw0rd', 'p@ssw0rd', 'pa55word', '1q2w3e4r', '12345678a', 'a12345678']);

function passwordProblem(value) {
  if (/^\s*$/.test(value)) return 'Kata sandi tidak boleh kosong atau hanya spasi';
  if (!/[A-Za-z]/.test(value) || !/\d/.test(value)) return 'Kata sandi harus memuat huruf dan angka';
  if (COMMON_PASSWORDS.has(value.toLowerCase())) return 'Kata sandi terlalu umum, pilih yang lain';
  return null;
}

module.exports = { validate, isCalendarDate, passwordProblem };

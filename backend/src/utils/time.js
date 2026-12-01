const pad = (n) => String(n).padStart(2, '0');
/** Tanggal lokal (zona APP_TIMEZONE) dalam format YYYY-MM-DD. */
const localDate = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const addDays = (d, days) => new Date(d.getTime() + days * 86400000);
const addHours = (d, hours) => new Date(d.getTime() + hours * 3600000);
const isWithin = (from, to, now = new Date()) => now >= new Date(from) && now <= new Date(to);
module.exports = { localDate, addDays, addHours, isWithin };

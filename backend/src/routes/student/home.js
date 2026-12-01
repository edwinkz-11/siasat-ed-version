const router = require('express').Router();
const config = require('../../config');
const { validate } = require('../../utils/validate');
const academic = require('../../services/academic');
const { db } = require('../../db');
const { fail } = require('../../utils/http');
const { encrypt, decrypt, mask, sha256Keyed } = require('../../utils/crypto');
const { localDate } = require('../../utils/time');

router.get('/periods', async (req, res) => {
  const periods = await db('academic_periods').orderBy('start_date', 'desc');
  res.json(periods.map((p) => ({ id: p.id, label: academic.periodLabel(p), is_active: Boolean(p.is_active) })));
});

// Identitas di bagian atas setiap halaman mahasiswa
router.get('/context', async (req, res) => {
  const profile = await academic.studentProfile(req.student.id);
  const period = await academic.activePeriod();
  const registration = period && (await db('reregistrations')
    .where({ student_id: req.student.id, academic_period_id: period.id }).first());
  res.json({
    ...profile,
    period: period ? academic.periodLabel(period) : null,
    semester_number: registration?.semester_number ?? null,
    max_credits: registration?.max_credits ?? null,
  });
});

// FR-53 dan FR-57
router.get('/home', async (req, res) => {
  const profile = await academic.studentProfile(req.student.id);
  const summary = await academic.transcript(req.student.id);
  const row = (await db('student_administrations').where({ student_id: req.student.id }).first()) || {};
  res.json({
    earned_credits: summary.earned_credits,
    required_credits: profile.required_credits,
    gpa: summary.gpa,
    advisor: profile.advisor,
    administration: {
      bank_options: config.banks, holder_relation_options: HOLDER_RELATIONS,
      birth_place: row.birth_place || null,
      birth_date: row.birth_date || null,
      family_card_number_masked: mask(decrypt(row.family_card_number)),
      national_id_number_masked: mask(decrypt(row.national_id_number)),
      phone_number: row.phone_number || null,
      contact_email: row.contact_email || null,
      bank_account_number_masked: mask(decrypt(row.bank_account_number)),
      bank_name: row.bank_name || null,
      bank_account_holder: row.bank_account_holder || null,
      holder_relationship: row.holder_relationship || null,
    },
  });
});

// Huruf (termasuk beraksen), spasi, titik, koma, apostrof, dan tanda hubung
const NAME_ONLY = /^[\p{L}][\p{L} .,'-]*$/u;
const HOLDER_RELATIONS = ['Pribadi', 'Orang tua', 'Wali', 'Saudara', 'Lainnya'];

// UC15: kolom sensitif dikosongkan berarti tidak diubah
router.put('/administration', async (req, res) => {
  const digits16 = { pattern: /^\d{16}$/, message: 'NIK dan No KK harus 16 digit angka' };
  const data = validate(req.body, {
    birth_place: { max: 50, pattern: NAME_ONLY, message: 'Tempat lahir hanya berisi huruf (nama kota), tanpa angka atau tanggal', label: 'Tempat lahir' },
    birth_date: { type: 'date', label: 'Tanggal lahir' },
    family_card_number: { ...digits16, label: 'Nomor Kartu Keluarga' },
    national_id_number: { ...digits16, label: 'NIK' },
    phone_number: { max: 20, pattern: /^\+?\d{8,19}$/, message: 'Nomor handphone tidak valid', label: 'Nomor handphone' },
    contact_email: { type: 'email', max: 100, label: 'Email' },
    bank_account_number: { pattern: /^\d{8,20}$/, message: 'Nomor rekening harus angka (8 sampai 20 digit)', label: 'Nomor rekening' },
    bank_name: { in: config.banks, label: 'Bank' },
    bank_account_holder: { max: 100, pattern: NAME_ONLY, message: 'Atas nama rekening hanya berisi huruf', label: 'Atas nama rekening' },
    holder_relationship: { in: HOLDER_RELATIONS, label: 'Hubungan pemilik rekening' },
  }, { partial: true }); // kolom yang tidak dikirim tidak boleh terhapus
  if (data.birth_date && data.birth_date >= localDate()) fail(422, 'Tanggal lahir harus sebelum hari ini');
  const { family_card_number, national_id_number, bank_account_number, ...plain } = data;
  const values = { ...plain, updated_at: new Date() };
  if (family_card_number) values.family_card_number = encrypt(family_card_number);
  if (bank_account_number) values.bank_account_number = encrypt(bank_account_number);
  if (national_id_number) {
    values.national_id_number = encrypt(national_id_number);
    values.national_id_hash = sha256Keyed(national_id_number);
    const used = await db('student_administrations')
      .where({ national_id_hash: values.national_id_hash })
      .whereNot({ student_id: req.student.id })
      .first();
    if (used) fail(409, 'NIK sudah dipakai mahasiswa lain');
  }
  const existing = await db('student_administrations').where({ student_id: req.student.id }).first();
  if (existing) await db('student_administrations').where({ id: existing.id }).update(values);
  else await db('student_administrations').insert({ ...values, student_id: req.student.id });
  res.json({ message: 'Data administrasi tersimpan' });
});

module.exports = router;

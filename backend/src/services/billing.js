const crypto = require('crypto');
const { db, insert, transaction } = require('../db');
const config = require('../config');
const { fail } = require('../utils/http');
const { addDays, addHours, localDate } = require('../utils/time');

const invoiceNumber = (type) =>
  `INV-${localDate().replace(/-/g, '')}-${type[0]}-${crypto.randomBytes(5).toString('hex').toUpperCase()}`;

/** BR-06: total tagihan selalu sama dengan jumlah rincian. */
async function recalculate(trx, invoiceId) {
  const items = await trx('invoice_items').where({ invoice_id: invoiceId });
  const total = items.reduce((s, i) => s + i.amount, 0);
  await trx('invoices').where({ id: invoiceId }).update({ total_amount: total });
  return total;
}

const cancelActiveVa = (trx, invoiceId) =>
  trx('virtual_accounts').where({ invoice_id: invoiceId, status: 'ACTIVE' }).update({ status: 'CANCELLED' });

async function createInvoice(trx, { studentId, periodId, type, items, dueDate }) {
  const duplicate = await trx('invoices')
    .where({ student_id: studentId, academic_period_id: periodId, invoice_type: type })
    .whereNot('status', 'CANCELLED')
    .first();
  if (duplicate) fail(409, 'Tagihan jenis ini sudah ada pada periode tersebut');
  const id = await insert(trx, 'invoices', {
    student_id: studentId, academic_period_id: periodId, invoice_type: type,
    invoice_number: invoiceNumber(type), due_date: dueDate || localDate(addDays(new Date(), 14)),
    status: 'UNPAID', created_at: new Date(),
  });
  await trx('invoice_items').insert(items.map((i) => ({ invoice_id: id, component_name: i.component_name, amount: i.amount })));
  await recalculate(trx, id);
  return id;
}

const TUITION_PREFIX = 'Uang kuliah';

/** FR-30: tagihan pelunasan mengikuti jumlah SKS yang sedang diambil. */
async function syncTuitionInvoice(trx, student, periodId) {
  const row = await trx('course_enrollments as e')
    .join('classes as k', 'k.id', 'e.class_id')
    .join('courses as c', 'c.id', 'k.course_id')
    .where({ 'e.student_id': student.id, 'k.academic_period_id': periodId })
    .whereIn('e.status', ['SUBMITTED', 'APPROVED'])
    .sum({ credits: 'c.credits' })
    .first();
  const credits = Number(row.credits || 0);
  const program = await trx('study_programs').where({ id: student.study_program_id }).first();
  const amount = credits * program.fee_per_credit;
  const component = `${TUITION_PREFIX} (${credits} sks)`;

  const invoice = await trx('invoices')
    .where({ student_id: student.id, academic_period_id: periodId, invoice_type: 'TUITION' })
    .whereNot('status', 'CANCELLED')
    .forUpdate() // cegah balapan dengan konfirmasi pembayaran bank
    .first();
  if (!invoice) {
    if (amount > 0) { // tarif Rp 0 tidak perlu tagihan
      await createInvoice(trx, { studentId: student.id, periodId, type: 'TUITION', items: [{ component_name: component, amount }] });
    }
    return;
  }
  const item = await trx('invoice_items')
    .where({ invoice_id: invoice.id })
    .where('component_name', 'like', `${TUITION_PREFIX}%`)
    .first();
  if (invoice.status === 'PAID') {
    // Tagihan lunas tidak diubah. Penambahan SKS di atas yang sudah dibayar ditolak.
    if (item && amount > item.amount) fail(409, 'Tagihan pelunasan sudah lunas. Hubungi Admin untuk menambah mata kuliah.');
    return;
  }
  if (item) await trx('invoice_items').where({ id: item.id }).update({ component_name: component, amount });
  else await trx('invoice_items').insert({ invoice_id: invoice.id, component_name: component, amount });
  const total = await recalculate(trx, invoice.id);
  if (!item || item.amount !== amount) await cancelActiveVa(trx, invoice.id);
  if (total === 0) await trx('invoices').where({ id: invoice.id }).update({ status: 'CANCELLED' });
}

/** FR-25: VA yang lewat masa berlaku ditandai KEDALUWARSA. */
const expireVirtualAccounts = (conn = db) =>
  conn('virtual_accounts').where({ status: 'ACTIVE' }).where('expired_at', '<', new Date()).update({ status: 'EXPIRED' });

async function requestVirtualAccount(studentId, invoiceId, bank = null) {
  await expireVirtualAccounts();
  return transaction(async (trx) => {
    const invoice = await trx('invoices').where({ id: invoiceId, student_id: studentId }).forUpdate().first();
    if (!invoice) fail(404, 'Tagihan tidak ditemukan');
    if (invoice.status !== 'UNPAID') fail(409, 'Tagihan ini tidak perlu dibayar');
    if (invoice.total_amount <= 0) fail(409, 'Nominal tagihan masih kosong');
    const active = await trx('virtual_accounts').where({ invoice_id: invoice.id, status: 'ACTIVE' }).first();
    if (active && (!bank || active.bank === bank)) return active;
    if (active) await cancelActiveVa(trx, invoice.id); // ganti bank berarti nomor VA baru
    let number;
    do {
      number = `8808${String(crypto.randomInt(0, 1e12)).padStart(12, '0')}`;
    } while (await trx('virtual_accounts').where({ va_number: number }).first());
    const id = await insert(trx, 'virtual_accounts', {
      invoice_id: invoice.id, va_number: number, bank, amount: invoice.total_amount,
      expired_at: addHours(new Date(), config.vaValidHours), status: 'ACTIVE', created_at: new Date(),
    });
    return trx('virtual_accounts').where({ id }).first();
  });
}

/** FR-26 dan FR-27: catat konfirmasi bank secara idempoten dalam satu transaksi (NFR-06). */
async function recordPayment({ va_number, amount, bank_reference, channel, paid_at }) {
  await expireVirtualAccounts();
  const isDuplicate = () => db('payments').where({ bank_reference }).first();
  if (await isDuplicate()) return { duplicate: true };
  try {
    return await transaction(async (trx) => {
      const found = await trx('virtual_accounts').where({ va_number }).first();
      if (!found) fail(404, 'Nomor VA tidak dikenal');
      // Urutan kunci selalu invoice lalu VA agar tidak deadlock
      const invoice = await trx('invoices').where({ id: found.invoice_id }).forUpdate().first();
      const va = await trx('virtual_accounts').where({ id: found.id }).forUpdate().first();
      if (await trx('payments').where({ bank_reference }).first()) return { duplicate: true };
      if (va.status !== 'ACTIVE') fail(409, 'VA sudah tidak aktif');
      if (invoice.status !== 'UNPAID') fail(409, 'Tagihan sudah tidak dapat dibayar');
      if (Number(amount) !== va.amount) fail(422, 'Nominal harus sama persis dengan nominal VA');
      const paidAt = paid_at || new Date();
      await insert(trx, 'payments', {
        virtual_account_id: va.id, paid_at: paidAt, amount, channel, bank_reference, created_at: new Date(),
      });
      await trx('virtual_accounts').where({ id: va.id }).update({ status: 'PAID' });
      await trx('invoices').where({ id: invoice.id }).update({ status: 'PAID', paid_at: paidAt });
      return { duplicate: false };
    });
  } catch (error) {
    if (['23505', 'ER_DUP_ENTRY'].includes(error.code) && (await isDuplicate())) return { duplicate: true };
    throw error;
  }
}

/** Rincian tagihan lengkap dengan komponen, VA, dan riwayat pembayaran. */
async function invoiceDetails(query) {
  const invoices = await query;
  const ids = invoices.map((i) => i.id);
  if (!ids.length) return [];
  const items = await db('invoice_items').whereIn('invoice_id', ids).orderBy('id');
  const vas = await db('virtual_accounts').whereIn('invoice_id', ids).orderBy('id', 'desc');
  const payments = await db('payments as p')
    .join('virtual_accounts as v', 'v.id', 'p.virtual_account_id')
    .whereIn('v.invoice_id', ids)
    .select('p.*', 'v.invoice_id', 'v.va_number');
  return invoices.map((invoice) => {
    const own = payments.filter((p) => p.invoice_id === invoice.id);
    const paid = own.reduce((s, p) => s + p.amount, 0);
    return {
      ...invoice,
      items: items.filter((i) => i.invoice_id === invoice.id),
      virtual_account: vas.find((v) => v.invoice_id === invoice.id && v.status === 'ACTIVE') || null,
      va_history: vas.filter((v) => v.invoice_id === invoice.id),
      payments: own,
      paid_amount: paid,
      outstanding_amount: invoice.status === 'UNPAID' ? invoice.total_amount - paid : 0,
    };
  });
}

const invoiceQuery = () =>
  db('invoices as i')
    .join('students as s', 's.id', 'i.student_id')
    .join('academic_periods as p', 'p.id', 'i.academic_period_id')
    .select('i.*', 's.nim', 's.name as student_name', 'p.academic_year', 'p.semester_type')
    .orderBy('i.id', 'desc');

module.exports = {
  createInvoice, recalculate, cancelActiveVa, syncTuitionInvoice, expireVirtualAccounts,
  requestVirtualAccount, recordPayment, invoiceDetails, invoiceQuery,
};

const router = require('express').Router();
const { transaction } = require('../../db');
const { validate } = require('../../utils/validate');
const { fail, toId } = require('../../utils/http');
const billing = require('../../services/billing');
const { like, paginate, code, int, money, MAX_INVOICE_ITEMS } = require('./helpers');

// UC05: tagihan
function parseItems(raw) {
  const list = (Array.isArray(raw) ? raw : []).filter((i) => i && (i.component_name || i.amount));
  if (!list.length) fail(422, 'Minimal satu komponen biaya');
  if (list.length > MAX_INVOICE_ITEMS) fail(422, `Maksimal ${MAX_INVOICE_ITEMS} komponen biaya`);
  const items = list.map((i) => validate(i, { component_name: code(100, 'Nama komponen'), amount: money('Nominal') }));
  const total = items.reduce((sum, i) => sum + i.amount, 0);
  if (total <= 0) fail(422, 'Total tagihan harus lebih dari Rp 0');
  if (total > 9999999999) fail(422, 'Total tagihan terlalu besar');
  return items;
}

router.get('/invoices', async (req, res) => {
  await billing.expireVirtualAccounts();
  const query = billing.invoiceQuery().modify((q) => {
    like(q, ['s.nim', 's.name', 'i.invoice_number'], req.query.q);
    if (['UNPAID', 'PAID', 'CANCELLED'].includes(req.query.status)) q.where('i.status', req.query.status);
  });
  // paginate dibungkus agar builder tidak dijalankan dua kali
  res.json(await billing.invoiceDetails(paginate(req, res, query)));
});

router.get('/invoices/:id', async (req, res) => {
  const [invoice] = await billing.invoiceDetails(billing.invoiceQuery().where('i.id', toId(req.params.id)));
  if (!invoice) fail(404, 'Tagihan tidak ditemukan');
  res.json(invoice);
});

router.post('/invoices', async (req, res) => {
  const data = validate(req.body, {
    student_id: int(1, 2147483647, 'Mahasiswa'), academic_period_id: int(1, 2147483647, 'Periode'),
    invoice_type: { required: true, in: ['REGISTRATION', 'TUITION'], label: 'Jenis tagihan' },
    due_date: { type: 'date', label: 'Jatuh tempo' },
  });
  const items = parseItems(req.body.items);
  const id = await transaction(async (trx) => {
    if (!(await trx('students').where({ id: data.student_id }).forUpdate().first())) fail(404, 'Mahasiswa tidak ditemukan');
    const registered = await trx('reregistrations')
      .where({ student_id: data.student_id, academic_period_id: data.academic_period_id, status: 'COMPLETED' }).first();
    if (!registered) fail(409, 'Mahasiswa belum registrasi ulang pada periode tersebut');
    return billing.createInvoice(trx, {
      studentId: data.student_id, periodId: data.academic_period_id, type: data.invoice_type, items, dueDate: data.due_date,
    });
  });
  res.status(201).json({ message: 'Tagihan diterbitkan', id });
});

router.put('/invoices/:id', async (req, res) => {
  const id = toId(req.params.id);
  const { due_date } = validate(req.body, { due_date: { type: 'date', label: 'Jatuh tempo' } });
  const items = parseItems(req.body.items);
  await transaction(async (trx) => {
    const invoice = await trx('invoices').where({ id }).forUpdate().first();
    if (!invoice) fail(404, 'Tagihan tidak ditemukan');
    if (invoice.status !== 'UNPAID') fail(409, 'Hanya tagihan belum lunas yang bisa diubah');
    await trx('invoice_items').where({ invoice_id: id }).delete();
    await trx('invoice_items').insert(items.map((i) => ({ ...i, invoice_id: id })));
    await billing.recalculate(trx, id);
    await trx('invoices').where({ id }).update({ due_date });
    await billing.cancelActiveVa(trx, id);
  });
  res.json({ message: 'Tagihan diperbarui' });
});

// FR-29
router.post('/invoices/:id/cancel', async (req, res) => {
  const id = toId(req.params.id);
  await transaction(async (trx) => {
    const invoice = await trx('invoices').where({ id }).forUpdate().first();
    if (!invoice) fail(404, 'Tagihan tidak ditemukan');
    if (invoice.status !== 'UNPAID') fail(409, 'Hanya tagihan belum lunas yang bisa dibatalkan');
    await trx('invoices').where({ id }).update({ status: 'CANCELLED' });
    await billing.cancelActiveVa(trx, id);
  });
  res.json({ message: 'Tagihan dibatalkan' });
});

module.exports = router;

const router = require('express').Router();
const { identity } = require('./helpers');
const crypto = require('crypto');
const config = require('../../config');
const { validate } = require('../../utils/validate');
const academic = require('../../services/academic');
const billing = require('../../services/billing');
const { db } = require('../../db');
const { fail, toId } = require('../../utils/http');
const { rupiah } = require('../../utils/format');
const { sendPdf } = require('../../services/pdf');

// UC06
router.get('/invoices', async (req, res) => {
  await billing.expireVirtualAccounts();
  const invoices = await billing.invoiceDetails(billing.invoiceQuery().where('i.student_id', req.student.id));
  res.json({ invoices, banks: config.banks, simulator: config.bankSimulator });
});

router.post('/invoices/:id/virtual-account', async (req, res) => {
  const { bank } = validate(req.body, { bank: { in: config.banks, label: 'Bank' } });
  const va = await billing.requestVirtualAccount(req.student.id, toId(req.params.id), bank);
  res.status(201).json({ message: `Nomor VA ${va.va_number} siap dibayar`, virtual_account: va });
});

router.post('/virtual-accounts/:id/simulate-payment', async (req, res) => {
  if (!config.bankSimulator) fail(404, 'Simulator bank tidak diaktifkan');
  const va = await db('virtual_accounts as v')
    .join('invoices as i', 'i.id', 'v.invoice_id')
    .where({ 'v.id': toId(req.params.id), 'i.student_id': req.student.id })
    .first('v.*');
  if (!va) fail(404, 'VA tidak ditemukan');
  await billing.recordPayment({
    va_number: va.va_number, amount: va.amount, channel: 'SIMULATOR',
    bank_reference: `SIM-${crypto.randomUUID().slice(0, 18)}`,
  });
  res.json({ message: 'Simulasi pembayaran berhasil' });
});

router.get('/invoices/:id/pdf', async (req, res) => {
  const [invoice] = await billing.invoiceDetails(
    billing.invoiceQuery().where({ 'i.id': toId(req.params.id), 'i.student_id': req.student.id }),
  );
  if (!invoice) fail(404, 'Tagihan tidak ditemukan');
  sendPdf(res, {
    filename: `${invoice.invoice_number}.pdf`,
    title: `Rincian Tagihan ${invoice.invoice_number}`,
    meta: [...identity(await academic.studentProfile(req.student.id)), `Periode: ${academic.periodLabel(invoice)}`,
      `Status: ${{ UNPAID: 'Belum lunas', PAID: 'Lunas', CANCELLED: 'Batal' }[invoice.status]}`],
    columns: [{ label: 'No', width: 35 }, { label: 'Komponen', width: 320 }, { label: 'Jumlah', width: 160, align: 'right' }],
    rows: invoice.items.map((item, i) => [i + 1, item.component_name, rupiah(item.amount)]),
    summary: [`Total tagihan: ${rupiah(invoice.total_amount)}`, `Terbayar: ${rupiah(invoice.paid_amount)}`,
      `Harus dibayar: ${rupiah(invoice.outstanding_amount)}`],
  });
});

module.exports = router;

const router = require('express').Router();
const config = require('../config');
const { validate } = require('../utils/validate');
const { fail } = require('../utils/http');
const { safeEqual } = require('../utils/crypto');
const billing = require('../services/billing');

// Dipanggil Sistem Bank (atau simulasinya) dengan header X-Bank-Key
router.post('/payments', async (req, res) => {
  if (!safeEqual(req.get('x-bank-key') || '', config.bankApiKey)) fail(401, 'Kunci bank tidak valid');
  const data = validate(req.body, {
    va_number: { required: true, max: 20 },
    amount: { required: true, type: 'number', min: 1 },
    bank_reference: { required: true, max: 50 },
    channel: { required: true, max: 50 },
    paid_at: { type: 'datetime' },
  });
  const result = await billing.recordPayment(data);
  res.status(result.duplicate ? 200 : 201).json({
    ...result,
    message: result.duplicate ? 'Referensi bank sudah tercatat, diabaikan' : 'Pembayaran diterima',
  });
});

module.exports = router;

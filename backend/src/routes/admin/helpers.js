const { db } = require('../../db');
const { fail } = require('../../utils/http');

const found = async (table, id, conn = db) => (await conn(table).where({ id }).first()) || fail(404, 'Data tidak ditemukan');
const like = (builder, columns, term) => {
  if (!term) return;
  // % dan _ dari pengguna diperlakukan sebagai huruf biasa
  const value = `%${String(term).toLowerCase().replace(/[\\%_]/g, '\\$&')}%`;
  builder.where((q) => columns.forEach((c) => q.orWhereRaw('LOWER(??) LIKE ?', [c, value])));
};

const PER_PAGE = 50;
/** Tanpa ?page hasilnya utuh. Dengan ?page dipotong 50 baris dan total dikirim lewat header. */
async function paginate(req, res, query) {
  if (req.query.page === undefined) return query;
  const page = Math.min(Math.max(parseInt(req.query.page, 10) || 1, 1), 1000000);
  const { total } = await query.clone().clearSelect().clearOrder().count({ total: '*' }).first();
  res.set('X-Total-Count', String(Number(total)));
  return query.limit(PER_PAGE).offset((page - 1) * PER_PAGE);
}

const code = (max, label = 'Kode') => ({ required: true, max, label });
const int = (min, max, label) => ({ required: true, type: 'int', min, max, label });
// Rupiah selalu bilangan bulat. Batas atas mencegah salah ketik nol yang membuat tagihan meluap.
const money = (label, max = 999999999) => ({ required: true, type: 'int', min: 0, max, label });
const MAX_INVOICE_ITEMS = 50;
const score = (label) => ({ required: true, type: 'number', min: 0, max: 100, label });
const dt = (label) => ({ required: true, type: 'datetime', label });

module.exports = { found, like, PER_PAGE, paginate, code, int, money, MAX_INVOICE_ITEMS, score, dt };

const MONTHS = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];

/** Rp 1.000.000 */
const rupiah = (value) => `Rp ${Math.round(Number(value || 0)).toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.')}`;

/** 1 Desember 2026 (menerima Date atau string) */
function dateId(value) {
  if (!value) return '-';
  const d = typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) ? new Date(`${value}T00:00:00`) : new Date(value);
  return `${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`;
}

const dateTimeId = (value) => {
  const d = new Date(value);
  return `${dateId(d)}, ${String(d.getHours()).padStart(2, '0')}.${String(d.getMinutes()).padStart(2, '0')}`;
};

module.exports = { rupiah, dateId, dateTimeId };

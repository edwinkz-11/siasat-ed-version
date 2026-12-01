const fs = require('fs');
const path = require('path');
const PDFDocument = require('pdfkit');
const config = require('../config');
const { dateId, dateTimeId } = require('../utils/format');

const FONT_DIR = path.join(__dirname, '..', '..', 'assets', 'fonts');
const FONTS = {
  body: path.join(FONT_DIR, 'Inter_400Regular.ttf'),
  strong: path.join(FONT_DIR, 'Inter_600SemiBold.ttf'),
  title: path.join(FONT_DIR, 'Poppins_700Bold.ttf'),
  heading: path.join(FONT_DIR, 'Poppins_600SemiBold.ttf'),
};
// Hanya hitam dan abu-abu agar hemat tinta
const COLOR = { ink: '#111111', text: '#1F2937', muted: '#555B66', line: '#B8BCC4' };
const BW_LOGO = path.join(__dirname, '..', '..', 'assets', 'images', 'logo-uksw-bw.png');
const LOGO_SIZE = 62;

/** Kop: logo hitam putih di kiri, nama institusi dan judul dokumen di sebelahnya, garis tipis. */
function letterhead(doc, title, documentNumber) {
  const { left, right, top } = doc.page.margins;
  const width = doc.page.width - left - right;
  const custom = config.institution.logo;
  const logo = custom && fs.existsSync(custom) ? custom : BW_LOGO;
  doc.image(logo, left, top, { fit: [LOGO_SIZE, LOGO_SIZE] });
  const x = left + LOGO_SIZE + 14;
  const textWidth = width - LOGO_SIZE - 14;
  const line = (value, font, size, color) => doc.font(font).fontSize(size).fillColor(color).text(value, x, doc.y, { width: textWidth });
  doc.y = top;
  line(config.institution.name, 'title', 13.5, COLOR.ink);
  line(config.institution.unit, 'strong', 8.5, COLOR.text);
  line(config.institution.address, 'body', 8, COLOR.muted);
  doc.y += 4;
  line(title, 'heading', 11.5, COLOR.ink);
  if (documentNumber) line(`Nomor: ${documentNumber}`, 'body', 8, COLOR.muted);
  const y = Math.max(doc.y, top + LOGO_SIZE) + 9;
  doc.moveTo(left, y).lineTo(left + width, y).lineWidth(0.8).stroke(COLOR.ink);
  doc.y = y + 12;
}

/**
 * PDF berkop: judul, nomor dokumen, tanggal cetak, tabel (header diulang tiap halaman),
 * ringkasan, kolom tanda tangan, dan nomor halaman.
 * columns: [{ label, width, align }] (lebar relatif, otomatis memenuhi halaman)
 */
function sendPdf(res, { filename, title, documentNumber, meta = [], columns, rows, summary = [], signatures = [], landscape = false, emptyText = 'Tidak ada data.' }) {
  const doc = new PDFDocument({
    size: 'A4', layout: landscape ? 'landscape' : 'portrait', margins: { top: 36, bottom: 56, left: 36, right: 36 },
    bufferPages: true, info: { Title: title },
  });
  Object.entries(FONTS).forEach(([name, file]) => doc.registerFont(name, file));
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `attachment; filename="${filename.replace(/[^\w.-]/g, '_')}"`);
  doc.pipe(res);

  // Huruf yang tidak ada di font (aksara Tionghoa, Arab, emoji) diganti "?" agar tidak hilang diam-diam
  const printable = (value, font = 'body') => {
    doc.font(font);
    const face = doc._font.font;
    return Array.from(String(value ?? '-').normalize('NFC'))
      .map((ch) => (ch === '\n' || face.hasGlyphForCodePoint(ch.codePointAt(0)) ? ch : '?'))
      .join('');
  };
  title = printable(title, 'heading');
  meta = meta.map((m) => printable(m));
  summary = summary.map((m) => printable(m, 'strong'));
  rows = rows.map((row) => row.map((cell) => printable(cell)));
  signatures = signatures.map((s) => ({ role: printable(s.role), name: s.name && printable(s.name) }));

  const { left, right, top, bottom } = doc.page.margins;
  const width = doc.page.width - left - right;
  const limit = () => doc.page.height - bottom - 14;
  const total = columns.reduce((s, c) => s + c.width, 0);
  const cols = columns.map((c) => ({ ...c, width: (c.width / total) * width }));
  const printedAt = new Date();

  letterhead(doc, title, documentNumber);
  doc.font('body').fontSize(9.5).fillColor(COLOR.text);
  meta.forEach((line) => doc.text(line, left, doc.y, { width }));
  doc.moveDown(0.6);

  let y = doc.y;
  const heightOf = (cells, font) => {
    doc.font(font).fontSize(8.5);
    return Math.max(...cells.map((c, i) => doc.heightOfString(String(c ?? '-'), { width: cols[i].width - 10 }))) + 9;
  };
  const drawRow = (cells, { header = false, bold = false } = {}) => {
    const font = header || bold ? 'strong' : 'body';
    const height = heightOf(cells, font);
    if (!header && y + height > limit()) {
      doc.addPage();
      y = top;
      drawRow(cols.map((c) => c.label), { header: true });
    }
    let x = left;
    cells.forEach((cell, i) => {
      doc.rect(x, y, cols[i].width, height).lineWidth(0.5).stroke(COLOR.line);
      doc.font(font).fontSize(8.5).fillColor(header ? COLOR.ink : COLOR.text)
        .text(String(cell ?? '-'), x + 5, y + 5, { width: cols[i].width - 10, align: header ? 'left' : cols[i].align || 'left' });
      x += cols[i].width;
    });
    // garis bawah kepala tabel sedikit lebih tegas sebagai pengganti latar berwarna
    if (header) doc.moveTo(left, y + height).lineTo(left + width, y + height).lineWidth(1).stroke(COLOR.ink);
    y += height;
  };
  drawRow(cols.map((c) => c.label), { header: true });
  if (!rows.length) {
    doc.rect(left, y, width, 26).lineWidth(0.5).stroke(COLOR.line);
    doc.font('body').fontSize(9).fillColor(COLOR.muted).text(emptyText, left, y + 8, { width, align: 'center' });
    y += 26;
  }
  rows.forEach((r) => drawRow(r));

  // Ringkasan dan tanda tangan dijaga tetap satu halaman
  const needed = summary.length * 15 + 12 + (signatures.length ? 120 : 0);
  if (y + needed > limit()) {
    doc.addPage();
    y = top;
  }
  y += 10;
  summary.forEach((line) => {
    doc.font('strong').fontSize(10).fillColor(COLOR.text).text(line, left, y, { width, align: 'right' });
    y += 15;
  });

  if (signatures.length) {
    y += 16;
    const slot = width / signatures.length;
    signatures.forEach((s, i) => {
      const x = left + slot * i;
      doc.font('body').fontSize(9).fillColor(COLOR.text);
      if (i === signatures.length - 1) doc.text(`${config.institution.city}, ${dateId(printedAt)}`, x, y, { width: slot, align: 'center' });
      doc.text(s.role, x, y + 13, { width: slot, align: 'center' });
      doc.moveTo(x + slot * 0.18, y + 82).lineTo(x + slot * 0.82, y + 82).lineWidth(0.7).stroke(COLOR.text);
      doc.text(s.name || 'Nama jelas dan tanda tangan', x, y + 86, { width: slot, align: 'center' });
    });
  }

  const pages = doc.bufferedPageRange();
  for (let i = 0; i < pages.count; i += 1) {
    doc.switchToPage(i);
    doc.page.margins.bottom = 0; // agar teks kaki halaman tidak memicu halaman baru
    const footerY = doc.page.height - 44;
    doc.moveTo(left, footerY).lineTo(left + width, footerY).lineWidth(0.5).stroke(COLOR.line);
    doc.font('body').fontSize(7.5).fillColor(COLOR.muted);
    doc.text(`Tanggal cetak: ${dateTimeId(printedAt)}`, left, footerY + 7, { lineBreak: false });
    doc.text(`Halaman ${i + 1} dari ${pages.count}`, left, footerY + 7, { width, align: 'right', lineBreak: false });
    doc.text('Dicetak dari SIASAT (tugas kuliah). Bukan dokumen resmi universitas.', left, footerY + 19, { lineBreak: false });
  }
  doc.end();
}

module.exports = { sendPdf };

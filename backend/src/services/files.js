const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const multer = require('multer');
const config = require('../config');
const { fail } = require('../utils/http');

const ALLOWED = ['.pdf', '.doc', '.docx', '.ppt', '.pptx', '.xls', '.xlsx', '.zip', '.txt', '.png', '.jpg', '.jpeg'];
fs.mkdirSync(config.uploadDir, { recursive: true });

const multerUpload = multer({
  storage: multer.diskStorage({
    destination: config.uploadDir,
    // Nama di disk dibuat acak, nama asli disimpan di database
    filename: (req, file, cb) => cb(null, crypto.randomUUID() + path.extname(file.originalname).toLowerCase()),
  }),
  limits: { fileSize: 10 * 1024 * 1024, files: 1 },
  fileFilter: (req, file, cb) => {
    if (ALLOWED.includes(path.extname(file.originalname).toLowerCase())) return cb(null, true);
    const error = new Error('Jenis berkas tidak diizinkan');
    error.status = 422;
    return cb(error);
  },
});

const SIGNATURES = {
  '.pdf': [Buffer.from('%PDF')],
  '.png': [Buffer.from([0x89, 0x50, 0x4e, 0x47])],
  '.jpg': [Buffer.from([0xff, 0xd8, 0xff])],
  '.jpeg': [Buffer.from([0xff, 0xd8, 0xff])],
  '.zip': [Buffer.from('PK')], '.docx': [Buffer.from('PK')], '.pptx': [Buffer.from('PK')], '.xlsx': [Buffer.from('PK')],
  '.doc': [Buffer.from([0xd0, 0xcf, 0x11, 0xe0])], '.ppt': [Buffer.from([0xd0, 0xcf, 0x11, 0xe0])], '.xls': [Buffer.from([0xd0, 0xcf, 0x11, 0xe0])],
};

/** Berkas kosong atau isinya tidak cocok dengan ekstensinya (mis. HTML bernama .pdf) ditolak dan dihapus. */
function verifyContent(req, res, next) {
  const file = req.file;
  if (!file) return next();
  const reject = (message) => { fs.rmSync(file.path, { force: true }); next(Object.assign(new Error(message), { status: 422 })); };
  if (!file.size) return reject('Berkas kosong');
  const ext = path.extname(file.filename).toLowerCase();
  const head = Buffer.alloc(8);
  const fd = fs.openSync(file.path, 'r');
  try { fs.readSync(fd, head, 0, 8, 0); } finally { fs.closeSync(fd); }
  const wanted = SIGNATURES[ext];
  if (wanted && !wanted.some((sig) => head.subarray(0, sig.length).equals(sig))) return reject('Isi berkas tidak sesuai dengan jenis ekstensinya');
  if (ext === '.txt' && fs.readFileSync(file.path).includes(0)) return reject('Isi berkas tidak sesuai dengan jenis ekstensinya');
  return next();
}

const upload = { single: (field) => [multerUpload.single(field), verifyContent] };

const filePath = (stored) => path.join(config.uploadDir, path.basename(stored));

// Hanya jenis ini yang aman dan masuk akal dibuka langsung di tab browser
const PREVIEW = ['.pdf', '.png', '.jpg', '.jpeg', '.txt'];

/** inline=true membuka berkas di browser (untuk bukti), selain itu diunduh. */
function sendClassFile(res, record, { inline = false } = {}) {
  const target = filePath(record.file_url);
  if (!fs.existsSync(target)) fail(404, 'Berkas tidak ditemukan di server');
  if (inline && PREVIEW.includes(path.extname(target).toLowerCase())) {
    res.setHeader('Content-Disposition', `inline; filename*=UTF-8''${encodeURIComponent(record.file_name)}`);
    return res.sendFile(target);
  }
  return res.download(target, record.file_name);
}

const removeFile = (stored) => fs.rm(filePath(stored), { force: true }, () => {});

module.exports = { upload, sendClassFile, removeFile };

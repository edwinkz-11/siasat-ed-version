const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const multer = require('multer');
const config = require('../config');
const { fail } = require('../utils/http');

const ALLOWED = ['.pdf', '.doc', '.docx', '.ppt', '.pptx', '.xls', '.xlsx', '.zip', '.txt', '.png', '.jpg', '.jpeg'];
fs.mkdirSync(config.uploadDir, { recursive: true });

const upload = multer({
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

const filePath = (stored) => path.join(config.uploadDir, path.basename(stored));

function sendClassFile(res, record) {
  const target = filePath(record.file_url);
  if (!fs.existsSync(target)) fail(404, 'Berkas tidak ditemukan di server');
  res.download(target, record.file_name);
}

const removeFile = (stored) => fs.rm(filePath(stored), { force: true }, () => {});

module.exports = { upload, sendClassFile, removeFile };

// Jalankan dari folder proyek: pm2 start deploy/ecosystem.config.js
const path = require('path');

module.exports = {
  apps: [{
    name: 'siasat-api',
    cwd: path.join(__dirname, '..', 'backend'),
    script: 'src/server.js',
    // Satu proses saja: penghitung rate limit disimpan di memori
    instances: 1,
    exec_mode: 'fork',
    env: { NODE_ENV: 'production' },
    max_memory_restart: '300M',
    time: true,
  }],
};

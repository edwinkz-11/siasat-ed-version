const config = require('./config');
const app = require('./app');
const { db } = require('./db');
const { expireVirtualAccounts } = require('./services/billing');

async function start() {
  await db.raw('select 1'); // pastikan database tersambung
  await expireVirtualAccounts();
  setInterval(() => expireVirtualAccounts().catch(console.error), 60 * 1000).unref();
  // Express 5 mengirim galat listen (port terpakai) lewat callback ini
  const server = app.listen(config.port, config.host, (error) => {
    if (error) {
      console.error(`Gagal membuka port ${config.port}: ${error.message}`);
      process.exit(1);
    }
    console.log(`API SIASAT berjalan di http://localhost:${config.port}`);
  });

  // Matikan dengan rapi: selesaikan permintaan berjalan, lalu tutup koneksi database
  let stopping = false;
  const stop = (signal) => {
    if (stopping) return;
    stopping = true;
    console.log(`${signal} diterima, server berhenti`);
    setTimeout(() => process.exit(1), 10000).unref();
    server.close(() => db.destroy().finally(() => process.exit(0)));
    server.closeIdleConnections();
  };
  ['SIGTERM', 'SIGINT'].forEach((signal) => process.on(signal, () => stop(signal)));
}

// Galat yang lolos dicatat lalu proses diakhiri agar PM2 menghidupkan ulang dalam keadaan bersih
['unhandledRejection', 'uncaughtException'].forEach((event) => process.on(event, (error) => {
  console.error(`[${event}]`, error);
  process.exit(1);
}));

start().catch((error) => {
  console.error('Gagal menjalankan server. Periksa pengaturan database di file .env');
  console.error(error.message);
  process.exit(1);
});

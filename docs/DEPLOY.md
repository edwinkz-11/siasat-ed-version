# Panduan Hosting SIASAT (VPS Ubuntu 24.04)

Butuh VPS atau server dengan akses SSH. Shared hosting biasa umumnya tidak bisa menjalankan
Node.js secara terus-menerus.

## 1. Pasang kebutuhan
```bash
sudo apt update
sudo apt install -y nginx postgresql git unzip \
  php8.3-fpm php8.3-cli php8.3-mbstring php8.3-xml php8.3-curl php8.3-zip composer
# Node.js 22 LTS (ikuti petunjuk resmi nodejs.org atau NodeSource), lalu:
sudo npm install -g pm2
```
Pakai MySQL: ganti `postgresql` dengan `mysql-server`.

## 2. Salin proyek
```bash
sudo mkdir -p /var/www/siasat && sudo chown $USER:www-data /var/www/siasat
unzip siasat.zip -d /tmp/siasat-unzip && cp -a /tmp/siasat-unzip/siasat/. /var/www/siasat/
```

## 3. Database
PostgreSQL:
```bash
sudo -u postgres createuser --pwprompt siasat
sudo -u postgres createdb -O siasat siasat
```
MySQL:
```sql
CREATE DATABASE siasat CHARACTER SET utf8mb4;
CREATE USER 'siasat'@'localhost' IDENTIFIED BY 'kata-sandi-kuat';
GRANT ALL PRIVILEGES ON siasat.* TO 'siasat'@'localhost';
```

## 4. Backend
```bash
cd /var/www/siasat/backend
npm ci --omit=dev
cp .env.production.example .env
npm run keys          # salin tiga baris hasilnya ke .env
nano .env             # isi DB_PASSWORD, FRONTEND_URL, data kop surat
chmod 600 .env
npm run db:migrate
ADMIN_PASSWORD='minimal-12-karakter' npm run admin:create -- adminutama admin@domainmu.ac.id
```
Jangan jalankan `db:seed` atau `db:reset` di server. Seed demo memang menolak mode production,
tetapi `db:reset` tetap akan menghapus seluruh tabel.

### Alternatif: impor skema SQL
Pilih SALAH SATU, jangan keduanya pada database yang sama kecuali untuk memeriksa.
```bash
psql -h 127.0.0.1 -U siasat siasat < ../docs/schema_postgresql.sql
mysql -u siasat -p siasat < ../docs/schema_mysql.sql
```
Berkas skema sudah memuat riwayat migrasi, jadi `npm run db:migrate` sesudahnya akan
menjawab "Already up to date".

## 5. Jalankan dengan PM2
```bash
cd /var/www/siasat
pm2 start deploy/ecosystem.config.js
pm2 save
pm2 startup        # jalankan perintah sudo yang ditampilkan
curl http://127.0.0.1:3000/api/health
```

## 6. Frontend Laravel
```bash
cd /var/www/siasat/frontend
cp .env.production.example .env      # ganti APP_URL
composer update --no-dev --optimize-autoloader   # pertama kali: belum ada composer.lock
php artisan key:generate --force
php artisan config:cache && php artisan route:cache && php artisan view:cache
```
Setelah berhasil, simpan `composer.lock`. Pemasangan berikutnya memakai
`composer install --no-dev --optimize-autoloader`.

## 7. Izin folder
```bash
cd /var/www/siasat
sudo chown -R www-data:www-data frontend/storage frontend/bootstrap/cache
sudo chmod -R 775 frontend/storage frontend/bootstrap/cache
chmod 750 backend/uploads        # pemiliknya harus pengguna yang menjalankan PM2
sudo chgrp www-data frontend/.env && chmod 640 frontend/.env
```
Batas unggah PHP (`/etc/php/8.3/fpm/php.ini`): `upload_max_filesize = 10M`, `post_max_size = 12M`.

## 8. Nginx (atau Apache)
```bash
sudo cp deploy/nginx.conf /etc/nginx/sites-available/siasat   # sesuaikan domain
sudo ln -s /etc/nginx/sites-available/siasat /etc/nginx/sites-enabled/
sudo nginx -t && sudo systemctl reload nginx
```
Pengguna Apache memakai `deploy/apache.conf` (petunjuk ada di baris atas berkas).

## 9. SSL
DNS domain harus sudah mengarah ke server.
```bash
sudo apt install -y certbot python3-certbot-nginx     # Apache: python3-certbot-apache
sudo certbot --nginx -d siakad.contoh.ac.id --redirect
sudo certbot renew --dry-run
sudo ufw allow OpenSSH && sudo ufw allow 'Nginx Full' && sudo ufw enable
```
Port 3000 dan port database tidak perlu dibuka.

## 10. PDF di server
PDF dibuat PDFKit (murni JavaScript). Tidak butuh Chromium, wkhtmltopdf, atau font sistem.
- Font ikut di `backend/assets/fonts`. Pastikan folder ini terunggah.
- PDF dikirim langsung ke pengguna, tidak disimpan, jadi tidak perlu izin tulis khusus.
- Logo sendiri: isi `INSTITUTION_LOGO` dengan path PNG/JPG yang bisa dibaca proses Node.
  Gunakan logo yang memang boleh kamu pakai.

## 11. Cadangan
`deploy/backup.sh` mencadangkan database dan unggahan. Simpan juga salinan `DATA_ENCRYPTION_KEY`
di tempat aman. Kalau hilang, NIK, nomor KK, dan rekening yang tersimpan tidak bisa dibaca lagi.

## 12. Checklist siap hosting
- [ ] `backend/.env`: `NODE_ENV=production`, rahasia baru dari `npm run keys`, `BANK_SIMULATOR=false`
- [ ] `frontend/.env`: `APP_ENV=production`, `APP_DEBUG=false`, `APP_KEY` terisi, `APP_URL` https
- [ ] `HOST=127.0.0.1`, port 3000 dan database tertutup dari internet
- [ ] Migrasi sukses, admin pertama dibuat, tidak ada akun demo
- [ ] `pm2 status` online dan hidup lagi setelah server di-reboot
- [ ] HTTPS aktif dan HTTP dialihkan
- [ ] Login, unduh PDF jadwal, unduh PDF rekap, unggah materi berhasil di domain asli
- [ ] Mahasiswa A tidak bisa membuka rekap mahasiswa B
- [ ] Cadangan harian berjalan dan sudah pernah dicoba dipulihkan

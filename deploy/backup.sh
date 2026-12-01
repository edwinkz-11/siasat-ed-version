#!/usr/bin/env bash
# Cadangan database dan berkas unggahan. Contoh cron: 30 1 * * * /var/www/siasat/deploy/backup.sh
# Kata sandi database diambil dari ~/.pgpass (PostgreSQL) atau ~/.my.cnf (MySQL), bukan dari skrip.
set -euo pipefail
APP_DIR="$(cd "$(dirname "$0")/.." && pwd)"
OUT="${BACKUP_DIR:-$HOME/backup-siasat}"
STAMP="$(date +%Y%m%d-%H%M)"
DB_NAME="${DB_NAME:-siasat}"
DB_USER="${DB_USER:-siasat}"
umask 077
mkdir -p "$OUT"
if [ "${DB_CLIENT:-pg}" = "mysql2" ]; then
  mysqldump --single-transaction --no-tablespaces -u "$DB_USER" "$DB_NAME" | gzip > "$OUT/db-$STAMP.sql.gz"
else
  pg_dump -h 127.0.0.1 -U "$DB_USER" "$DB_NAME" | gzip > "$OUT/db-$STAMP.sql.gz"
fi
tar -czf "$OUT/uploads-$STAMP.tar.gz" -C "$APP_DIR/backend" uploads
find "$OUT" -type f -mtime +14 -delete
echo "Selesai: $OUT"

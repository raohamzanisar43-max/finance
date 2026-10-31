#!/usr/bin/env bash
# Finance Portal — one-shot deploy for Ubuntu/Debian VPS (finance.novulabs.net).
# Run as root (or with sudo) from the repo root on the server:  sudo bash deploy/setup.sh
set -euo pipefail

DOMAIN="${DOMAIN:-finance.novulabs.net}"
APP_USER="finance"
APP_DIR="/opt/finance"
EMAIL="${LETSENCRYPT_EMAIL:?Set LETSENCRYPT_EMAIL=you@example.com}"

apt-get update
apt-get install -y python3 python3-venv python3-pip nginx certbot python3-certbot-nginx rsync

id -u "$APP_USER" >/dev/null 2>&1 || useradd --system --create-home --shell /usr/sbin/nologin "$APP_USER"

mkdir -p "$APP_DIR"
rsync -a --delete --exclude '.git' --exclude 'node_modules' --exclude 'db.sqlite3' --exclude 'media' --exclude '.env' \
  "$(dirname "$0")/../" "$APP_DIR/"

python3 -m venv "$APP_DIR/venv"
"$APP_DIR/venv/bin/pip" install -q -r "$APP_DIR/backend/requirements.txt"

if [ ! -f "$APP_DIR/backend/.env" ]; then
  cp "$APP_DIR/deploy/env.example" "$APP_DIR/backend/.env"
  sed -i "s|^SECRET_KEY=.*|SECRET_KEY=$(python3 -c 'import secrets;print(secrets.token_urlsafe(64))')|" "$APP_DIR/backend/.env"
  sed -i "s|finance.example.com|$DOMAIN|g" "$APP_DIR/backend/.env"
  echo ">>> Edit $APP_DIR/backend/.env to set ADMIN_EMAIL and ADMIN_PASSWORD, then re-run this script."
fi

chown -R "$APP_USER":"$APP_USER" "$APP_DIR"
cd "$APP_DIR/backend"
sudo -u "$APP_USER" "$APP_DIR/venv/bin/python" manage.py collectstatic --no-input
sudo -u "$APP_USER" "$APP_DIR/venv/bin/python" manage.py migrate --no-input
sudo -u "$APP_USER" "$APP_DIR/venv/bin/python" manage.py ensure_admin

cp "$APP_DIR/deploy/finance.service" /etc/systemd/system/finance.service
systemctl daemon-reload
systemctl enable --now finance
systemctl restart finance

sed "s|finance.example.com|$DOMAIN|g" "$APP_DIR/deploy/nginx.conf" > /etc/nginx/sites-available/finance
ln -sf /etc/nginx/sites-available/finance /etc/nginx/sites-enabled/finance
nginx -t && systemctl reload nginx

certbot --nginx -d "$DOMAIN" --non-interactive --agree-tos -m "$EMAIL" --redirect
echo "Deployed: https://$DOMAIN"

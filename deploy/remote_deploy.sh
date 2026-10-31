#!/usr/bin/env bash
# Runs ON the server (piped over SSH by the CD pipeline).
# Activates /tmp/finance-release.tgz with a database backup and automatic rollback.
set -euo pipefail

APP=/opt/finance
RELEASE=/tmp/finance-release.tgz
STAMP=$(date +%Y%m%d-%H%M%S)
BACKUPS=/opt/finance-backups
PY=$APP/venv/bin/python

mkdir -p "$BACKUPS"

# 1. Back up the database and the currently running code.
if [ -f "$APP/backend/db.sqlite3" ]; then
  cp "$APP/backend/db.sqlite3" "$BACKUPS/db-$STAMP.sqlite3"
fi
tar czf "$BACKUPS/code-$STAMP.tgz" --exclude=db.sqlite3 --exclude=.env --exclude=staticfiles --exclude=media --exclude=__pycache__ -C "$APP" backend deploy
# Uploaded payment proofs (cheque scans, Easypaisa/bank slips) are user data: never part of a release, always backed up.
if [ -d "$APP/backend/media" ]; then
  tar czf "$BACKUPS/media-$STAMP.tgz" -C "$APP/backend" media
fi
mkdir -p "$APP/backend/media"

rollback() {
  echo "!! Deploy failed - rolling back to $STAMP" >&2
  tar xzf "$BACKUPS/code-$STAMP.tgz" -C "$APP"
  [ -f "$BACKUPS/db-$STAMP.sqlite3" ] && cp "$BACKUPS/db-$STAMP.sqlite3" "$APP/backend/db.sqlite3"
  chown -R finance:finance "$APP"
  systemctl restart finance || true
  exit 1
}
trap rollback ERR

# 2. Unpack the new release (db.sqlite3 and .env are never part of it).
tar xzf "$RELEASE" -C "$APP"
chown -R finance:finance "$APP"

# 3. Dependencies, static files, migrations.
"$APP/venv/bin/pip" install -q -r "$APP/backend/requirements.txt"
cd "$APP/backend"
sudo -u finance "$PY" manage.py collectstatic --no-input -v0
sudo -u finance "$PY" manage.py migrate --no-input -v0
sudo -u finance "$PY" manage.py check --deploy -v0 || true

# 4. Restart and confirm the app answers before declaring success.
systemctl restart finance
for i in $(seq 1 15); do
  if curl -fsS -H 'Host: finance.novulabs.net' -H 'X-Forwarded-Proto: https' http://127.0.0.1:8070/api/health/ | grep -q healthy; then
    echo "Release $STAMP is live"
    # The release is healthy: from here on nothing may trigger a rollback.
    trap - ERR
    set +e
    rm -f "$RELEASE"
    # Keep the 10 most recent backups of each kind (missing files are fine).
    for pattern in 'db-2*.sqlite3' 'code-*.tgz' 'media-*.tgz'; do
      ls -1t "$BACKUPS"/$pattern 2>/dev/null | tail -n +11 | xargs -r rm -f
    done
    exit 0
  fi
  sleep 2
done
false  # triggers rollback

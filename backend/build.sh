#!/usr/bin/env bash
set -o errexit

pip install -r requirements.txt
python manage.py collectstatic --no-input
python manage.py migrate --no-input

# First administrator comes from ADMIN_EMAIL / ADMIN_PASSWORD (no-op if unset).
python manage.py ensure_admin

# Demo data (with publicly known passwords) is opt-in only: set SEED_DEMO_DATA=true.
if [ "${SEED_DEMO_DATA:-false}" = "true" ]; then
  python manage.py seed
fi

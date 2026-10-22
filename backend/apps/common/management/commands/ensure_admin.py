"""
Finance Portal — create the first administrator from environment variables.

Usage:  ADMIN_EMAIL=... ADMIN_PASSWORD=... python manage.py ensure_admin

Idempotent: does nothing when the account already exists or the variables
are not set, so it is safe to run on every deploy.
"""
import os

from django.core.management.base import BaseCommand

from apps.users.models import FinanceUser


class Command(BaseCommand):
    help = 'Create the initial administrator from ADMIN_EMAIL / ADMIN_PASSWORD if missing.'

    def handle(self, *args, **options):
        email = os.getenv('ADMIN_EMAIL', '').strip().lower()
        password = os.getenv('ADMIN_PASSWORD', '')
        if not email or not password:
            self.stdout.write('ADMIN_EMAIL / ADMIN_PASSWORD not set; skipping.')
            return
        if FinanceUser.objects.filter(email=email).exists():
            self.stdout.write(f'Administrator {email} already exists.')
            return
        FinanceUser.objects.create_superuser(
            email=email, password=password,
            first_name=os.getenv('ADMIN_FIRST_NAME', 'System'),
            last_name=os.getenv('ADMIN_LAST_NAME', 'Administrator'),
            department='Finance',
        )
        self.stdout.write(self.style.SUCCESS(f'Created administrator {email}.'))

"""
Finance Portal — remove business records (e.g. demo data) while keeping user accounts.

Usage:  python manage.py clear_data --yes

Deletes expenses, reimbursements, procurement, vendor invoices, payroll, projects,
client invoices, budgets, assistant history and audit entries written by the seeder.
User accounts and genuine audit history of real actions are kept. Take a database
backup first; this cannot be undone.
"""
from django.core.management.base import BaseCommand, CommandError
from django.db import transaction

from apps.assistant.models import AssistantMessage
from apps.audit.models import AuditLog
from apps.budgeting.models import Budget
from apps.expenses.models import Expense, Reimbursement
from apps.payroll.models import PayrollEntry
from apps.procurement.models import Procurement, VendorInvoice
from apps.projects.models import ClientInvoice, Project

MODELS = [Expense, Reimbursement, Procurement, VendorInvoice, PayrollEntry,
          Project, ClientInvoice, Budget, AssistantMessage]


class Command(BaseCommand):
    help = 'Delete all business records (keeps user accounts). Requires --yes.'

    def add_arguments(self, parser):
        parser.add_argument('--yes', action='store_true', help='Confirm that you really want to delete the data.')

    @transaction.atomic
    def handle(self, *args, **options):
        if not options['yes']:
            raise CommandError('Refusing to delete data without --yes. Back up the database first.')
        for model in MODELS:
            count, _ = model.objects.all().delete()
            self.stdout.write(f'  deleted {count:>4} {model.__name__}')
        count, _ = AuditLog.objects.filter(service='seed').delete()
        self.stdout.write(f'  deleted {count:>4} seeded AuditLog entries')
        AuditLog.objects.create(service='system', role='System', user_email='system', action='Data Cleared',
                                detail='Sample/demo business data was removed; ready for real data import')
        self.stdout.write(self.style.SUCCESS('Done. User accounts were kept.'))

"""
Finance Portal — demo data seeder.

Usage:  python manage.py seed
"""

from django.core.management.base import BaseCommand
from django.db import transaction

from apps.users.models import FinanceUser
from apps.expenses.models import Expense, Reimbursement


USERS = [
    {'email': 'admin@finance.com',   'first_name': 'System',  'last_name': 'Administrator', 'role': 'admin',   'department': 'Finance',    'password': 'Admin@1234'},
    {'email': 'cfo@finance.com',     'first_name': 'Marcus',  'last_name': 'Vance',         'role': 'cfo',     'department': 'Finance',    'password': 'CFO@12345'},
    {'email': 'manager@finance.com', 'first_name': 'Elena',   'last_name': 'Rostova',       'role': 'manager', 'department': 'HR',         'password': 'Manager@123'},
    {'email': 'staff@finance.com',   'first_name': 'James',   'last_name': 'Montgomery',    'role': 'staff',   'department': 'Operations', 'password': 'Staff@1234'},
    {'email': 'aisha@finance.com',   'first_name': 'Aisha',   'last_name': 'Patel',         'role': 'manager', 'department': 'Sales',      'password': 'Aisha@1234'},
    {'email': 'kenji@finance.com',   'first_name': 'Kenji',   'last_name': 'Takahashi',     'role': 'staff',   'department': 'Engineering','password': 'Kenji@1234'},
]

EXPENSES = [
    {'category': 'Software Licenses',     'description': 'GRC Risk Assessment & Regulatory Compliance Engine',   'amount': 28500, 'department': 'Finance',    'location': 'San Francisco (HQ)', 'project': 'GRC Platform',                'status': 'Approved', 'manager_approval': 'Approved', 'cfo_approval': 'Approved', 'created_by': 'staff@finance.com'},
    {'category': 'Subscriptions',         'description': 'LMS Enterprise Cloud Platform & SCORM Courseware Licenses', 'amount': 16200, 'department': 'HR',    'location': 'London',             'project': 'LMS Enterprise',              'status': 'Approved', 'manager_approval': 'Approved', 'cfo_approval': 'Approved', 'created_by': 'staff@finance.com'},
    {'category': 'Professional Services', 'description': 'EMS Core Suite Integration & ERP Consulting',          'amount': 42000, 'department': 'Operations', 'location': 'New York',           'project': 'EMS Core Suite',              'status': 'Approved', 'manager_approval': 'Approved', 'cfo_approval': 'Approved', 'created_by': 'staff@finance.com'},
    {'category': 'Software Licenses',     'description': 'GitHub Enterprise Annual Seat Licensing',              'amount': 14500, 'department': 'Engineering','location': 'San Francisco (HQ)', 'project': 'Cloud Infrastructure Upgrade','status': 'Approved', 'manager_approval': 'Approved', 'cfo_approval': 'Approved', 'created_by': 'staff@finance.com'},
    {'category': 'Hardware & Equipment',  'description': 'Apple M3 Max Workstations for LMS Content Creators',   'amount': 12800, 'department': 'HR',        'location': 'London',             'project': 'LMS Enterprise',              'status': 'Pending',  'manager_approval': 'Approved', 'cfo_approval': 'Pending',  'created_by': 'staff@finance.com'},
]

REIMBURSEMENTS = [
    {'employee_name': 'Sarah Jenkins', 'amount': 1250, 'reason': 'EMS Implementation Onsite Workshop Expenses',   'department': 'Operations', 'location': 'New York',           'status': 'Paid'},
    {'employee_name': 'Alex Rivera',   'amount': 850,  'reason': 'GRC Regulatory Auditor Conference Registration','department': 'Finance',    'location': 'San Francisco (HQ)', 'status': 'Approved'},
    {'employee_name': 'David Chen',    'amount': 620,  'reason': 'LMS Video Production Equipment',                'department': 'HR',         'location': 'London',             'status': 'Pending'},
]


class Command(BaseCommand):
    help = 'Populate the Finance Portal with demo users and finance records.'

    @transaction.atomic
    def handle(self, *args, **options):
        self.stdout.write(self.style.MIGRATE_HEADING('Seeding Finance Portal demo data'))

        for data in USERS:
            if FinanceUser.objects.filter(email=data['email']).exists():
                self.stdout.write(f'  [users] exists:  {data["email"]}')
            else:
                FinanceUser.objects.create_user(**data)
                self.stdout.write(f'  [users] created: {data["email"]} ({data["role"]})')

        for data in EXPENSES:
            if not Expense.objects.filter(description=data['description']).exists():
                expense = Expense.objects.create(**data)
                self.stdout.write(f'  [expenses] created: {expense.ref_id}')

        for data in REIMBURSEMENTS:
            if not Reimbursement.objects.filter(reason=data['reason']).exists():
                reimbursement = Reimbursement.objects.create(**data)
                self.stdout.write(f'  [reimbursements] created: {reimbursement.ref_id}')

        self.stdout.write(self.style.SUCCESS('\nSeed complete. Demo logins:'))
        for email, password, role in [
            ('admin@finance.com',   'Admin@1234',  'Admin'),
            ('cfo@finance.com',     'CFO@12345',   'CFO'),
            ('manager@finance.com', 'Manager@123', 'Manager'),
            ('staff@finance.com',   'Staff@1234',  'Staff'),
        ]:
            self.stdout.write(f'   {email:22} | {password:12} ({role})')

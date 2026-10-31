"""
Finance Portal — demo data seeder (all amounts in Pakistani Rupees, PKR).

Usage:  python manage.py seed
"""

import datetime

from django.core.management.base import BaseCommand
from django.db import transaction

from apps.users.models import FinanceUser
from apps.expenses.models import Expense, Reimbursement
from apps.procurement.models import Procurement, VendorInvoice
from apps.payroll.models import PayrollEntry
from apps.projects.models import Project, ClientInvoice
from apps.budgeting.models import Budget
from apps.audit.models import AuditLog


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


PROCUREMENT = [
    {'item': 'Dell PowerEdge R760 Servers (x2)', 'vendor': 'Dell Technologies', 'estimated_cost': 18400, 'department': 'Engineering', 'location': 'Islamabad', 'project': 'Cloud Infrastructure Upgrade', 'status': 'Approved', 'cfo_approval': 'Approved'},
    {'item': 'Ergonomic Office Chairs (x25)', 'vendor': 'Herman Miller', 'estimated_cost': 9500, 'department': 'Operations', 'location': 'Islamabad'},
    {'item': 'Annual Security Audit Retainer', 'vendor': 'Deloitte', 'estimated_cost': 32000, 'department': 'Finance', 'location': 'Islamabad', 'project': 'GRC Platform', 'status': 'Delivered', 'cfo_approval': 'Approved', 'fulfillment_status': 'Delivered'},
]

VENDOR_INVOICES = [
    {'vendor_name': 'Deloitte', 'amount': 32000, 'due_offset': -20, 'status': 'Paid', 'description': 'Annual Security Audit Retainer'},
    {'vendor_name': 'Dell Technologies', 'amount': 18400, 'due_offset': 14, 'status': 'Unpaid', 'description': 'PowerEdge R760 servers'},
    {'vendor_name': 'AWS', 'amount': 7250, 'due_offset': -5, 'status': 'Overdue', 'description': 'Cloud hosting - monthly'},
]

PAYROLL = [
    {'employee_name': 'James Montgomery', 'designation': 'Operations Analyst', 'department': 'Operations', 'location': 'Islamabad', 'gross_salary': 6200, 'pay_period': 'Current Month'},
    {'employee_name': 'Kenji Takahashi', 'designation': 'Senior Engineer', 'department': 'Engineering', 'location': 'Islamabad', 'gross_salary': 9800, 'pay_period': 'Current Month'},
    {'employee_name': 'Elena Rostova', 'designation': 'HR Manager', 'department': 'HR', 'location': 'Islamabad', 'gross_salary': 8400, 'pay_period': 'Current Month'},
]

PROJECTS = [
    {'name': 'GRC Platform', 'department': 'Finance', 'location': 'Islamabad', 'target_budget': 120000, 'start_offset': -90, 'status': 'Ongoing', 'description': 'Governance, risk and compliance engine rollout.'},
    {'name': 'LMS Enterprise', 'department': 'HR', 'location': 'Islamabad', 'target_budget': 75000, 'start_offset': -60, 'status': 'Ongoing', 'description': 'Learning management platform and courseware.'},
    {'name': 'Cloud Infrastructure Upgrade', 'department': 'Engineering', 'location': 'Islamabad', 'target_budget': 95000, 'start_offset': -30, 'status': 'Planning', 'description': 'Datacenter and cloud capacity upgrade.'},
]

CLIENT_INVOICES = [
    {'client_name': 'Northwind Traders', 'amount': 85000, 'linked_project': 'GRC Platform', 'notes': 'Milestone 1 payment'},
    {'client_name': 'Contoso Ltd', 'amount': 42000, 'linked_project': 'LMS Enterprise', 'notes': 'Licensing fees'},
]

BUDGETS = [
    {'budget_type': 'department', 'name': 'Engineering', 'amount': 150000},
    {'budget_type': 'department', 'name': 'Finance', 'amount': 90000},
    {'budget_type': 'department', 'name': 'HR', 'amount': 60000},
    {'budget_type': 'department', 'name': 'Operations', 'amount': 70000},
    {'budget_type': 'location', 'name': 'Islamabad', 'amount': 300000},
    {'budget_type': 'project', 'name': 'GRC Platform', 'amount': 120000},
]


# ─── Extra demo records so every module has at least 5 rows ─────────────────
REIMBURSEMENTS += [
    {'employee_name': 'Priya Nair',    'amount': 410, 'reason': 'Client site visit taxi and meals', 'department': 'Sales',       'location': 'London', 'status': 'Approved'},
    {'employee_name': 'Omar Siddiqui', 'amount': 275, 'reason': 'Team offsite catering',            'department': 'Engineering', 'location': 'London', 'status': 'Pending'},
]

EXPENSES += [
    {'category': 'Travel & Lodging',  'description': 'Client onboarding trip - flights and hotel',   'amount': 3400, 'department': 'Sales',      'location': 'New York', 'project': 'LMS Enterprise', 'status': 'Pending',  'manager_approval': 'Pending',  'cfo_approval': 'Pending', 'created_by': 'aisha@finance.com'},
    {'category': 'Office Supplies',   'description': 'Quarterly stationery and printer consumables', 'amount': 860,  'department': 'Operations', 'location': 'London',   'status': 'Rejected', 'manager_approval': 'Rejected', 'cfo_approval': 'Pending', 'created_by': 'staff@finance.com'},
]

PROCUREMENT += [
    {'item': 'Cisco Meraki Network Switches (x6)', 'vendor': 'Cisco', 'estimated_cost': 12800, 'department': 'Engineering', 'location': 'London', 'status': 'Ordered', 'cfo_approval': 'Approved', 'fulfillment_status': 'Ordered'},
    {'item': 'Adobe Creative Cloud Team Licences', 'vendor': 'Adobe', 'estimated_cost': 5400, 'department': 'Marketing', 'location': 'New York'},
    {'item': 'Conference Room AV Equipment', 'vendor': 'Logitech', 'estimated_cost': 7200, 'department': 'Operations', 'location': 'San Francisco (HQ)', 'status': 'Approved', 'cfo_approval': 'Approved'},
]

VENDOR_INVOICES += [
    {'vendor_name': 'Cisco', 'amount': 12800, 'due_offset': 21, 'status': 'Unpaid', 'description': 'Meraki switches order'},
    {'vendor_name': 'Adobe', 'amount': 5400, 'due_offset': 9, 'status': 'Unpaid', 'description': 'Creative Cloud annual team licences'},
    {'vendor_name': 'WeWork', 'amount': 4600, 'due_offset': -12, 'status': 'Overdue', 'description': 'Office space - monthly'},
]

PAYROLL += [
    {'employee_name': 'Aisha Patel',  'designation': 'Sales Manager',           'department': 'Sales',   'location': 'New York',           'gross_salary': 8900,  'pay_period': 'Current Month'},
    {'employee_name': 'Marcus Vance', 'designation': 'Chief Financial Officer', 'department': 'Finance', 'location': 'San Francisco (HQ)', 'gross_salary': 15500, 'pay_period': 'Current Month'},
    {'employee_name': 'Sara Ahmed',   'designation': 'Product Designer',        'department': 'Product', 'location': 'Islamabad',          'gross_salary': 5800,  'pay_period': 'Current Month'},
]

PROJECTS += [
    {'name': 'EMS Core Suite',     'department': 'Operations', 'location': 'New York', 'target_budget': 110000, 'start_offset': -120, 'status': 'Ongoing',  'description': 'Enterprise management suite integration.'},
    {'name': 'Brand Refresh 2026', 'department': 'Marketing',  'location': 'London',   'target_budget': 48000,  'start_offset': -15,  'status': 'Planning', 'description': 'Company-wide brand and website refresh.'},
]

CLIENT_INVOICES += [
    {'client_name': 'Fabrikam Inc',    'amount': 56000, 'linked_project': 'EMS Core Suite', 'notes': 'Implementation phase 1'},
    {'client_name': 'Adventure Works', 'amount': 31500, 'linked_project': 'GRC Platform',   'notes': 'Compliance module licence'},
    {'client_name': 'Tailspin Toys',   'amount': 18200, 'linked_project': 'LMS Enterprise', 'notes': 'Training content package'},
]

BUDGETS += [
    {'budget_type': 'department', 'name': 'Product',   'amount': 80000},
    {'budget_type': 'department', 'name': 'Marketing', 'amount': 65000},
    {'budget_type': 'department', 'name': 'Sales',     'amount': 95000},
    {'budget_type': 'location', 'name': 'London',             'amount': 180000},
    {'budget_type': 'location', 'name': 'New York',           'amount': 220000},
    {'budget_type': 'location', 'name': 'San Francisco (HQ)', 'amount': 260000},
    {'budget_type': 'location', 'name': 'Lahore',             'amount': 90000},
    {'budget_type': 'location', 'name': 'Karachi',            'amount': 75000},
    {'budget_type': 'project', 'name': 'LMS Enterprise',               'amount': 75000},
    {'budget_type': 'project', 'name': 'EMS Core Suite',               'amount': 110000},
    {'budget_type': 'project', 'name': 'Cloud Infrastructure Upgrade', 'amount': 95000},
    {'budget_type': 'project', 'name': 'Brand Refresh 2026',           'amount': 48000},
]


# Demo amounts above are written in "thousands-scale" units; this factor converts
# them to realistic Pakistani Rupee figures.
PKR_FACTOR = 280

MONEY_FIELDS = ('amount', 'estimated_cost', 'gross_salary', 'target_budget')


def to_pkr(data):
    """Return a copy of a seed row with every money field scaled to PKR."""
    row = dict(data)
    for field in MONEY_FIELDS:
        if field in row:
            row[field] = row[field] * PKR_FACTOR
    return row


class Command(BaseCommand):
    help = 'Populate the Finance Portal with demo finance records (amounts in PKR).'

    def add_arguments(self, parser):
        parser.add_argument('--no-users', action='store_true',
                            help='Skip the demo accounts (they have publicly known passwords).')
        parser.add_argument('--convert-existing', action='store_true',
                            help='Also set the amounts of already-seeded rows to their PKR values.')

    def upsert(self, label, model, lookup, defaults, money_fields, convert):
        """Create the row if missing; optionally normalise its amounts to PKR."""
        obj = model.objects.filter(**lookup).first()
        if obj is None:
            obj = model.objects.create(**lookup, **defaults)
            self.stdout.write(f'  [{label}] created: {obj.ref_id}')
        elif convert:
            for field in money_fields:
                setattr(obj, field, {**lookup, **defaults}[field])
            obj.save()
            self.stdout.write(f'  [{label}] converted to PKR: {obj.ref_id}')
        return obj

    @transaction.atomic
    def handle(self, *args, **options):
        self.stdout.write(self.style.MIGRATE_HEADING('Seeding Finance Portal demo data (PKR)'))
        convert = options['convert_existing']
        today = datetime.date.today()

        seed_users = [] if options['no_users'] else USERS
        for data in seed_users:
            if FinanceUser.objects.filter(email=data['email']).exists():
                self.stdout.write(f'  [users] exists:  {data["email"]}')
            else:
                FinanceUser.objects.create_user(**data)
                self.stdout.write(f'  [users] created: {data["email"]} ({data["role"]})')

        for raw in EXPENSES:
            d = to_pkr(raw)
            self.upsert('expenses', Expense, {'description': d.pop('description')}, d, ['amount'], convert)

        for raw in REIMBURSEMENTS:
            d = to_pkr(raw)
            self.upsert('reimbursements', Reimbursement, {'reason': d.pop('reason')}, d, ['amount'], convert)

        for raw in PROCUREMENT:
            d = to_pkr(raw)
            self.upsert('procurement', Procurement, {'item': d.pop('item')},
                        {'created_by': 'staff@finance.com', **d}, ['estimated_cost'], convert)

        for raw in VENDOR_INVOICES:
            d = to_pkr(raw)
            due = today + datetime.timedelta(days=d.pop('due_offset'))
            self.upsert('vendor invoices', VendorInvoice,
                        {'vendor_name': d.pop('vendor_name'), 'description': d.pop('description')},
                        {'due_date': due, 'created_by': 'staff@finance.com', **d}, ['amount'], convert)

        for raw in PAYROLL:
            d = to_pkr(raw)
            self.upsert('payroll', PayrollEntry,
                        {'employee_name': d.pop('employee_name'), 'pay_period': d.pop('pay_period')},
                        {'created_by': 'cfo@finance.com', **d}, ['gross_salary'], convert)

        for raw in PROJECTS:
            d = to_pkr(raw)
            start = today + datetime.timedelta(days=d.pop('start_offset'))
            self.upsert('projects', Project, {'name': d.pop('name')},
                        {'start_date': start, 'created_by': 'manager@finance.com', **d}, ['target_budget'], convert)

        for raw in CLIENT_INVOICES:
            d = to_pkr(raw)
            self.upsert('client invoices', ClientInvoice,
                        {'client_name': d.pop('client_name'), 'linked_project': d.pop('linked_project')},
                        {'payment_date': today, 'created_by': 'cfo@finance.com', **d}, ['amount'], convert)

        for raw in BUDGETS:
            d = to_pkr(raw)
            self.upsert('budgets', Budget,
                        {'budget_type': d.pop('budget_type'), 'name': d.pop('name')},
                        {'created_by': 'cfo@finance.com', **d}, ['amount'], convert)

        if not AuditLog.objects.filter(action='Demo Data Loaded').exists():
            for action, detail in [
                ('Demo Data Loaded', 'Loaded sample expenses, reimbursements and procurement records'),
                ('Created Budget', 'Created departmental, location and project budgets for FY2026'),
                ('Created Project', 'Registered ongoing projects GRC Platform, LMS Enterprise and EMS Core Suite'),
                ('Logged Client Revenue', 'Recorded client payments for active projects'),
                ('Added Payroll Entry', 'Added monthly payroll entries for current period'),
                ('Logged Vendor Invoice', 'Recorded vendor invoices awaiting payment'),
            ]:
                AuditLog.objects.create(service='seed', role='System', user_email='system', action=action, detail=detail)

        self.stdout.write(self.style.SUCCESS('\nSeed complete.'))
        if seed_users:
            self.stdout.write('Demo logins (development only):')
            for email, password, role in [
                ('admin@finance.com',   'Admin@1234',  'Admin'),
                ('cfo@finance.com',     'CFO@12345',   'CFO'),
                ('manager@finance.com', 'Manager@123', 'Manager'),
                ('staff@finance.com',   'Staff@1234',  'Staff'),
            ]:
                self.stdout.write(f'   {email:22} | {password:12} ({role})')

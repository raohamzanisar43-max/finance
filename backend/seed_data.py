"""
Finance Portal — Master Seed Data Script
Run this ONCE after first migrations to populate all services with demo data.

Usage:
  python backend/seed_data.py
"""
import os, sys, django

# ─── Seed Auth Service ─────────────────────────────────────────────────────
def seed_auth():
    sys.path.insert(0, os.path.join(os.path.dirname(__file__), 'auth_service'))
    os.environ['DJANGO_SETTINGS_MODULE'] = 'auth_service.settings'
    django.setup()

    from users.models import FinanceUser

    users = [
        {'email': 'admin@finance.com',   'first_name': 'System',  'last_name': 'Administrator', 'role': 'admin',   'department': 'Finance',      'password': 'Admin@1234'},
        {'email': 'cfo@finance.com',     'first_name': 'Marcus',  'last_name': 'Vance',         'role': 'cfo',     'department': 'Finance',      'password': 'CFO@12345'},
        {'email': 'manager@finance.com', 'first_name': 'Elena',   'last_name': 'Rostova',       'role': 'manager', 'department': 'HR',           'password': 'Manager@123'},
        {'email': 'staff@finance.com',   'first_name': 'James',   'last_name': 'Montgomery',    'role': 'staff',   'department': 'Operations',   'password': 'Staff@1234'},
        {'email': 'aisha@finance.com',   'first_name': 'Aisha',   'last_name': 'Patel',         'role': 'manager', 'department': 'Sales',        'password': 'Aisha@1234'},
        {'email': 'kenji@finance.com',   'first_name': 'Kenji',   'last_name': 'Takahashi',     'role': 'staff',   'department': 'Engineering',  'password': 'Kenji@1234'},
    ]

    for u in users:
        if not FinanceUser.objects.filter(email=u['email']).exists():
            FinanceUser.objects.create_user(**u)
            print(f'  [Auth] Created user: {u["email"]} ({u["role"]})')
        else:
            print(f'  [Auth] Already exists: {u["email"]}')


def seed_expenses():
    # Reset sys.path and django setup for this service
    sys.path = [p for p in sys.path if 'auth_service' not in p]
    sys.path.insert(0, os.path.join(os.path.dirname(__file__), 'expenses_service'))

    # Re-initialize django for new settings
    from importlib import import_module
    import django.conf
    django.conf.settings._wrapped = None
    os.environ['DJANGO_SETTINGS_MODULE'] = 'expenses_service.settings'
    django.setup()

    from expenses.models import Expense, Reimbursement

    expenses_data = [
        {'category': 'Software Licenses', 'description': 'GRC Risk Assessment & Regulatory Compliance Engine', 'amount': 28500, 'department': 'Finance', 'location': 'San Francisco (HQ)', 'project': 'GRC Platform', 'status': 'Approved', 'manager_approval': 'Approved', 'cfo_approval': 'Approved', 'created_by': 'staff@finance.com'},
        {'category': 'Subscriptions', 'description': 'LMS Enterprise Cloud Platform & SCORM Courseware Licenses', 'amount': 16200, 'department': 'HR', 'location': 'London', 'project': 'LMS Enterprise', 'status': 'Approved', 'manager_approval': 'Approved', 'cfo_approval': 'Approved', 'created_by': 'staff@finance.com'},
        {'category': 'Professional Services', 'description': 'EMS Core Suite Integration & ERP Consulting', 'amount': 42000, 'department': 'Operations', 'location': 'New York', 'project': 'EMS Core Suite', 'status': 'Approved', 'manager_approval': 'Approved', 'cfo_approval': 'Approved', 'created_by': 'staff@finance.com'},
        {'category': 'Software Licenses', 'description': 'GitHub Enterprise Annual Seat Licensing', 'amount': 14500, 'department': 'Engineering', 'location': 'San Francisco (HQ)', 'project': 'Cloud Infrastructure Upgrade', 'status': 'Approved', 'manager_approval': 'Approved', 'cfo_approval': 'Approved', 'created_by': 'staff@finance.com'},
        {'category': 'Hardware & Equipment', 'description': 'Apple M3 Max Workstations for LMS Content Creators', 'amount': 12800, 'department': 'HR', 'location': 'London', 'project': 'LMS Enterprise', 'status': 'Pending', 'manager_approval': 'Approved', 'cfo_approval': 'Pending', 'created_by': 'staff@finance.com'},
    ]

    for data in expenses_data:
        if not Expense.objects.filter(description=data['description']).exists():
            e = Expense(**data)
            e.save()
            print(f'  [Expenses] Created: {e.ref_id}')

    reimb_data = [
        {'employee_name': 'Sarah Jenkins', 'amount': 1250, 'reason': 'EMS Implementation Onsite Workshop Expenses', 'department': 'Operations', 'location': 'New York', 'status': 'Paid'},
        {'employee_name': 'Alex Rivera',   'amount': 850,  'reason': 'GRC Regulatory Auditor Conference Registration', 'department': 'Finance', 'location': 'San Francisco (HQ)', 'status': 'Approved'},
        {'employee_name': 'David Chen',    'amount': 620,  'reason': 'LMS Video Production Equipment', 'department': 'HR', 'location': 'London', 'status': 'Pending'},
    ]
    for data in reimb_data:
        if not Reimbursement.objects.filter(reason=data['reason']).exists():
            r = Reimbursement(**data)
            r.save()
            print(f'  [Reimbursements] Created: {r.ref_id}')


if __name__ == '__main__':
    print('\n=== Finance Portal — Seeding Auth Service ===')
    seed_auth()
    print('\n=== Finance Portal — Seeding Expenses Service ===')
    seed_expenses()
    print('\n✅ Seed complete! Demo users:')
    print('   admin@finance.com   | Admin@1234    (Admin)')
    print('   cfo@finance.com     | CFO@12345     (CFO)')
    print('   manager@finance.com | Manager@123   (Manager)')
    print('   staff@finance.com   | Staff@1234    (Staff)')

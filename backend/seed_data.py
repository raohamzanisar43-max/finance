"""
Finance Portal - Master Seed Data Script
Populates all 7 microservices with a coherent demo scenario:
four active initiatives (GRC Platform, LMS Enterprise, EMS Core Suite,
Cloud Infrastructure Upgrade) spanning Finance, HR, Operations and
Engineering, with matching expenses, purchase orders, vendor invoices,
payroll, budgets, client billing and audit trail entries.
"""
import os, sys, subprocess, datetime

def seed_auth():
    sys.path.insert(0, os.path.join(os.path.dirname(__file__), 'auth'))
    os.environ['DJANGO_SETTINGS_MODULE'] = 'config.settings'
    import django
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
    sys.path.insert(0, os.path.join(os.path.dirname(__file__), 'expenses'))
    os.environ['DJANGO_SETTINGS_MODULE'] = 'config.settings'
    import django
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


def seed_procurement():
    sys.path.insert(0, os.path.join(os.path.dirname(__file__), 'procurement'))
    os.environ['DJANGO_SETTINGS_MODULE'] = 'config.settings'
    import django
    django.setup()

    from procurement.models import Procurement, VendorInvoice

    orders_data = [
        {'item': 'GRC Risk Engine — Vendor Implementation Package', 'vendor': 'RegTech Solutions Inc.', 'estimated_cost': 32000, 'department': 'Finance', 'location': 'San Francisco (HQ)', 'project': 'GRC Platform', 'status': 'Delivered', 'cfo_approval': 'Approved', 'fulfillment_status': 'Delivered', 'created_by': 'staff@finance.com'},
        {'item': 'LMS SCORM Courseware Bundle (Annual)', 'vendor': 'EduCore Learning Systems', 'estimated_cost': 18500, 'department': 'HR', 'location': 'London', 'project': 'LMS Enterprise', 'status': 'Ordered', 'cfo_approval': 'Approved', 'fulfillment_status': 'Ordered', 'created_by': 'manager@finance.com'},
        {'item': 'EMS Core Suite — ERP Integration Consulting', 'vendor': 'Meridian Consulting Group', 'estimated_cost': 45000, 'department': 'Operations', 'location': 'New York', 'project': 'EMS Core Suite', 'status': 'Approved', 'cfo_approval': 'Approved', 'fulfillment_status': 'Pending', 'created_by': 'staff@finance.com'},
        {'item': 'Rack Servers & Networking Gear', 'vendor': 'Apex Data Systems', 'estimated_cost': 27500, 'department': 'Engineering', 'location': 'San Francisco (HQ)', 'project': 'Cloud Infrastructure Upgrade', 'status': 'Pending Approval', 'cfo_approval': 'Pending', 'fulfillment_status': 'Pending', 'created_by': 'kenji@finance.com'},
        {'item': 'Office Ergonomic Furniture Refresh', 'vendor': 'WorkSpace Interiors', 'estimated_cost': 9800, 'department': 'Operations', 'location': 'New York', 'project': '', 'status': 'Rejected', 'cfo_approval': 'Rejected', 'fulfillment_status': 'Pending', 'created_by': 'staff@finance.com'},
    ]
    orders_by_desc = {}
    for data in orders_data:
        if not Procurement.objects.filter(item=data['item']).exists():
            o = Procurement(**data)
            o.save()
            orders_by_desc[data['item']] = o.ref_id
            print(f'  [Procurement] Created: {o.ref_id}')
        else:
            orders_by_desc[data['item']] = Procurement.objects.get(item=data['item']).ref_id

    invoices_data = [
        {'vendor_name': 'RegTech Solutions Inc.', 'amount': 32000, 'due_date': datetime.date(2026, 8, 15), 'linked_procurement_ref': orders_by_desc.get('GRC Risk Engine — Vendor Implementation Package', ''), 'description': 'GRC Risk Engine implementation — final invoice', 'status': 'Paid', 'created_by': 'staff@finance.com'},
        {'vendor_name': 'EduCore Learning Systems', 'amount': 18500, 'due_date': datetime.date(2026, 10, 1), 'linked_procurement_ref': orders_by_desc.get('LMS SCORM Courseware Bundle (Annual)', ''), 'description': 'LMS courseware licensing — annual renewal', 'status': 'Unpaid', 'created_by': 'manager@finance.com'},
        {'vendor_name': 'Meridian Consulting Group', 'amount': 22500, 'due_date': datetime.date(2026, 7, 20), 'linked_procurement_ref': orders_by_desc.get('EMS Core Suite — ERP Integration Consulting', ''), 'description': 'EMS integration — 50% milestone payment', 'status': 'Overdue', 'created_by': 'staff@finance.com'},
    ]
    for data in invoices_data:
        if not VendorInvoice.objects.filter(vendor_name=data['vendor_name'], description=data['description']).exists():
            v = VendorInvoice(**data)
            v.save()
            print(f'  [Vendor Invoices] Created: {v.ref_id}')


def seed_payroll():
    sys.path.insert(0, os.path.join(os.path.dirname(__file__), 'payroll'))
    os.environ['DJANGO_SETTINGS_MODULE'] = 'config.settings'
    import django
    django.setup()

    from payroll.models import PayrollEntry

    entries = [
        {'employee_name': 'James Montgomery',  'designation': 'Operations Analyst',     'department': 'Operations',  'location': 'New York',            'gross_salary': 6500,  'pay_period': '2026-08'},
        {'employee_name': 'Elena Rostova',      'designation': 'HR Manager',             'department': 'HR',          'location': 'London',              'gross_salary': 8200,  'pay_period': '2026-08'},
        {'employee_name': 'Aisha Patel',        'designation': 'Sales Manager',          'department': 'Sales',       'location': 'San Francisco (HQ)',  'gross_salary': 9100,  'pay_period': '2026-08'},
        {'employee_name': 'Kenji Takahashi',    'designation': 'Software Engineer',      'department': 'Engineering','location': 'San Francisco (HQ)',  'gross_salary': 10500, 'pay_period': '2026-08'},
        {'employee_name': 'Marcus Vance',       'designation': 'Chief Financial Officer','department': 'Finance',    'location': 'San Francisco (HQ)',  'gross_salary': 15800, 'pay_period': '2026-08'},
        {'employee_name': 'Sarah Jenkins',      'designation': 'Implementation Lead',    'department': 'Operations', 'location': 'New York',            'gross_salary': 7400,  'pay_period': '2026-08'},
    ]
    for data in entries:
        if not PayrollEntry.objects.filter(employee_name=data['employee_name'], pay_period=data['pay_period']).exists():
            p = PayrollEntry(**data)
            p.save()
            print(f'  [Payroll] Created: {p.ref_id} — {p.employee_name}')


def seed_projects():
    sys.path.insert(0, os.path.join(os.path.dirname(__file__), 'projects'))
    os.environ['DJANGO_SETTINGS_MODULE'] = 'config.settings'
    import django
    django.setup()

    from projects.models import Project, ClientInvoice

    projects_data = [
        {'name': 'GRC Platform',                  'department': 'Finance',     'location': 'San Francisco (HQ)', 'target_budget': 120000, 'start_date': datetime.date(2026, 2, 1), 'end_date': datetime.date(2026, 11, 30), 'status': 'Ongoing',   'description': 'Risk assessment and regulatory compliance engine rollout.', 'created_by': 'cfo@finance.com'},
        {'name': 'LMS Enterprise',                 'department': 'HR',          'location': 'London',             'target_budget': 85000,  'start_date': datetime.date(2026, 3, 15), 'end_date': datetime.date(2026, 12, 31), 'status': 'Ongoing',   'description': 'Enterprise learning management system with SCORM courseware.', 'created_by': 'manager@finance.com'},
        {'name': 'EMS Core Suite',                 'department': 'Operations',  'location': 'New York',           'target_budget': 150000, 'start_date': datetime.date(2026, 1, 10), 'end_date': datetime.date(2026, 9, 30),  'status': 'Ongoing',   'description': 'ERP integration and expense management core suite.', 'created_by': 'staff@finance.com'},
        {'name': 'Cloud Infrastructure Upgrade',   'department': 'Engineering', 'location': 'San Francisco (HQ)', 'target_budget': 60000,  'start_date': datetime.date(2026, 6, 1),  'end_date': None,                        'status': 'Planning',  'description': 'Migration to updated server and networking infrastructure.', 'created_by': 'kenji@finance.com'},
        {'name': 'Q3 Regional Marketing Campaign', 'department': 'Marketing',   'location': 'London',             'target_budget': 40000,  'start_date': datetime.date(2026, 7, 1),  'end_date': datetime.date(2026, 9, 30),  'status': 'Completed', 'description': 'Cross-channel marketing push for EMEA region.', 'created_by': 'manager@finance.com'},
    ]
    for data in projects_data:
        if not Project.objects.filter(name=data['name']).exists():
            p = Project(**data)
            p.save()
            print(f'  [Projects] Created: {p.ref_id} — {p.name}')

    invoices_data = [
        {'client_name': 'Nova Financial Group',  'amount': 55000, 'payment_date': datetime.date(2026, 5, 15), 'linked_project': 'GRC Platform',        'notes': 'Milestone 1 — risk engine core delivery.', 'created_by': 'cfo@finance.com'},
        {'client_name': 'Beacon Health Partners', 'amount': 30000, 'payment_date': datetime.date(2026, 6, 20), 'linked_project': 'LMS Enterprise',      'notes': 'Phase 1 — content platform launch.', 'created_by': 'manager@finance.com'},
        {'client_name': 'Atlas Manufacturing Co.', 'amount': 72000,'payment_date': datetime.date(2026, 8, 1),  'linked_project': 'EMS Core Suite',      'notes': 'ERP integration go-live payment.', 'created_by': 'staff@finance.com'},
    ]
    for data in invoices_data:
        if not ClientInvoice.objects.filter(client_name=data['client_name'], linked_project=data['linked_project']).exists():
            c = ClientInvoice(**data)
            c.save()
            print(f'  [Client Invoices] Created: {c.ref_id} — {c.client_name}')


def seed_budgeting():
    sys.path.insert(0, os.path.join(os.path.dirname(__file__), 'budgeting'))
    os.environ['DJANGO_SETTINGS_MODULE'] = 'config.settings'
    import django
    django.setup()

    from budgeting.models import Budget

    budgets_data = [
        {'budget_type': 'department', 'name': 'Finance',     'amount': 200000, 'fiscal_year': '2026', 'created_by': 'cfo@finance.com'},
        {'budget_type': 'department', 'name': 'HR',          'amount': 130000, 'fiscal_year': '2026', 'created_by': 'cfo@finance.com'},
        {'budget_type': 'department', 'name': 'Operations',  'amount': 220000, 'fiscal_year': '2026', 'created_by': 'cfo@finance.com'},
        {'budget_type': 'department', 'name': 'Engineering', 'amount': 180000, 'fiscal_year': '2026', 'created_by': 'cfo@finance.com'},
        {'budget_type': 'department', 'name': 'Marketing',   'amount': 90000,  'fiscal_year': '2026', 'created_by': 'cfo@finance.com'},
        {'budget_type': 'location',   'name': 'San Francisco (HQ)', 'amount': 350000, 'fiscal_year': '2026', 'created_by': 'admin@finance.com'},
        {'budget_type': 'location',   'name': 'London',              'amount': 160000, 'fiscal_year': '2026', 'created_by': 'admin@finance.com'},
        {'budget_type': 'location',   'name': 'New York',            'amount': 210000, 'fiscal_year': '2026', 'created_by': 'admin@finance.com'},
        {'budget_type': 'project',    'name': 'GRC Platform',                'amount': 120000, 'fiscal_year': '2026', 'created_by': 'cfo@finance.com'},
        {'budget_type': 'project',    'name': 'LMS Enterprise',               'amount': 85000,  'fiscal_year': '2026', 'created_by': 'cfo@finance.com'},
        {'budget_type': 'project',    'name': 'EMS Core Suite',               'amount': 150000, 'fiscal_year': '2026', 'created_by': 'cfo@finance.com'},
        {'budget_type': 'project',    'name': 'Cloud Infrastructure Upgrade', 'amount': 60000,  'fiscal_year': '2026', 'created_by': 'cfo@finance.com'},
    ]
    for data in budgets_data:
        if not Budget.objects.filter(budget_type=data['budget_type'], name=data['name'], fiscal_year=data['fiscal_year']).exists():
            b = Budget(**data)
            b.save()
            print(f'  [Budgeting] Created: {b.ref_id} — {b.budget_type}/{b.name}')


def seed_audit():
    sys.path.insert(0, os.path.join(os.path.dirname(__file__), 'audit'))
    os.environ['DJANGO_SETTINGS_MODULE'] = 'config.settings'
    import django
    django.setup()

    from audit.models import AuditLog

    logs_data = [
        {'service': 'auth-service',        'role': 'admin',   'user_email': 'admin@finance.com',   'action': 'USER_CREATED',        'detail': 'Created new staff account for kenji@finance.com.', 'ip_address': '10.0.4.12'},
        {'service': 'expenses-service',     'role': 'cfo',     'user_email': 'cfo@finance.com',     'action': 'EXPENSE_APPROVED',    'detail': 'Approved EXP-1001 — GRC Risk Engine ($28,500).', 'ip_address': '10.0.4.21'},
        {'service': 'procurement-service',  'role': 'cfo',     'user_email': 'cfo@finance.com',     'action': 'ORDER_APPROVED',      'detail': 'Approved purchase order for EMS Core Suite ERP consulting ($45,000).', 'ip_address': '10.0.4.21'},
        {'service': 'payroll-service',      'role': 'admin',   'user_email': 'admin@finance.com',   'action': 'PAYROLL_RUN',         'detail': 'Processed August 2026 payroll run for 6 employees.', 'ip_address': '10.0.4.12'},
        {'service': 'budgeting-service',    'role': 'cfo',     'user_email': 'cfo@finance.com',     'action': 'BUDGET_UPDATED',      'detail': 'Set Engineering department budget to $180,000 for FY2026.', 'ip_address': '10.0.4.21'},
        {'service': 'projects-service',     'role': 'manager', 'user_email': 'manager@finance.com', 'action': 'PROJECT_STATUS_CHANGE','detail': 'Marked Q3 Regional Marketing Campaign as Completed.', 'ip_address': '10.0.4.33'},
        {'service': 'auth-service',         'role': 'staff',   'user_email': 'staff@finance.com',   'action': 'LOGIN_SUCCESS',       'detail': 'Successful login from Operations Staff account.', 'ip_address': '10.0.4.44'},
    ]
    for data in logs_data:
        if not AuditLog.objects.filter(action=data['action'], detail=data['detail']).exists():
            a = AuditLog(**data)
            a.save()
            print(f'  [Audit] Created: {a.ref_id} — {a.action}')


if __name__ == '__main__':
    steps = {
        '--auth':        ('Auth', seed_auth),
        '--expenses':    ('Expenses', seed_expenses),
        '--procurement': ('Procurement', seed_procurement),
        '--payroll':     ('Payroll', seed_payroll),
        '--projects':    ('Projects', seed_projects),
        '--budgeting':   ('Budgeting', seed_budgeting),
        '--audit':       ('Audit', seed_audit),
    }

    if len(sys.argv) > 1 and sys.argv[1] in steps:
        label, fn = steps[sys.argv[1]]
        print(f'\n=== Finance Portal - Seeding {label} Service ===')
        fn()
    else:
        for flag in steps:
            subprocess.run([sys.executable, __file__, flag], check=True)
        print('\n[OK] Seed complete! Demo users:')
        print('   admin@finance.com   | Admin@1234    (Admin)')
        print('   cfo@finance.com     | CFO@12345     (CFO)')
        print('   manager@finance.com | Manager@123   (Manager)')
        print('   staff@finance.com   | Staff@1234    (Staff)')
        print('   aisha@finance.com   | Aisha@1234    (Manager, Sales)')
        print('   kenji@finance.com   | Kenji@1234    (Staff, Engineering)')

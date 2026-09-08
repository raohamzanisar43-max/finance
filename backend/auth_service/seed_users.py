import django, os, sys
sys.path.insert(0, '.')
os.environ['DJANGO_SETTINGS_MODULE'] = 'auth_service.settings'
django.setup()

from users.models import FinanceUser

users = [
    {'email': 'admin@finance.com',   'first_name': 'System',  'last_name': 'Administrator', 'role': 'admin',   'department': 'Finance',    'password': 'Admin@1234'},
    {'email': 'cfo@finance.com',     'first_name': 'Marcus',  'last_name': 'Vance',         'role': 'cfo',     'department': 'Finance',    'password': 'CFO@12345'},
    {'email': 'manager@finance.com', 'first_name': 'Elena',   'last_name': 'Rostova',       'role': 'manager', 'department': 'HR',         'password': 'Manager@123'},
    {'email': 'staff@finance.com',   'first_name': 'James',   'last_name': 'Montgomery',    'role': 'staff',   'department': 'Operations', 'password': 'Staff@1234'},
]

for u in users:
    email = u['email']
    role  = u['role']
    if not FinanceUser.objects.filter(email=email).exists():
        FinanceUser.objects.create_user(**u)
        print('Created: ' + email + ' (' + role + ')')
    else:
        print('Already exists: ' + email)

print('--- SEED COMPLETE ---')
print('Total users: ' + str(FinanceUser.objects.count()))

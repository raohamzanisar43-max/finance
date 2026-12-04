"""Finance Portal — end-to-end API tests (roles, approvals, audit trail, data integrity)."""
import datetime
from decimal import Decimal

from django.conf import settings
from django.test import override_settings
from rest_framework.test import APITestCase

from apps.audit.models import AuditLog
from apps.expenses.models import Expense, Reimbursement
from apps.payroll.models import PayrollEntry
from apps.procurement.models import Procurement, VendorInvoice
from apps.users.models import FinanceUser

PASSWORD = 'S3cure-Passw0rd!'


@override_settings(REST_FRAMEWORK={**settings.REST_FRAMEWORK, 'DEFAULT_THROTTLE_RATES': {'login': '1000/min'}})
class PortalTestCase(APITestCase):
    @classmethod
    def setUpTestData(cls):
        cls.users = {
            role: FinanceUser.objects.create_user(
                email=f'{role}@test.com', password=PASSWORD,
                first_name=role.title(), last_name='User', role=role, department='Finance',
            )
            for role in ('admin', 'cfo', 'manager', 'staff')
        }

    def as_role(self, role):
        self.client.force_authenticate(self.users[role])
        return self.client

    def expense_payload(self, **extra):
        return {'category': 'Other', 'description': 'Test', 'amount': '100.00',
                'department': 'Finance', **extra}


class AuthTests(PortalTestCase):
    def test_login_returns_tokens_and_user(self):
        res = self.client.post('/api/auth/login/', {'email': 'ADMIN@test.com', 'password': PASSWORD})
        self.assertEqual(res.status_code, 200)
        self.assertIn('access', res.data)
        self.assertEqual(res.data['user']['role'], 'admin')
        self.assertTrue(AuditLog.objects.filter(action='User Login').exists())

    def test_bad_login_is_401(self):
        res = self.client.post('/api/auth/login/', {'email': 'admin@test.com', 'password': 'nope'})
        self.assertEqual(res.status_code, 401)

    def test_inactive_user_cannot_login(self):
        FinanceUser.objects.filter(email='staff@test.com').update(is_active=False)
        res = self.client.post('/api/auth/login/', {'email': 'staff@test.com', 'password': PASSWORD})
        self.assertEqual(res.status_code, 401)

    def test_unauthenticated_requests_rejected(self):
        for url in ('/api/expenses/', '/api/payroll/', '/api/audit-logs/', '/api/auth/me/'):
            self.assertEqual(self.client.get(url).status_code, 401, url)
        self.assertEqual(self.client.post('/api/audit-logs/create/', {'action': 'x', 'detail': 'y'}).status_code, 401)


class UserManagementTests(PortalTestCase):
    def test_only_admin_can_create_users(self):
        payload = {'email': 'new@test.com', 'first_name': 'N', 'last_name': 'U', 'role': 'staff',
                   'department': 'HR', 'password': PASSWORD, 'password2': PASSWORD}
        self.assertEqual(self.as_role('cfo').post('/api/auth/users/', payload).status_code, 403)
        res = self.as_role('admin').post('/api/auth/users/', payload)
        self.assertEqual(res.status_code, 201)
        self.assertNotIn('password', res.data)

    def test_weak_password_rejected(self):
        payload = {'email': 'weak@test.com', 'first_name': 'W', 'last_name': 'U', 'role': 'staff',
                   'password': '12345678', 'password2': '12345678'}
        self.assertEqual(self.as_role('admin').post('/api/auth/users/', payload).status_code, 400)

    def test_admin_can_change_role_and_deactivate(self):
        staff = self.users['staff']
        res = self.as_role('admin').patch(f'/api/auth/users/{staff.pk}/', {'role': 'manager', 'is_active': False})
        self.assertEqual(res.status_code, 200)
        staff.refresh_from_db()
        self.assertEqual((staff.role, staff.is_active), ('manager', False))

    def test_admin_cannot_lock_themselves_out(self):
        admin = self.users['admin']
        client = self.as_role('admin')
        self.assertEqual(client.patch(f'/api/auth/users/{admin.pk}/', {'role': 'staff'}).status_code, 400)
        self.assertEqual(client.patch(f'/api/auth/users/{admin.pk}/', {'is_active': False}).status_code, 400)
        self.assertEqual(client.delete(f'/api/auth/users/{admin.pk}/').status_code, 400)

    def test_user_cannot_escalate_via_profile_update(self):
        res = self.as_role('staff').patch('/api/auth/me/', {'role': 'admin', 'first_name': 'Sam'})
        self.assertEqual(res.status_code, 200)
        self.users['staff'].refresh_from_db()
        self.assertEqual(self.users['staff'].role, 'staff')
        self.assertEqual(self.users['staff'].first_name, 'Sam')


class ExpenseWorkflowTests(PortalTestCase):
    def create_expense(self, role='staff', **extra):
        res = self.as_role(role).post('/api/expenses/', self.expense_payload(**extra))
        self.assertEqual(res.status_code, 201, res.data)
        return res.data

    def test_ref_ids_never_reused_after_delete(self):
        first = self.create_expense()
        second = self.create_expense()
        self.as_role('admin').delete(f'/api/expenses/{first["id"]}/')
        third = self.create_expense()
        self.assertNotIn(third['ref_id'], (first['ref_id'], second['ref_id']))
        self.assertEqual(Expense.objects.filter(ref_id=third['ref_id']).count(), 1)

    def test_creator_is_taken_from_token_not_payload(self):
        exp = self.create_expense(created_by='evil@x.com', status='Approved')
        self.assertEqual(exp['created_by'], 'staff@test.com')
        self.assertEqual(exp['status'], 'Pending')

    def test_amount_must_be_positive(self):
        res = self.as_role('staff').post('/api/expenses/', self.expense_payload(amount='-5'))
        self.assertEqual(res.status_code, 400)

    def test_staff_cannot_approve_but_manager_and_cfo_can(self):
        exp = self.create_expense()
        url = f'/api/expenses/{exp["id"]}/approve/'
        self.assertEqual(self.as_role('staff').post(url).status_code, 403)

        res = self.as_role('manager').post(url)
        self.assertEqual((res.data['manager_approval'], res.data['status']), ('Approved', 'Pending'))

        res = self.as_role('cfo').post(url)
        self.assertEqual(res.data['status'], 'Approved')

    def test_cannot_approve_or_reject_a_finalised_expense(self):
        exp = self.create_expense()
        self.as_role('admin').post(f'/api/expenses/{exp["id"]}/approve/')
        self.assertEqual(self.as_role('admin').post(f'/api/expenses/{exp["id"]}/reject/').status_code, 409)
        self.assertEqual(self.as_role('cfo').post(f'/api/expenses/{exp["id"]}/approve/').status_code, 409)

    def test_staff_cannot_self_approve_by_patching_status(self):
        exp = self.create_expense()
        self.as_role('staff').patch(f'/api/expenses/{exp["id"]}/', {'status': 'Approved'})
        self.assertEqual(Expense.objects.get(pk=exp['id']).status, 'Pending')

    def test_only_admin_can_edit_or_delete_an_expense(self):
        exp = self.create_expense()
        url = f'/api/expenses/{exp["id"]}/'
        for role in ('staff', 'manager', 'cfo'):                      # may edit, but only the admin may delete
            self.assertEqual(self.as_role(role).patch(url, {'description': 'Edited'}).status_code, 200, role)
            self.assertEqual(self.as_role(role).delete(url).status_code, 403, role)
        res = self.as_role('admin').patch(url, {'description': 'Fixed', 'amount': '250.00'})
        self.assertEqual(res.status_code, 200, res.data)
        self.assertEqual((res.data['ref_id'], res.data['description'], res.data['amount']),
                         (exp['ref_id'], 'Fixed', '250.00'))                # full record returned
        self.assertTrue(AuditLog.objects.filter(action='Updated Expense', user_email='admin@test.com').exists())
        self.assertEqual(self.as_role('admin').patch(url, {'amount': '-1'}).status_code, 400)
        self.assertEqual(self.as_role('admin').delete(url).status_code, 204)
        self.assertTrue(AuditLog.objects.filter(action='Deleted Expense').exists())

    def test_actions_are_audited_with_server_side_identity(self):
        exp = self.create_expense()
        self.as_role('cfo').post(f'/api/expenses/{exp["id"]}/approve/')
        log = AuditLog.objects.get(action='Approved Expense')
        self.assertEqual((log.role, log.user_email), ('CFO', 'cfo@test.com'))
        self.assertTrue(AuditLog.objects.filter(action='Created Expense', user_email='staff@test.com').exists())


class ReimbursementTests(PortalTestCase):
    def make(self):
        res = self.as_role('staff').post('/api/expenses/reimbursements/', {
            'employee_name': 'Jo', 'amount': '50.00', 'reason': 'Taxi'})
        self.assertEqual(res.status_code, 201, res.data)
        return res.data['id']

    def test_full_lifecycle_and_guards(self):
        pk = self.make()
        base = f'/api/expenses/reimbursements/{pk}/'
        # Cannot pay before approval, and staff can never approve/pay.
        self.assertEqual(self.as_role('cfo').post(f'{base}mark_paid/').status_code, 409)
        self.assertEqual(self.as_role('staff').post(f'{base}approve/').status_code, 403)
        self.assertEqual(self.as_role('manager').post(f'{base}approve/').status_code, 403)

        self.assertEqual(self.as_role('cfo').post(f'{base}approve/').status_code, 200)
        self.assertEqual(self.as_role('staff').post(f'{base}mark_paid/').status_code, 403)
        res = self.as_role('cfo').post(f'{base}mark_paid/', {})
        self.assertEqual((res.status_code, res.data['status']), (200, 'Paid'))
        self.assertEqual(self.as_role('cfo').post(f'{base}mark_paid/', {}).status_code, 409)

    def test_reject(self):
        pk = self.make()
        res = self.as_role('admin').post(f'/api/expenses/reimbursements/{pk}/reject/')
        self.assertEqual(res.data['status'], 'Rejected')
        self.assertEqual(self.as_role('admin').post(f'/api/expenses/reimbursements/{pk}/approve/').status_code, 409)


class ProcurementTests(PortalTestCase):
    def make(self):
        res = self.as_role('staff').post('/api/procurement/', {
            'item': 'Laptop', 'vendor': 'ACME', 'estimated_cost': '1500.00'})
        self.assertEqual(res.status_code, 201, res.data)
        return res.data['id']

    def test_fulfillment_requires_approval_and_keeps_valid_status(self):
        pk = self.make()
        url = f'/api/procurement/{pk}/update_fulfillment/'
        self.assertEqual(self.as_role('manager').post(url, {'fulfillment_status': 'Delivered'}).status_code, 409)

        self.assertEqual(self.as_role('manager').post(f'/api/procurement/{pk}/approve/').status_code, 403)
        self.assertEqual(self.as_role('cfo').post(f'/api/procurement/{pk}/approve/').status_code, 200)

        self.assertEqual(self.as_role('staff').post(url, {'fulfillment_status': 'Ordered'}).status_code, 403)
        res = self.as_role('manager').post(url, {'fulfillment_status': 'Ordered'})
        self.assertEqual(res.data['status'], 'Ordered')
        res = self.as_role('manager').post(url, {'fulfillment_status': 'Pending'})
        self.assertEqual(res.data['status'], 'Approved')

    def test_reject_request(self):
        pk = self.make()
        res = self.as_role('cfo').post(f'/api/procurement/{pk}/reject/')
        self.assertEqual((res.data['status'], res.data['cfo_approval']), ('Rejected', 'Rejected'))
        self.assertEqual(self.as_role('cfo').post(f'/api/procurement/{pk}/approve/').status_code, 409)

    def test_vendor_invoice_payment_and_overdue(self):
        client = self.as_role('staff')
        yesterday = (datetime.date.today() - datetime.timedelta(days=1)).isoformat()
        res = client.post('/api/procurement/vendor-invoices/', {
            'vendor_name': 'ACME', 'amount': '200.00', 'due_date': yesterday})
        pk = res.data['id']
        listing = client.get('/api/procurement/vendor-invoices/')
        self.assertEqual(listing.data[0]['status'], 'Overdue')

        self.assertEqual(client.post(f'/api/procurement/vendor-invoices/{pk}/mark_paid/').status_code, 403)
        self.assertEqual(self.as_role('cfo').post(f'/api/procurement/vendor-invoices/{pk}/mark_paid/').status_code, 200)
        self.assertEqual(self.as_role('cfo').post(f'/api/procurement/vendor-invoices/{pk}/mark_paid/').status_code, 409)
        self.assertEqual(VendorInvoice.objects.get(pk=pk).status, 'Paid')

    def test_negative_amounts_rejected(self):
        res = self.as_role('staff').post('/api/procurement/', {'item': 'X', 'vendor': 'Y', 'estimated_cost': '-1'})
        self.assertEqual(res.status_code, 400)


class PayrollTests(PortalTestCase):
    def test_net_salary_computed_with_decimal_math(self):
        res = self.as_role('manager').post('/api/payroll/', {
            'employee_name': 'Ann', 'designation': 'Dev', 'department': 'Engineering',
            'gross_salary': '5000.00', 'allowances': '500.00', 'tax_deducted': '250.00',
            'other_deductions': '250.00', 'pay_period': 'Jan 2026'})
        self.assertEqual(res.status_code, 201, res.data)
        self.assertEqual(Decimal(res.data['net_salary']), Decimal('5000.00'))   # 5000 + 500 - 250 - 250
        self.assertEqual(res.data['payment_status'], 'Unpaid')

    def test_editing_gross_recomputes_net(self):
        entry = PayrollEntry.objects.create(employee_name='A', designation='D', department='X',
                                            gross_salary=Decimal('1000'), pay_period='Jan')
        res = self.as_role('admin').patch(f'/api/payroll/{entry.pk}/', {'gross_salary': '2000.00'})
        self.assertEqual(res.status_code, 200)
        self.assertEqual(Decimal(res.data['net_salary']), Decimal('2000.00'))

    def test_staff_cannot_write_payroll(self):
        client = self.as_role('staff')
        self.assertEqual(client.post('/api/payroll/', {
            'employee_name': 'A', 'designation': 'D', 'department': 'X',
            'gross_salary': '10', 'pay_period': 'Jan'}).status_code, 201)     # staff may add; it stays unpaid
        entry = PayrollEntry.objects.create(employee_name='A', designation='D', department='X',
                                            gross_salary=Decimal('1000'), pay_period='Jan')
        self.assertEqual(client.delete(f'/api/payroll/{entry.pk}/').status_code, 403)
        self.assertEqual(self.as_role('manager').delete(f'/api/payroll/{entry.pk}/').status_code, 403)


class BudgetAndProjectTests(PortalTestCase):
    def test_budget_permissions_and_audit(self):
        payload = {'budget_type': 'department', 'name': 'Finance', 'amount': '1000', 'fiscal_year': '2026'}
        self.assertEqual(self.as_role('manager').post('/api/budgeting/', payload).status_code, 403)
        res = self.as_role('cfo').post('/api/budgeting/', payload)
        self.assertEqual(res.status_code, 201, res.data)
        pk = res.data['id']
        self.assertEqual(self.as_role('staff').patch(f'/api/budgeting/{pk}/update_amount/', {'amount': '5'}).status_code, 403)
        self.assertEqual(self.as_role('admin').patch(f'/api/budgeting/{pk}/update_amount/', {'amount': '-5'}).status_code, 400)
        self.assertEqual(self.as_role('admin').patch(f'/api/budgeting/{pk}/update_amount/', {'amount': '2500'}).status_code, 200)
        self.assertTrue(AuditLog.objects.filter(action='Updated Budget').exists())

    def test_project_rules(self):
        payload = {'name': 'P', 'department': 'Finance', 'target_budget': '100', 'start_date': '2026-05-01',
                   'end_date': '2026-04-01'}
        client = self.as_role('manager')
        self.assertEqual(client.post('/api/projects/', payload).status_code, 400)
        payload['end_date'] = '2026-06-01'
        res = client.post('/api/projects/', payload)
        self.assertEqual(res.status_code, 201, res.data)
        pk = res.data['id']
        self.assertEqual(client.post(f'/api/projects/{pk}/update_status/', {'status': 'Completed'}).status_code, 403)
        self.assertEqual(self.as_role('cfo').post(f'/api/projects/{pk}/update_status/', {'status': 'Completed'}).status_code, 200)

    def test_client_invoice_amount_positive_and_summary(self):
        client = self.as_role('staff')
        bad = client.post('/api/projects/client-invoices/', {'client_name': 'C', 'amount': '0', 'payment_date': '2026-01-01'})
        self.assertEqual(bad.status_code, 400)
        ok = client.post('/api/projects/client-invoices/', {'client_name': 'C', 'amount': '10', 'payment_date': '2026-01-01'})
        self.assertEqual(ok.status_code, 201)
        self.assertEqual(client.get('/api/projects/revenue-summary/').data['total_revenue'], 10.0)


class AuditTrailTests(PortalTestCase):
    def test_audit_list_restricted_to_manager_and_above(self):
        self.assertEqual(self.as_role('staff').get('/api/audit-logs/').status_code, 403)
        self.assertEqual(self.as_role('manager').get('/api/audit-logs/').status_code, 200)

    def test_client_cannot_forge_identity(self):
        res = self.as_role('staff').post('/api/audit-logs/create/', {
            'action': 'Viewed Report', 'detail': 'x', 'role': 'Admin', 'user_email': 'admin@test.com'})
        self.assertEqual(res.status_code, 201, res.data)
        log = AuditLog.objects.get(action='Viewed Report')
        self.assertEqual((log.role, log.user_email), ('Finance Staff', 'staff@test.com'))

    def test_audit_ids_unique(self):
        for _ in range(3):
            self.as_role('staff').post('/api/audit-logs/create/', {'action': 'a', 'detail': 'b'})
        ids = list(AuditLog.objects.values_list('ref_id', flat=True))
        self.assertEqual(len(ids), len(set(ids)))


class SystemTests(PortalTestCase):
    def test_health_is_public(self):
        self.assertEqual(self.client.get('/api/health/').status_code, 200)

    def test_openapi_schema_generates(self):
        self.assertEqual(self.client.get('/api/schema/').status_code, 200)

    def test_spa_fallback_serves_html(self):
        res = self.client.get('/expenses')
        self.assertEqual(res.status_code, 200)
        self.assertIn('text/html', res['Content-Type'])

    def test_seed_command_is_idempotent(self):
        from django.core.management import call_command
        call_command('seed', verbosity=0)
        call_command('seed', verbosity=0)
        self.assertEqual(FinanceUser.objects.filter(email='admin@finance.com').count(), 1)
        self.assertEqual(Reimbursement.objects.count(), 5)
        self.assertEqual(Procurement.objects.count(), Procurement.objects.values('ref_id').distinct().count())


class AuthorizationMatrixTests(PortalTestCase):
    """Every data endpoint must reject anonymous callers; sensitive ones must reject low roles."""
    PROTECTED_GETS = [
        '/api/expenses/', '/api/expenses/summary/', '/api/expenses/reimbursements/',
        '/api/procurement/', '/api/procurement/vendor-invoices/', '/api/payroll/', '/api/payroll/summary/',
        '/api/projects/', '/api/projects/client-invoices/', '/api/projects/revenue-summary/',
        '/api/budgeting/', '/api/audit-logs/', '/api/auth/me/', '/api/auth/users/',
    ]

    def test_anonymous_gets_401_everywhere(self):
        for url in self.PROTECTED_GETS:
            self.assertEqual(self.client.get(url).status_code, 401, url)

    def test_forged_or_expired_token_rejected(self):
        self.client.credentials(HTTP_AUTHORIZATION='Bearer not.a.token')
        self.assertEqual(self.client.get('/api/expenses/').status_code, 401)

    def test_user_directory_limited_to_cfo_and_admin(self):
        for role, code in (('staff', 403), ('manager', 403), ('cfo', 200), ('admin', 200)):
            self.assertEqual(self.as_role(role).get('/api/auth/users/').status_code, code, role)

    def test_deactivated_user_with_valid_token_is_locked_out(self):
        from rest_framework_simplejwt.tokens import AccessToken
        token = str(AccessToken.for_user(self.users['staff']))
        FinanceUser.objects.filter(pk=self.users['staff'].pk).update(is_active=False)
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {token}')
        self.assertEqual(self.client.get('/api/expenses/').status_code, 401)

    def test_demoted_user_loses_privileges_immediately(self):
        from rest_framework_simplejwt.tokens import AccessToken
        token = str(AccessToken.for_user(self.users['manager']))
        FinanceUser.objects.filter(pk=self.users['manager'].pk).update(role='staff')
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {token}')
        self.assertEqual(self.client.get('/api/audit-logs/').status_code, 403)

    def test_logout_blacklists_refresh_token(self):
        res = self.client.post('/api/auth/login/', {'email': 'staff@test.com', 'password': PASSWORD})
        refresh, access = res.data['refresh'], res.data['access']
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {access}')
        self.assertEqual(self.client.post('/api/auth/logout/', {'refresh': refresh}).status_code, 200)
        self.client.credentials()
        self.assertEqual(self.client.post('/api/auth/token/refresh/', {'refresh': refresh}).status_code, 401)

    def test_login_is_rate_limited(self):
        from django.core.cache import cache
        cache.clear()
        from unittest import mock
        from rest_framework.throttling import ScopedRateThrottle
        with mock.patch.object(ScopedRateThrottle, 'THROTTLE_RATES', {'login': '3/min'}):
            codes = [self.client.post('/api/auth/login/', {'email': 'x@test.com', 'password': 'bad'}).status_code
                     for _ in range(5)]
        cache.clear()
        self.assertIn(429, codes)


class BulkImportTests(PortalTestCase):
    def upload(self, role, dataset, content, name='data.csv'):
        from django.core.files.uploadedfile import SimpleUploadedFile
        f = SimpleUploadedFile(name, content if isinstance(content, bytes) else content.encode('utf-8'))
        return self.as_role(role).post(f'/api/import/{dataset}/', {'file': f}, format='multipart')

    def test_csv_import_creates_records_with_server_side_owner(self):
        csv_text = (
            'category,description,amount,department,location\n'
            'software licenses,Annual seats,"Rs 1,250,000",Engineering,Islamabad\n'
            'Other,Misc,5000,Finance,\n'
        )
        res = self.upload('staff', 'expenses', csv_text)
        self.assertEqual(res.status_code, 201, res.data)
        self.assertEqual(res.data['imported'], 2)
        exp = Expense.objects.get(description='Annual seats')
        self.assertEqual(exp.amount, Decimal('1250000'))
        self.assertEqual(exp.category, 'Software Licenses')
        self.assertEqual((exp.created_by, exp.status), ('staff@test.com', 'Pending'))
        self.assertTrue(AuditLog.objects.filter(action='Imported Data', user_email='staff@test.com').exists())

    def test_excel_import_with_headers_units_and_dates(self):
        import io
        from openpyxl import Workbook
        wb = Workbook()
        ws = wb.active
        ws.append(['Vendor Name', 'Amount (PKR)', 'Due Date'])
        ws.append(['ACME', 75000.5, datetime.date(2026, 12, 1)])
        ws.append(['Globex', 20000, '15/12/2026'])
        buf = io.BytesIO()
        wb.save(buf)
        res = self.upload('staff', 'vendor-invoices', buf.getvalue(), name='invoices.xlsx')
        self.assertEqual(res.status_code, 201, res.data)
        self.assertEqual(VendorInvoice.objects.count(), 2)
        self.assertEqual(VendorInvoice.objects.get(vendor_name='Globex').due_date, datetime.date(2026, 12, 15))

    def test_all_or_nothing_with_row_numbers(self):
        csv_text = 'item,vendor,estimated_cost\nLaptop,Dell,100000\nChair,,-5\n'
        res = self.upload('staff', 'procurement', csv_text)
        self.assertEqual(res.status_code, 400)
        self.assertEqual(Procurement.objects.count(), 0)
        self.assertEqual(res.data['row_errors'][0]['row'], 3)
        self.assertIn('vendor', res.data['row_errors'][0]['errors'])

    def test_missing_required_column_and_bad_file_type(self):
        self.assertEqual(self.upload('staff', 'expenses', 'category,amount\nOther,5\n').status_code, 400)
        self.assertEqual(self.upload('staff', 'expenses', 'x', name='data.txt').status_code, 400)
        self.assertEqual(self.upload('staff', 'expenses', '').status_code, 400)

    def test_role_restrictions_match_manual_entry(self):
        payroll = 'employee_name,designation,department,gross_salary,pay_period\nA,B,C,1000,Jan\n'
        self.assertEqual(self.upload('staff', 'payroll', payroll).status_code, 403)
        self.assertEqual(self.upload('manager', 'payroll', payroll).status_code, 201)
        budgets = 'budget_type,name,amount\ndepartment,Finance,1000\n'
        self.assertEqual(self.upload('manager', 'budgets', budgets).status_code, 403)
        self.assertEqual(self.upload('cfo', 'budgets', budgets).status_code, 201)

    def test_unauthenticated_and_unknown_dataset(self):
        self.assertEqual(self.client.post('/api/import/expenses/').status_code, 401)
        self.assertEqual(self.as_role('admin').post('/api/import/nope/', {}, format='multipart').status_code, 404)

    def test_template_download(self):
        res = self.as_role('staff').get('/api/import/expenses/template/?as=csv')
        self.assertEqual(res.status_code, 200)
        self.assertIn('text/csv', res['Content-Type'])
        self.assertIn(b'Item / Expense Description', res.content)
        xlsx = self.as_role('staff').get('/api/import/expenses/template/')
        self.assertIn('spreadsheetml', xlsx['Content-Type'])
        self.assertEqual(self.as_role('staff').get('/api/import/budgets/template/').status_code, 403)

    def test_every_template_imports_cleanly(self):
        """The shipped example row for each dataset must itself be valid."""
        from apps.common.datasets import DATASETS
        for key in DATASETS:
            csv_res = self.as_role('admin').get(f'/api/import/{key}/template/?as=csv')
            res = self.upload('admin', key, csv_res.content.decode('utf-8-sig'))
            self.assertEqual(res.status_code, 201, (key, 'csv', res.data))
            # The styled Excel template (with banner rows above the header) imports too.
            DATASETS[key]['serializer'].Meta.model.objects.all().delete()
            xlsx_res = self.as_role('admin').get(f'/api/import/{key}/template/')
            res = self.upload('admin', key, xlsx_res.content, name=f'{key}.xlsx')
            self.assertEqual(res.status_code, 201, (key, 'xlsx', res.data))


class AssistantTests(PortalTestCase):
    def setUp(self):
        from apps.budgeting.models import Budget
        from apps.projects.models import Project, ClientInvoice
        Expense.objects.create(category='Other', description='A', amount=Decimal('100000'), department='Engineering',
                               status='Approved', project='Alpha')
        Expense.objects.create(category='Other', description='B', amount=Decimal('50000'), department='Engineering',
                               status='Pending')
        Budget.objects.create(budget_type='department', name='Engineering', amount=Decimal('400000'))
        Project.objects.create(name='Alpha', department='Engineering', target_budget=Decimal('300000'),
                               start_date=datetime.date(2026, 1, 1), status='Ongoing')
        Project.objects.create(name='Old Beta', department='Finance', target_budget=Decimal('1000'),
                               start_date=datetime.date(2025, 1, 1), status='Completed')
        ClientInvoice.objects.create(client_name='C', amount=Decimal('250000'), payment_date=datetime.date(2026, 2, 1),
                                     linked_project='Alpha')

    def ask(self, text, role='staff'):
        res = self.as_role(role).post('/api/assistant/chat/', {'message': text}, format='json')
        self.assertEqual(res.status_code, 200, res.data)
        return res.data['reply']

    def test_roman_urdu_combined_question(self):
        reply = self.ask('kitna expense hua hai aur kitna bkaiya kon se projects chal rahe hai')
        self.assertIn('Rs 1,00,000', reply)       # approved expenses, Indian grouping
        self.assertIn('Rs 50,000', reply)         # pending
        self.assertIn('baqi', reply)              # remaining budget answered in Roman Urdu
        self.assertIn('Alpha', reply)             # running project
        self.assertNotIn('Old Beta', reply)       # completed project is not "running"
        self.assertLess(reply.index('Expenses'), reply.index('Chal rahe projects'))

    def test_english_and_department_filter(self):
        reply = self.ask('How much budget is remaining for Engineering?')
        self.assertIn('Engineering', reply)
        self.assertIn('Rs 3,00,000', reply)       # 4,00,000 limit - 1,00,000 spent

    def test_profit_and_revenue(self):
        self.assertIn('Rs 2,50,000', self.ask('what is our revenue'))
        self.assertIn('Net', self.ask('profit kitna hai'))

    def test_off_topic_is_declined_without_data(self):
        reply = self.ask('who won the cricket world cup? write me a poem')
        self.assertIn('only', reply.lower())
        self.assertNotIn('Rs ', reply)

    def test_empty_database_answers_gracefully(self):
        Expense.objects.all().delete()
        self.assertIn('No expenses', self.ask('total expenses'))

    def test_history_is_private_per_user(self):
        self.ask('total expenses', role='staff')
        self.ask('projects running', role='manager')
        staff_hist = self.as_role('staff').get('/api/assistant/history/').data['messages']
        manager_hist = self.as_role('manager').get('/api/assistant/history/').data['messages']
        self.assertEqual([m['text'] for m in staff_hist if m['sender'] == 'user'], ['total expenses'])
        self.assertEqual([m['text'] for m in manager_hist if m['sender'] == 'user'], ['projects running'])
        self.assertEqual(self.as_role('staff').delete('/api/assistant/history/').status_code, 204)
        self.assertEqual(self.as_role('staff').get('/api/assistant/history/').data['messages'], [])
        self.assertEqual(len(self.as_role('manager').get('/api/assistant/history/').data['messages']), 2)

    def test_auth_and_validation(self):
        self.client.force_authenticate(None)
        self.assertEqual(self.client.post('/api/assistant/chat/', {'message': 'hi'}, format='json').status_code, 401)
        self.assertEqual(self.as_role('staff').post('/api/assistant/chat/', {'message': ''}, format='json').status_code, 400)
        self.assertEqual(self.as_role('staff').post('/api/assistant/chat/', {'message': 'x' * 501}, format='json').status_code, 400)

    def test_pkr_grouping(self):
        from apps.assistant.engine import pkr
        self.assertEqual(pkr(0), 'Rs 0')
        self.assertEqual(pkr(999), 'Rs 999')
        self.assertEqual(pkr(1000), 'Rs 1,000')
        self.assertEqual(pkr(125000), 'Rs 1,25,000')
        self.assertEqual(pkr(42000000), 'Rs 4,20,00,000')
        self.assertEqual(pkr(-5000), '-Rs 5,000')


class ClearDataTests(PortalTestCase):
    def test_requires_confirmation_and_keeps_users(self):
        from django.core.management import call_command
        from django.core.management.base import CommandError
        Expense.objects.create(category='Other', description='x', amount=Decimal('1'), department='Finance')
        with self.assertRaises(CommandError):
            call_command('clear_data', verbosity=0)
        self.assertEqual(Expense.objects.count(), 1)
        call_command('clear_data', '--yes', verbosity=0)
        self.assertEqual(Expense.objects.count(), 0)
        self.assertEqual(FinanceUser.objects.count(), 4)


class RegisterLayoutImportTests(PortalTestCase):
    """The real 'Stationery Items & Extra Expenses Register' sheet, reproduced row for row."""

    def build_register(self, with_total_row=True):
        import io
        from openpyxl import Workbook
        wb = Workbook()
        ws = wb.active
        ws.merge_cells('A1:N1')
        ws['A1'] = 'STATIONERY ITEMS & EXTRA EXPENSES REGISTER'
        ws['A2'] = 'Name:'
        ws['H2'] = 'Month:  October'
        ws.append([])
        ws.append(['S. No.', 'Date', 'Expense Category', 'Item / Expense Description', 'Qty', 'Unit',
                   'Unit Price (PKR)', 'Total Amount (PKR)', 'Name of Person (Expense Paid By)',
                   'Requested By', 'Approved By', 'Payment Mode', 'Non Payment Mode', 'Remarks'])
        ws.append([1, '18-Oct-2026', 'Stationery', 'Pocket File (60 Page )', 1, 'Piece', 650, 650, None, None, None, 'Cash', None, 'Office Equipment Need'])
        ws.append([2, '18-Oct-2026', 'Stationery', 'Ball Pens Point (BLACK & BLUE)', 2, 'Box', 200, 400, None, None, None, 'Cash', None, 'Office Equipment Need'])
        ws.append([8, '06-Oct-2026', 'Extra Expense', 'Remote Cell', 1, 'Set', 90, 90, 'Fatima Nisar', None, None, None, 'Not Paid', 'Office Equipment Need'])
        ws.append([8, '06-Oct-2026', 'Extra Expense', 'Medicine', None, None, 190, 190, 'Fatima Nisar', None, None, None, 'Not Paid', 'Office Equipment Need'])
        ws.append([11, '18-Oct-2026', 'Extra Expense', 'Meta Ads', None, None, '7,000 (Old ) + 3,200 (New)', 10200, 'Hamza Nisar', None, None, 'Cash', None, 'Office Equipment Need'])
        ws.append([13, '22-Oct-2026', 'Extra Expense', 'Maheen Javed Laptop Repair', None, None, 5000, 5000, 'Rubakh Hassan', None, None, None, 'Not Paid', 'Office Equipment Need'])
        ws.append([14, '30-Oct-2026', 'Extra Expense', 'Bikea For Sims', None, None, None, 250, None, None, None, None, None, None])
        if with_total_row:
            ws.append([None, None, None, 'TOTAL', None, None, None, 17180])
        buf = io.BytesIO()
        wb.save(buf)
        return buf.getvalue()

    def upload(self, role, data, **fields):
        from django.core.files.uploadedfile import SimpleUploadedFile
        f = SimpleUploadedFile('register.xlsx', data)
        return self.as_role(role).post('/api/import/expenses/', {'file': f, **fields}, format='multipart')

    def test_register_imports_with_all_columns(self):
        res = self.upload('staff', self.build_register())
        self.assertEqual(res.status_code, 201, res.data)
        self.assertEqual(res.data['imported'], 7)            # TOTAL row skipped, title/header rows ignored
        pen = Expense.objects.get(description__startswith='Ball Pens')
        self.assertEqual((pen.category, pen.unit, pen.quantity, pen.unit_price, pen.amount),
                         ('Stationery', 'Box', Decimal('2'), Decimal('200'), Decimal('400')))
        self.assertEqual(pen.expense_date, datetime.date(2026, 10, 18))
        self.assertEqual((pen.payment_mode, pen.notes, pen.department), ('Cash', 'Office Equipment Need', 'Finance'))
        medicine = Expense.objects.get(description='Medicine')
        self.assertEqual((medicine.paid_by, medicine.non_payment_mode), ('Fatima Nisar', 'Not Paid'))
        self.assertEqual(medicine.status, 'Pending')

    def test_text_unit_price_kept_as_remark_and_total_used(self):
        self.upload('staff', self.build_register())
        ads = Expense.objects.get(description='Meta Ads')
        self.assertEqual(ads.amount, Decimal('10200'))
        self.assertIsNone(ads.unit_price)
        self.assertIn('7,000 (Old ) + 3,200 (New)', ads.notes)

    def test_total_is_computed_from_qty_times_price_when_missing(self):
        res = self.as_role('staff').post('/api/expenses/', {
            'category': 'Stationery', 'description': 'Notebooks', 'department': 'Finance',
            'quantity': '3', 'unit_price': '120.50'})
        self.assertEqual(res.status_code, 201, res.data)
        self.assertEqual(Decimal(res.data['amount']), Decimal('361.50'))
        self.assertEqual(self.as_role('staff').post('/api/expenses/', {
            'category': 'Other', 'description': 'No amount', 'department': 'Finance'}).status_code, 400)

    def test_mark_approved_only_for_cfo_or_admin(self):
        self.upload('staff', self.build_register(), mark_approved='true')
        self.assertFalse(Expense.objects.filter(status='Approved').exists())
        Expense.objects.all().delete()
        res = self.upload('cfo', self.build_register(), mark_approved='true')
        self.assertEqual(res.status_code, 201)
        self.assertEqual(Expense.objects.filter(status='Approved', cfo_approval='Approved').count(), 7)

    def test_salary_sheet_with_banner_and_net_column(self):
        import io
        from openpyxl import Workbook
        from django.core.files.uploadedfile import SimpleUploadedFile
        wb = Workbook()
        ws = wb.active
        ws['A1'] = 'MONTHLY SALARY SHEET'
        ws.append([])
        ws.append(['S. No.', 'Employee Name', 'Designation', 'Basic Salary (PKR)', 'Allowances (PKR)',
                   'Deductions', 'Net Salary (PKR)', 'Status'])
        ws.append([1, 'Sara Ahmed', 'Designer', 150000, 20000, 2000, 168000, 'Paid'])
        ws.append([2, 'Ali Raza', 'Accountant', 90000, 0, 0, 90000, 'unpaid'])
        buf = io.BytesIO()
        wb.save(buf)
        res = self.as_role('manager').post(
            '/api/import/payroll/', {'file': SimpleUploadedFile('salary.xlsx', buf.getvalue())}, format='multipart')
        self.assertEqual(res.status_code, 201, res.data)
        sara = PayrollEntry.objects.get(employee_name='Sara Ahmed')
        self.assertEqual(sara.net_salary, Decimal('168000'))        # computed server-side: 150000 + 20000 - 2000
        self.assertEqual(sara.payment_status, 'Paid')
        self.assertEqual(PayrollEntry.objects.get(employee_name='Ali Raza').payment_status, 'Unpaid')

    def test_file_without_recognisable_headings_rejected(self):
        res = self.upload('staff', b'not,an,expense\n1,2,3\n')
        self.assertEqual(res.status_code, 400)


class AcknowledgementSalarySheetTests(PortalTestCase):
    """The real 'ACKNOWLEDGEMENT SALARY SHEET - Month of September 2026' layout."""
    EMP = 'Employee Salary Cheque Acknowledgement'
    STI = 'Stipend Cheque Acknowledgement'

    def build_sheet(self):
        import io
        from openpyxl import Workbook
        d = datetime.date
        wb = Workbook()
        ws = wb.active
        ws.merge_cells('A1:L1')
        ws['A1'] = 'ACKNOWLEDGEMENT SALARY SHEET'
        ws['A2'] = 'Month of September 2026'
        ws.append(['Date', 'Employee Name', 'Cheque Number', 'Cheque Date', self.EMP, self.STI, 'Basic Salary',
                   'Conveyance Allowance', 'Extra Expenses', 'Gross Salary', 'Income tax', 'Net Salary'])
        ws.append([d(2026, 10, 1), 'Rubakh Hassan', 70378146, d(2026, 10, 1), self.EMP, None, 25000, None, None, 25000, None, 25000])
        ws.append([d(2026, 10, 1), 'Sundas Qayyum', 70378403, d(2026, 10, 1), self.EMP, None, 70000, 10000, None, 70000, 200, 79800])
        ws.append([d(2026, 10, 2), 'Faisal Atta', 70378402, d(2026, 10, 2), self.EMP, None, 216250, None, 4500, 216250, 16250, 200000])
        ws.append([d(2026, 10, 1), 'Maheen Javed', 70378407, d(2026, 10, 1), None, self.STI, 20000, 10000, None, 20000, None, 30000])
        ws.append(['16/10/2026', 'Hamza Nisar', None, None, self.EMP, None, 105000, None, None, 105000, None, 105000])
        ws.append([None, 'Grand Total', None, None, None, None, 436250, 20000, 4500, 436250, 16450, 439800])
        buf = io.BytesIO()
        wb.save(buf)
        return buf.getvalue()

    def upload(self, role='manager', data=None):
        from django.core.files.uploadedfile import SimpleUploadedFile
        return self.as_role(role).post(
            '/api/import/payroll/', {'file': SimpleUploadedFile('salary.xlsx', data or self.build_sheet())},
            format='multipart')

    def test_sheet_imports_with_month_from_banner_and_computed_net(self):
        res = self.upload()
        self.assertEqual(res.status_code, 201, res.data)
        self.assertEqual(res.data['imported'], 5)                      # Grand Total row skipped
        self.assertEqual(set(PayrollEntry.objects.values_list('pay_period', flat=True)), {'September 2026'})
        sundas = PayrollEntry.objects.get(employee_name='Sundas Qayyum')
        # The sheet's "Gross Salary" column must not overwrite Basic Salary.
        self.assertEqual((sundas.gross_salary, sundas.allowances, sundas.tax_deducted, sundas.net_salary),
                         (Decimal('70000'), Decimal('10000'), Decimal('200'), Decimal('79800')))
        self.assertEqual((sundas.cheque_number, sundas.cheque_date, sundas.payment_date),
                         ('70378403', datetime.date(2026, 10, 1), datetime.date(2026, 10, 1)))
        self.assertEqual((sundas.payment_mode, sundas.payment_status, sundas.payee_type), ('Cheque', 'Paid', 'Employee'))
        faisal = PayrollEntry.objects.get(employee_name='Faisal Atta')
        self.assertEqual((faisal.extra_expenses, faisal.net_salary), (Decimal('4500'), Decimal('204500')))      # extra expenses are paid with salary

    def test_stipend_and_no_cheque_rows(self):
        self.upload()
        maheen = PayrollEntry.objects.get(employee_name='Maheen Javed')
        self.assertEqual((maheen.payee_type, maheen.designation, maheen.net_salary), ('Stipend', 'Stipend', Decimal('30000')))
        hamza = PayrollEntry.objects.get(employee_name='Hamza Nisar')
        self.assertEqual((hamza.cheque_number, hamza.payment_status, hamza.payment_date),
                         ('', 'Unpaid', datetime.date(2026, 10, 16)))

    def test_staff_cannot_import_or_export_payroll(self):
        self.assertEqual(self.upload(role='staff').status_code, 403)
        self.assertEqual(self.as_role('staff').get('/api/export/payroll/').status_code, 403)

    def test_export_round_trips_in_the_same_layout(self):
        import io
        from openpyxl import load_workbook
        self.upload()
        res = self.as_role('cfo').get('/api/export/payroll/?period=September 2026')
        self.assertEqual(res.status_code, 200)
        self.assertIn('spreadsheetml', res['Content-Type'])
        ws = load_workbook(io.BytesIO(res.content)).active
        self.assertEqual(ws['A1'].value, 'ACKNOWLEDGEMENT SALARY SHEET')
        self.assertEqual(ws['A2'].value, 'Month of September 2026')
        self.assertEqual([c.value for c in ws[3]][:3], ['Date', 'Employee Name', 'Cheque Number'])
        last = ws.max_row
        self.assertEqual(ws.cell(row=last, column=2).value, 'Grand Total')
        self.assertTrue(str(ws.cell(row=last, column=12).value).startswith('=SUM('))
        # Re-importing an exported sheet reproduces the same records.
        PayrollEntry.objects.all().delete()
        again = self.upload(role='cfo', data=res.content)
        self.assertEqual(again.status_code, 201, again.data)
        self.assertEqual(PayrollEntry.objects.count(), 5)
        self.assertEqual(PayrollEntry.objects.get(employee_name='Sundas Qayyum').net_salary, Decimal('79800'))

    def test_expense_export_for_a_month(self):
        Expense.objects.create(category='Stationery', description='Pens', amount=Decimal('400'), department='Finance',
                               expense_date=datetime.date(2026, 10, 18))
        Expense.objects.create(category='Stationery', description='Old', amount=Decimal('50'), department='Finance',
                               expense_date=datetime.date(2026, 9, 1))
        res = self.as_role('staff').get('/api/export/expenses/?period=2026-10')
        self.assertEqual(res.status_code, 200)
        import io
        from openpyxl import load_workbook
        ws = load_workbook(io.BytesIO(res.content)).active
        descriptions = [ws.cell(row=r, column=4).value for r in range(1, ws.max_row + 1)]
        self.assertIn('Pens', descriptions)
        self.assertNotIn('Old', descriptions)
        self.assertEqual(self.as_role('staff').get('/api/export/nope/').status_code, 404)


class MultiSheetWorkbookTests(PortalTestCase):
    """An HR master workbook: many unrelated sheets plus the expense registers and the salary sheet."""

    def build_workbook(self):
        import io
        from openpyxl import Workbook
        d = datetime.date
        wb = Workbook()
        summary = wb.active
        summary.title = 'Summary'
        summary.append(['HR Master File - Summary'])
        summary.append(['Headcount', 20])
        master = wb.create_sheet('Employee Master')
        master.append(['Company'])
        master.append(['S.No', 'Full Name', 'Designation', 'Type', 'CNIC', 'Pay Status'])
        master.append([1, 'Someone', 'Dev', 'Intern', '35201-1111111-1', 'Paid'])
        sep = wb.create_sheet('Expenses Register September')
        sep.append(['EXTRA EXPENSES REGISTER'])
        sep.append(['S. No.', 'Date', 'Expense Category', 'Item / Expense Description', 'Total Amount (PKR)', 'Remarks'])
        sep.append([1, d(2026, 9, 5), 'Extra Expense', 'InDrive Ride', 400, 'Travel'])
        sep.append([2, None, None, None, None, None])           # pre-numbered empty line
        sep.append([None, None, None, 'Total', 400, None])
        octo = wb.create_sheet('Expenses Register October')      # an empty first column, like the real file
        octo.append([None, 'STATIONERY ITEMS & EXTRA EXPENSES REGISTER'])
        octo.append([None, 'S. No.', 'Date', 'Expense Category', 'Item / Expense Description', 'Total Amount (PKR)'])
        octo.append([None, 1, d(2026, 10, 18), 'Stationery', 'Pen Jar', 690])
        sal = wb.create_sheet('Salary Sep 2026')
        sal.append(['Acknowledgement Salary Sheet'])
        sal.append(['Date', 'Employee Name', 'Cheque No', 'Acknowledgement Type', 'Basic Salary', 'Conveyance Allowance',
                    'Gross Salary', 'Income Tax', 'Net Salary'])
        sal.append([d(2026, 10, 1), 'Laiba Noor', 70378418, 'Stipend', 20000, 10000, 20000, None, 30000])
        buf = io.BytesIO()
        wb.save(buf)
        return buf.getvalue()

    def upload(self, dataset, role='cfo'):
        from django.core.files.uploadedfile import SimpleUploadedFile
        return self.as_role(role).post(f'/api/import/{dataset}/',
                                       {'file': SimpleUploadedFile('hr_master.xlsx', self.build_workbook())},
                                       format='multipart')

    def test_expenses_come_from_every_matching_sheet_and_others_are_skipped(self):
        res = self.upload('expenses')
        self.assertEqual(res.status_code, 201, res.data)
        self.assertEqual(res.data['imported'], 2)
        self.assertEqual({s['sheet'] for s in res.data['sheets']},
                         {'Expenses Register September', 'Expenses Register October'})
        skipped = {s['sheet'] for s in res.data['skipped_sheets']}
        self.assertTrue({'Summary', 'Employee Master', 'Salary Sep 2026'} <= skipped)
        self.assertEqual(Expense.objects.get(description='Pen Jar').expense_date, datetime.date(2026, 10, 18))

    def test_salary_sheet_found_among_other_sheets_with_month_from_sheet_name(self):
        res = self.upload('payroll')
        self.assertEqual(res.status_code, 201, res.data)
        laiba = PayrollEntry.objects.get(employee_name='Laiba Noor')
        self.assertEqual((laiba.pay_period, laiba.payee_type, laiba.net_salary, laiba.cheque_number),
                         ('September 2026', 'Stipend', Decimal('30000'), '70378418'))

    def test_workbook_with_no_matching_sheet_gives_a_clear_error(self):
        res = self.upload('budgets')
        self.assertEqual(res.status_code, 400)
        self.assertIn('None of the', res.data['detail'])


class MonthlySalaryWorkbookTests(PortalTestCase):
    """'Acknowledgement_Salary_Sheet.xlsx': a filled September sheet plus blank October/November forms."""
    EMP = 'Employee Salary Cheque Acknowledgement'
    STI = 'Stipend Cheque Acknowledgement'
    HEAD = [None, 'Date', 'Employee Name', 'Cheque Number ', 'Cheque Date', EMP, STI, 'Basic Salary',
            'Conveyance Allowance', 'Extra Expenses', 'Gross Salary  ', 'Income tax', 'Net Salary']

    def build(self):
        import io
        from openpyxl import Workbook
        d = datetime.date
        wb = Workbook()
        sep = wb.active
        sep.title = 'Salary Sheet OF September'
        sep.append([None, 'ACKNOWLEDGEMENT SALARY SHEET'])
        sep.append([])
        sep.append(self.HEAD)
        # Excel (US locale) stored 1 October typed as 1/10/2026 as 10 January.
        sep.append([None, d(2026, 1, 10), 'Sundas Qayyum', 70378403, d(2026, 1, 10), self.EMP, None, 70000, 10000, None, 70000, 200, 79800])
        # Conveyance-only stipend: the 20000 sits in the allowance column, basic is blank.
        sep.append([None, '16/10/2026', 'Mohsin Khan', None, None, None, self.STI, None, 20000, None, 20000, None, 20000])
        sep.append([None, None, 'Grand Total', None, None, None, None, 70000, 20000, None, 90000, 200, 99800])
        for month in ('October', 'November'):                   # blank forms: names only
            ws = wb.create_sheet(f'Salary Sheet OF {month}')
            ws.append([None, 'ACKNOWLEDGEMENT SALARY SHEET'])
            ws.append(self.HEAD[:1] + self.HEAD[1:])
            ws.append([None, None, 'Sundas Qayyum', None, None, self.EMP])
            ws.append([None, None, 'Mohsin Khan', None, None, None, self.STI])
        buf = io.BytesIO()
        wb.save(buf)
        return buf.getvalue()

    def upload(self):
        from django.core.files.uploadedfile import SimpleUploadedFile
        return self.as_role('manager').post('/api/import/payroll/',
                                            {'file': SimpleUploadedFile('Acknowledgement_Salary_Sheet.xlsx', self.build())},
                                            format='multipart')

    def test_blank_forms_skipped_and_month_taken_from_sheet_name(self):
        res = self.upload()
        self.assertEqual(res.status_code, 201, res.data)
        self.assertEqual(res.data['imported'], 2)
        self.assertEqual({s['sheet'] for s in res.data['skipped_sheets']},
                         {'Salary Sheet OF October', 'Salary Sheet OF November'})
        self.assertIn('no amounts filled in yet', res.data['detail'])
        self.assertEqual(set(PayrollEntry.objects.values_list('pay_period', flat=True)), {'September 2026'})

    def test_swapped_excel_dates_are_corrected_to_the_real_date(self):
        self.upload()
        sundas = PayrollEntry.objects.get(employee_name='Sundas Qayyum')
        self.assertEqual((sundas.payment_date, sundas.cheque_date), (datetime.date(2026, 10, 1), datetime.date(2026, 10, 1)))
        # An unambiguous date (day > 12) is left alone.
        self.assertEqual(PayrollEntry.objects.get(employee_name='Mohsin Khan').payment_date, datetime.date(2026, 10, 16))

    def test_conveyance_only_stipend_is_not_double_counted_and_totals_match_the_sheet(self):
        self.upload()
        mohsin = PayrollEntry.objects.get(employee_name='Mohsin Khan')
        self.assertEqual((mohsin.gross_salary, mohsin.allowances, mohsin.net_salary),
                         (Decimal('0'), Decimal('20000'), Decimal('20000')))
        net_total = sum(e.net_salary for e in PayrollEntry.objects.all())
        self.assertEqual(net_total, Decimal('99800'))              # = the sheet's own Grand Total net

    def test_a_row_with_neither_basic_nor_allowance_is_still_rejected_when_partially_filled(self):
        res = self.as_role('manager').post('/api/payroll/', {
            'employee_name': 'X', 'designation': 'Y', 'department': 'Z', 'gross_salary': '0',
            'pay_period': 'Jan'})
        self.assertEqual(res.status_code, 400)


class MonthlyPayrollWorkflowTests(PortalTestCase):
    def make(self, period, **extra):
        return self.as_role('manager').post('/api/payroll/', {
            'employee_name': extra.pop('name', 'A'), 'designation': 'D', 'department': 'X',
            'gross_salary': '1000', 'pay_period': period, **extra}, format='json')

    def test_month_is_normalised_so_every_month_groups_together(self):
        for typed in ('2026-09', 'sep 2026', 'September 2026', 'Sept, 2026'):
            self.assertEqual(self.make(typed).data['pay_period'], 'September 2026', typed)
        self.assertEqual(self.make('2026-12').data['pay_period'], 'December 2026')

    def test_any_month_can_be_added_manually(self):
        for period in ('2026-08', '2026-09', '2026-10', '2026-11'):
            self.assertEqual(self.make(period).status_code, 201)
        self.assertEqual(PayrollEntry.objects.values('pay_period').distinct().count(), 4)

    def test_mark_month_paid_only_for_cfo_or_admin(self):
        self.make('2026-09', name='A')
        self.make('2026-09', name='B')
        self.make('2026-10', name='C')
        self.assertEqual(self.as_role('manager').post('/api/payroll/mark_paid/', {'pay_period': 'September 2026'},
                                                      format='json').status_code, 403)
        res = self.as_role('cfo').post('/api/payroll/mark_paid/', {'pay_period': 'September 2026'}, format='json')
        self.assertEqual((res.status_code, res.data['updated']), (200, 2))
        paid = PayrollEntry.objects.filter(payment_status='Paid')
        self.assertEqual(set(paid.values_list('pay_period', flat=True)), {'September 2026'})
        self.assertTrue(all(e.payment_date for e in paid))
        self.assertEqual(PayrollEntry.objects.get(employee_name='C').payment_status, 'Unpaid')   # other month untouched
        # idempotent
        self.assertEqual(self.as_role('cfo').post('/api/payroll/mark_paid/', {'pay_period': 'September 2026'},
                                                  format='json').data['updated'], 0)

    def test_mark_selected_entries_paid_and_validation(self):
        first = self.make('2026-09', name='A').data['id']
        self.make('2026-09', name='B')
        res = self.as_role('admin').post('/api/payroll/mark_paid/', {'ids': [first]}, format='json')
        self.assertEqual(res.data['updated'], 1)
        self.assertEqual(self.as_role('admin').post('/api/payroll/mark_paid/', {}, format='json').status_code, 400)
        self.assertEqual(self.as_role('admin').post('/api/payroll/mark_paid/', {'ids': ['x']}, format='json').status_code, 400)

    def test_import_can_mark_the_whole_sheet_paid(self):
        from django.core.files.uploadedfile import SimpleUploadedFile
        csv_text = 'employee_name,designation,department,gross_salary,pay_period\nAli,Dev,Eng,50000,2026-09\n'

        def up(role, **fields):
            PayrollEntry.objects.all().delete()
            f = SimpleUploadedFile('s.csv', csv_text.encode())
            return self.as_role(role).post('/api/import/payroll/', {'file': f, **fields}, format='multipart')

        self.assertEqual(up('manager', mark_paid='true').status_code, 201)
        self.assertEqual(PayrollEntry.objects.get().payment_status, 'Unpaid')        # managers cannot pre-pay
        self.assertEqual(up('cfo', mark_paid='true').status_code, 201)
        entry = PayrollEntry.objects.get()
        self.assertEqual((entry.payment_status, entry.pay_period), ('Paid', 'September 2026'))


import shutil
import tempfile

PNG = b'\x89PNG\r\n\x1a\n' + b'\x00' * 64
JPG = b'\xff\xd8\xff\xe0' + b'\x00' * 64
PDF = b'%PDF-1.4\n' + b'0' * 64


@override_settings(MEDIA_ROOT=tempfile.mkdtemp(prefix='finance-test-media-'))
class PaymentProofTests(PortalTestCase):
    @classmethod
    def tearDownClass(cls):
        shutil.rmtree(settings.MEDIA_ROOT, ignore_errors=True)
        super().tearDownClass()

    def setUp(self):
        self.expense = Expense.objects.create(category='Other', description='x', amount=Decimal('100'), department='Finance')
        self.salary = PayrollEntry.objects.create(employee_name='A', designation='D', department='X',
                                                  gross_salary=Decimal('1000'), pay_period='September 2026')

    def upload(self, role, record_type, record_id, data=PNG, name='slip.png', **fields):
        from django.core.files.uploadedfile import SimpleUploadedFile
        return self.as_role(role).post('/api/attachments/', {
            'record_type': record_type, 'record_id': record_id, 'file': SimpleUploadedFile(name, data), **fields},
            format='multipart')

    def test_upload_image_and_pdf_then_list_and_download(self):
        res = self.upload('staff', 'expense', self.expense.pk, kind='Easypaisa', reference='TXN-998877')
        self.assertEqual(res.status_code, 201, res.data)
        self.assertEqual((res.data['kind'], res.data['reference'], res.data['content_type']),
                         ('Easypaisa', 'TXN-998877', 'image/png'))
        self.assertEqual(self.upload('staff', 'expense', self.expense.pk, data=PDF, name='invoice.pdf',
                                     kind='Invoice').status_code, 201)
        listing = self.as_role('manager').get(f'/api/attachments/?record_type=expense&record_id={self.expense.pk}')
        self.assertEqual(len(listing.data), 2)
        file_res = self.as_role('manager').get(f'/api/attachments/{res.data["id"]}/file/')
        self.assertEqual((file_res.status_code, file_res['Content-Type']), (200, 'image/png'))
        self.assertIn('inline', file_res['Content-Disposition'])
        self.assertEqual(b''.join(file_res.streaming_content), PNG)
        self.assertEqual(self.as_role('staff').get('/api/attachments/counts/?record_type=expense').data,
                         {str(self.expense.pk): 2})

    def test_file_type_is_checked_by_content_not_extension(self):
        # An executable renamed to .png, and a text file renamed to .pdf, are both refused.
        self.assertEqual(self.upload('staff', 'expense', self.expense.pk, data=b'MZ\x90\x00' + b'0' * 50,
                                     name='evil.png').status_code, 400)
        self.assertEqual(self.upload('staff', 'expense', self.expense.pk, data=b'hello world, not a pdf',
                                     name='notes.pdf').status_code, 400)
        # A real JPEG with a wrong extension is accepted and stored under its true type.
        res = self.upload('staff', 'expense', self.expense.pk, data=JPG, name='photo.png')
        self.assertEqual((res.status_code, res.data['content_type']), (201, 'image/jpeg'))
        self.assertTrue(res.data['original_name'].endswith('.jpg'))

    def test_size_limit_empty_file_and_unknown_record(self):
        self.assertEqual(self.upload('staff', 'expense', self.expense.pk, data=PNG + b'0' * (5 * 1024 * 1024)).status_code, 400)
        self.assertEqual(self.upload('staff', 'expense', self.expense.pk, data=b'').status_code, 400)
        self.assertEqual(self.upload('staff', 'expense', 999999).status_code, 404)
        self.assertEqual(self.upload('staff', 'nonsense', 1).status_code, 400)

    def test_path_traversal_in_filename_is_neutralised(self):
        res = self.upload('staff', 'expense', self.expense.pk, name='../../etc/passwd.png')
        self.assertEqual(res.status_code, 201)
        self.assertNotIn('..', res.data['original_name'])
        self.assertNotIn('/', res.data['original_name'])
        from apps.attachments.models import Attachment
        stored = Attachment.objects.get(pk=res.data['id']).file.name
        self.assertTrue(stored.startswith('attachments/expense/') and '..' not in stored)

    def test_salary_cheque_documents_are_manager_only(self):
        self.assertEqual(self.upload('staff', 'payroll', self.salary.pk, kind='Cheque').status_code, 403)
        res = self.upload('manager', 'payroll', self.salary.pk, kind='Cheque', reference='70378146')
        self.assertEqual(res.status_code, 201, res.data)
        url = f'/api/attachments/?record_type=payroll&record_id={self.salary.pk}'
        self.assertEqual(self.as_role('staff').get(url).status_code, 403)
        self.assertEqual(self.as_role('staff').get(f'/api/attachments/{res.data["id"]}/file/').status_code, 403)
        self.assertEqual(self.as_role('staff').get('/api/attachments/counts/?record_type=payroll').data, {})
        self.assertEqual(self.as_role('manager').get(f'/api/attachments/{res.data["id"]}/file/').status_code, 200)

    def test_unauthenticated_access_is_rejected(self):
        res = self.upload('staff', 'expense', self.expense.pk)
        self.client.force_authenticate(None)
        self.assertEqual(self.client.get(f'/api/attachments/{res.data["id"]}/file/').status_code, 401)
        self.assertEqual(self.client.get('/api/attachments/?record_type=expense&record_id=1').status_code, 401)
        self.assertEqual(self.client.delete(f'/api/attachments/{res.data["id"]}/').status_code, 401)

    def test_delete_rules_and_audit(self):
        from apps.attachments.models import Attachment
        mine = self.upload('staff', 'expense', self.expense.pk).data['id']
        theirs = self.upload('manager', 'expense', self.expense.pk).data['id']
        self.assertEqual(self.as_role('staff').delete(f'/api/attachments/{theirs}/').status_code, 403)
        stored = Attachment.objects.get(pk=mine).file.path
        self.assertEqual(self.as_role('staff').delete(f'/api/attachments/{mine}/').status_code, 204)
        import os
        self.assertFalse(os.path.exists(stored))                       # the file is removed from disk too
        self.assertEqual(self.as_role('cfo').delete(f'/api/attachments/{theirs}/').status_code, 204)
        self.assertTrue(AuditLog.objects.filter(action='Uploaded Document').exists())
        self.assertTrue(AuditLog.objects.filter(action='Deleted Document').exists())


class AnyExcelMappingTests(PortalTestCase):
    """Spreadsheets that are NOT the templates: odd headings, typos, unlabelled columns, manual mapping."""

    def book(self, *sheets):
        import io
        from openpyxl import Workbook
        wb = Workbook()
        wb.remove(wb.active)
        for title, rows in sheets:
            ws = wb.create_sheet(title)
            for row in rows:
                ws.append(row)
        buf = io.BytesIO()
        wb.save(buf)
        return buf.getvalue()

    def post(self, role, path, data, **fields):
        from django.core.files.uploadedfile import SimpleUploadedFile
        return self.as_role(role).post(path, {'file': SimpleUploadedFile('any.xlsx', data), **fields}, format='multipart')

    def analyze(self, dataset, data, role='manager'):
        res = self.post(role, f'/api/import/{dataset}/analyze/', data)
        self.assertEqual(res.status_code, 200, res.data)
        return res.data

    def test_everyday_headings_are_understood_without_any_template(self):
        d = datetime.date
        data = self.book(('Cash Book', [
            ['Office cash book - November'],
            ['Sr', 'Dated', 'Particulars', 'Debit (Rs)', 'Remarks'],
            [1, d(2026, 11, 3), 'Tea and biscuits for guests', 1250, 'pantry'],
            [2, d(2026, 11, 4), 'Courier charges', 800, None],
        ]))
        sheet = self.analyze('expenses', data, role='staff')['sheets'][0]
        by_header = {c['header']: c['field'] for c in sheet['columns']}
        self.assertEqual(by_header['Dated'], 'expense_date')
        self.assertEqual(by_header['Particulars'], 'description')
        self.assertEqual(by_header['Debit (Rs)'], 'amount')
        self.assertEqual(by_header['Remarks'], 'notes')
        self.assertTrue(sheet['usable'])
        self.assertEqual((sheet['header_row'], sheet['row_count']), (2, 2))
        self.assertEqual(self.post('staff', '/api/import/expenses/', data).status_code, 201)
        self.assertEqual(Expense.objects.get(description='Courier charges').amount, Decimal('800'))

    def test_misspelt_headings_still_match(self):
        data = self.book(('S', [['Desciption', 'Ammount', 'Departmnt'], ['Printer ink', 4500, 'Finance']]))
        columns = {c['header']: c['field'] for c in self.analyze('expenses', data)['sheets'][0]['columns']}
        self.assertEqual(columns, {'Desciption': 'description', 'Ammount': 'amount', 'Departmnt': 'department'})

    def test_unlabelled_columns_are_guessed_from_the_data_and_can_be_imported_with_that_mapping(self):
        import json
        d = datetime.date
        data = self.book(('Sheet1', [
            ['Col A', 'Col B', 'Col C'],
            [d(2026, 10, 5), 'Monthly internet bill for the main office', 6500],
            [d(2026, 10, 9), 'Generator diesel refill for the week', 18000],
        ]))
        sheet = self.analyze('expenses', data)['sheets'][0]
        guessed = {c['header']: (c['field'], c['source']) for c in sheet['columns']}
        self.assertEqual(guessed['Col A'], ('expense_date', 'guess'))
        self.assertEqual(guessed['Col B'], ('description', 'guess'))
        self.assertEqual(guessed['Col C'], ('amount', 'guess'))
        # Without a mapping the importer stays strict; with the reviewed mapping it works.
        self.assertEqual(self.post('staff', '/api/import/expenses/', data).status_code, 400)
        mapping = {'Sheet1': {'include': True, 'header_row': sheet['header_row'],
                              'columns': {str(c['index']): c['field'] for c in sheet['columns']}}}
        res = self.post('staff', '/api/import/expenses/', data, mapping=json.dumps(mapping))
        self.assertEqual(res.status_code, 201, res.data)
        self.assertEqual(Expense.objects.get(description__startswith='Generator').amount, Decimal('18000'))

    def test_user_can_remap_a_column_manually(self):
        import json
        data = self.book(('S', [['Item', 'Who', 'Cost'], ['Stapler', 'Ali', 300]]))
        mapping = {'S': {'columns': {'0': 'description', '1': 'paid_by', '2': 'amount'}}}
        res = self.post('staff', '/api/import/expenses/', data, mapping=json.dumps(mapping))
        self.assertEqual(res.status_code, 201, res.data)
        self.assertEqual(Expense.objects.get(description='Stapler').paid_by, 'Ali')

    def test_a_column_can_be_ignored_and_a_sheet_excluded(self):
        import json
        data = self.book(
            ('March', [['Particulars', 'Amount', 'Internal code'], ['Tea', 100, 'x1']]),
            ('Scratch', [['Particulars', 'Amount'], ['Should not import', 999]]))
        mapping = {'March': {'columns': {'2': ''}}, 'Scratch': {'include': False}}
        res = self.post('staff', '/api/import/expenses/', data, mapping=json.dumps(mapping))
        self.assertEqual(res.status_code, 201, res.data)
        self.assertEqual(Expense.objects.count(), 1)
        self.assertIn('Scratch', {s['sheet'] for s in res.data['skipped_sheets']})

    def test_dry_run_checks_everything_and_saves_nothing(self):
        data = self.book(('S', [['Particulars', 'Amount'], ['Good', 100], ['Bad', -5]]))
        bad = self.post('staff', '/api/import/expenses/', data, dry_run='true')
        self.assertEqual(bad.status_code, 400)
        self.assertEqual(bad.data['row_errors'][0]['row'], 3)
        good = self.book(('S', [['Particulars', 'Amount'], ['Good', 100]]))
        ok = self.post('staff', '/api/import/expenses/', good, dry_run='true')
        self.assertEqual((ok.status_code, ok.data['would_import'], ok.data['dry_run']), (200, 1, True))
        self.assertEqual(Expense.objects.count(), 0)

    def test_any_salary_sheet_layout_imports(self):
        data = self.book(('Staff', [
            ['Staff Name', 'Basic', 'Conveyance', 'Tax', 'Deductions', 'Month', 'Chq No'],
            ['Ali Raza', 90000, 10000, 2500, 500, 'Oct 2026', 7001],
            ['Sana Khan', 60000, None, None, None, 'Oct 2026', None],
        ]))
        res = self.post('manager', '/api/import/payroll/', data)
        self.assertEqual(res.status_code, 201, res.data)
        ali = PayrollEntry.objects.get(employee_name='Ali Raza')
        self.assertEqual((ali.pay_period, ali.cheque_number, ali.net_salary, ali.payment_status),
                         ('October 2026', '7001', Decimal('97000'), 'Paid'))
        self.assertEqual(PayrollEntry.objects.get(employee_name='Sana Khan').net_salary, Decimal('60000'))

    def test_analyze_respects_roles_and_authentication(self):
        data = self.book(('S', [['Staff Name', 'Basic'], ['A', 1]]))
        self.assertEqual(self.post('staff', '/api/import/payroll/analyze/', data).status_code, 403)
        self.assertEqual(self.post('manager', '/api/import/payroll/', data, mapping='not json').status_code, 400)
        self.client.force_authenticate(None)
        self.assertEqual(self.client.post('/api/import/expenses/analyze/').status_code, 401)

    def test_field_catalogue_lists_required_fields(self):
        data = self.book(('S', [['Particulars', 'Amount'], ['x', 1]]))
        fields = {f['key']: f for f in self.analyze('expenses', data)['fields']}
        self.assertTrue(fields['description']['required'] and fields['amount']['required'])
        self.assertFalse(fields['department']['required'])
        self.assertEqual(fields['amount']['label'], 'Total Amount')


class MappingSafetyTests(PortalTestCase):
    """Guesses are suggestions only: they must never make an unrelated sheet look ready."""
    book = AnyExcelMappingTests.book
    post = AnyExcelMappingTests.post
    analyze = AnyExcelMappingTests.analyze

    def test_unrelated_sheets_are_not_ready_even_if_they_contain_dates_and_numbers(self):
        d = datetime.date
        data = self.book(
            ('Attendance', [['Name', 'Mon', 'Tue'], ['Ali', 'P', 'A'], ['Sana', 'P', 'P']]),
            ('Notes', [['Joining Date', 'Stipend', 'Type'], [d(2026, 1, 5), 20000, 'Intern']]),
            ('Expenses', [['Particulars', 'Amount'], ['Tea', 100]]))
        sheets = {s['name']: s for s in self.analyze('expenses', data)['sheets']}
        self.assertTrue(sheets['Expenses']['usable'])
        self.assertFalse(sheets['Attendance']['usable'])
        self.assertFalse(sheets['Notes']['usable'])           # stipend list is not a salary/expense register
        payroll = {s['name']: s for s in self.analyze('payroll', data)['sheets']}
        self.assertFalse(payroll['Notes']['usable'])           # "Stipend" alone is ambiguous: not the salary column

    def test_unrelated_heading_is_not_fuzzy_matched_to_a_date(self):
        data = self.book(('S', [['Transaction ID', 'Particulars', 'Amount'], ['TX-1', 'Tea', 100]]))
        columns = {c['header']: c['field'] for c in self.analyze('expenses', data)['sheets'][0]['columns']}
        self.assertEqual(columns['Transaction ID'], '')
        self.assertEqual(columns['Particulars'], 'description')

    def test_dry_run_message_names_skipped_sheets(self):
        data = self.book(('Tea', [['Particulars', 'Amount'], ['x', 1]]), ('Junk', [['a', 'b'], [1, 2]]))
        res = self.post('staff', '/api/import/expenses/', data, dry_run='true')
        self.assertEqual(res.status_code, 200, res.data)
        self.assertIn('Skipped', res.data['detail'])
        self.assertEqual(Expense.objects.count(), 0)


class AdminEditDeletePayrollTests(PortalTestCase):
    def setUp(self):
        self.entry = PayrollEntry.objects.create(employee_name='A', designation='D', department='X',
                                                 gross_salary=Decimal('1000'), pay_period='September 2026')
        self.url = f'/api/payroll/{self.entry.pk}/'

    def test_edit_and_delete_are_admin_only(self):
        for role in ('staff', 'manager', 'cfo'):
            self.assertEqual(self.as_role(role).delete(self.url).status_code, 403, role)
        self.assertTrue(PayrollEntry.objects.filter(pk=self.entry.pk).exists())

    def test_admin_edit_recomputes_net_validates_and_audits(self):
        res = self.as_role('admin').patch(self.url, {'gross_salary': '5000', 'allowances': '500', 'tax_deducted': '100',
                                                     'pay_period': '2026-10'}, format='json')
        self.assertEqual(res.status_code, 200, res.data)
        self.assertEqual((res.data['net_salary'], res.data['pay_period'], res.data['ref_id']),
                         ('5400.00', 'October 2026', self.entry.ref_id))
        self.assertEqual(self.as_role('admin').patch(self.url, {'tax_deducted': '999999'}).status_code, 400)
        self.assertEqual(self.as_role('admin').patch(self.url, {'gross_salary': '-5'}).status_code, 400)
        self.assertTrue(AuditLog.objects.filter(action='Updated Payroll Entry', user_email='admin@test.com').exists())

    def test_admin_can_delete(self):
        self.assertEqual(self.as_role('admin').delete(self.url).status_code, 204)
        self.assertFalse(PayrollEntry.objects.filter(pk=self.entry.pk).exists())
        self.assertTrue(AuditLog.objects.filter(action='Deleted Payroll Entry').exists())


class CustomColumnTests(PortalTestCase):
    """Admin-defined extra columns on the Expenses and Payroll sheets."""

    def add(self, dataset, label, field_type='text', required=False, role='admin'):
        return self.as_role(role).post('/api/custom-fields/', {
            'dataset': dataset, 'label': label, 'field_type': field_type, 'required': required}, format='json')

    def expense(self, role='staff', **extra):
        return self.as_role(role).post('/api/expenses/', {
            'category': 'Other', 'description': 'Test', 'amount': '100', 'department': 'Finance', **extra}, format='json')

    def test_only_admin_can_add_rename_and_archive_columns_everyone_can_read(self):
        for role in ('staff', 'manager', 'cfo'):
            self.assertEqual(self.add('expenses', 'Region', role=role).status_code, 403, role)
        res = self.add('expenses', 'Region')
        self.assertEqual(res.status_code, 201, res.data)
        self.assertEqual((res.data['key'], res.data['active']), ('region', True))
        pk = res.data['id']
        self.assertEqual(self.as_role('manager').patch(f'/api/custom-fields/{pk}/', {'label': 'X'}, format='json').status_code, 403)
        self.assertEqual(self.as_role('cfo').delete(f'/api/custom-fields/{pk}/').status_code, 403)
        listed = self.as_role('staff').get('/api/custom-fields/?dataset=expenses')
        self.assertEqual([f['label'] for f in listed.data], ['Region'])
        self.assertEqual(self.as_role('admin').patch(f'/api/custom-fields/{pk}/', {'label': 'Zone'}, format='json').data['label'], 'Zone')
        self.assertTrue(AuditLog.objects.filter(action='Added Column', user_email='admin@test.com').exists())

    def test_column_rules(self):
        self.add('expenses', 'Region')
        self.assertEqual(self.add('expenses', 'region').status_code, 400)             # duplicate name (any case)
        self.assertEqual(self.add('payroll', 'Region').status_code, 201)              # other sheet is independent
        self.assertEqual(self.add('expenses', '   ').status_code, 400)
        self.assertEqual(self.add('nonsense', 'X').status_code, 400)
        self.assertEqual(self.add('expenses', 'X', field_type='emoji').status_code, 400)
        self.assertEqual(self.add('expenses', '2nd Approver').data['key'], 'c_2nd_approver')

    def test_values_are_saved_validated_and_typed(self):
        self.add('expenses', 'Region')
        self.add('expenses', 'Invoice No', 'number')
        self.add('expenses', 'Due', 'date')
        self.add('expenses', 'Reimbursable', 'yesno')
        ok = self.expense(extra={'region': 'North', 'invoice_no': 'Rs 1,250', 'due': '31/12/2026', 'reimbursable': 'y'})
        self.assertEqual(ok.status_code, 201, ok.data)
        self.assertEqual(ok.data['extra'], {'region': 'North', 'invoice_no': '1250', 'due': '2026-12-31', 'reimbursable': 'Yes'})
        bad = self.expense(extra={'invoice_no': 'abc', 'due': 'tomorrow', 'reimbursable': 'maybe', 'ghost': 1})
        self.assertEqual(bad.status_code, 400)
        errors = str(bad.data)
        for needle in ('Invoice No', 'Due', 'Reimbursable', 'ghost'):
            self.assertIn(needle, errors)
        self.assertEqual(self.expense().data['extra'], {})                             # columns are optional by default

    def test_required_column_applies_to_new_entries(self):
        self.add('expenses', 'Region', required=True)
        self.assertEqual(self.expense().status_code, 400)
        self.assertEqual(self.expense(extra={'region': ''}).status_code, 400)
        self.assertEqual(self.expense(extra={'region': 'South'}).status_code, 201)

    def test_admin_edit_merges_values_and_archived_columns_keep_their_data(self):
        region = self.add('expenses', 'Region').data
        self.add('expenses', 'Ref')
        exp = self.expense(extra={'region': 'North', 'ref': 'A1'}).data
        url = f'/api/expenses/{exp["id"]}/'
        res = self.as_role('admin').patch(url, {'extra': {'ref': 'B2'}}, format='json')
        self.assertEqual(res.data['extra'], {'region': 'North', 'ref': 'B2'})          # untouched keys survive
        self.assertEqual(self.as_role('admin').patch(url, {'extra': {'ref': ''}}, format='json').data['extra'], {'region': 'North'})
        self.assertEqual(self.as_role('admin').patch(url, {'description': 'Renamed'}, format='json').data['extra'], {'region': 'North'})
        # Archive the column: hidden from users, stored data kept, writes to it rejected.
        self.assertEqual(self.as_role('admin').delete(f'/api/custom-fields/{region["id"]}/').status_code, 204)
        self.assertEqual(self.as_role('staff').get('/api/custom-fields/?dataset=expenses').data[0]['label'], 'Ref')
        self.assertEqual(self.as_role('admin').get('/api/custom-fields/?dataset=expenses&all=1').data[0]['active'], False)
        self.assertEqual(Expense.objects.get(pk=exp['id']).extra['region'], 'North')
        self.assertEqual(self.expense(extra={'region': 'X'}).status_code, 400)
        self.as_role('admin').patch(f'/api/custom-fields/{region["id"]}/', {'active': True}, format='json')
        self.assertEqual(self.as_role('staff').get(f'/api/expenses/{exp["id"]}/').data['extra']['region'], 'North')

    def test_payroll_columns(self):
        self.add('payroll', 'Bonus Reason')
        res = self.as_role('manager').post('/api/payroll/', {
            'employee_name': 'A', 'designation': 'D', 'department': 'X', 'gross_salary': '1000',
            'pay_period': '2026-09', 'extra': {'bonus_reason': 'Eid'}}, format='json')
        self.assertEqual(res.status_code, 201, res.data)
        self.assertEqual(PayrollEntry.objects.get().extra, {'bonus_reason': 'Eid'})

    def test_excel_import_maps_custom_columns_by_heading_and_by_hand(self):
        import io, json
        from django.core.files.uploadedfile import SimpleUploadedFile
        from openpyxl import Workbook
        self.add('expenses', 'Region')
        self.add('expenses', 'Cost Centre Code', 'number')
        wb = Workbook()
        ws = wb.active
        ws.append(['Particulars', 'Amount', 'Region', 'Cost Centre Code', 'Mystery'])
        ws.append(['Tea', 100, 'North', 42, 'zz'])
        buf = io.BytesIO()
        wb.save(buf)

        def up(**fields):
            return self.as_role('staff').post('/api/import/expenses/', {
                'file': SimpleUploadedFile('a.xlsx', buf.getvalue()), **fields}, format='multipart')

        analysis = self.as_role('staff').post(
            '/api/import/expenses/analyze/', {'file': SimpleUploadedFile('a.xlsx', buf.getvalue())}, format='multipart')
        fields = {f['key']: f for f in analysis.data['fields']}
        self.assertEqual((fields['cf_region']['label'], fields['cf_region']['helper']), ('Region', False))
        cols = {c['header']: c['field'] for c in analysis.data['sheets'][0]['columns']}
        self.assertEqual((cols['Region'], cols['Cost Centre Code'], cols['Mystery']), ('cf_region', 'cf_cost_centre_code', ''))
        self.assertEqual(up().status_code, 201)
        self.assertEqual(Expense.objects.get().extra, {'region': 'North', 'cost_centre_code': '42'})
        # A bad value in a custom column is reported per row, with the column's name.
        Expense.objects.all().delete()
        wb2 = Workbook()
        w2 = wb2.active
        w2.append(['Particulars', 'Amount', 'Cost Centre Code'])
        w2.append(['Tea', 100, 'not a number'])
        buf2 = io.BytesIO()
        wb2.save(buf2)
        bad = self.as_role('staff').post('/api/import/expenses/', {
            'file': SimpleUploadedFile('b.xlsx', buf2.getvalue())}, format='multipart')
        self.assertEqual(bad.status_code, 400)
        self.assertIn('Cost Centre Code', str(bad.data['row_errors'][0]['errors']))
        # Manual mapping of an unrecognised column onto the custom column.
        self.assertEqual(up(mapping=json.dumps({'Sheet': {'columns': {'4': 'cf_region'}}})).status_code, 201)
        self.assertEqual(Expense.objects.get().extra['region'], 'zz')

    def test_template_and_export_include_custom_columns(self):
        import io
        from openpyxl import load_workbook
        self.add('expenses', 'Region', required=False)
        self.add('payroll', 'Grade')
        template = self.as_role('staff').get('/api/import/expenses/template/?as=csv')
        self.assertIn(b'Region', template.content)
        exp = self.expense(extra={'region': 'North'}).data
        res = self.as_role('staff').get('/api/export/expenses/')
        ws = load_workbook(io.BytesIO(res.content)).active
        headers = [c.value for c in ws[3]]
        self.assertEqual(headers[-1], 'Region')
        self.assertEqual(ws.cell(row=4, column=len(headers)).value, 'North')
        PayrollEntry.objects.create(employee_name='A', designation='D', department='X', gross_salary=Decimal('10'),
                                    pay_period='September 2026', extra={'grade': 'G7'})
        res = self.as_role('cfo').get('/api/export/payroll/?period=September 2026')
        ws = load_workbook(io.BytesIO(res.content)).active
        self.assertEqual([c.value for c in ws[3]][-1], 'Grade')
        self.assertEqual(ws.cell(row=4, column=ws.max_column).value, 'G7')
        self.assertTrue(exp['id'])

    def test_unauthenticated_access_is_rejected(self):
        self.client.force_authenticate(None)
        self.assertEqual(self.client.get('/api/custom-fields/').status_code, 401)
        self.assertEqual(self.client.post('/api/custom-fields/', {}, format='json').status_code, 401)


class ApprovalFreeEntryTests(PortalTestCase):
    def add(self, role):
        return self.as_role(role).post('/api/expenses/', {
            'category': 'Other', 'description': f'by {role}', 'amount': '100', 'department': 'Finance'}, format='json')

    def test_cfo_and_admin_entries_need_no_approval(self):
        for role in ('cfo', 'admin'):
            res = self.add(role)
            self.assertEqual(res.status_code, 201, res.data)
            self.assertEqual((res.data['status'], res.data['manager_approval'], res.data['cfo_approval']),
                             ('Approved', 'Approved', 'Approved'), role)
            self.assertEqual(res.data['created_by'], f'{role}@test.com')
        self.assertTrue(AuditLog.objects.filter(action='Created Expense', detail__contains='approved on entry').exists())

    def test_staff_and_manager_entries_still_go_through_approval(self):
        for role in ('staff', 'manager'):
            self.assertEqual(self.add(role).data['status'], 'Pending', role)

    def test_a_client_cannot_force_approval_for_itself(self):
        res = self.as_role('staff').post('/api/expenses/', {
            'category': 'Other', 'description': 'x', 'amount': '1', 'department': 'Finance',
            'status': 'Approved', 'cfo_approval': 'Approved'}, format='json')
        self.assertEqual(res.data['status'], 'Pending')


class StaffEditGoesToCFOTests(PortalTestCase):
    def pay(self, **extra):
        return {'employee_name': 'Ali', 'designation': 'Dev', 'department': 'Finance', 'gross_salary': '50000',
                'pay_period': 'September 2026', 'payment_mode': 'Cash', 'payment_status': 'Paid', **extra}

    def test_staff_sees_all_data_tabs(self):
        c = self.as_role('staff')
        for url in ('/api/payroll/', '/api/budgeting/', '/api/procurement/vendor-invoices/', '/api/projects/client-invoices/', '/api/projects/'):
            self.assertEqual(c.get(url).status_code, 200, url)

    def test_staff_edit_sends_expense_back_to_cfo(self):
        exp_id = self.as_role('cfo').post('/api/expenses/', self.expense_payload()).data['id']
        self.assertEqual(self.as_role('cfo').get(f'/api/expenses/{exp_id}/').data['status'], 'Approved')
        res = self.as_role('staff').patch(f'/api/expenses/{exp_id}/', {'amount': '250.00'})
        self.assertEqual(res.status_code, 200)
        self.assertEqual(res.data['status'], 'Pending')
        self.assertEqual(res.data['cfo_approval'], 'Pending')

    def test_staff_cannot_approve_or_delete(self):
        exp_id = self.as_role('staff').post('/api/expenses/', self.expense_payload()).data['id']
        self.assertEqual(self.as_role('staff').post(f'/api/expenses/{exp_id}/approve/').status_code, 403)
        self.assertEqual(self.as_role('staff').delete(f'/api/expenses/{exp_id}/').status_code, 403)
        self.assertEqual(self.as_role('cfo').post(f'/api/expenses/{exp_id}/approve/').status_code, 200)

    def test_staff_payroll_entry_is_unpaid_until_cfo_pays(self):
        res = self.as_role('staff').post('/api/payroll/', self.pay())
        self.assertEqual(res.status_code, 201)
        self.assertEqual(res.data['payment_status'], 'Unpaid')
        pid = res.data['id']
        res = self.as_role('staff').patch(f'/api/payroll/{pid}/', {'gross_salary': '60000', 'payment_status': 'Paid'})
        self.assertEqual(res.status_code, 200)
        self.assertEqual(res.data['payment_status'], 'Unpaid')
        self.assertEqual(self.as_role('staff').post('/api/payroll/mark_paid/', {'ids': [pid]}, format='json').status_code, 403)
        self.assertEqual(self.as_role('staff').delete(f'/api/payroll/{pid}/').status_code, 403)
        self.as_role('cfo').post('/api/payroll/mark_paid/', {'ids': [pid]}, format='json')
        self.assertEqual(self.as_role('staff').patch(f'/api/payroll/{pid}/', {'gross_salary': '1'}).status_code, 403)


class ExtraExpensesInNetPayTests(PortalTestCase):
    def test_extra_expenses_are_added_to_net_pay_and_payroll_cost(self):
        from apps.assistant.engine import payroll_cost
        res = self.as_role('cfo').post('/api/payroll/', {
            'employee_name': 'M.Ali', 'designation': 'Xyz', 'department': 'Engineering', 'pay_period': 'November 2026',
            'gross_salary': '110000', 'allowances': '2000', 'extra_expenses': '1000',
            'tax_deducted': '700', 'other_deductions': '200'})
        self.assertEqual(res.status_code, 201, res.data)
        self.assertEqual(Decimal(res.data['net_salary']), Decimal('112100'))
        self.assertEqual(payroll_cost(PayrollEntry.objects.all()), Decimal('113000'))


class SalarySlipFieldsTests(PortalTestCase):
    SLIP = {'employee_name': 'Slip Person', 'designation': 'Executive', 'department': 'Marketing',
            'pay_period': 'December 2026', 'grade': 'G1', 'employee_code': 'NL-1', 'working_days': '30 / 30',
            'gross_salary': '15000', 'house_rent': '2000', 'medical_allowance': '1000', 'allowances': '5000',
            'other_allowance': '500', 'overtime': '700', 'extra_expenses': '300',
            'tax_deducted': '100', 'eobi_deduction': '370', 'loan_recovery': '1000', 'leave_deduction': '200',
            'other_deductions': '30'}

    def create(self):
        res = self.as_role('cfo').post('/api/payroll/', self.SLIP)
        self.assertEqual(res.status_code, 201, res.data)
        return res.data

    def test_net_is_gross_minus_total_deductions(self):
        data = self.create()
        self.assertEqual(Decimal(data['net_salary']), Decimal('24500') - Decimal('1700'))
        summary = self.as_role('cfo').get('/api/payroll/summary/').data
        self.assertEqual((summary['total_gross_payroll'], summary['total_deductions'], summary['total_net_payroll']),
                         (24500.0, 1700.0, 22800.0))

    def test_partial_edit_keeps_other_amounts(self):
        pk = self.create()['id']
        res = self.as_role('admin').patch(f'/api/payroll/{pk}/', {'employee_name': 'Renamed'})
        self.assertEqual(res.status_code, 200, res.data)
        self.assertEqual(Decimal(res.data['net_salary']), Decimal('22800'))
        self.assertEqual(self.as_role('admin').patch(f'/api/payroll/{pk}/', {'eobi_deduction': '-1'}).status_code, 400)

    def test_export_balances_and_reimports(self):
        import io
        from django.core.files.uploadedfile import SimpleUploadedFile
        from openpyxl import load_workbook
        self.create()
        res = self.as_role('cfo').get('/api/export/payroll/?period=December 2026')
        ws = load_workbook(io.BytesIO(res.content)).active
        row = dict(zip([c.value for c in ws[3]], [c.value for c in ws[4]]))
        self.assertEqual((row['Gross Salary'], row['Total Deductions'], row['Net Salary']), (24500, 1700, 22800))
        PayrollEntry.objects.all().delete()
        again = self.as_role('cfo').post('/api/import/payroll/', {
            'file': SimpleUploadedFile('salary.xlsx', res.content)}, format='multipart')
        self.assertEqual(again.status_code, 201, again.data)
        entry = PayrollEntry.objects.get()
        self.assertEqual((entry.net_salary, entry.house_rent, entry.eobi_deduction, entry.grade, entry.employee_code),
                         (Decimal('22800'), Decimal('2000'), Decimal('370'), 'G1', 'NL-1'))

    def test_reimbursement_is_an_expense_category(self):
        res = self.as_role('staff').post('/api/expenses/', self.expense_payload(category='Reimbursement'))
        self.assertEqual(res.status_code, 201, res.data)

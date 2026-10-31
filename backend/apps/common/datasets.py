"""
Finance Portal — registry of datasets that can be bulk-imported from CSV / Excel.

`roles` mirrors who may create a single record of that type through the normal
forms (None = any signed-in user), so importing never grants extra power.

For each dataset:
  headers   friendly column titles shown in the downloadable template (None entries are
            "decorative" columns such as S. No. that the importer ignores),
  columns   the field each header maps to (aligned with `headers`),
  examples  rows shown in the template (aligned with `headers`),
  aliases   extra accepted spellings for a column name,
  defaults  values filled in when a file does not have that column / cell,
  prepare   per-row clean-up before validation.
"""
import datetime
from decimal import Decimal, InvalidOperation

from apps.budgeting.serializers import BudgetSerializer
from apps.expenses.serializers import ExpenseCreateSerializer, ReimbursementCreateSerializer
from apps.payroll.serializers import PayrollCreateSerializer
from apps.procurement.serializers import ProcurementCreateSerializer, VendorInvoiceCreateSerializer
from apps.projects.serializers import ClientInvoiceCreateSerializer, ProjectCreateSerializer

from .importer import CURRENCY_NOISE, _header_key


def _by(user, role, options):
    return {'created_by': user.email}


def _simple(columns):
    """Headers identical to field names, e.g. 'employee_name' -> 'Employee Name'."""
    return [c.replace('_', ' ').title() for c in columns]


def _aliases(headers, columns, extra=None):
    mapping = {}
    for header, column in zip(headers, columns):
        if header is not None:
            mapping[_header_key(header)] = column if column is not None else _header_key(header)
    mapping.update(extra or {})
    return mapping


def _department(user):
    return getattr(user, 'department', '') or 'Operations'


# ─── Expenses (mirrors the "Stationery Items & Extra Expenses Register") ────
EXPENSE_HEADERS = [
    'S. No.', 'Date', 'Expense Category', 'Item / Expense Description', 'Qty', 'Unit', 'Unit Price (PKR)',
    'Total Amount (PKR)', 'Name of Person (Expense Paid By)', 'Requested By', 'Approved By', 'Payment Mode',
    'Non Payment Mode', 'Remarks', 'Department', 'Project',
]
EXPENSE_COLUMNS = [
    None, 'expense_date', 'category', 'description', 'quantity', 'unit', 'unit_price',
    'amount', 'paid_by', 'requested_by', 'approved_by', 'payment_mode',
    'non_payment_mode', 'notes', 'department', 'project',
]
EXPENSE_EXAMPLES = [
    [1, '18-Oct-2026', 'Stationery', 'Pocket File (60 Page)', 1, 'Piece', 650, 650, '', '', '', 'Cash', '', 'Office Equipment Need', '', ''],
    [2, '18-Oct-2026', 'Stationery', 'Ball Pens Point (BLACK & BLUE)', 2, 'Box', 200, 400, '', '', '', 'Cash', '', 'Office Equipment Need', '', ''],
    [3, '06-Oct-2026', 'Extra Expense', 'Medicine', '', '', 190, 190, 'Fatima Nisar', '', '', '', 'Not Paid', 'Office Equipment Need', '', ''],
    [4, '18-Oct-2026', 'Extra Expense', 'Capcut Subscription', '', '', 2400, 2400, 'Hamza Nisar', '', '', 'Cash', '', 'Office Equipment Need', '', ''],
]


def _prepare_expense(payload):
    """Some registers hold text in Unit Price (e.g. '7,000 (Old) + 3,200 (New)'): keep it as a remark."""
    price = payload.get('unit_price')
    if price:
        try:
            Decimal(CURRENCY_NOISE.sub('', price))
        except InvalidOperation:
            note = f'Unit price: {price}'
            payload['notes'] = f"{payload['notes']} | {note}" if payload.get('notes') else note
            payload.pop('unit_price')
    return payload


def _expense_extra(user, role, options):
    extra = {'created_by': user.email, 'created_by_role': role}
    # CFO/Admin can load a register of already-approved spending in one go.
    if options.get('mark_approved') and role in ('cfo', 'admin'):
        extra.update(status='Approved', manager_approval='Approved', cfo_approval='Approved')
    return extra


# ─── Payroll / salary sheet ─────────────────────────────────────────────────
PAYROLL_HEADERS = [
    'S. No.', 'Employee Name', 'Designation', 'Department', 'Location', 'Month', 'Basic Salary (PKR)',
    'Allowances (PKR)', 'Tax Deducted (PKR)', 'Other Deductions (PKR)', 'Net Salary (PKR)',
    'Payment Mode', 'Payment Status', 'Remarks',
]
PAYROLL_COLUMNS = [
    None, 'employee_name', 'designation', 'department', 'location', 'pay_period', 'gross_salary',
    'allowances', 'tax_deducted', 'other_deductions', None,
    'payment_mode', 'payment_status', 'notes',
]
PAYROLL_EXAMPLES = [
    [1, 'Sara Ahmed', 'Product Designer', 'Product', 'Islamabad', 'October 2026', 150000, 20000, 8000, 2000, 160000, 'Bank Transfer', 'Paid', ''],
    [2, 'Ali Raza', 'Accountant', 'Finance', 'Lahore', 'October 2026', 90000, 10000, 2500, 0, 97500, 'Cash', 'Unpaid', ''],
]


def _payroll_defaults(user):
    return {
        'department': _department(user),
        'designation': 'Employee',
        'pay_period': datetime.date.today().strftime('%B %Y'),
    }


_SIMPLE = {
    'reimbursements': ['employee_name', 'amount', 'reason', 'department', 'location', 'notes'],
    'procurement': ['item', 'vendor', 'estimated_cost', 'department', 'location', 'project', 'notes'],
    'vendor-invoices': ['vendor_name', 'amount', 'due_date', 'linked_procurement_ref', 'description', 'notes'],
    'projects': ['name', 'department', 'location', 'target_budget', 'start_date', 'end_date', 'description'],
    'client-invoices': ['client_name', 'amount', 'payment_date', 'linked_project', 'notes'],
    'budgets': ['budget_type', 'name', 'amount', 'fiscal_year', 'notes'],
}


def _simple_dataset(key, label, serializer, roles, extra, example, key_field):
    columns = _SIMPLE[key]
    headers = _simple(columns)
    return {
        'label': label, 'serializer': serializer, 'roles': roles, 'extra': extra,
        'headers': headers, 'columns': columns, 'examples': [example],
        'aliases': _aliases(headers, columns), 'key_field': key_field,
    }


DATASETS = {
    'expenses': {
        'label': 'expenses',
        'title': 'STATIONERY ITEMS & EXTRA EXPENSES REGISTER',
        'serializer': ExpenseCreateSerializer,
        'roles': None,
        'extra': _expense_extra,
        'headers': EXPENSE_HEADERS,
        'columns': EXPENSE_COLUMNS,
        'examples': EXPENSE_EXAMPLES,
        'aliases': _aliases(EXPENSE_HEADERS, EXPENSE_COLUMNS, {
            'date': 'expense_date', 'qty': 'quantity', 'category': 'category', 'remarks': 'notes',
            'total': 'amount', 'amount': 'amount',
        }),
        'defaults': lambda user: {'department': _department(user), 'category': 'Other'},
        'prepare': _prepare_expense,
        'key_field': 'description',
        'options': ['mark_approved'],
    },
    'payroll': {
        'label': 'salary sheet entries',
        'title': 'MONTHLY SALARY SHEET',
        'serializer': PayrollCreateSerializer,
        'roles': ('manager', 'cfo', 'admin'),
        'extra': _by,
        'headers': PAYROLL_HEADERS,
        'columns': PAYROLL_COLUMNS,
        'examples': PAYROLL_EXAMPLES,
        'aliases': _aliases(PAYROLL_HEADERS, PAYROLL_COLUMNS, {
            'name': 'employee_name', 'employee': 'employee_name', 'basic': 'gross_salary', 'basic_pay': 'gross_salary',
            'salary': 'gross_salary', 'gross_salary': 'gross_salary', 'tax': 'tax_deducted',
            'deductions': 'other_deductions', 'status': 'payment_status', 'pay_period': 'pay_period',
            'remarks': 'notes', 'month': 'pay_period',
        }),
        'defaults': _payroll_defaults,
        'key_field': 'employee_name',
    },
    'reimbursements': _simple_dataset(
        'reimbursements', 'reimbursements', ReimbursementCreateSerializer, None, _by,
        ['Ali Raza', 25000, 'Client visit taxi fare', 'Sales', 'Lahore', ''], 'employee_name'),
    'procurement': _simple_dataset(
        'procurement', 'purchase requests', ProcurementCreateSerializer, None, _by,
        ['Dell Latitude Laptops (x5)', 'Dell Pakistan', 1750000, 'Engineering', 'Islamabad', '', ''], 'item'),
    'vendor-invoices': _simple_dataset(
        'vendor-invoices', 'vendor invoices', VendorInvoiceCreateSerializer, None, _by,
        ['Dell Pakistan', 1750000, '2026-12-15', '', 'Laptop order', ''], 'vendor_name'),
    'projects': _simple_dataset(
        'projects', 'projects', ProjectCreateSerializer, None,
        lambda user, role, options: {'status': 'Ongoing', 'created_by': user.email},
        ['Website Revamp', 'Marketing', 'Karachi', 5000000, '2026-11-01', '2027-03-31', 'Corporate website redesign'], 'name'),
    'client-invoices': _simple_dataset(
        'client-invoices', 'client payments', ClientInvoiceCreateSerializer, None, _by,
        ['Northwind Traders', 2500000, '2026-11-10', 'GRC Platform', 'Milestone 2'], 'client_name'),
    'budgets': _simple_dataset(
        'budgets', 'budgets', BudgetSerializer, ('cfo', 'admin'), _by,
        ['department', 'Engineering', 42000000, '2026', ''], 'name'),
}

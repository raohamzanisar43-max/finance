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
import re
from decimal import Decimal, InvalidOperation

from apps.budgeting.serializers import BudgetSerializer
from apps.expenses.serializers import ExpenseCreateSerializer, ReimbursementCreateSerializer
from apps.payroll.models import DEDUCTION_FIELDS, EARNING_FIELDS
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


# ─── Payroll / "Acknowledgement Salary Sheet" ───────────────────────────────
_PAYROLL_LAYOUT = [
    # (heading, field)  '_...' = helper read by _prepare_payroll(); None = shown but computed by the server.
    ('Date', 'payment_date'), ('Employee Name', 'employee_name'), ('Cheque Number', 'cheque_number'),
    ('Cheque Date', 'cheque_date'), ('Employee Salary Cheque Acknowledgement', '_employee_ack'),
    ('Stipend Cheque Acknowledgement', '_stipend_ack'),
    ('Basic Salary', 'gross_salary'), ('Conveyance Allowance', 'allowances'),
    ('House Rent Allowance', 'house_rent'), ('Medical Allowance', 'medical_allowance'),
    ('Other Allowance', 'other_allowance'), ('Overtime / Incentive', 'overtime'),
    ('Extra Expenses', 'extra_expenses'), ('Gross Salary', '_gross_salary'),
    ('Income Tax', 'tax_deducted'), ('EOBI', 'eobi_deduction'), ('Loan / Advance Recovery', 'loan_recovery'),
    ('Leave Without Pay', 'leave_deduction'), ('Other Deductions', 'other_deductions'),
    ('Total Deductions', '_total_deductions'), ('Net Salary', None),
    ('Employee ID', 'employee_code'), ('Designation', 'designation'), ('Department', 'department'),
    ('Location', 'location'), ('Grade', 'grade'), ('Bank / Payment Reference', 'bank_reference'),
    ('Working Days / Days Paid', 'working_days'), ('Other Allowance Detail', 'other_allowance_label'),
    ('Other Deduction Detail', 'other_deduction_label'),
    ('Payment Mode', 'payment_mode'), ('Payment Status', 'payment_status'), ('Remarks', 'notes'),
]
PAYROLL_HEADERS = [heading for heading, _ in _PAYROLL_LAYOUT]
PAYROLL_COLUMNS = [field for _, field in _PAYROLL_LAYOUT]


def _example(**values):
    return [values.get(heading, '') for heading in PAYROLL_HEADERS]


PAYROLL_EXAMPLES = [
    _example(**{'Date': '01-Oct-2026', 'Employee Name': 'Sundas Qayyum', 'Cheque Number': '70378403',
                'Cheque Date': '01-Oct-2026', 'Employee Salary Cheque Acknowledgement': 'Employee Salary Cheque Acknowledgement',
                'Basic Salary': 70000, 'Conveyance Allowance': 10000, 'Gross Salary': 80000, 'Income Tax': 200,
                'Total Deductions': 200, 'Net Salary': 79800, 'Designation': 'Executive', 'Department': 'Operations',
                'Location': 'Islamabad', 'Grade': 'G3'}),
    _example(**{'Date': '01-Oct-2026', 'Employee Name': 'Maheen Javed', 'Cheque Number': '70378407',
                'Cheque Date': '01-Oct-2026', 'Stipend Cheque Acknowledgement': 'Stipend Cheque Acknowledgement',
                'Basic Salary': 15000, 'Conveyance Allowance': 5000, 'Gross Salary': 20000, 'Net Salary': 20000,
                'Designation': 'Intern', 'Department': 'Marketing', 'Location': 'Islamabad', 'Grade': 'G1'}),
]


def _fix_swapped_dates(payload):
    """
    Excel on a US-locale PC stores '1/10/2026' (1 October) as 10 January. If a payment/cheque date is
    far from the pay month but swapping day and month lands next to it, the swap is the real date.
    """
    match = _MONTH_YEAR.search(payload.get('pay_period', '') or '')
    if not match:
        return
    target = int(match.group(2)) * 12 + list(_MONTH_NAMES).index(match.group(1)[:3].lower()) + 1
    for key in ('payment_date', 'cheque_date'):
        try:
            value = datetime.date.fromisoformat(payload.get(key) or '')
        except ValueError:
            continue
        if value.day > 12:
            continue
        swapped = datetime.date(value.year, value.day, value.month)
        distance = lambda d: abs(d.year * 12 + d.month - target)
        if distance(value) > 2 and distance(swapped) <= 2:
            payload[key] = swapped.isoformat()


def _amount(text):
    return Decimal(CURRENCY_NOISE.sub('', str(text or '0')) or '0')


def _prepare_payroll(payload):
    """Turn the sheet's helper columns into model fields."""
    _fix_swapped_dates(payload)
    employee_ack = (payload.pop('_employee_ack', '') or '').strip()
    stipend_ack = (payload.pop('_stipend_ack', '') or '').strip()
    ack_type = (payload.pop('_ack_type', '') or '').strip().lower()
    if 'stipend' in ack_type:
        stipend_ack = stipend_ack or 'Stipend'
    gross = payload.pop('_gross_salary', None)

    # If a row has no Basic Salary, derive it from the sheet's Gross Salary: gross minus the
    # allowances, so a stipend paid entirely as conveyance is not counted twice.
    if not payload.get('gross_salary') and gross:
        try:
            allowances = sum(_amount(payload.get(f)) for f in EARNING_FIELDS if f not in ('gross_salary', 'extra_expenses'))
            payload['gross_salary'] = str(max(_amount(gross) - allowances, Decimal('0')))
        except InvalidOperation:
            payload['gross_salary'] = gross   # let the serializer report it

    # A sheet that only has a "Total Deductions" column: keep that figure so net pay is right.
    total_deductions = payload.pop('_total_deductions', None)
    if total_deductions and not any(payload.get(f) for f in DEDUCTION_FIELDS):
        payload['other_deductions'] = total_deductions

    if not payload.get('payee_type'):
        payload['payee_type'] = 'Stipend' if stipend_ack else 'Employee'
    if payload['payee_type'] == 'Stipend' and payload.get('designation') in (None, '', 'Employee'):
        payload['designation'] = 'Stipend'

    # A cheque number means a cheque was issued against the acknowledgement sheet.
    if payload.get('cheque_number'):
        payload.setdefault('payment_mode', 'Cheque')
        payload.setdefault('payment_status', 'Paid')
    return payload


_MONTH = re.compile(r'month\s*(?:of)?\s*[:\-]?\s*([A-Za-z]{3,9})\s*,?\s*(\d{4})?', re.I)


_MONTH_YEAR = re.compile(
    r'\b(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?\s*[-,]?\s*(\d{4})\b', re.I)
_MONTH_ONLY = re.compile(
    r'\b(january|february|march|april|may|june|july|august|september|october|november|december)\b', re.I)
_MONTH_NAMES = {m[:3].lower(): m for m in (
    'January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September',
    'October', 'November', 'December')}


def _payroll_context(banner_cells):
    """Read the pay month from 'Month of September 2026' or a name like 'Salary Sep 2026'."""
    for cell in banner_cells:
        match = _MONTH.search(cell)
        if match and match.group(1)[:3].lower() in _MONTH_NAMES:
            month = _MONTH_NAMES[match.group(1)[:3].lower()]
            year = match.group(2) or str(datetime.date.today().year)
            return {'pay_period': f'{month} {year}'}
    for cell in banner_cells:
        match = _MONTH_YEAR.search(cell)
        if match:
            return {'pay_period': f'{_MONTH_NAMES[match.group(1)[:3].lower()]} {match.group(2)}'}
    # Sheet named only by month ("Salary Sheet OF September"): assume the current year.
    for cell in reversed(banner_cells):
        match = _MONTH_ONLY.search(cell)
        if match:
            return {'pay_period': f'{_MONTH_NAMES[match.group(1)[:3].lower()]} {datetime.date.today().year}'}
    return {}


def _payroll_extra(user, role, options):
    extra = {'created_by': user.email}
    # CFO/Admin can load a salary sheet that has already been paid in one step.
    if options.get('mark_paid') and role in ('cfo', 'admin'):
        extra.update(payment_status='Paid')
    return extra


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
            'total': 'amount', 'amount': 'amount', 'name': 'paid_by',
        }),
        'defaults': lambda user: {'department': _department(user), 'category': 'Other'},
        'prepare': _prepare_expense,
        'key_field': 'description',
        'options': ['mark_approved'],
        'info_line': True,
        'required_extra': ['amount'],
        'satisfied_by': {'amount': ['quantity', 'unit_price']},
        'sum_columns': (7,),
        'label_column': 3,
    },
    'payroll': {
        'label': 'salary sheet entries',
        'title': 'ACKNOWLEDGEMENT SALARY SHEET',
        'subtitle': 'Month of September 2026',
        'serializer': PayrollCreateSerializer,
        'roles': ('manager', 'cfo', 'admin'),
        'extra': _payroll_extra,
        'options': ['mark_paid'],
        'headers': PAYROLL_HEADERS,
        'columns': PAYROLL_COLUMNS,
        'examples': PAYROLL_EXAMPLES,
        'aliases': _aliases(PAYROLL_HEADERS, PAYROLL_COLUMNS, {
            'name': 'employee_name', 'employee': 'employee_name', 'basic': 'gross_salary', 'basic_pay': 'gross_salary',
            'salary': 'gross_salary', 'gross_salary': '_gross_salary', 'tax': 'tax_deducted',
            'deductions': 'other_deductions', 'status': 'payment_status', 'month': 'pay_period',
            'remarks': 'notes', 'conveyance': 'allowances', 'allowance': 'allowances', 'date': 'payment_date',
            'cheque_no': 'cheque_number', 'cheque': 'cheque_number', 'acknowledgement_type': '_ack_type',
        }),
        'carry': ['_employee_ack', '_stipend_ack', '_gross_salary', '_total_deductions', '_ack_type'],
        'fallback_for': {'gross_salary': '_gross_salary'},
        'defaults': _payroll_defaults,
        'context': _payroll_context,
        'prepare': _prepare_payroll,
        'key_field': 'employee_name',
        'require_any': [*EARNING_FIELDS, '_gross_salary', 'tax_deducted'],
        'sum_columns': tuple(range(6, 21)),
        'label_column': 1,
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


# ─── Everyday spreadsheet vocabulary ────────────────────────────────────────
# Teams name columns in their own way ("Particulars", "Staff Name", "Chq No"). Each word below is
# accepted as an alias for the field, unless the dataset already maps that word to something else.
EXPENSE_SYNONYMS = {
    'description': ['particulars', 'details', 'detail', 'item', 'items', 'item_name', 'expense', 'expense_detail',
                    'expense_details', 'narration', 'purpose', 'nature_of_expense', 'description_of_expense', 'work'],
    'amount': ['amount', 'total', 'total_amount', 'debit', 'cost', 'expense_amount', 'value', 'payment',
               'net_amount', 'bill_amount', 'rs'],
    'expense_date': ['date', 'dated', 'transaction_date', 'bill_date', 'expense_date', 'day'],
    'category': ['category', 'type', 'head', 'expense_head', 'expense_type', 'nature', 'account_head'],
    'quantity': ['qty', 'quantity', 'nos', 'pcs', 'units'],
    'unit_price': ['rate', 'unit_cost', 'per_unit', 'price', 'unit_rate'],
    'notes': ['remarks', 'remark', 'note', 'notes', 'comments', 'comment'],
    'payment_mode': ['mode', 'payment_method', 'method', 'paid_via', 'payment_type'],
    'department': ['dept', 'department', 'section'],
    'project': ['project', 'job', 'site', 'cost_centre', 'cost_center'],
    'requested_by': ['requested_by', 'requester', 'requisition_by'],
    'approved_by': ['approved_by', 'approver', 'authorised_by', 'authorized_by'],
    'paid_by': ['paid_by', 'spent_by', 'expense_paid_by', 'person'],
}
PAYROLL_SYNONYMS = {
    'employee_name': ['name', 'employee', 'staff', 'staff_name', 'emp_name', 'employee_name', 'full_name', 'member'],
    'gross_salary': ['basic', 'basic_pay', 'basic_salary', 'salary', 'pay', 'monthly_salary', 'base_salary',
                     'base_pay'],
    'allowances': ['allowance', 'allowances', 'conveyance', 'conveyance_allowance', 'ta', 'da', 'benefits',
                   'travel_allowance', 'transport_allowance', 'fuel_allowance', 'transport_fuel_allowance'],
    'house_rent': ['house_rent', 'house_rent_allowance', 'hra'],
    'medical_allowance': ['medical', 'medical_allowance'],
    'other_allowance': ['other_allowance', 'other_allowances'],
    'overtime': ['overtime', 'incentive', 'overtime_incentive', 'bonus'],
    'tax_deducted': ['tax', 'income_tax', 'w_h_tax', 'wht', 'tax_deduction', 'tax_deducted', 'withholding_tax',
                     'income_tax_withholding_tax'],
    'eobi_deduction': ['eobi', 'statutory_deduction', 'eobi_statutory_deduction'],
    'loan_recovery': ['advance', 'loan', 'salary_advance', 'loan_recovery', 'loan_salary_advance_recovery'],
    'leave_deduction': ['leave_without_pay', 'lwp', 'absence', 'absent_deduction', 'leave_deduction',
                        'leave_without_pay_absence'],
    'other_deductions': ['deductions', 'deduction', 'other_deductions', 'other_deduction'],
    '_total_deductions': ['total_deductions', 'total_deduction'],
    'grade': ['grade', 'pay_grade'],
    'employee_code': ['employee_id', 'emp_id', 'employee_code', 'emp_code'],
    'bank_reference': ['bank', 'bank_payment_reference', 'payment_reference', 'account_number'],
    'working_days': ['working_days', 'days_paid', 'working_days_days_paid'],
    'pay_period': ['month', 'period', 'salary_month', 'for_month', 'pay_month', 'pay_period'],
    'designation': ['designation', 'position', 'title', 'role', 'job_title', 'post'],
    'department': ['department', 'dept'],
    'cheque_number': ['cheque', 'cheque_no', 'cheque_number', 'check_no', 'check_number', 'chq_no', 'chq', 'cheque_num'],
    'cheque_date': ['cheque_date', 'check_date', 'chq_date'],
    'payment_date': ['date', 'paid_date', 'payment_date', 'pay_date'],
    'payment_mode': ['mode', 'payment_method', 'payment_mode'],
    'payment_status': ['status', 'paid_status', 'payment_status'],
    'notes': ['remarks', 'remark', 'note', 'notes', 'comments'],
}


def _merge_synonyms(dataset, synonyms):
    aliases = dataset['aliases']
    for field, words in synonyms.items():
        for word in words:
            aliases.setdefault(_header_key(word), field)


_merge_synonyms(DATASETS['expenses'], EXPENSE_SYNONYMS)
_merge_synonyms(DATASETS['payroll'], PAYROLL_SYNONYMS)

# What an unlabelled column most likely holds, judged from its data (used only to pre-fill the mapping screen).
DATASETS['expenses'].update({
    'infer': {'date': 'expense_date', 'money': 'amount', 'text_long': 'description'},
    'infer_money_pick': 'last',
})
DATASETS['payroll'].update({
    'infer': {'date': 'payment_date', 'money': 'gross_salary', 'text': 'employee_name', 'text_long': 'employee_name'},
    'infer_money_pick': 'first',
})


for _key, _dataset in DATASETS.items():
    _dataset['key'] = _key

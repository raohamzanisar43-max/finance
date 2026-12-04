"""
Finance Portal — Excel exports laid out like the team's registers.

Each exporter returns (headers, rows, options) for `xlsx.build_workbook`.
"""
import datetime

from apps.customfields.services import active_fields
from apps.expenses.models import Expense
from apps.payroll.models import DEDUCTION_FIELDS, PayrollEntry

from .datasets import EXPENSE_HEADERS, PAYROLL_HEADERS

EMPLOYEE_ACK = 'Employee Salary Cheque Acknowledgement'
STIPEND_ACK = 'Stipend Cheque Acknowledgement'


def _num(value):
    """Blank instead of 0 for optional money columns, as on the paper sheet."""
    return float(value) if value else None


def _num_always(value):
    return float(value or 0)


def _custom_cells(dataset, records):
    """Headers and per-record values of the admin-defined columns (numbers stay numbers in Excel)."""
    fields = active_fields(dataset)

    def cell(field, record):
        value = (record.extra or {}).get(field.key)
        if value in (None, ''):
            return None
        if field.field_type == 'number':
            try:
                return float(value)
            except ValueError:
                return value
        if field.field_type == 'date':
            try:
                return datetime.date.fromisoformat(value)
            except ValueError:
                return value
        return value

    return [f.label for f in fields], [[cell(f, r) for f in fields] for r in records]


def payroll_export(period=None):
    qs = PayrollEntry.objects.all().order_by('payment_date', 'employee_name', 'id')
    if period:
        qs = qs.filter(pay_period__iexact=period)
    records = list(qs)
    rows = []
    for e in records:
        deductions = sum(float(getattr(e, f) or 0) for f in DEDUCTION_FIELDS)
        rows.append([
            e.payment_date, e.employee_name, e.cheque_number, e.cheque_date,
            EMPLOYEE_ACK if e.payee_type == 'Employee' else '',
            STIPEND_ACK if e.payee_type == 'Stipend' else '',
            float(e.gross_salary), _num(e.allowances), _num(e.house_rent), _num(e.medical_allowance),
            _num(e.other_allowance), _num(e.overtime), _num(e.extra_expenses),
            _num_always(e.net_salary) + deductions,             # gross as recorded on the entry
            _num(e.tax_deducted), _num(e.eobi_deduction), _num(e.loan_recovery), _num(e.leave_deduction),
            _num(e.other_deductions), _num(deductions), _num_always(e.net_salary),
            e.employee_code, e.designation, e.department, e.location, e.grade, e.bank_reference, e.working_days,
            e.other_allowance_label, e.other_deduction_label, e.payment_mode, e.payment_status, e.notes,
        ])
    labels, extras = _custom_cells('payroll', records)
    rows = [row + extra for row, extra in zip(rows, extras)]
    options = {
        'title': 'ACKNOWLEDGEMENT SALARY SHEET',
        'subtitle': f'Month of {period}' if period else 'All Periods',
        'sum_columns': tuple(range(6, 21)),
        'label_column': 1,
        'sheet_name': 'Salary Sheet',
    }
    return list(PAYROLL_HEADERS) + labels, rows, options


def expense_export(period=None):
    """period: 'YYYY-MM' to export a single month."""
    qs = Expense.objects.all().order_by('expense_date', 'id')
    label = 'All Months'
    if period:
        try:
            year, month = (int(part) for part in period.split('-'))
            qs = qs.filter(expense_date__year=year, expense_date__month=month)
            label = datetime.date(year, month, 1).strftime('%B %Y')
        except ValueError:
            pass
    records = list(qs)
    rows = []
    for number, e in enumerate(records, start=1):
        rows.append([
            number, e.expense_date, e.category, e.description,
            float(e.quantity) if e.quantity is not None else None, e.unit,
            float(e.unit_price) if e.unit_price is not None else None, float(e.amount),
            e.paid_by, e.requested_by, e.approved_by, e.payment_mode, e.non_payment_mode, e.notes,
            e.department, e.project,
        ])
    labels, extras = _custom_cells('expenses', records)
    rows = [row + extra for row, extra in zip(rows, extras)]
    options = {
        'title': 'STATIONERY ITEMS & EXTRA EXPENSES REGISTER',
        'subtitle': f'Month: {label}',
        'sum_columns': (7,),
        'label_column': 3,
        'sheet_name': 'Expenses',
    }
    return list(EXPENSE_HEADERS) + labels, rows, options


EXPORTERS = {
    'payroll': (payroll_export, ('manager', 'cfo', 'admin')),
    'expenses': (expense_export, None),
}

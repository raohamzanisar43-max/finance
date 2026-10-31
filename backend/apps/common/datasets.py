"""
Finance Portal — registry of datasets that can be bulk-imported from CSV / Excel.

`roles` mirrors who may create a single record of that type through the normal
forms (None = any signed-in user), so importing never grants extra power.
"""
from apps.budgeting.serializers import BudgetSerializer
from apps.expenses.serializers import ExpenseCreateSerializer, ReimbursementCreateSerializer
from apps.payroll.serializers import PayrollCreateSerializer
from apps.procurement.serializers import ProcurementCreateSerializer, VendorInvoiceCreateSerializer
from apps.projects.serializers import ClientInvoiceCreateSerializer, ProjectCreateSerializer


def _by(user, role):
    return {'created_by': user.email}


DATASETS = {
    'expenses': {
        'label': 'expenses',
        'serializer': ExpenseCreateSerializer,
        'roles': None,
        'extra': lambda user, role: {'created_by': user.email, 'created_by_role': role},
        'columns': ['category', 'description', 'amount', 'department', 'location', 'project', 'notes'],
        'example': ['Software Licenses', 'Annual GitHub seats', '4060000', 'Engineering', 'Islamabad', 'Cloud Infrastructure Upgrade', ''],
    },
    'reimbursements': {
        'label': 'reimbursements',
        'serializer': ReimbursementCreateSerializer,
        'roles': None,
        'extra': _by,
        'columns': ['employee_name', 'amount', 'reason', 'department', 'location', 'notes'],
        'example': ['Ali Raza', '25000', 'Client visit taxi fare', 'Sales', 'Lahore', ''],
    },
    'procurement': {
        'label': 'purchase requests',
        'serializer': ProcurementCreateSerializer,
        'roles': None,
        'extra': _by,
        'columns': ['item', 'vendor', 'estimated_cost', 'department', 'location', 'project', 'notes'],
        'example': ['Dell Latitude Laptops (x5)', 'Dell Pakistan', '1750000', 'Engineering', 'Islamabad', '', ''],
    },
    'vendor-invoices': {
        'label': 'vendor invoices',
        'serializer': VendorInvoiceCreateSerializer,
        'roles': None,
        'extra': _by,
        'columns': ['vendor_name', 'amount', 'due_date', 'linked_procurement_ref', 'description', 'notes'],
        'example': ['Dell Pakistan', '1750000', '2026-12-15', '', 'Laptop order', ''],
    },
    'payroll': {
        'label': 'payroll entries',
        'serializer': PayrollCreateSerializer,
        'roles': ('manager', 'cfo', 'admin'),
        'extra': _by,
        'columns': ['employee_name', 'designation', 'department', 'location', 'gross_salary', 'pay_period', 'notes'],
        'example': ['Sara Ahmed', 'Product Designer', 'Product', 'Islamabad', '180000', 'November 2026', ''],
    },
    'projects': {
        'label': 'projects',
        'serializer': ProjectCreateSerializer,
        'roles': None,
        'extra': lambda user, role: {'status': 'Ongoing', 'created_by': user.email},
        'columns': ['name', 'department', 'location', 'target_budget', 'start_date', 'end_date', 'description'],
        'example': ['Website Revamp', 'Marketing', 'Karachi', '5000000', '2026-11-01', '2027-03-31', 'Corporate website redesign'],
    },
    'client-invoices': {
        'label': 'client payments',
        'serializer': ClientInvoiceCreateSerializer,
        'roles': None,
        'extra': _by,
        'columns': ['client_name', 'amount', 'payment_date', 'linked_project', 'notes'],
        'example': ['Northwind Traders', '2500000', '2026-11-10', 'GRC Platform', 'Milestone 2'],
    },
    'budgets': {
        'label': 'budgets',
        'serializer': BudgetSerializer,
        'roles': ('cfo', 'admin'),
        'extra': _by,
        'columns': ['budget_type', 'name', 'amount', 'fiscal_year', 'notes'],
        'example': ['department', 'Engineering', '42000000', '2026', ''],
    },
}

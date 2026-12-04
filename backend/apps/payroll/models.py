"""Finance Portal — Payroll Service Models"""
from decimal import Decimal

from django.db import models

from apps.common.helpers import next_ref_id


def _money(help_text):
    return models.DecimalField(max_digits=12, decimal_places=2, default=0, help_text=help_text)


# Net salary = sum(EARNING_FIELDS) - sum(DEDUCTION_FIELDS), exactly as laid out on the salary slip.
EARNING_FIELDS = ('gross_salary', 'house_rent', 'medical_allowance', 'allowances', 'other_allowance',
                  'overtime', 'extra_expenses')
DEDUCTION_FIELDS = ('tax_deducted', 'eobi_deduction', 'loan_recovery', 'leave_deduction', 'other_deductions')


class PayrollEntry(models.Model):
    ref_id        = models.CharField(max_length=20, unique=True, editable=False)
    employee_name = models.CharField(max_length=200)
    designation   = models.CharField(max_length=200)
    department    = models.CharField(max_length=100)
    location      = models.CharField(max_length=150, blank=True)
    gross_salary  = models.DecimalField(max_digits=12, decimal_places=2, help_text='Basic salary')
    allowances    = models.DecimalField(max_digits=12, decimal_places=2, default=0, help_text='Transport / fuel (conveyance) allowance')
    house_rent        = _money('House rent allowance')
    medical_allowance = _money('Medical allowance')
    other_allowance   = _money('Other allowance')
    other_allowance_label = models.CharField(max_length=100, blank=True)
    overtime          = _money('Overtime / incentive')
    eobi_deduction    = _money('EOBI / statutory deduction')
    loan_recovery     = _money('Loan / salary advance recovery')
    leave_deduction   = _money('Leave without pay / absence')
    other_deduction_label = models.CharField(max_length=100, blank=True)
    employee_code     = models.CharField(max_length=40, blank=True)
    grade             = models.CharField(max_length=30, blank=True)
    bank_reference    = models.CharField(max_length=150, blank=True, help_text='Bank / payment reference')
    working_days      = models.CharField(max_length=30, blank=True, help_text='Working days / days paid')
    extra_expenses = models.DecimalField(max_digits=12, decimal_places=2, default=0,
                                         help_text='Expenses claimed by the employee; reimbursed with the salary (added to net pay)')
    pay_period    = models.CharField(max_length=50)
    net_salary    = models.DecimalField(max_digits=12, decimal_places=2, null=True, blank=True)
    tax_deducted  = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    other_deductions = models.DecimalField(max_digits=12, decimal_places=2, default=0, help_text='Any other deduction')
    payment_mode  = models.CharField(max_length=50, blank=True)
    payee_type    = models.CharField(max_length=20, default='Employee',
                                     choices=[('Employee', 'Employee'), ('Stipend', 'Stipend')])
    payment_date  = models.DateField(null=True, blank=True)
    cheque_number = models.CharField(max_length=40, blank=True)
    cheque_date   = models.DateField(null=True, blank=True)
    payment_status = models.CharField(max_length=20, default='Unpaid', choices=[('Unpaid', 'Unpaid'), ('Paid', 'Paid')])
    notes         = models.TextField(blank=True)
    extra         = models.JSONField(default=dict, blank=True, help_text='Admin-defined custom columns')
    created_by    = models.CharField(max_length=200, default='Finance Staff')
    created_at    = models.DateTimeField(auto_now_add=True)
    updated_at    = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = 'payroll'
        ordering = ['-created_at']

    def __str__(self):
        return f'{self.ref_id} — {self.employee_name} ({self.pay_period})'

    def save(self, *args, **kwargs):
        if not self.ref_id:
            self.ref_id = next_ref_id(PayrollEntry, 'PAY', 4001, 0)
        # Net pay is always derived so an edited figure can never leave a stale total behind.
        total = lambda names: sum((Decimal(getattr(self, n) or 0) for n in names), Decimal('0'))
        self.net_salary = total(EARNING_FIELDS) - total(DEDUCTION_FIELDS)
        super().save(*args, **kwargs)

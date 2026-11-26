"""Finance Portal — Payroll Service Models"""
from decimal import Decimal

from django.db import models

from apps.common.helpers import next_ref_id


class PayrollEntry(models.Model):
    ref_id        = models.CharField(max_length=20, unique=True, editable=False)
    employee_name = models.CharField(max_length=200)
    designation   = models.CharField(max_length=200)
    department    = models.CharField(max_length=100)
    location      = models.CharField(max_length=150, blank=True)
    gross_salary  = models.DecimalField(max_digits=12, decimal_places=2, help_text='Basic salary')
    allowances    = models.DecimalField(max_digits=12, decimal_places=2, default=0, help_text='Conveyance allowance')
    extra_expenses = models.DecimalField(max_digits=12, decimal_places=2, default=0,
                                         help_text='Expenses claimed by the employee; reimbursed with the salary (added to net pay)')
    pay_period    = models.CharField(max_length=50)
    net_salary    = models.DecimalField(max_digits=12, decimal_places=2, null=True, blank=True)
    tax_deducted  = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    other_deductions = models.DecimalField(max_digits=12, decimal_places=2, default=0, help_text='Advances, loans, absences')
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
        self.net_salary = (Decimal(self.gross_salary) + Decimal(self.allowances or 0) + Decimal(self.extra_expenses or 0)
                           - Decimal(self.tax_deducted or 0) - Decimal(self.other_deductions or 0))
        super().save(*args, **kwargs)

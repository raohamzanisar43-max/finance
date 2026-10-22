"""Finance Portal — Payroll Service Models"""
from decimal import Decimal

from django.db import models

from apps.common.helpers import next_ref_id

TAX_RATE = Decimal('0.20')


class PayrollEntry(models.Model):
    ref_id        = models.CharField(max_length=20, unique=True, editable=False)
    employee_name = models.CharField(max_length=200)
    designation   = models.CharField(max_length=200)
    department    = models.CharField(max_length=100)
    location      = models.CharField(max_length=150, blank=True)
    gross_salary  = models.DecimalField(max_digits=12, decimal_places=2)
    pay_period    = models.CharField(max_length=50)
    net_salary    = models.DecimalField(max_digits=12, decimal_places=2, null=True, blank=True)
    tax_deducted  = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    notes         = models.TextField(blank=True)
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
        # Net pay is always derived from gross (simplified flat 20% tax), so an
        # edited gross salary can never leave stale tax/net figures behind.
        self.tax_deducted = (Decimal(self.gross_salary) * TAX_RATE).quantize(Decimal('0.01'))
        self.net_salary   = Decimal(self.gross_salary) - self.tax_deducted
        super().save(*args, **kwargs)

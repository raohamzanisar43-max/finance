"""Finance Portal — Budgeting Service Models"""
from django.db import models

from apps.common.helpers import next_ref_id


class Budget(models.Model):
    TYPE_CHOICES = [
        ('department', 'Department'),
        ('location',   'Location'),
        ('project',    'Project'),
    ]

    ref_id      = models.CharField(max_length=20, unique=True, editable=False)
    budget_type = models.CharField(max_length=20, choices=TYPE_CHOICES, default='department')
    name        = models.CharField(max_length=200)
    amount      = models.DecimalField(max_digits=14, decimal_places=2)
    fiscal_year = models.CharField(max_length=10, default='2026')
    notes       = models.TextField(blank=True)
    created_by  = models.CharField(max_length=200, default='CFO')
    created_at  = models.DateTimeField(auto_now_add=True)
    updated_at  = models.DateTimeField(auto_now=True)

    class Meta:
        db_table    = 'budgets'
        ordering    = ['budget_type', 'name']
        unique_together = [['budget_type', 'name', 'fiscal_year']]

    def __str__(self):
        return f'{self.ref_id} — {self.budget_type}/{self.name} Rs {self.amount}'

    def save(self, *args, **kwargs):
        if not self.ref_id:
            self.ref_id = next_ref_id(Budget, 'BGD', 1, 2)
        super().save(*args, **kwargs)

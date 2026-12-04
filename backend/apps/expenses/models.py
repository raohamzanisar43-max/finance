"""Finance Portal — Expenses Service Models"""
import datetime

from django.db import models

from apps.common.helpers import next_ref_id


class Expense(models.Model):
    STATUS_CHOICES = [
        ('Pending',  'Pending'),
        ('Approved', 'Approved'),
        ('Rejected', 'Rejected'),
    ]
    APPROVAL_CHOICES = [
        ('Pending',  'Pending'),
        ('Approved', 'Approved'),
        ('Rejected', 'Rejected'),
    ]
    CATEGORY_CHOICES = [
        ('Software Licenses',       'Software Licenses'),
        ('Hardware & Equipment',    'Hardware & Equipment'),
        ('Travel & Lodging',        'Travel & Lodging'),
        ('Office Supplies',         'Office Supplies'),
        ('Client Entertainment',    'Client Entertainment'),
        ('Events & Conferences',    'Events & Conferences'),
        ('Professional Services',   'Professional Services'),
        ('Subscriptions',           'Subscriptions'),
        ('Stationery',              'Stationery'),
        ('Extra Expense',           'Extra Expense'),
        ('Reimbursement',           'Reimbursement'),
        ('Other',                   'Other'),
    ]

    ref_id           = models.CharField(max_length=20, unique=True, editable=False)
    category         = models.CharField(max_length=100, choices=CATEGORY_CHOICES)
    description      = models.TextField()
    amount           = models.DecimalField(max_digits=12, decimal_places=2)
    department       = models.CharField(max_length=100)
    location         = models.CharField(max_length=150, blank=True)
    project          = models.CharField(max_length=200, blank=True)
    # Expense-register columns
    expense_date     = models.DateField(default=datetime.date.today)
    quantity         = models.DecimalField(max_digits=10, decimal_places=2, null=True, blank=True)
    unit             = models.CharField(max_length=30, blank=True)
    unit_price       = models.DecimalField(max_digits=12, decimal_places=2, null=True, blank=True)
    paid_by          = models.CharField(max_length=200, blank=True, help_text='Person who paid out of pocket')
    requested_by     = models.CharField(max_length=200, blank=True)
    approved_by      = models.CharField(max_length=200, blank=True)
    payment_mode     = models.CharField(max_length=50, blank=True)
    non_payment_mode = models.CharField(max_length=50, blank=True, help_text='e.g. Not Paid')
    extra            = models.JSONField(default=dict, blank=True, help_text='Admin-defined custom columns')
    receipt          = models.TextField(blank=True, help_text='Base64 or URL of receipt image')
    notes            = models.TextField(blank=True)

    status           = models.CharField(max_length=20, choices=STATUS_CHOICES, default='Pending')
    manager_approval = models.CharField(max_length=20, choices=APPROVAL_CHOICES, default='Pending')
    cfo_approval     = models.CharField(max_length=20, choices=APPROVAL_CHOICES, default='Pending')

    # Audit — stored as strings since this is a separate service from auth
    created_by       = models.CharField(max_length=200, default='Finance Staff')
    created_by_role  = models.CharField(max_length=20, default='staff')
    created_at       = models.DateTimeField(auto_now_add=True)
    updated_at       = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = 'expenses'
        ordering = ['-created_at']

    def __str__(self):
        return f'{self.ref_id} — {self.category} Rs {self.amount}'

    def save(self, *args, **kwargs):
        if not self.ref_id:
            self.ref_id = next_ref_id(Expense, 'EXP', 1001, 0)
        super().save(*args, **kwargs)


class Reimbursement(models.Model):
    STATUS_CHOICES = [
        ('Pending',  'Pending'),
        ('Approved', 'Approved'),
        ('Paid',     'Paid'),
        ('Rejected', 'Rejected'),
    ]

    ref_id         = models.CharField(max_length=20, unique=True, editable=False)
    employee_name  = models.CharField(max_length=200)
    amount         = models.DecimalField(max_digits=10, decimal_places=2)
    reason         = models.TextField()
    receipt        = models.TextField(blank=True)
    department     = models.CharField(max_length=100, blank=True)
    location       = models.CharField(max_length=150, blank=True)
    notes          = models.TextField(blank=True)

    status         = models.CharField(max_length=20, choices=STATUS_CHOICES, default='Pending')
    paid_date      = models.DateField(null=True, blank=True)

    created_by     = models.CharField(max_length=200, default='Finance Staff')
    created_at     = models.DateTimeField(auto_now_add=True)
    updated_at     = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = 'reimbursements'
        ordering = ['-created_at']

    def __str__(self):
        return f'{self.ref_id} — {self.employee_name} Rs {self.amount}'

    def save(self, *args, **kwargs):
        if not self.ref_id:
            self.ref_id = next_ref_id(Reimbursement, 'RMB', 2001, 0)
        super().save(*args, **kwargs)

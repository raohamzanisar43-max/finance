"""Finance Portal — Procurement Service Models"""
from django.db import models


class Procurement(models.Model):
    STATUS_CHOICES = [
        ('Pending Approval', 'Pending Approval'),
        ('Approved',         'Approved'),
        ('Ordered',          'Ordered'),
        ('Delivered',        'Delivered'),
        ('Rejected',         'Rejected'),
    ]
    FULFILLMENT_CHOICES = [
        ('Pending',   'Pending'),
        ('Ordered',   'Ordered'),
        ('Delivered', 'Delivered'),
    ]

    ref_id             = models.CharField(max_length=20, unique=True, editable=False)
    item               = models.CharField(max_length=300)
    vendor             = models.CharField(max_length=200)
    estimated_cost     = models.DecimalField(max_digits=12, decimal_places=2)
    department         = models.CharField(max_length=100, blank=True)
    location           = models.CharField(max_length=150, blank=True)
    project            = models.CharField(max_length=200, blank=True)
    notes              = models.TextField(blank=True)

    status             = models.CharField(max_length=30, choices=STATUS_CHOICES, default='Pending Approval')
    cfo_approval       = models.CharField(max_length=20, default='Pending')
    fulfillment_status = models.CharField(max_length=20, choices=FULFILLMENT_CHOICES, default='Pending')

    created_by         = models.CharField(max_length=200, default='Finance Staff')
    created_at         = models.DateTimeField(auto_now_add=True)
    updated_at         = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = 'procurement'
        ordering = ['-created_at']

    def __str__(self):
        return f'{self.ref_id} — {self.item}'

    def save(self, *args, **kwargs):
        if not self.ref_id:
            count = Procurement.objects.count() + 3001
            self.ref_id = f'PRC-{count}'
        super().save(*args, **kwargs)


class VendorInvoice(models.Model):
    STATUS_CHOICES = [
        ('Unpaid',  'Unpaid'),
        ('Paid',    'Paid'),
        ('Overdue', 'Overdue'),
    ]

    ref_id                  = models.CharField(max_length=20, unique=True, editable=False)
    vendor_name             = models.CharField(max_length=200)
    amount                  = models.DecimalField(max_digits=12, decimal_places=2)
    due_date                = models.DateField()
    status                  = models.CharField(max_length=20, choices=STATUS_CHOICES, default='Unpaid')
    linked_procurement_ref  = models.CharField(max_length=20, blank=True)
    description             = models.TextField(blank=True)
    notes                   = models.TextField(blank=True)

    created_by              = models.CharField(max_length=200, default='Finance Staff')
    created_at              = models.DateTimeField(auto_now_add=True)
    updated_at              = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = 'vendor_invoices'
        ordering = ['-created_at']

    def __str__(self):
        return f'{self.ref_id} — {self.vendor_name} ${self.amount}'

    def save(self, *args, **kwargs):
        if not self.ref_id:
            count = VendorInvoice.objects.count() + 5001
            self.ref_id = f'INV-{count}'
        super().save(*args, **kwargs)

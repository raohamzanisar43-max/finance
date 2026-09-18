"""Finance Portal — Projects Service Models"""
from django.db import models


class Project(models.Model):
    STATUS_CHOICES = [
        ('Planning',   'Planning'),
        ('Ongoing',    'Ongoing'),
        ('On Hold',    'On Hold'),
        ('Completed',  'Completed'),
        ('Cancelled',  'Cancelled'),
    ]

    ref_id        = models.CharField(max_length=20, unique=True, editable=False)
    name          = models.CharField(max_length=300)
    department    = models.CharField(max_length=100)
    location      = models.CharField(max_length=150, blank=True)
    target_budget = models.DecimalField(max_digits=14, decimal_places=2, default=0)
    start_date    = models.DateField()
    end_date      = models.DateField(null=True, blank=True)
    status        = models.CharField(max_length=20, choices=STATUS_CHOICES, default='Ongoing')
    description   = models.TextField(blank=True)
    created_by    = models.CharField(max_length=200, default='Finance Staff')
    created_at    = models.DateTimeField(auto_now_add=True)
    updated_at    = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = 'projects'
        ordering = ['-created_at']

    def __str__(self):
        return f'{self.ref_id} — {self.name}'

    def save(self, *args, **kwargs):
        if not self.ref_id:
            count = Project.objects.count() + 101
            self.ref_id = f'PRJ-{count}'
        super().save(*args, **kwargs)


class ClientInvoice(models.Model):
    ref_id         = models.CharField(max_length=20, unique=True, editable=False)
    client_name    = models.CharField(max_length=200)
    amount         = models.DecimalField(max_digits=14, decimal_places=2)
    payment_date   = models.DateField()
    linked_project = models.CharField(max_length=300, blank=True)
    notes          = models.TextField(blank=True)
    created_by     = models.CharField(max_length=200, default='Finance Staff')
    created_at     = models.DateTimeField(auto_now_add=True)
    updated_at     = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = 'client_invoices'
        ordering = ['-created_at']

    def __str__(self):
        return f'{self.ref_id} — {self.client_name} ${self.amount}'

    def save(self, *args, **kwargs):
        if not self.ref_id:
            count = ClientInvoice.objects.count() + 6001
            self.ref_id = f'CLI-{count}'
        super().save(*args, **kwargs)

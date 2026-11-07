"""Finance Portal — admin-defined extra columns for the Expenses and Payroll sheets."""
from django.db import models


class CustomField(models.Model):
    DATASETS = [('expenses', 'Expenses'), ('payroll', 'Payroll')]
    TYPES = [('text', 'Text'), ('number', 'Number'), ('date', 'Date'), ('yesno', 'Yes / No')]

    dataset    = models.CharField(max_length=20, choices=DATASETS)
    key        = models.SlugField(max_length=60, help_text='Stable internal name; never changes after creation')
    label      = models.CharField(max_length=60, help_text='Column heading shown to users and used in Excel')
    field_type = models.CharField(max_length=10, choices=TYPES, default='text')
    required   = models.BooleanField(default=False, help_text='Required for new entries')
    active     = models.BooleanField(default=True, help_text='Archived columns are hidden but keep their data')
    created_by = models.CharField(max_length=200, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'custom_fields'
        ordering = ['dataset', 'id']
        unique_together = [('dataset', 'key')]

    def __str__(self):
        return f'{self.dataset}: {self.label} ({self.field_type})'

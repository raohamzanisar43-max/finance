"""Finance Portal — payment proofs & supporting documents (cheques, Easypaisa/bank slips, receipts)."""
import uuid

from django.conf import settings
from django.db import models


def upload_path(instance, filename):
    """Random server-side name: the client's filename is never used on disk."""
    extension = filename.rsplit('.', 1)[-1].lower() if '.' in filename else 'bin'
    return f'attachments/{instance.record_type}/{uuid.uuid4().hex}.{extension}'


class Attachment(models.Model):
    RECORD_TYPES = [
        ('expense', 'Expense'),
        ('reimbursement', 'Reimbursement'),
        ('vendor-invoice', 'Vendor invoice'),
        ('procurement', 'Purchase request'),
        ('client-invoice', 'Client payment'),
        ('payroll', 'Salary entry'),
    ]
    KINDS = [
        ('Cheque', 'Cheque'),
        ('Easypaisa', 'Easypaisa'),
        ('JazzCash', 'JazzCash'),
        ('Bank Transfer', 'Bank Transfer'),
        ('Payment Slip', 'Payment Slip'),
        ('Receipt', 'Receipt'),
        ('Invoice', 'Invoice'),
        ('Other', 'Other'),
    ]

    record_type   = models.CharField(max_length=20, choices=RECORD_TYPES)
    record_id     = models.PositiveIntegerField()
    kind          = models.CharField(max_length=20, choices=KINDS, default='Other')
    reference     = models.CharField(max_length=100, blank=True, help_text='Cheque no. / transaction ID')
    description   = models.CharField(max_length=255, blank=True)
    file          = models.FileField(upload_to=upload_path)
    original_name = models.CharField(max_length=255)
    content_type  = models.CharField(max_length=60)
    size          = models.PositiveIntegerField()
    uploaded_by   = models.ForeignKey(settings.AUTH_USER_MODEL, null=True, on_delete=models.SET_NULL,
                                      related_name='attachments')
    created_at    = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'attachments'
        ordering = ['-created_at', '-id']
        indexes = [models.Index(fields=['record_type', 'record_id'])]

    def __str__(self):
        return f'{self.record_type}#{self.record_id} {self.kind} {self.original_name}'

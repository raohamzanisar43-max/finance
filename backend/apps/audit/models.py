"""Finance Portal — Audit Service Models"""
from django.db import models

from apps.common.helpers import next_ref_id


class AuditLog(models.Model):
    ref_id     = models.CharField(max_length=20, unique=True, editable=False)
    service    = models.CharField(max_length=50, default='finance-portal')
    role       = models.CharField(max_length=50)
    user_email = models.CharField(max_length=200, blank=True)
    action     = models.CharField(max_length=200)
    detail     = models.TextField()
    ip_address = models.GenericIPAddressField(null=True, blank=True)
    timestamp  = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'audit_logs'
        ordering = ['-timestamp']
        indexes  = [
            models.Index(fields=['-timestamp']),
            models.Index(fields=['role']),
            models.Index(fields=['action']),
        ]

    def __str__(self):
        return f'{self.ref_id} [{self.role}] {self.action}'

    def save(self, *args, **kwargs):
        if not self.ref_id:
            self.ref_id = next_ref_id(AuditLog, 'AUD', 1, 4)
        super().save(*args, **kwargs)

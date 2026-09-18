from django.contrib import admin
from .models import AuditLog


@admin.register(AuditLog)
class AuditLogAdmin(admin.ModelAdmin):
    list_display    = ['ref_id', 'timestamp', 'role', 'user_email', 'action', 'service', 'ip_address']
    list_filter     = ['role', 'service', 'action']
    search_fields   = ['ref_id', 'user_email', 'action', 'detail']
    readonly_fields = ['ref_id', 'timestamp']

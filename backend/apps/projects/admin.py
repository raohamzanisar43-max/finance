from django.contrib import admin
from .models import Project, ClientInvoice


@admin.register(Project)
class ProjectAdmin(admin.ModelAdmin):
    list_display    = ['ref_id', 'name', 'department', 'target_budget', 'start_date', 'end_date', 'status']
    list_filter     = ['status', 'department']
    search_fields   = ['ref_id', 'name', 'description']
    readonly_fields = ['ref_id', 'created_at', 'updated_at']


@admin.register(ClientInvoice)
class ClientInvoiceAdmin(admin.ModelAdmin):
    list_display    = ['ref_id', 'client_name', 'amount', 'payment_date', 'linked_project', 'created_at']
    search_fields   = ['ref_id', 'client_name', 'linked_project']
    readonly_fields = ['ref_id', 'created_at', 'updated_at']

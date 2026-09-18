from django.contrib import admin
from .models import Procurement, VendorInvoice


@admin.register(Procurement)
class ProcurementAdmin(admin.ModelAdmin):
    list_display    = ['ref_id', 'item', 'vendor', 'estimated_cost', 'department', 'status', 'fulfillment_status', 'created_at']
    list_filter     = ['status', 'fulfillment_status', 'cfo_approval', 'department']
    search_fields   = ['ref_id', 'item', 'vendor', 'project']
    readonly_fields = ['ref_id', 'created_at', 'updated_at']


@admin.register(VendorInvoice)
class VendorInvoiceAdmin(admin.ModelAdmin):
    list_display    = ['ref_id', 'vendor_name', 'amount', 'due_date', 'status', 'linked_procurement_ref', 'created_at']
    list_filter     = ['status']
    search_fields   = ['ref_id', 'vendor_name', 'linked_procurement_ref']
    readonly_fields = ['ref_id', 'created_at', 'updated_at']

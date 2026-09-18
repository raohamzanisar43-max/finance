from django.contrib import admin
from .models import Expense, Reimbursement


@admin.register(Expense)
class ExpenseAdmin(admin.ModelAdmin):
    list_display    = ['ref_id', 'category', 'amount', 'department', 'status', 'manager_approval', 'cfo_approval', 'created_by', 'created_at']
    list_filter     = ['status', 'category', 'department', 'manager_approval', 'cfo_approval']
    search_fields   = ['ref_id', 'description', 'department', 'project', 'created_by']
    readonly_fields = ['ref_id', 'created_at', 'updated_at']


@admin.register(Reimbursement)
class ReimbursementAdmin(admin.ModelAdmin):
    list_display    = ['ref_id', 'employee_name', 'amount', 'department', 'status', 'paid_date', 'created_at']
    list_filter     = ['status', 'department']
    search_fields   = ['ref_id', 'employee_name', 'reason']
    readonly_fields = ['ref_id', 'created_at', 'updated_at']

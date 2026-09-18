from django.contrib import admin
from .models import PayrollEntry


@admin.register(PayrollEntry)
class PayrollEntryAdmin(admin.ModelAdmin):
    list_display    = ['ref_id', 'employee_name', 'designation', 'department', 'pay_period', 'gross_salary', 'net_salary', 'created_at']
    list_filter     = ['department', 'pay_period']
    search_fields   = ['ref_id', 'employee_name', 'designation']
    readonly_fields = ['ref_id', 'created_at', 'updated_at']

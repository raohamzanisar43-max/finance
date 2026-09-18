from django.contrib import admin
from .models import Budget


@admin.register(Budget)
class BudgetAdmin(admin.ModelAdmin):
    list_display    = ['ref_id', 'budget_type', 'name', 'amount', 'fiscal_year', 'created_by']
    list_filter     = ['budget_type', 'fiscal_year']
    search_fields   = ['ref_id', 'name']
    readonly_fields = ['ref_id', 'created_at', 'updated_at']

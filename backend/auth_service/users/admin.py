from django.contrib import admin
from django.contrib.auth.admin import UserAdmin
from .models import FinanceUser


@admin.register(FinanceUser)
class FinanceUserAdmin(UserAdmin):
    model = FinanceUser
    list_display  = ['email', 'full_name', 'role', 'department', 'is_active', 'created_at']
    list_filter   = ['role', 'department', 'is_active']
    search_fields = ['email', 'first_name', 'last_name']
    ordering      = ['-created_at']

    fieldsets = (
        (None,           {'fields': ('email', 'password')}),
        ('Personal',     {'fields': ('first_name', 'last_name', 'avatar_url')}),
        ('Role & Access',{'fields': ('role', 'department')}),
        ('Permissions',  {'fields': ('is_active', 'is_staff', 'is_superuser', 'groups', 'user_permissions')}),
        ('Timestamps',   {'fields': ('created_at', 'last_login')}),
    )
    add_fieldsets = (
        (None, {
            'classes': ('wide',),
            'fields': ('email', 'first_name', 'last_name', 'role', 'department', 'password1', 'password2'),
        }),
    )
    readonly_fields = ['created_at', 'last_login']

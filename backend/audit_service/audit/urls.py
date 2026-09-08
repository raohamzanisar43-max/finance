"""Finance Portal — Audit Service URLs"""
from django.urls import path
from .views import AuditLogListView, AuditLogCreateView, HealthCheckView

urlpatterns = [
    path('',        AuditLogListView.as_view(),   name='audit-list'),
    path('create/', AuditLogCreateView.as_view(), name='audit-create'),
    path('health/', HealthCheckView.as_view(),    name='audit-health'),
]

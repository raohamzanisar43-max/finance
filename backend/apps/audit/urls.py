"""Finance Portal — Audit Service URLs"""
from django.urls import path
from .views import AuditLogListView, AuditLogCreateView

urlpatterns = [
    path('',        AuditLogListView.as_view(),   name='audit-list'),
    path('create/', AuditLogCreateView.as_view(), name='audit-create'),
]

"""Finance Portal — Payroll Service URLs"""
from django.urls import path
from .views import PayrollListCreateView, PayrollDetailView, PayrollSummaryView, HealthCheckView

urlpatterns = [
    path('',              PayrollListCreateView.as_view(), name='payroll-list'),
    path('<int:pk>/',     PayrollDetailView.as_view(),     name='payroll-detail'),
    path('summary/',      PayrollSummaryView.as_view(),    name='payroll-summary'),
    path('health/',       HealthCheckView.as_view(),       name='payroll-health'),
]

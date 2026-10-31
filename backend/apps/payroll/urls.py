"""Finance Portal — Payroll Service URLs"""
from django.urls import path
from .views import PayrollListCreateView, PayrollDetailView, PayrollSummaryView, PayrollMarkPaidView

urlpatterns = [
    path('',              PayrollListCreateView.as_view(), name='payroll-list'),
    path('<int:pk>/',     PayrollDetailView.as_view(),     name='payroll-detail'),
    path('mark_paid/',    PayrollMarkPaidView.as_view(),   name='payroll-mark-paid'),
    path('summary/',      PayrollSummaryView.as_view(),    name='payroll-summary'),
]

"""Finance Portal — Budgeting Service URLs"""
from django.urls import path
from .views import BudgetListCreateView, BudgetDetailView, BudgetUpdateAmountView, HealthCheckView

urlpatterns = [
    path('',              BudgetListCreateView.as_view(),   name='budget-list'),
    path('<int:pk>/',     BudgetDetailView.as_view(),       name='budget-detail'),
    path('<int:pk>/update_amount/', BudgetUpdateAmountView.as_view(), name='budget-update-amount'),
    path('health/',       HealthCheckView.as_view(),        name='budget-health'),
]

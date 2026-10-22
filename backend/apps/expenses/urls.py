"""Finance Portal — Expenses Service URLs"""
from django.urls import path
from .views import (
    ExpenseListCreateView, ExpenseDetailView, ExpenseApproveView, ExpenseRejectView,
    ReimbursementListCreateView, ReimbursementDetailView, ReimbursementApproveView, ReimbursementRejectView, ReimbursementMarkPaidView,
    ExpenseSummaryView
)

urlpatterns = [
    # Expenses
    path('',                           ExpenseListCreateView.as_view(),      name='expense-list'),
    path('<int:pk>/',                   ExpenseDetailView.as_view(),          name='expense-detail'),
    path('<int:pk>/approve/',           ExpenseApproveView.as_view(),         name='expense-approve'),
    path('<int:pk>/reject/',            ExpenseRejectView.as_view(),          name='expense-reject'),
    path('summary/',                   ExpenseSummaryView.as_view(),         name='expense-summary'),
    # Reimbursements
    path('reimbursements/',            ReimbursementListCreateView.as_view(), name='reimbursement-list'),
    path('reimbursements/<int:pk>/',   ReimbursementDetailView.as_view(),    name='reimbursement-detail'),
    path('reimbursements/<int:pk>/approve/',   ReimbursementApproveView.as_view(),   name='reimbursement-approve'),
    path('reimbursements/<int:pk>/reject/',    ReimbursementRejectView.as_view(),    name='reimbursement-reject'),
    path('reimbursements/<int:pk>/mark_paid/', ReimbursementMarkPaidView.as_view(),  name='reimbursement-mark-paid'),
]

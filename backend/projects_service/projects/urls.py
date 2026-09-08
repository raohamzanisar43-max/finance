"""Finance Portal — Projects Service URLs"""
from django.urls import path
from .views import (
    ProjectListCreateView, ProjectDetailView, ProjectUpdateStatusView,
    ClientInvoiceListCreateView, ClientInvoiceDetailView,
    RevenueSummaryView, HealthCheckView,
)

urlpatterns = [
    path('',                                ProjectListCreateView.as_view(),      name='project-list'),
    path('<int:pk>/',                        ProjectDetailView.as_view(),          name='project-detail'),
    path('<int:pk>/update_status/',          ProjectUpdateStatusView.as_view(),    name='project-status'),
    path('client-invoices/',                 ClientInvoiceListCreateView.as_view(), name='client-invoice-list'),
    path('client-invoices/<int:pk>/',        ClientInvoiceDetailView.as_view(),    name='client-invoice-detail'),
    path('revenue-summary/',                 RevenueSummaryView.as_view(),         name='revenue-summary'),
    path('health/',                          HealthCheckView.as_view(),            name='projects-health'),
]

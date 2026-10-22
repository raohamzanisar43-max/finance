"""Finance Portal — Procurement Service URLs"""
from django.urls import path
from .views import (
    ProcurementListCreateView, ProcurementDetailView,
    ProcurementApproveView, ProcurementRejectView, ProcurementUpdateFulfillmentView,
    VendorInvoiceListCreateView, VendorInvoiceDetailView, VendorInvoiceMarkPaidView
)

urlpatterns = [
    path('',                                    ProcurementListCreateView.as_view(),       name='procurement-list'),
    path('<int:pk>/',                            ProcurementDetailView.as_view(),           name='procurement-detail'),
    path('<int:pk>/approve/',                    ProcurementApproveView.as_view(),          name='procurement-approve'),
    path('<int:pk>/reject/',                     ProcurementRejectView.as_view(),           name='procurement-reject'),
    path('<int:pk>/update_fulfillment/',         ProcurementUpdateFulfillmentView.as_view(), name='procurement-fulfillment'),
    path('vendor-invoices/',                     VendorInvoiceListCreateView.as_view(),     name='vendor-invoice-list'),
    path('vendor-invoices/<int:pk>/',            VendorInvoiceDetailView.as_view(),         name='vendor-invoice-detail'),
    path('vendor-invoices/<int:pk>/mark_paid/',  VendorInvoiceMarkPaidView.as_view(),       name='vendor-invoice-paid'),
]

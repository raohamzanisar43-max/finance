from django.urls import path
from .views import AttachmentListCreateView, AttachmentCountsView, AttachmentFileView, AttachmentDeleteView

urlpatterns = [
    path('',                   AttachmentListCreateView.as_view(), name='attachment-list'),
    path('counts/',            AttachmentCountsView.as_view(),     name='attachment-counts'),
    path('<int:pk>/file/',     AttachmentFileView.as_view(),       name='attachment-file'),
    path('<int:pk>/',          AttachmentDeleteView.as_view(),     name='attachment-delete'),
]

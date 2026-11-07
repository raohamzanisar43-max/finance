from django.urls import path
from .views import CustomFieldListCreateView, CustomFieldDetailView

urlpatterns = [
    path('',          CustomFieldListCreateView.as_view(), name='customfield-list'),
    path('<int:pk>/', CustomFieldDetailView.as_view(),     name='customfield-detail'),
]

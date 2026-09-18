"""Finance Portal — Auth Service URL Patterns"""
from django.urls import path
from .views import (
    LoginView,
    LogoutView,
    MeView,
    ChangePasswordView,
    UserListCreateView,
    UserDetailView,
    HealthCheckView,
)

urlpatterns = [
    path('login/',           LoginView.as_view(),          name='auth-login'),
    path('logout/',          LogoutView.as_view(),          name='auth-logout'),
    path('me/',              MeView.as_view(),              name='auth-me'),
    path('change-password/', ChangePasswordView.as_view(),  name='auth-change-password'),
    path('users/',           UserListCreateView.as_view(),  name='user-list-create'),
    path('users/<int:pk>/',  UserDetailView.as_view(),      name='user-detail'),
    path('health/',          HealthCheckView.as_view(),     name='auth-health'),
]

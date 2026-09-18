"""
Finance Portal — Root URL Configuration

Every domain that used to be its own service on its own port is mounted here
under a distinct /api/ prefix, so the whole API is served from port 8000.
"""

from django.contrib import admin
from django.urls import path, include
from django.views.generic import RedirectView
from drf_spectacular.views import SpectacularAPIView, SpectacularSwaggerView
from rest_framework_simplejwt.views import TokenRefreshView

from apps.common.views import HealthCheckView

urlpatterns = [
    # Redirect root / to interactive API documentation
    path('', RedirectView.as_view(url='/api/docs/', permanent=False)),
    path('admin/', admin.site.urls),

    # ─── Authentication ────────────────────────────────────────────────────
    path('api/auth/token/refresh/', TokenRefreshView.as_view(), name='token_refresh'),
    path('api/auth/', include('apps.users.urls')),

    # ─── Finance domains ───────────────────────────────────────────────────
    path('api/expenses/', include('apps.expenses.urls')),
    path('api/procurement/', include('apps.procurement.urls')),
    path('api/payroll/', include('apps.payroll.urls')),
    path('api/projects/', include('apps.projects.urls')),
    path('api/budgeting/', include('apps.budgeting.urls')),
    path('api/audit-logs/', include('apps.audit.urls')),

    # ─── System ────────────────────────────────────────────────────────────
    path('api/health/', HealthCheckView.as_view(), name='health'),

    # ─── API Docs ──────────────────────────────────────────────────────────
    path('api/schema/', SpectacularAPIView.as_view(), name='schema'),
    path('api/docs/', SpectacularSwaggerView.as_view(url_name='schema'), name='swagger-ui'),
]

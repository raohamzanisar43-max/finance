"""
Finance Portal — Root URL Configuration

Every domain that used to be its own service on its own port is mounted here
under a distinct /api/ prefix, so the whole API is served from port 8000.
"""

from django.contrib import admin
from django.urls import path, re_path, include
from django.http import HttpResponse
from django.conf import settings
from drf_spectacular.views import SpectacularAPIView, SpectacularSwaggerView
from rest_framework_simplejwt.views import TokenRefreshView

from apps.common.views import HealthCheckView, ImportView, ImportTemplateView, ImportAnalyzeView, ExportView


def serve_react_app(request):
    """Serve the compiled React SPA for any non-API and non-admin routes."""
    index_file = settings.BASE_DIR / 'frontend_dist' / 'index.html'
    if not index_file.exists():
        index_file = settings.BASE_DIR.parent / 'frontend' / 'dist' / 'index.html'
    if index_file.exists():
        with open(index_file, 'r', encoding='utf-8') as f:
            return HttpResponse(f.read(), content_type='text/html')
    return HttpResponse(
        "<h1>Finance Portal</h1><p>Frontend assets not found. Visit <a href='/api/docs/'>/api/docs/</a> for API documentation.</p>",
        status=200
    )


urlpatterns = [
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
    path('api/assistant/', include('apps.assistant.urls')),
    path('api/attachments/', include('apps.attachments.urls')),
    path('api/custom-fields/', include('apps.customfields.urls')),

    # ─── System ────────────────────────────────────────────────────────────
    path('api/health/', HealthCheckView.as_view(), name='health'),
    path('api/export/<str:dataset_key>/', ExportView.as_view(), name='export'),
    path('api/import/<str:dataset_key>/analyze/', ImportAnalyzeView.as_view(), name='import-analyze'),
    path('api/import/<str:dataset_key>/template/', ImportTemplateView.as_view(), name='import-template'),
    path('api/import/<str:dataset_key>/', ImportView.as_view(), name='import'),

    # ─── API Docs ──────────────────────────────────────────────────────────
    path('api/schema/', SpectacularAPIView.as_view(), name='schema'),
    path('api/docs/', SpectacularSwaggerView.as_view(url_name='schema'), name='swagger-ui'),

    # ─── Unified Single-Port Frontend (catches /, /expenses, /payroll, etc.) ──
    re_path(r'^(?!api/|admin/|static/).*$', serve_react_app, name='react_frontend'),
]


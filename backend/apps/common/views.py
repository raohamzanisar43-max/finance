"""Finance Portal — Portal-wide system views."""

from rest_framework.views import APIView
from rest_framework.response import Response


class HealthCheckView(APIView):
    """GET /api/health/ — liveness probe for the whole portal."""

    permission_classes = []

    def get(self, request):
        return Response({
            'service': 'finance-portal',
            'status': 'healthy',
            'version': '2.0.0',
            'domains': [
                'auth', 'expenses', 'procurement', 'payroll',
                'projects', 'budgeting', 'audit',
            ],
        })

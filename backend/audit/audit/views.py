"""Finance Portal — Audit Service Views"""
from rest_framework import generics, status, filters
from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework.permissions import IsAuthenticated, AllowAny

from .models import AuditLog
from .serializers import AuditLogSerializer, AuditLogCreateSerializer


class AuditLogListView(generics.ListAPIView):
    """GET /api/audit-logs/ — All audit logs (paginated, searchable)"""
    permission_classes = [IsAuthenticated]
    serializer_class   = AuditLogSerializer
    filter_backends    = [filters.SearchFilter, filters.OrderingFilter]
    search_fields      = ['role', 'action', 'detail', 'user_email']
    ordering           = ['-timestamp']

    def get_queryset(self):
        qs = AuditLog.objects.all()
        role   = self.request.query_params.get('role')
        action = self.request.query_params.get('action')
        if role:
            qs = qs.filter(role=role)
        if action:
            qs = qs.filter(action__icontains=action)
        return qs


class AuditLogCreateView(APIView):
    """POST /api/audit-logs/ — Internal endpoint for other services to push logs"""
    permission_classes = [AllowAny]   # trusted internal services only

    def post(self, request):
        serializer = AuditLogCreateSerializer(data=request.data)
        if serializer.is_valid():
            log = serializer.save()
            return Response(AuditLogSerializer(log).data, status=status.HTTP_201_CREATED)
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)


class HealthCheckView(APIView):
    permission_classes = []

    def get(self, request):
        return Response({'service': 'audit-service', 'status': 'healthy', 'version': '1.0.0'})

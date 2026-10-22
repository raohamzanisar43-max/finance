"""Finance Portal — Audit Views"""
from rest_framework import generics, status, filters
from rest_framework.views import APIView
from rest_framework.response import Response

from .helpers import log_action
from .models import AuditLog
from .serializers import AuditLogSerializer, AuditLogCreateSerializer
from apps.users.permissions import IsManagerOrAbove


class AuditLogListView(generics.ListAPIView):
    """GET /api/audit-logs/ — Audit trail (Manager/CFO/Admin), searchable and filterable."""
    permission_classes = [IsManagerOrAbove]
    serializer_class   = AuditLogSerializer
    filter_backends    = [filters.SearchFilter, filters.OrderingFilter]
    search_fields      = ['role', 'action', 'detail', 'user_email']
    ordering           = ['-timestamp']

    def get_queryset(self):
        qs = AuditLog.objects.all()
        params = self.request.query_params
        if params.get('role'):
            qs = qs.filter(role=params['role'])
        if params.get('action'):
            qs = qs.filter(action__icontains=params['action'])
        return qs


class AuditLogCreateView(APIView):
    """
    POST /api/audit-logs/create/ — record a client-side event.

    Who did it and from where is taken from the authenticated request; the
    client only supplies what happened.
    """
    def post(self, request):
        serializer = AuditLogCreateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        log = log_action(request, **serializer.validated_data)
        if log is None:
            return Response({'detail': 'Could not record audit entry.'},
                            status=status.HTTP_503_SERVICE_UNAVAILABLE)
        return Response(AuditLogSerializer(log).data, status=status.HTTP_201_CREATED)

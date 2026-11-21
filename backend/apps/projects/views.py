"""Finance Portal — Projects Views"""
from rest_framework import generics, status, filters
from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework.permissions import IsAuthenticated
from django.db.models import Sum

from .models import Project, ClientInvoice
from .serializers import (
    ProjectSerializer, ProjectCreateSerializer, ProjectStatusSerializer,
    ClientInvoiceSerializer, ClientInvoiceCreateSerializer,
)
from apps.audit.helpers import log_action
from apps.common.helpers import get_role
from apps.users.permissions import IsManagerOrAbove, WriteRoles


class ProjectListCreateView(generics.ListCreateAPIView):
    permission_classes = [IsAuthenticated]
    filter_backends    = [filters.SearchFilter, filters.OrderingFilter]
    search_fields      = ['name', 'department', 'ref_id']
    ordering           = ['-created_at']

    def get_queryset(self):
        qs = Project.objects.all()
        params = self.request.query_params
        if params.get('status'):
            qs = qs.filter(status=params['status'])
        if params.get('department'):
            qs = qs.filter(department=params['department'])
        return qs

    def get_serializer_class(self):
        return ProjectCreateSerializer if self.request.method == 'POST' else ProjectSerializer

    def perform_create(self, serializer):
        project = serializer.save(status='Ongoing', created_by=self.request.user.email)
        log_action(self.request, 'Created Project', f'Started new project {project.ref_id} — {project.name}')

    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        self.perform_create(serializer)
        return Response(ProjectSerializer(serializer.instance).data, status=status.HTTP_201_CREATED)


class ProjectDetailView(generics.RetrieveUpdateDestroyAPIView):
    queryset           = Project.objects.all()
    permission_classes = [WriteRoles]
    serializer_class   = ProjectSerializer
    write_roles        = ('cfo', 'admin')

    def perform_destroy(self, instance):
        log_action(self.request, 'Deleted Project', f'Deleted project {instance.ref_id} — {instance.name}')
        instance.delete()


class ProjectUpdateStatusView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request, pk):
        try:
            project = Project.objects.get(pk=pk)
        except Project.DoesNotExist:
            return Response({'detail': 'Project not found.'}, status=status.HTTP_404_NOT_FOUND)

        if get_role(request) not in ('cfo', 'admin'):
            return Response({'detail': 'Only CFO/Admin can change project status.'},
                            status=status.HTTP_403_FORBIDDEN)

        serializer = ProjectStatusSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        project.status = serializer.validated_data['status']
        project.save()
        log_action(request, 'Updated Project Status', f'Set project {project.ref_id} status to {project.status}')
        return Response(ProjectSerializer(project).data)


class ClientInvoiceListCreateView(generics.ListCreateAPIView):
    permission_classes = [IsManagerOrAbove]   # client revenue is not for staff
    filter_backends    = [filters.SearchFilter, filters.OrderingFilter]
    search_fields      = ['client_name', 'ref_id', 'linked_project']
    ordering           = ['-created_at']
    queryset           = ClientInvoice.objects.all()

    def get_serializer_class(self):
        return ClientInvoiceCreateSerializer if self.request.method == 'POST' else ClientInvoiceSerializer

    def perform_create(self, serializer):
        inv = serializer.save(created_by=self.request.user.email)
        log_action(self.request, 'Logged Client Revenue',
                   f'Recorded {inv.ref_id}: Rs {inv.amount:,.2f} received from {inv.client_name}')

    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        self.perform_create(serializer)
        return Response(ClientInvoiceSerializer(serializer.instance).data, status=status.HTTP_201_CREATED)


class ClientInvoiceDetailView(generics.RetrieveUpdateDestroyAPIView):
    queryset           = ClientInvoice.objects.all()
    permission_classes = [WriteRoles]
    serializer_class   = ClientInvoiceSerializer
    read_roles         = ('manager', 'cfo', 'admin')
    write_roles        = ('cfo', 'admin')

    def perform_destroy(self, instance):
        log_action(self.request, 'Deleted Client Invoice', f'Deleted client invoice {instance.ref_id}')
        instance.delete()


class RevenueSummaryView(APIView):
    permission_classes = [IsManagerOrAbove]

    def get(self, request):
        return Response({
            'total_revenue':   float(ClientInvoice.objects.aggregate(t=Sum('amount'))['t'] or 0),
            'invoice_count':   ClientInvoice.objects.count(),
            'total_budget':    float(Project.objects.aggregate(t=Sum('target_budget'))['t'] or 0),
            'active_projects': Project.objects.filter(status='Ongoing').count(),
        })

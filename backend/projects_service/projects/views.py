"""Finance Portal — Projects Service Views"""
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


class ProjectListCreateView(generics.ListCreateAPIView):
    permission_classes = [IsAuthenticated]
    filter_backends    = [filters.SearchFilter, filters.OrderingFilter]
    search_fields      = ['name', 'department', 'ref_id']
    ordering           = ['-created_at']

    def get_queryset(self):
        qs = Project.objects.all()
        status_param = self.request.query_params.get('status')
        department   = self.request.query_params.get('department')
        if status_param:
            qs = qs.filter(status=status_param)
        if department:
            qs = qs.filter(department=department)
        return qs

    def get_serializer_class(self):
        return ProjectCreateSerializer if self.request.method == 'POST' else ProjectSerializer

    def perform_create(self, serializer):
        serializer.save(
            status='Ongoing',
            created_by=getattr(self.request.user, 'email', 'Finance Staff')
        )

    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        self.perform_create(serializer)
        instance = Project.objects.get(ref_id=serializer.instance.ref_id)
        return Response(ProjectSerializer(instance).data, status=status.HTTP_201_CREATED)


class ProjectDetailView(generics.RetrieveUpdateDestroyAPIView):
    queryset           = Project.objects.all()
    permission_classes = [IsAuthenticated]
    serializer_class   = ProjectSerializer


class ProjectUpdateStatusView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request, pk):
        try:
            project = Project.objects.get(pk=pk)
        except Project.DoesNotExist:
            return Response({'detail': 'Project not found.'}, status=status.HTTP_404_NOT_FOUND)

        serializer = ProjectStatusSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        project.status = serializer.validated_data['status']
        project.save()
        return Response(ProjectSerializer(project).data)


class ClientInvoiceListCreateView(generics.ListCreateAPIView):
    permission_classes = [IsAuthenticated]
    filter_backends    = [filters.SearchFilter, filters.OrderingFilter]
    search_fields      = ['client_name', 'ref_id', 'linked_project']
    ordering           = ['-created_at']

    def get_queryset(self):
        return ClientInvoice.objects.all()

    def get_serializer_class(self):
        return ClientInvoiceCreateSerializer if self.request.method == 'POST' else ClientInvoiceSerializer

    def perform_create(self, serializer):
        serializer.save(created_by=getattr(self.request.user, 'email', 'Finance Staff'))

    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        self.perform_create(serializer)
        instance = ClientInvoice.objects.get(ref_id=serializer.instance.ref_id)
        return Response(ClientInvoiceSerializer(instance).data, status=status.HTTP_201_CREATED)


class ClientInvoiceDetailView(generics.RetrieveUpdateDestroyAPIView):
    queryset           = ClientInvoice.objects.all()
    permission_classes = [IsAuthenticated]
    serializer_class   = ClientInvoiceSerializer


class RevenueSummaryView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        total_revenue = ClientInvoice.objects.aggregate(total=Sum('amount'))['total'] or 0
        count         = ClientInvoice.objects.count()
        total_budget  = Project.objects.aggregate(total=Sum('target_budget'))['total'] or 0
        active_projects = Project.objects.filter(status='Ongoing').count()

        return Response({
            'total_revenue':    float(total_revenue),
            'invoice_count':    count,
            'total_budget':     float(total_budget),
            'active_projects':  active_projects,
        })


class HealthCheckView(APIView):
    permission_classes = []

    def get(self, request):
        return Response({'service': 'projects-service', 'status': 'healthy', 'version': '1.0.0'})

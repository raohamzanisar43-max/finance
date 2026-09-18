"""Finance Portal — Payroll Service Views"""
from rest_framework import generics, status, filters
from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework.permissions import IsAuthenticated
from rest_framework_simplejwt.authentication import JWTAuthentication
from django.db.models import Sum

from .models import PayrollEntry
from .serializers import PayrollSerializer, PayrollCreateSerializer


def get_role(request):
    try:
        token = JWTAuthentication().get_validated_token(
            JWTAuthentication().get_raw_token(JWTAuthentication().get_header(request))
        )
        return token.get('role', 'staff')
    except Exception:
        return 'staff'


class PayrollListCreateView(generics.ListCreateAPIView):
    permission_classes = [IsAuthenticated]
    filter_backends    = [filters.SearchFilter, filters.OrderingFilter]
    search_fields      = ['employee_name', 'designation', 'department', 'ref_id']
    ordering           = ['-created_at']

    def get_queryset(self):
        qs = PayrollEntry.objects.all()
        department = self.request.query_params.get('department')
        pay_period = self.request.query_params.get('pay_period')
        if department:
            qs = qs.filter(department=department)
        if pay_period:
            qs = qs.filter(pay_period=pay_period)
        return qs

    def get_serializer_class(self):
        return PayrollCreateSerializer if self.request.method == 'POST' else PayrollSerializer

    def get_permissions(self):
        return [IsAuthenticated()]

    def perform_create(self, serializer):
        role = get_role(self.request)
        if role not in ('cfo', 'admin', 'manager'):
            from rest_framework.exceptions import PermissionDenied
            raise PermissionDenied('Only CFO/Manager/Admin can add payroll entries.')
        serializer.save(created_by=getattr(self.request.user, 'email', 'Finance Staff'))

    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        self.perform_create(serializer)
        instance = PayrollEntry.objects.get(ref_id=serializer.instance.ref_id)
        return Response(PayrollSerializer(instance).data, status=status.HTTP_201_CREATED)


class PayrollDetailView(generics.RetrieveUpdateDestroyAPIView):
    queryset           = PayrollEntry.objects.all()
    permission_classes = [IsAuthenticated]
    serializer_class   = PayrollSerializer


class PayrollSummaryView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        total_gross = PayrollEntry.objects.aggregate(total=Sum('gross_salary'))['total'] or 0
        total_net   = PayrollEntry.objects.aggregate(total=Sum('net_salary'))['total'] or 0
        total_tax   = PayrollEntry.objects.aggregate(total=Sum('tax_deducted'))['total'] or 0
        count       = PayrollEntry.objects.count()

        return Response({
            'total_gross_payroll': float(total_gross),
            'total_net_payroll':   float(total_net),
            'total_tax_deducted':  float(total_tax),
            'employee_count':      count,
        })


class HealthCheckView(APIView):
    permission_classes = []

    def get(self, request):
        return Response({'service': 'payroll-service', 'status': 'healthy', 'version': '1.0.0'})

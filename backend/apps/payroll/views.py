"""Finance Portal — Payroll Views"""
from rest_framework import generics, status, filters
from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework.permissions import IsAuthenticated
from django.db.models import Sum, Count

from .models import PayrollEntry
from .serializers import PayrollSerializer, PayrollCreateSerializer
from apps.audit.helpers import log_action
from apps.users.permissions import IsManagerOrAbove, WriteRoles


class PayrollListCreateView(generics.ListCreateAPIView):
    filter_backends = [filters.SearchFilter, filters.OrderingFilter]
    search_fields   = ['employee_name', 'designation', 'department', 'ref_id']
    ordering        = ['-created_at']

    def get_permissions(self):
        # Anyone signed in can read; only Manager/CFO/Admin can add entries.
        return [IsManagerOrAbove()] if self.request.method == 'POST' else [IsAuthenticated()]

    def get_queryset(self):
        qs = PayrollEntry.objects.all()
        params = self.request.query_params
        if params.get('department'):
            qs = qs.filter(department=params['department'])
        if params.get('pay_period'):
            qs = qs.filter(pay_period=params['pay_period'])
        return qs

    def get_serializer_class(self):
        return PayrollCreateSerializer if self.request.method == 'POST' else PayrollSerializer

    def perform_create(self, serializer):
        entry = serializer.save(created_by=self.request.user.email)
        log_action(self.request, 'Added Payroll Entry',
                   f'Added payroll entry {entry.ref_id} for {entry.employee_name} (Rs {entry.gross_salary:,.2f})')

    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        self.perform_create(serializer)
        return Response(PayrollSerializer(serializer.instance).data, status=status.HTTP_201_CREATED)


class PayrollDetailView(generics.RetrieveUpdateDestroyAPIView):
    queryset           = PayrollEntry.objects.all()
    permission_classes = [WriteRoles]
    serializer_class   = PayrollSerializer
    write_roles        = ('cfo', 'admin')

    def perform_update(self, serializer):
        entry = serializer.save()
        log_action(self.request, 'Updated Payroll Entry', f'Updated payroll entry {entry.ref_id}')

    def perform_destroy(self, instance):
        log_action(self.request, 'Deleted Payroll Entry', f'Deleted payroll entry {instance.ref_id}')
        instance.delete()


class PayrollSummaryView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        totals = PayrollEntry.objects.aggregate(
            gross=Sum('gross_salary'), net=Sum('net_salary'),
            tax=Sum('tax_deducted'), count=Count('id'),
        )
        return Response({
            'total_gross_payroll': float(totals['gross'] or 0),
            'total_net_payroll':   float(totals['net'] or 0),
            'total_tax_deducted':  float(totals['tax'] or 0),
            'employee_count':      totals['count'],
        })

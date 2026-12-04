"""Finance Portal — Payroll Views"""
from rest_framework import generics, status, filters
from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework.permissions import IsAuthenticated
from django.db.models import Sum, Count
import datetime

from .models import DEDUCTION_FIELDS, PayrollEntry
from .serializers import PayrollSerializer, PayrollCreateSerializer
from apps.audit.helpers import log_action
from apps.users.permissions import IsCFO, IsManagerOrAbove, WriteRoles


class PayrollListCreateView(generics.ListCreateAPIView):
    filter_backends = [filters.SearchFilter, filters.OrderingFilter]
    search_fields   = ['employee_name', 'designation', 'department', 'ref_id']
    ordering        = ['-created_at']

    def get_permissions(self):
        return [IsAuthenticated()]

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
        extra = {} if self.request.user.role in ('cfo', 'admin') else {'payment_status': 'Unpaid'}   # only the CFO pays
        entry = serializer.save(created_by=self.request.user.email, **extra)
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
    write_roles        = ('admin',)                              # delete
    edit_roles         = ('staff', 'manager', 'cfo', 'admin')    # edit; paying is the CFO's call

    def get_serializer_class(self):
        # Edits are validated exactly like a new entry; the response is the full record.
        return PayrollCreateSerializer if self.request.method in ('PUT', 'PATCH') else PayrollSerializer

    def update(self, request, *args, **kwargs):
        partial = kwargs.pop('partial', False)
        instance = self.get_object()
        serializer = self.get_serializer(instance, data=request.data, partial=partial)
        serializer.is_valid(raise_exception=True)
        if request.user.role not in ('cfo', 'admin'):
            if instance.payment_status == 'Paid':
                return Response({'detail': 'A paid salary entry can only be changed by the CFO or Admin.'},
                                status=status.HTTP_403_FORBIDDEN)
            serializer.validated_data.pop('payment_status', None)   # only the CFO marks salary as paid
        entry = serializer.save()
        log_action(request, 'Updated Payroll Entry', f'Edited payroll entry {entry.ref_id} for {entry.employee_name}')
        return Response(PayrollSerializer(entry).data)

    def perform_destroy(self, instance):
        log_action(self.request, 'Deleted Payroll Entry', f'Deleted payroll entry {instance.ref_id}')
        instance.delete()


class PayrollSummaryView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        totals = PayrollEntry.objects.aggregate(
            net=Sum('net_salary'), count=Count('id'), **{f: Sum(f) for f in DEDUCTION_FIELDS},
        )
        deductions = sum(totals[f] or 0 for f in DEDUCTION_FIELDS)
        return Response({
            'total_gross_payroll': float((totals['net'] or 0) + deductions),
            'total_net_payroll':   float(totals['net'] or 0),
            'total_tax_deducted':  float(totals['tax_deducted'] or 0),
            'total_deductions':    float(deductions),
            'employee_count':      totals['count'],
        })


class PayrollMarkPaidView(APIView):
    """
    POST /api/payroll/mark_paid/  {"pay_period": "September 2026"}  or  {"ids": [1, 2]}
    Marks the matching unpaid salary entries as Paid (CFO/Admin). Entries without a payment
    date get today's date.
    """
    permission_classes = [IsCFO]

    def post(self, request):
        period = str(request.data.get('pay_period') or '').strip()
        ids = request.data.get('ids') or []
        if not period and not ids:
            return Response({'detail': 'Provide a pay_period or a list of ids.'}, status=status.HTTP_400_BAD_REQUEST)
        if ids and not (isinstance(ids, list) and all(isinstance(i, int) for i in ids)):
            return Response({'detail': 'ids must be a list of integers.'}, status=status.HTTP_400_BAD_REQUEST)

        qs = PayrollEntry.objects.exclude(payment_status='Paid')
        qs = qs.filter(id__in=ids) if ids else qs.filter(pay_period__iexact=period)
        today = datetime.date.today()
        updated = 0
        for entry in qs:
            entry.payment_status = 'Paid'
            entry.payment_date = entry.payment_date or today
            entry.save()
            updated += 1
        label = period or f'{len(ids)} selected entries'
        log_action(request, 'Marked Salary Paid', f'Marked {updated} salary entries as Paid ({label})')
        return Response({'updated': updated, 'detail': f'{updated} salary entries marked as paid.'})

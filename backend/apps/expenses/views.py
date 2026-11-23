"""Finance Portal — Expenses Views"""
import datetime

from rest_framework import generics, status, filters
from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework.permissions import IsAuthenticated
from django.db.models import Sum

from .models import Expense, Reimbursement
from .serializers import (
    ExpenseSerializer, ExpenseCreateSerializer,
    ReimbursementSerializer, ReimbursementCreateSerializer, MarkPaidSerializer,
)
from apps.audit.helpers import log_action
from apps.common.helpers import get_role
from apps.users.permissions import WriteRoles


def _not_found(label='Not found.'):
    return Response({'detail': label}, status=status.HTTP_404_NOT_FOUND)


def _conflict(detail):
    return Response({'detail': detail}, status=status.HTTP_409_CONFLICT)


# ─── Expenses ─────────────────────────────────────────────────────────────
class ExpenseListCreateView(generics.ListCreateAPIView):
    """
    GET  /api/expenses/         → list with filtering
    POST /api/expenses/         → create new expense
    """
    permission_classes = [IsAuthenticated]
    filter_backends    = [filters.SearchFilter, filters.OrderingFilter]
    search_fields      = ['description', 'category', 'department', 'ref_id']
    ordering_fields    = ['created_at', 'amount', 'status']
    ordering           = ['-created_at']

    def get_queryset(self):
        qs = Expense.objects.all()
        params = self.request.query_params
        if params.get('status'):
            qs = qs.filter(status=params['status'])
        if params.get('department'):
            qs = qs.filter(department=params['department'])
        if params.get('category'):
            qs = qs.filter(category=params['category'])
        return qs

    def get_serializer_class(self):
        return ExpenseCreateSerializer if self.request.method == 'POST' else ExpenseSerializer

    def perform_create(self, serializer):
        role = get_role(self.request)
        # A CFO or Admin is the approving authority, so an expense they add needs no further approval.
        auto = role in ('cfo', 'admin')
        approved = {'status': 'Approved', 'manager_approval': 'Approved', 'cfo_approval': 'Approved'} if auto else {}
        expense = serializer.save(created_by=self.request.user.email, created_by_role=role, **approved)
        log_action(self.request, 'Created Expense',
                   f'Logged expense {expense.ref_id} for {expense.category} (Rs {expense.amount:,.2f})'
                   + (' — approved on entry' if auto else ''))

    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        self.perform_create(serializer)
        return Response(ExpenseSerializer(serializer.instance).data, status=status.HTTP_201_CREATED)


class ExpenseDetailView(generics.RetrieveUpdateDestroyAPIView):
    """GET (anyone signed in) / PATCH / DELETE (Admin only) /api/expenses/{id}/"""
    queryset           = Expense.objects.all()
    permission_classes = [WriteRoles]
    serializer_class   = ExpenseSerializer
    write_roles        = ('admin',)                              # delete
    edit_roles         = ('staff', 'manager', 'cfo', 'admin')    # edit; staff edits go back to the CFO

    def get_serializer_class(self):
        if self.request.method in ('PUT', 'PATCH'):
            return ExpenseCreateSerializer
        return ExpenseSerializer

    def update(self, request, *args, **kwargs):
        partial = kwargs.pop('partial', False)
        instance = self.get_object()
        serializer = self.get_serializer(instance, data=request.data, partial=partial)
        serializer.is_valid(raise_exception=True)
        expense = serializer.save()
        sent_back = get_role(request) not in ('cfo', 'admin')
        if sent_back:
            # Anything staff/managers change must be approved again by the CFO.
            expense.status = 'Pending'
            expense.manager_approval = 'Pending'
            expense.cfo_approval = 'Pending'
            expense.save()
        log_action(request, 'Updated Expense', f'Edited expense {expense.ref_id}'
                   + (' - sent to CFO for approval' if sent_back else ''))
        # Return the full record (ref_id, status...) so the UI can refresh the row.
        return Response(ExpenseSerializer(expense).data)

    def perform_destroy(self, instance):
        log_action(self.request, 'Deleted Expense', f'Deleted expense {instance.ref_id}')
        instance.delete()


class ExpenseApproveView(APIView):
    """POST /api/expenses/{id}/approve/ — a manager signs off; CFO/Admin sign off finally."""
    permission_classes = [IsAuthenticated]

    def post(self, request, pk):
        try:
            expense = Expense.objects.get(pk=pk)
        except Expense.DoesNotExist:
            return _not_found('Expense not found.')

        role = get_role(request)
        if role not in ('manager', 'cfo', 'admin'):
            return Response({'detail': 'Insufficient permissions to approve expenses.'},
                            status=status.HTTP_403_FORBIDDEN)
        if expense.status != 'Pending':
            return _conflict(f'Only pending expenses can be approved (this one is {expense.status}).')

        expense.manager_approval = 'Approved'
        if role in ('cfo', 'admin'):
            expense.cfo_approval = 'Approved'
            expense.status       = 'Approved'
        expense.save()
        log_action(request, 'Approved Expense', f'Approved expense {expense.ref_id}')
        return Response(ExpenseSerializer(expense).data)


class ExpenseRejectView(APIView):
    """POST /api/expenses/{id}/reject/"""
    permission_classes = [IsAuthenticated]

    def post(self, request, pk):
        try:
            expense = Expense.objects.get(pk=pk)
        except Expense.DoesNotExist:
            return _not_found('Expense not found.')

        role = get_role(request)
        if role not in ('manager', 'cfo', 'admin'):
            return Response({'detail': 'Insufficient permissions.'}, status=status.HTTP_403_FORBIDDEN)
        if expense.status != 'Pending':
            return _conflict(f'Only pending expenses can be rejected (this one is {expense.status}).')

        expense.status = 'Rejected'
        if role == 'manager':
            expense.manager_approval = 'Rejected'
        else:
            expense.cfo_approval = 'Rejected'
        expense.save()
        log_action(request, 'Rejected Expense', f'Rejected expense {expense.ref_id}')
        return Response(ExpenseSerializer(expense).data)


# ─── Reimbursements ────────────────────────────────────────────────────────
class ReimbursementListCreateView(generics.ListCreateAPIView):
    """GET/POST /api/expenses/reimbursements/"""
    permission_classes = [IsAuthenticated]
    filter_backends    = [filters.SearchFilter, filters.OrderingFilter]
    search_fields      = ['employee_name', 'reason', 'ref_id']
    ordering           = ['-created_at']

    def get_queryset(self):
        qs = Reimbursement.objects.all()
        if self.request.query_params.get('status'):
            qs = qs.filter(status=self.request.query_params['status'])
        return qs

    def get_serializer_class(self):
        return ReimbursementCreateSerializer if self.request.method == 'POST' else ReimbursementSerializer

    def perform_create(self, serializer):
        r = serializer.save(created_by=self.request.user.email)
        log_action(self.request, 'Created Reimbursement Claim',
                   f'Logged reimbursement {r.ref_id} for {r.employee_name} (Rs {r.amount:,.2f})')

    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        self.perform_create(serializer)
        return Response(ReimbursementSerializer(serializer.instance).data, status=status.HTTP_201_CREATED)


class ReimbursementDetailView(generics.RetrieveUpdateDestroyAPIView):
    queryset           = Reimbursement.objects.all()
    permission_classes = [WriteRoles]
    serializer_class   = ReimbursementSerializer

    @staticmethod
    def owner_editable(reimbursement):
        return reimbursement.status == 'Pending'

    def perform_destroy(self, instance):
        log_action(self.request, 'Deleted Reimbursement', f'Deleted reimbursement {instance.ref_id}')
        instance.delete()


class ReimbursementApproveView(APIView):
    """POST /api/expenses/reimbursements/{id}/approve/"""
    permission_classes = [IsAuthenticated]

    def post(self, request, pk):
        try:
            r = Reimbursement.objects.get(pk=pk)
        except Reimbursement.DoesNotExist:
            return _not_found()

        if get_role(request) not in ('cfo', 'admin'):
            return Response({'detail': 'Only CFO/Admin can approve reimbursements.'},
                            status=status.HTTP_403_FORBIDDEN)
        if r.status != 'Pending':
            return _conflict(f'Only pending reimbursements can be approved (this one is {r.status}).')

        r.status = 'Approved'
        r.save()
        log_action(request, 'Approved Reimbursement', f'Approved reimbursement claim {r.ref_id}')
        return Response(ReimbursementSerializer(r).data)


class ReimbursementRejectView(APIView):
    """POST /api/expenses/reimbursements/{id}/reject/"""
    permission_classes = [IsAuthenticated]

    def post(self, request, pk):
        try:
            r = Reimbursement.objects.get(pk=pk)
        except Reimbursement.DoesNotExist:
            return _not_found()

        if get_role(request) not in ('cfo', 'admin'):
            return Response({'detail': 'Only CFO/Admin can reject reimbursements.'},
                            status=status.HTTP_403_FORBIDDEN)
        if r.status != 'Pending':
            return _conflict(f'Only pending reimbursements can be rejected (this one is {r.status}).')

        r.status = 'Rejected'
        r.save()
        log_action(request, 'Rejected Reimbursement', f'Rejected reimbursement claim {r.ref_id}')
        return Response(ReimbursementSerializer(r).data)


class ReimbursementMarkPaidView(APIView):
    """POST /api/expenses/reimbursements/{id}/mark_paid/"""
    permission_classes = [IsAuthenticated]

    def post(self, request, pk):
        try:
            r = Reimbursement.objects.get(pk=pk)
        except Reimbursement.DoesNotExist:
            return _not_found()

        if get_role(request) not in ('cfo', 'admin'):
            return Response({'detail': 'Only CFO/Admin can mark reimbursements as paid.'},
                            status=status.HTTP_403_FORBIDDEN)
        if r.status != 'Approved':
            return _conflict('Only approved reimbursements can be marked as paid.')

        serializer = MarkPaidSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        r.status    = 'Paid'
        r.paid_date = serializer.validated_data.get('paid_date') or datetime.date.today()
        r.save()
        log_action(request, 'Paid Reimbursement', f'Marked reimbursement {r.ref_id} as Paid')
        return Response(ReimbursementSerializer(r).data)


# ─── Stats / Summary ──────────────────────────────────────────────────────
class ExpenseSummaryView(APIView):
    """GET /api/expenses/summary/ — Dashboard KPIs"""
    permission_classes = [IsAuthenticated]

    def get(self, request):
        def total(qs):
            return float(qs.aggregate(total=Sum('amount'))['total'] or 0)

        return Response({
            'total_expenses':        total(Expense.objects.all()),
            'approved_expenses':     total(Expense.objects.filter(status='Approved')),
            'pending_expenses':      Expense.objects.filter(status='Pending').count(),
            'total_reimbursements':  total(Reimbursement.objects.all()),
            'pending_reimbursements': Reimbursement.objects.filter(status='Pending').count(),
        })

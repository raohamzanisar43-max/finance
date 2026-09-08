"""Finance Portal — Expenses Service Views"""
from rest_framework import generics, status, filters
from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework.permissions import IsAuthenticated
from rest_framework_simplejwt.authentication import JWTAuthentication
from django.utils import timezone
from django.db.models import Sum, Count, Q
import datetime

from .models import Expense, Reimbursement
from .serializers import (
    ExpenseSerializer, ExpenseCreateSerializer, ExpenseApproveSerializer,
    ReimbursementSerializer, ReimbursementCreateSerializer, MarkPaidSerializer,
)


def get_role(request):
    """Extract role from JWT token payload."""
    try:
        token = JWTAuthentication().get_validated_token(
            JWTAuthentication().get_raw_token(JWTAuthentication().get_header(request))
        )
        return token.get('role', 'staff')
    except Exception:
        return 'staff'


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
        # Filter params
        status_param = self.request.query_params.get('status')
        department   = self.request.query_params.get('department')
        category     = self.request.query_params.get('category')
        if status_param:
            qs = qs.filter(status=status_param)
        if department:
            qs = qs.filter(department=department)
        if category:
            qs = qs.filter(category=category)
        return qs

    def get_serializer_class(self):
        return ExpenseCreateSerializer if self.request.method == 'POST' else ExpenseSerializer

    def perform_create(self, serializer):
        role = get_role(self.request)
        user_email = getattr(self.request.user, 'email', 'unknown')
        serializer.save(created_by=user_email, created_by_role=role)

    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        self.perform_create(serializer)
        # Return full detail
        instance = Expense.objects.get(ref_id=serializer.instance.ref_id)
        return Response(ExpenseSerializer(instance).data, status=status.HTTP_201_CREATED)


class ExpenseDetailView(generics.RetrieveUpdateDestroyAPIView):
    """GET/PATCH/DELETE /api/expenses/{id}/"""
    queryset           = Expense.objects.all()
    permission_classes = [IsAuthenticated]
    serializer_class   = ExpenseSerializer

    def get_serializer_class(self):
        if self.request.method in ('PUT', 'PATCH'):
            return ExpenseCreateSerializer
        return ExpenseSerializer


class ExpenseApproveView(APIView):
    """POST /api/expenses/{id}/approve/"""
    permission_classes = [IsAuthenticated]

    def post(self, request, pk):
        try:
            expense = Expense.objects.get(pk=pk)
        except Expense.DoesNotExist:
            return Response({'detail': 'Expense not found.'}, status=status.HTTP_404_NOT_FOUND)

        role = get_role(request)
        if role not in ('manager', 'cfo', 'admin'):
            return Response({'detail': 'Insufficient permissions to approve expenses.'}, status=status.HTTP_403_FORBIDDEN)

        if role == 'manager':
            expense.manager_approval = 'Approved'
        elif role in ('cfo', 'admin'):
            expense.manager_approval = 'Approved'
            expense.cfo_approval     = 'Approved'
            expense.status           = 'Approved'

        if expense.cfo_approval == 'Approved':
            expense.status = 'Approved'

        expense.save()
        return Response(ExpenseSerializer(expense).data)


class ExpenseRejectView(APIView):
    """POST /api/expenses/{id}/reject/"""
    permission_classes = [IsAuthenticated]

    def post(self, request, pk):
        try:
            expense = Expense.objects.get(pk=pk)
        except Expense.DoesNotExist:
            return Response({'detail': 'Expense not found.'}, status=status.HTTP_404_NOT_FOUND)

        role = get_role(request)
        if role not in ('manager', 'cfo', 'admin'):
            return Response({'detail': 'Insufficient permissions.'}, status=status.HTTP_403_FORBIDDEN)

        expense.status = 'Rejected'
        if role == 'manager':
            expense.manager_approval = 'Rejected'
        else:
            expense.cfo_approval = 'Rejected'
        expense.save()
        return Response(ExpenseSerializer(expense).data)


# ─── Reimbursements ────────────────────────────────────────────────────────
class ReimbursementListCreateView(generics.ListCreateAPIView):
    """GET/POST /api/reimbursements/"""
    permission_classes = [IsAuthenticated]
    filter_backends    = [filters.SearchFilter, filters.OrderingFilter]
    search_fields      = ['employee_name', 'reason', 'ref_id']
    ordering           = ['-created_at']

    def get_queryset(self):
        qs = Reimbursement.objects.all()
        status_param = self.request.query_params.get('status')
        if status_param:
            qs = qs.filter(status=status_param)
        return qs

    def get_serializer_class(self):
        return ReimbursementCreateSerializer if self.request.method == 'POST' else ReimbursementSerializer

    def perform_create(self, serializer):
        user_email = getattr(self.request.user, 'email', 'Finance Staff')
        serializer.save(created_by=user_email)

    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        self.perform_create(serializer)
        instance = Reimbursement.objects.get(ref_id=serializer.instance.ref_id)
        return Response(ReimbursementSerializer(instance).data, status=status.HTTP_201_CREATED)


class ReimbursementDetailView(generics.RetrieveUpdateDestroyAPIView):
    queryset           = Reimbursement.objects.all()
    permission_classes = [IsAuthenticated]
    serializer_class   = ReimbursementSerializer


class ReimbursementApproveView(APIView):
    """POST /api/reimbursements/{id}/approve/"""
    permission_classes = [IsAuthenticated]

    def post(self, request, pk):
        try:
            r = Reimbursement.objects.get(pk=pk)
        except Reimbursement.DoesNotExist:
            return Response({'detail': 'Not found.'}, status=status.HTTP_404_NOT_FOUND)

        role = get_role(request)
        if role not in ('cfo', 'admin'):
            return Response({'detail': 'Only CFO/Admin can approve reimbursements.'}, status=status.HTTP_403_FORBIDDEN)

        r.status = 'Approved'
        r.save()
        return Response(ReimbursementSerializer(r).data)


class ReimbursementMarkPaidView(APIView):
    """POST /api/reimbursements/{id}/mark_paid/"""
    permission_classes = [IsAuthenticated]

    def post(self, request, pk):
        try:
            r = Reimbursement.objects.get(pk=pk)
        except Reimbursement.DoesNotExist:
            return Response({'detail': 'Not found.'}, status=status.HTTP_404_NOT_FOUND)

        serializer = MarkPaidSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        r.status    = 'Paid'
        r.paid_date = serializer.validated_data.get('paid_date') or datetime.date.today()
        r.save()
        return Response(ReimbursementSerializer(r).data)


# ─── Stats / Summary ──────────────────────────────────────────────────────
class ExpenseSummaryView(APIView):
    """GET /api/expenses/summary/ — Dashboard KPIs"""
    permission_classes = [IsAuthenticated]

    def get(self, request):
        total_expenses     = Expense.objects.aggregate(total=Sum('amount'))['total'] or 0
        approved_expenses  = Expense.objects.filter(status='Approved').aggregate(total=Sum('amount'))['total'] or 0
        pending_count      = Expense.objects.filter(status='Pending').count()
        total_reimb        = Reimbursement.objects.aggregate(total=Sum('amount'))['total'] or 0
        pending_reimb      = Reimbursement.objects.filter(status='Pending').count()

        return Response({
            'total_expenses':    float(total_expenses),
            'approved_expenses': float(approved_expenses),
            'pending_expenses':  pending_count,
            'total_reimbursements': float(total_reimb),
            'pending_reimbursements': pending_reimb,
        })


# ─── Health Check ─────────────────────────────────────────────────────────
class HealthCheckView(APIView):
    permission_classes = []

    def get(self, request):
        return Response({'service': 'expenses-service', 'status': 'healthy', 'version': '1.0.0'})

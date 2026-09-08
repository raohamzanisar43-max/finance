"""Finance Portal — Budgeting Service Views"""
from rest_framework import generics, status
from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework.permissions import IsAuthenticated
from rest_framework_simplejwt.authentication import JWTAuthentication

from .models import Budget
from .serializers import BudgetSerializer, BudgetUpdateSerializer


def get_role(request):
    try:
        token = JWTAuthentication().get_validated_token(
            JWTAuthentication().get_raw_token(JWTAuthentication().get_header(request))
        )
        return token.get('role', 'staff')
    except Exception:
        return 'staff'


class BudgetListCreateView(generics.ListCreateAPIView):
    queryset           = Budget.objects.all()
    permission_classes = [IsAuthenticated]
    serializer_class   = BudgetSerializer

    def get_queryset(self):
        qs = Budget.objects.all()
        budget_type = self.request.query_params.get('type')
        fiscal_year = self.request.query_params.get('fiscal_year')
        if budget_type:
            qs = qs.filter(budget_type=budget_type)
        if fiscal_year:
            qs = qs.filter(fiscal_year=fiscal_year)
        return qs

    def perform_create(self, serializer):
        role = get_role(self.request)
        if role not in ('cfo', 'admin'):
            from rest_framework.exceptions import PermissionDenied
            raise PermissionDenied('Only CFO/Admin can create budget entries.')
        serializer.save(created_by=getattr(self.request.user, 'email', 'CFO'))


class BudgetDetailView(generics.RetrieveDestroyAPIView):
    queryset           = Budget.objects.all()
    permission_classes = [IsAuthenticated]
    serializer_class   = BudgetSerializer


class BudgetUpdateAmountView(APIView):
    permission_classes = [IsAuthenticated]

    def patch(self, request, pk):
        try:
            budget = Budget.objects.get(pk=pk)
        except Budget.DoesNotExist:
            return Response({'detail': 'Budget not found.'}, status=status.HTTP_404_NOT_FOUND)

        role = get_role(request)
        if role not in ('cfo', 'admin'):
            return Response({'detail': 'Only CFO/Admin can update budgets.'}, status=status.HTTP_403_FORBIDDEN)

        serializer = BudgetUpdateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        budget.amount = serializer.validated_data['amount']
        budget.save()
        return Response(BudgetSerializer(budget).data)


class HealthCheckView(APIView):
    permission_classes = []

    def get(self, request):
        return Response({'service': 'budgeting-service', 'status': 'healthy', 'version': '1.0.0'})

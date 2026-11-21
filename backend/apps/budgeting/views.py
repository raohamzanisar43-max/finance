"""Finance Portal — Budgeting Views"""
from rest_framework import generics, status
from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework.permissions import IsAuthenticated

from .models import Budget
from .serializers import BudgetSerializer, BudgetUpdateSerializer
from apps.audit.helpers import log_action
from apps.users.permissions import IsCFO, IsManagerOrAbove, WriteRoles


class BudgetListCreateView(generics.ListCreateAPIView):
    serializer_class = BudgetSerializer

    def get_permissions(self):
        return [IsCFO()] if self.request.method == 'POST' else [IsManagerOrAbove()]

    def get_queryset(self):
        qs = Budget.objects.all()
        params = self.request.query_params
        if params.get('type'):
            qs = qs.filter(budget_type=params['type'])
        if params.get('fiscal_year'):
            qs = qs.filter(fiscal_year=params['fiscal_year'])
        return qs

    def perform_create(self, serializer):
        budget = serializer.save(created_by=self.request.user.email)
        log_action(self.request, 'Created Budget',
                   f'Created {budget.budget_type} budget {budget.ref_id} "{budget.name}" (Rs {budget.amount:,.2f})')


class BudgetDetailView(generics.RetrieveDestroyAPIView):
    queryset           = Budget.objects.all()
    permission_classes = [WriteRoles]
    serializer_class   = BudgetSerializer
    read_roles         = ('manager', 'cfo', 'admin')
    write_roles        = ('cfo', 'admin')

    def perform_destroy(self, instance):
        log_action(self.request, 'Deleted Budget', f'Deleted budget {instance.ref_id} "{instance.name}"')
        instance.delete()


class BudgetUpdateAmountView(APIView):
    permission_classes = [IsCFO]

    def patch(self, request, pk):
        try:
            budget = Budget.objects.get(pk=pk)
        except Budget.DoesNotExist:
            return Response({'detail': 'Budget not found.'}, status=status.HTTP_404_NOT_FOUND)

        serializer = BudgetUpdateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        previous, budget.amount = budget.amount, serializer.validated_data['amount']
        budget.save()
        log_action(request, 'Updated Budget',
                   f'Adjusted budget {budget.ref_id} from Rs {previous:,.2f} to Rs {budget.amount:,.2f}')
        return Response(BudgetSerializer(budget).data)

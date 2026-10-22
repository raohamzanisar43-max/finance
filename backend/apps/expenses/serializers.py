"""Finance Portal — Expenses Service Serializers"""
from rest_framework import serializers
from .models import Expense, Reimbursement


class ExpenseSerializer(serializers.ModelSerializer):
    class Meta:
        model  = Expense
        fields = '__all__'
        read_only_fields = ['ref_id', 'created_by', 'created_by_role', 'status', 'manager_approval', 'cfo_approval', 'created_at', 'updated_at']


class ExpenseCreateSerializer(serializers.ModelSerializer):
    class Meta:
        model  = Expense
        fields = ['category', 'description', 'amount', 'department', 'location', 'project', 'receipt', 'notes']

    def validate_amount(self, value):
        if value <= 0:
            raise serializers.ValidationError('Amount must be greater than zero.')
        return value


class ExpenseApproveSerializer(serializers.Serializer):
    approver_role = serializers.ChoiceField(choices=['manager', 'cfo', 'admin'])
    notes         = serializers.CharField(required=False, allow_blank=True)


class ReimbursementSerializer(serializers.ModelSerializer):
    class Meta:
        model  = Reimbursement
        fields = '__all__'
        read_only_fields = ['ref_id', 'created_by', 'status', 'paid_date', 'created_at', 'updated_at']


class ReimbursementCreateSerializer(serializers.ModelSerializer):
    class Meta:
        model  = Reimbursement
        fields = ['employee_name', 'amount', 'reason', 'receipt', 'department', 'location', 'notes']

    def validate_amount(self, value):
        if value <= 0:
            raise serializers.ValidationError('Amount must be greater than zero.')
        return value


class MarkPaidSerializer(serializers.Serializer):
    paid_date = serializers.DateField(required=False)

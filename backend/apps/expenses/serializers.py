"""Finance Portal — Expenses Service Serializers"""
from decimal import Decimal

from rest_framework import serializers
from apps.customfields.services import CustomValuesField
from .models import Expense, Reimbursement


class ExpenseSerializer(serializers.ModelSerializer):
    class Meta:
        model  = Expense
        fields = '__all__'
        read_only_fields = ['ref_id', 'created_by', 'created_by_role', 'status', 'manager_approval', 'cfo_approval', 'created_at', 'updated_at']


class ExpenseCreateSerializer(serializers.ModelSerializer):
    # The total may be omitted when quantity x unit price is given.
    amount = serializers.DecimalField(max_digits=12, decimal_places=2, required=False)
    extra  = CustomValuesField('expenses')

    class Meta:
        model  = Expense
        fields = ['category', 'description', 'amount', 'department', 'location', 'project', 'receipt', 'notes',
                  'expense_date', 'quantity', 'unit', 'unit_price', 'paid_by', 'requested_by', 'approved_by',
                  'payment_mode', 'non_payment_mode', 'extra']

    def validate_amount(self, value):
        if value <= 0:
            raise serializers.ValidationError('Amount must be greater than zero.')
        return value

    def validate_quantity(self, value):
        if value is not None and value <= 0:
            raise serializers.ValidationError('Quantity must be greater than zero.')
        return value

    def validate_unit_price(self, value):
        if value is not None and value < 0:
            raise serializers.ValidationError('Unit price cannot be negative.')
        return value

    def validate(self, attrs):
        if attrs.get('amount') is None:
            qty, price = attrs.get('quantity'), attrs.get('unit_price')
            if qty is not None and price is not None:
                attrs['amount'] = (qty * price).quantize(Decimal('0.01'))
            elif not (self.instance and self.instance.amount):
                raise serializers.ValidationError({'amount': 'Provide the total amount (or quantity and unit price).'})
        return attrs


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

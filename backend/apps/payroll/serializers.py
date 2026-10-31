"""Finance Portal — Payroll Service Serializers"""
from rest_framework import serializers
from .models import PayrollEntry


class PayrollSerializer(serializers.ModelSerializer):
    class Meta:
        model  = PayrollEntry
        fields = '__all__'
        read_only_fields = ['ref_id', 'created_by', 'net_salary', 'created_at', 'updated_at']


class PayrollCreateSerializer(serializers.ModelSerializer):
    class Meta:
        model  = PayrollEntry
        fields = ['employee_name', 'designation', 'department', 'location', 'gross_salary', 'allowances',
                  'extra_expenses', 'tax_deducted', 'other_deductions', 'pay_period', 'payee_type',
                  'payment_date', 'cheque_number', 'cheque_date', 'payment_mode', 'payment_status', 'notes']

    def validate_gross_salary(self, value):
        # Basic may be 0 when the whole payment is an allowance (e.g. a conveyance-only stipend).
        if value < 0:
            raise serializers.ValidationError('Basic salary cannot be negative.')
        return value

    def _non_negative(self, value, label):
        if value is not None and value < 0:
            raise serializers.ValidationError(f'{label} cannot be negative.')
        return value

    def validate_allowances(self, value):
        return self._non_negative(value, 'Allowances')

    def validate_tax_deducted(self, value):
        return self._non_negative(value, 'Tax')

    def validate_extra_expenses(self, value):
        return self._non_negative(value, 'Extra expenses')

    def validate_other_deductions(self, value):
        return self._non_negative(value, 'Deductions')

    def validate(self, attrs):
        earnings = attrs.get('gross_salary', 0) + (attrs.get('allowances') or 0)
        if earnings <= 0:
            raise serializers.ValidationError({'gross_salary': 'Total earnings must be greater than zero.'})
        deductions = (attrs.get('tax_deducted') or 0) + (attrs.get('other_deductions') or 0)
        if deductions > earnings:
            raise serializers.ValidationError({'other_deductions': 'Deductions cannot exceed total earnings.'})
        return attrs

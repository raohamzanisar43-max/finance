"""Finance Portal — Payroll Service Serializers"""
import re

from rest_framework import serializers
from apps.customfields.services import CustomValuesField
from .models import PayrollEntry


MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September',
          'October', 'November', 'December']
_ISO_MONTH = re.compile(r'^\s*(\d{4})[-/](\d{1,2})\s*$')
_NAME_MONTH = re.compile(r'^\s*([A-Za-z]{3,9})\.?[\s,\-]*(\d{4})\s*$')


def normalize_period(value):
    """'2026-09', 'sep 2026', 'September, 2026' -> 'September 2026'. Anything else is kept as typed."""
    text = str(value or '').strip()
    match = _ISO_MONTH.match(text)
    if match and 1 <= int(match.group(2)) <= 12:
        return f'{MONTHS[int(match.group(2)) - 1]} {match.group(1)}'
    match = _NAME_MONTH.match(text)
    if match:
        for name in MONTHS:
            if name.lower().startswith(match.group(1).lower()[:3]) and name.lower().startswith(match.group(1).lower()):
                return f'{name} {match.group(2)}'
    return text


class PayrollSerializer(serializers.ModelSerializer):
    def validate_pay_period(self, value):
        return normalize_period(value)

    class Meta:
        model  = PayrollEntry
        fields = '__all__'
        read_only_fields = ['ref_id', 'created_by', 'net_salary', 'created_at', 'updated_at']


class PayrollCreateSerializer(serializers.ModelSerializer):
    extra = CustomValuesField('payroll')

    class Meta:
        model  = PayrollEntry
        fields = ['employee_name', 'designation', 'department', 'location', 'gross_salary', 'allowances',
                  'extra_expenses', 'tax_deducted', 'other_deductions', 'pay_period', 'payee_type',
                  'payment_date', 'cheque_number', 'cheque_date', 'payment_mode', 'payment_status', 'notes', 'extra']

    def validate_pay_period(self, value):
        return normalize_period(value)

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

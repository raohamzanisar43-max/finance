"""Finance Portal — Payroll Service Serializers"""
import re

from rest_framework import serializers
from apps.customfields.services import CustomValuesField
from .models import DEDUCTION_FIELDS, EARNING_FIELDS, PayrollEntry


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
        fields = ['employee_name', 'employee_code', 'designation', 'department', 'location', 'grade',
                  'bank_reference', 'working_days', *EARNING_FIELDS, 'other_allowance_label',
                  *DEDUCTION_FIELDS, 'other_deduction_label', 'pay_period', 'payee_type',
                  'payment_date', 'cheque_number', 'cheque_date', 'payment_mode', 'payment_status', 'notes', 'extra']

    def validate_pay_period(self, value):
        return normalize_period(value)

    def validate(self, attrs):
        errors = {name: f'{name.replace("_", " ").capitalize()} cannot be negative.'
                  for name in (*EARNING_FIELDS, *DEDUCTION_FIELDS) if (attrs.get(name) or 0) < 0}
        if errors:
            raise serializers.ValidationError(errors)
        # On a partial edit, fields that were not sent keep their saved value.
        value = lambda name: attrs.get(name, getattr(self.instance, name, 0)) or 0
        earnings = sum(value(n) for n in EARNING_FIELDS)
        if earnings <= 0:
            raise serializers.ValidationError({'gross_salary': 'Total earnings must be greater than zero.'})
        if sum(value(n) for n in DEDUCTION_FIELDS) > earnings:
            raise serializers.ValidationError({'other_deductions': 'Deductions cannot exceed total earnings.'})
        return attrs

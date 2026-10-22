"""Finance Portal — Payroll Service Serializers"""
from rest_framework import serializers
from .models import PayrollEntry


class PayrollSerializer(serializers.ModelSerializer):
    class Meta:
        model  = PayrollEntry
        fields = '__all__'
        read_only_fields = ['ref_id', 'created_by', 'net_salary', 'tax_deducted', 'created_at', 'updated_at']


class PayrollCreateSerializer(serializers.ModelSerializer):
    class Meta:
        model  = PayrollEntry
        fields = ['employee_name', 'designation', 'department', 'location', 'gross_salary', 'pay_period', 'notes']

    def validate_gross_salary(self, value):
        if value <= 0:
            raise serializers.ValidationError('Gross salary must be positive.')
        return value

"""Finance Portal — Budgeting Service Serializers"""
from rest_framework import serializers
from .models import Budget


class BudgetSerializer(serializers.ModelSerializer):
    class Meta:
        model  = Budget
        fields = '__all__'
        read_only_fields = ['ref_id', 'created_by', 'created_at', 'updated_at']


class BudgetUpdateSerializer(serializers.Serializer):
    amount = serializers.DecimalField(max_digits=14, decimal_places=2)

    def validate_amount(self, value):
        if value < 0:
            raise serializers.ValidationError('Budget amount cannot be negative.')
        return value

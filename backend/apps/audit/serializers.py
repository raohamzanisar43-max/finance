"""Finance Portal — Audit Serializers"""
from rest_framework import serializers
from .models import AuditLog


class AuditLogSerializer(serializers.ModelSerializer):
    class Meta:
        model  = AuditLog
        fields = '__all__'
        read_only_fields = ['ref_id', 'timestamp']


class AuditLogCreateSerializer(serializers.Serializer):
    action = serializers.CharField(max_length=200)
    detail = serializers.CharField()

"""Finance Portal — Audit Service Serializers"""
from rest_framework import serializers
from .models import AuditLog


class AuditLogSerializer(serializers.ModelSerializer):
    class Meta:
        model  = AuditLog
        fields = '__all__'
        read_only_fields = ['ref_id', 'timestamp']


class AuditLogCreateSerializer(serializers.ModelSerializer):
    class Meta:
        model  = AuditLog
        fields = ['service', 'role', 'user_email', 'action', 'detail']

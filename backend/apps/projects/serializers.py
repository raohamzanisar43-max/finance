"""Finance Portal — Projects Service Serializers"""
from rest_framework import serializers
from .models import Project, ClientInvoice


class ProjectSerializer(serializers.ModelSerializer):
    class Meta:
        model  = Project
        fields = '__all__'
        read_only_fields = ['ref_id', 'created_by', 'created_at', 'updated_at']


class ProjectCreateSerializer(serializers.ModelSerializer):
    class Meta:
        model  = Project
        fields = ['name', 'department', 'location', 'target_budget', 'start_date', 'end_date', 'description']

    def validate_target_budget(self, value):
        if value < 0:
            raise serializers.ValidationError('Target budget cannot be negative.')
        return value

    def validate(self, attrs):
        start, end = attrs.get('start_date'), attrs.get('end_date')
        if start and end and end < start:
            raise serializers.ValidationError({'end_date': 'End date cannot be before the start date.'})
        return attrs


class ProjectStatusSerializer(serializers.Serializer):
    status = serializers.ChoiceField(choices=['Planning', 'Ongoing', 'On Hold', 'Completed', 'Cancelled'])


class ClientInvoiceSerializer(serializers.ModelSerializer):
    class Meta:
        model  = ClientInvoice
        fields = '__all__'
        read_only_fields = ['ref_id', 'created_by', 'created_at', 'updated_at']


class ClientInvoiceCreateSerializer(serializers.ModelSerializer):
    class Meta:
        model  = ClientInvoice
        fields = ['client_name', 'amount', 'payment_date', 'linked_project', 'notes']

    def validate_amount(self, value):
        if value <= 0:
            raise serializers.ValidationError('Amount must be greater than zero.')
        return value

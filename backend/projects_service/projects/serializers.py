"""Finance Portal — Projects Service Serializers"""
from rest_framework import serializers
from .models import Project, ClientInvoice


class ProjectSerializer(serializers.ModelSerializer):
    class Meta:
        model  = Project
        fields = '__all__'
        read_only_fields = ['ref_id', 'created_at', 'updated_at']


class ProjectCreateSerializer(serializers.ModelSerializer):
    class Meta:
        model  = Project
        fields = ['name', 'department', 'location', 'target_budget', 'start_date', 'end_date', 'description']


class ProjectStatusSerializer(serializers.Serializer):
    status = serializers.ChoiceField(choices=['Planning', 'Ongoing', 'On Hold', 'Completed', 'Cancelled'])


class ClientInvoiceSerializer(serializers.ModelSerializer):
    class Meta:
        model  = ClientInvoice
        fields = '__all__'
        read_only_fields = ['ref_id', 'created_at', 'updated_at']


class ClientInvoiceCreateSerializer(serializers.ModelSerializer):
    class Meta:
        model  = ClientInvoice
        fields = ['client_name', 'amount', 'payment_date', 'linked_project', 'notes']

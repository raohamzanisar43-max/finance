"""Finance Portal — Procurement Service Serializers"""
from rest_framework import serializers
from .models import Procurement, VendorInvoice


class ProcurementSerializer(serializers.ModelSerializer):
    class Meta:
        model  = Procurement
        fields = '__all__'
        read_only_fields = ['ref_id', 'status', 'cfo_approval', 'fulfillment_status', 'created_at', 'updated_at']


class ProcurementCreateSerializer(serializers.ModelSerializer):
    class Meta:
        model  = Procurement
        fields = ['item', 'vendor', 'estimated_cost', 'department', 'location', 'project', 'notes']


class FulfillmentUpdateSerializer(serializers.Serializer):
    fulfillment_status = serializers.ChoiceField(choices=['Pending', 'Ordered', 'Delivered'])


class VendorInvoiceSerializer(serializers.ModelSerializer):
    class Meta:
        model  = VendorInvoice
        fields = '__all__'
        read_only_fields = ['ref_id', 'status', 'created_at', 'updated_at']


class VendorInvoiceCreateSerializer(serializers.ModelSerializer):
    class Meta:
        model  = VendorInvoice
        fields = ['vendor_name', 'amount', 'due_date', 'linked_procurement_ref', 'description', 'notes']

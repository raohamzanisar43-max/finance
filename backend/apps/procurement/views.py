"""Finance Portal — Procurement Views"""
import datetime

from rest_framework import generics, status, filters
from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework.permissions import IsAuthenticated

from .models import Procurement, VendorInvoice
from .serializers import (
    ProcurementSerializer, ProcurementCreateSerializer, FulfillmentUpdateSerializer,
    VendorInvoiceSerializer, VendorInvoiceCreateSerializer,
)
from apps.audit.helpers import log_action
from apps.common.helpers import get_role
from apps.users.permissions import IsManagerOrAbove, WriteRoles


def _not_found():
    return Response({'detail': 'Not found.'}, status=status.HTTP_404_NOT_FOUND)


def _conflict(detail):
    return Response({'detail': detail}, status=status.HTTP_409_CONFLICT)


class ProcurementListCreateView(generics.ListCreateAPIView):
    permission_classes = [IsAuthenticated]
    filter_backends    = [filters.SearchFilter, filters.OrderingFilter]
    search_fields      = ['item', 'vendor', 'ref_id', 'department']
    ordering           = ['-created_at']

    def get_queryset(self):
        qs = Procurement.objects.all()
        if self.request.query_params.get('status'):
            qs = qs.filter(status=self.request.query_params['status'])
        return qs

    def get_serializer_class(self):
        return ProcurementCreateSerializer if self.request.method == 'POST' else ProcurementSerializer

    def perform_create(self, serializer):
        p = serializer.save(created_by=self.request.user.email)
        log_action(self.request, 'Created Purchase Request',
                   f'Raised procurement request {p.ref_id} for {p.item} (Rs {p.estimated_cost:,.2f})')

    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        self.perform_create(serializer)
        return Response(ProcurementSerializer(serializer.instance).data, status=status.HTTP_201_CREATED)


class ProcurementDetailView(generics.RetrieveUpdateDestroyAPIView):
    queryset           = Procurement.objects.all()
    permission_classes = [WriteRoles]
    serializer_class   = ProcurementSerializer

    @staticmethod
    def owner_editable(procurement):
        return procurement.status == 'Pending Approval'

    def perform_destroy(self, instance):
        log_action(self.request, 'Deleted Purchase Request', f'Deleted procurement request {instance.ref_id}')
        instance.delete()


class ProcurementApproveView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request, pk):
        try:
            p = Procurement.objects.get(pk=pk)
        except Procurement.DoesNotExist:
            return _not_found()

        if get_role(request) not in ('cfo', 'admin'):
            return Response({'detail': 'Only CFO/Admin can approve procurement.'},
                            status=status.HTTP_403_FORBIDDEN)
        if p.status != 'Pending Approval':
            return _conflict(f'Only requests awaiting approval can be approved (this one is {p.status}).')

        p.cfo_approval = 'Approved'
        p.status       = 'Approved'
        p.save()
        log_action(request, 'Approved Procurement', f'Approved purchase request {p.ref_id}')
        return Response(ProcurementSerializer(p).data)


class ProcurementRejectView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request, pk):
        try:
            p = Procurement.objects.get(pk=pk)
        except Procurement.DoesNotExist:
            return _not_found()

        if get_role(request) not in ('cfo', 'admin'):
            return Response({'detail': 'Only CFO/Admin can reject procurement.'},
                            status=status.HTTP_403_FORBIDDEN)
        if p.status != 'Pending Approval':
            return _conflict(f'Only requests awaiting approval can be rejected (this one is {p.status}).')

        p.cfo_approval = 'Rejected'
        p.status       = 'Rejected'
        p.save()
        log_action(request, 'Rejected Procurement', f'Rejected purchase request {p.ref_id}')
        return Response(ProcurementSerializer(p).data)


class ProcurementUpdateFulfillmentView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request, pk):
        try:
            p = Procurement.objects.get(pk=pk)
        except Procurement.DoesNotExist:
            return _not_found()

        if get_role(request) not in ('manager', 'cfo', 'admin'):
            return Response({'detail': 'Only Manager/CFO/Admin can update fulfillment.'},
                            status=status.HTTP_403_FORBIDDEN)
        if p.cfo_approval != 'Approved':
            return _conflict('Fulfillment can only be updated once the request has been approved.')

        serializer = FulfillmentUpdateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        fulfillment = serializer.validated_data['fulfillment_status']

        p.fulfillment_status = fulfillment
        # 'Pending' fulfillment simply means approved and not yet ordered.
        p.status = 'Approved' if fulfillment == 'Pending' else fulfillment
        p.save()
        log_action(request, 'Updated Procurement Status', f'Fulfillment for {p.ref_id} set to {fulfillment}')
        return Response(ProcurementSerializer(p).data)


class VendorInvoiceListCreateView(generics.ListCreateAPIView):
    permission_classes = [IsManagerOrAbove]   # payables are not for staff
    filter_backends    = [filters.SearchFilter, filters.OrderingFilter]
    search_fields      = ['vendor_name', 'ref_id']
    ordering           = ['-created_at']

    def get_queryset(self):
        # Unpaid invoices past their due date are flagged Overdue on read.
        VendorInvoice.objects.filter(
            status='Unpaid', due_date__lt=datetime.date.today()
        ).update(status='Overdue')
        qs = VendorInvoice.objects.all()
        if self.request.query_params.get('status'):
            qs = qs.filter(status=self.request.query_params['status'])
        return qs

    def get_serializer_class(self):
        return VendorInvoiceCreateSerializer if self.request.method == 'POST' else VendorInvoiceSerializer

    def perform_create(self, serializer):
        inv = serializer.save(created_by=self.request.user.email)
        log_action(self.request, 'Logged Vendor Invoice',
                   f'Recorded invoice {inv.ref_id} from {inv.vendor_name} (Rs {inv.amount:,.2f})')

    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        self.perform_create(serializer)
        return Response(VendorInvoiceSerializer(serializer.instance).data, status=status.HTTP_201_CREATED)


class VendorInvoiceDetailView(generics.RetrieveUpdateDestroyAPIView):
    queryset           = VendorInvoice.objects.all()
    permission_classes = [WriteRoles]
    serializer_class   = VendorInvoiceSerializer
    read_roles         = ('manager', 'cfo', 'admin')

    @staticmethod
    def owner_editable(invoice):
        return invoice.status != 'Paid'

    def perform_destroy(self, instance):
        log_action(self.request, 'Deleted Vendor Invoice', f'Deleted vendor invoice {instance.ref_id}')
        instance.delete()


class VendorInvoiceMarkPaidView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request, pk):
        try:
            inv = VendorInvoice.objects.get(pk=pk)
        except VendorInvoice.DoesNotExist:
            return _not_found()

        if get_role(request) not in ('cfo', 'admin'):
            return Response({'detail': 'Only CFO/Admin can pay vendor invoices.'},
                            status=status.HTTP_403_FORBIDDEN)
        if inv.status == 'Paid':
            return _conflict('This invoice has already been paid.')

        inv.status = 'Paid'
        inv.save()
        log_action(request, 'Paid Vendor Invoice', f'Marked vendor invoice {inv.ref_id} as Paid')
        return Response(VendorInvoiceSerializer(inv).data)

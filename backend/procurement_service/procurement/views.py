"""Finance Portal — Procurement Service Views"""
from rest_framework import generics, status, filters
from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework.permissions import IsAuthenticated
from rest_framework_simplejwt.authentication import JWTAuthentication

from .models import Procurement, VendorInvoice
from .serializers import (
    ProcurementSerializer, ProcurementCreateSerializer, FulfillmentUpdateSerializer,
    VendorInvoiceSerializer, VendorInvoiceCreateSerializer,
)


def get_role(request):
    try:
        token = JWTAuthentication().get_validated_token(
            JWTAuthentication().get_raw_token(JWTAuthentication().get_header(request))
        )
        return token.get('role', 'staff')
    except Exception:
        return 'staff'


class ProcurementListCreateView(generics.ListCreateAPIView):
    permission_classes = [IsAuthenticated]
    filter_backends    = [filters.SearchFilter, filters.OrderingFilter]
    search_fields      = ['item', 'vendor', 'ref_id', 'department']
    ordering           = ['-created_at']

    def get_queryset(self):
        qs = Procurement.objects.all()
        status_param = self.request.query_params.get('status')
        if status_param:
            qs = qs.filter(status=status_param)
        return qs

    def get_serializer_class(self):
        return ProcurementCreateSerializer if self.request.method == 'POST' else ProcurementSerializer

    def perform_create(self, serializer):
        serializer.save(created_by=getattr(self.request.user, 'email', 'Finance Staff'))

    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        self.perform_create(serializer)
        instance = Procurement.objects.get(ref_id=serializer.instance.ref_id)
        return Response(ProcurementSerializer(instance).data, status=status.HTTP_201_CREATED)


class ProcurementDetailView(generics.RetrieveUpdateDestroyAPIView):
    queryset           = Procurement.objects.all()
    permission_classes = [IsAuthenticated]
    serializer_class   = ProcurementSerializer


class ProcurementApproveView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request, pk):
        try:
            p = Procurement.objects.get(pk=pk)
        except Procurement.DoesNotExist:
            return Response({'detail': 'Not found.'}, status=status.HTTP_404_NOT_FOUND)

        role = get_role(request)
        if role not in ('cfo', 'admin'):
            return Response({'detail': 'Only CFO/Admin can approve procurement.'}, status=status.HTTP_403_FORBIDDEN)

        p.cfo_approval = 'Approved'
        p.status = 'Approved'
        p.save()
        return Response(ProcurementSerializer(p).data)


class ProcurementUpdateFulfillmentView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request, pk):
        try:
            p = Procurement.objects.get(pk=pk)
        except Procurement.DoesNotExist:
            return Response({'detail': 'Not found.'}, status=status.HTTP_404_NOT_FOUND)

        serializer = FulfillmentUpdateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        p.fulfillment_status = serializer.validated_data['fulfillment_status']
        p.status             = serializer.validated_data['fulfillment_status']
        p.save()
        return Response(ProcurementSerializer(p).data)


class VendorInvoiceListCreateView(generics.ListCreateAPIView):
    permission_classes = [IsAuthenticated]
    filter_backends    = [filters.SearchFilter, filters.OrderingFilter]
    search_fields      = ['vendor_name', 'ref_id']
    ordering           = ['-created_at']

    def get_queryset(self):
        qs = VendorInvoice.objects.all()
        status_param = self.request.query_params.get('status')
        if status_param:
            qs = qs.filter(status=status_param)
        return qs

    def get_serializer_class(self):
        return VendorInvoiceCreateSerializer if self.request.method == 'POST' else VendorInvoiceSerializer

    def perform_create(self, serializer):
        serializer.save(created_by=getattr(self.request.user, 'email', 'Finance Staff'))

    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        self.perform_create(serializer)
        instance = VendorInvoice.objects.get(ref_id=serializer.instance.ref_id)
        return Response(VendorInvoiceSerializer(instance).data, status=status.HTTP_201_CREATED)


class VendorInvoiceDetailView(generics.RetrieveUpdateDestroyAPIView):
    queryset           = VendorInvoice.objects.all()
    permission_classes = [IsAuthenticated]
    serializer_class   = VendorInvoiceSerializer


class VendorInvoiceMarkPaidView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request, pk):
        try:
            inv = VendorInvoice.objects.get(pk=pk)
        except VendorInvoice.DoesNotExist:
            return Response({'detail': 'Not found.'}, status=status.HTTP_404_NOT_FOUND)

        inv.status = 'Paid'
        inv.save()
        return Response(VendorInvoiceSerializer(inv).data)


class HealthCheckView(APIView):
    permission_classes = []

    def get(self, request):
        return Response({'service': 'procurement-service', 'status': 'healthy', 'version': '1.0.0'})

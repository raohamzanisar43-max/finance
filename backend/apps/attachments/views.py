"""Finance Portal — attachment API (private storage, access follows the parent record)."""
import os
import re

from django.db.models import Count
from django.http import FileResponse
from rest_framework import status
from rest_framework.parsers import MultiPartParser
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.audit.helpers import log_action
from apps.common.helpers import get_role
from apps.expenses.models import Expense, Reimbursement
from apps.payroll.models import PayrollEntry
from apps.procurement.models import Procurement, VendorInvoice
from apps.projects.models import ClientInvoice

from .models import Attachment

MAX_FILE_BYTES = 5 * 1024 * 1024
RECORD_MODELS = {
    'expense': Expense,
    'reimbursement': Reimbursement,
    'vendor-invoice': VendorInvoice,
    'procurement': Procurement,
    'client-invoice': ClientInvoice,
    'payroll': PayrollEntry,
}
# Salary records hold bank/cheque details: only managers and above may see or add their documents.
RESTRICTED = {'payroll': ('manager', 'cfo', 'admin')}
VALID_KINDS = {k for k, _ in Attachment.KINDS}

SIGNATURES = [
    (b'\x89PNG\r\n\x1a\n', 'image/png', 'png'),
    (b'\xff\xd8\xff', 'image/jpeg', 'jpg'),
    (b'GIF87a', 'image/gif', 'gif'),
    (b'GIF89a', 'image/gif', 'gif'),
    (b'%PDF-', 'application/pdf', 'pdf'),
]


def sniff(head):
    """Identify the file from its first bytes; the extension and client MIME type are not trusted."""
    for signature, content_type, extension in SIGNATURES:
        if head.startswith(signature):
            return content_type, extension
    if head[:4] == b'RIFF' and head[8:12] == b'WEBP':
        return 'image/webp', 'webp'
    return None, None


def clean_name(name):
    base = os.path.basename(name or 'file').strip()
    return re.sub(r'[^\w.\- ()]+', '_', base)[:200] or 'file'


def can_access(request, record_type):
    roles = RESTRICTED.get(record_type)
    return not roles or get_role(request) in roles


def serialize(a):
    return {
        'id': a.id, 'record_type': a.record_type, 'record_id': a.record_id, 'kind': a.kind,
        'reference': a.reference, 'description': a.description, 'original_name': a.original_name,
        'content_type': a.content_type, 'size': a.size,
        'uploaded_by': getattr(a.uploaded_by, 'full_name', '') or getattr(a.uploaded_by, 'email', ''),
        'uploaded_by_id': a.uploaded_by_id, 'created_at': a.created_at.isoformat(),
    }


def _bad(detail, code=status.HTTP_400_BAD_REQUEST):
    return Response({'detail': detail}, status=code)


class AttachmentListCreateView(APIView):
    """GET ?record_type=&record_id= -> documents of one record. POST (multipart) -> upload one file."""
    permission_classes = [IsAuthenticated]
    parser_classes = [MultiPartParser]

    def get(self, request):
        record_type = request.query_params.get('record_type', '')
        record_id = request.query_params.get('record_id', '')
        if record_type not in RECORD_MODELS or not record_id.isdigit():
            return _bad('record_type and a numeric record_id are required.')
        if not can_access(request, record_type):
            return _bad('Your role cannot view these documents.', status.HTTP_403_FORBIDDEN)
        qs = Attachment.objects.filter(record_type=record_type, record_id=int(record_id)).select_related('uploaded_by')
        return Response([serialize(a) for a in qs])

    def post(self, request):
        record_type = request.data.get('record_type', '')
        record_id = str(request.data.get('record_id', ''))
        if record_type not in RECORD_MODELS or not record_id.isdigit():
            return _bad('record_type and a numeric record_id are required.')
        if not can_access(request, record_type):
            return _bad('Your role cannot add documents to this record.', status.HTTP_403_FORBIDDEN)
        if not RECORD_MODELS[record_type].objects.filter(pk=int(record_id)).exists():
            return _bad('That record does not exist.', status.HTTP_404_NOT_FOUND)

        upload = request.FILES.get('file')
        if upload is None:
            return _bad('Attach a file in the "file" field.')
        if upload.size > MAX_FILE_BYTES:
            return _bad('File is too large (maximum 5 MB).')
        if upload.size == 0:
            return _bad('The file is empty.')
        content_type, extension = sniff(upload.read(16))
        upload.seek(0)
        if not content_type:
            return _bad('Unsupported file. Upload a PNG, JPG, WEBP, GIF image or a PDF.')

        kind = request.data.get('kind', 'Other')
        if kind not in VALID_KINDS:
            kind = 'Other'
        name = clean_name(upload.name)
        stem = name.rsplit('.', 1)[0] if '.' in name else name
        attachment = Attachment.objects.create(
            record_type=record_type, record_id=int(record_id), kind=kind,
            reference=str(request.data.get('reference', ''))[:100].strip(),
            description=str(request.data.get('description', ''))[:255].strip(),
            file=upload, original_name=f'{stem}.{extension}', content_type=content_type,
            size=upload.size, uploaded_by=request.user,
        )
        log_action(request, 'Uploaded Document',
                   f'Attached {kind} "{attachment.original_name}" to {record_type} #{record_id}')
        return Response(serialize(attachment), status=status.HTTP_201_CREATED)


class AttachmentCountsView(APIView):
    """GET ?record_type= -> {record_id: number_of_documents} for badges in tables."""
    permission_classes = [IsAuthenticated]

    def get(self, request):
        record_type = request.query_params.get('record_type', '')
        if record_type not in RECORD_MODELS:
            return _bad('Unknown record_type.')
        if not can_access(request, record_type):
            return Response({})
        rows = Attachment.objects.filter(record_type=record_type).values('record_id').annotate(n=Count('id'))
        return Response({str(r['record_id']): r['n'] for r in rows})


class AttachmentFileView(APIView):
    """GET /api/attachments/<id>/file/ -> the file, only for signed-in users allowed to see the record."""
    permission_classes = [IsAuthenticated]

    def get(self, request, pk):
        try:
            attachment = Attachment.objects.get(pk=pk)
        except Attachment.DoesNotExist:
            return _bad('Not found.', status.HTTP_404_NOT_FOUND)
        if not can_access(request, attachment.record_type):
            return _bad('Your role cannot view this document.', status.HTTP_403_FORBIDDEN)
        try:
            handle = attachment.file.open('rb')
        except FileNotFoundError:
            return _bad('The stored file is missing.', status.HTTP_404_NOT_FOUND)
        response = FileResponse(handle, content_type=attachment.content_type)
        disposition = 'attachment' if request.query_params.get('download') else 'inline'
        response['Content-Disposition'] = f'{disposition}; filename="{attachment.original_name}"'
        response['Content-Security-Policy'] = "default-src 'none'; style-src 'unsafe-inline'; sandbox"
        response['Cache-Control'] = 'private, max-age=300'
        return response


class AttachmentDeleteView(APIView):
    """DELETE: CFO/Admin any document; others only documents they uploaded themselves."""
    permission_classes = [IsAuthenticated]

    def delete(self, request, pk):
        try:
            attachment = Attachment.objects.get(pk=pk)
        except Attachment.DoesNotExist:
            return _bad('Not found.', status.HTTP_404_NOT_FOUND)
        if not can_access(request, attachment.record_type):
            return _bad('Your role cannot change these documents.', status.HTTP_403_FORBIDDEN)
        if get_role(request) not in ('cfo', 'admin') and attachment.uploaded_by_id != request.user.id:
            return _bad('You can only delete documents you uploaded.', status.HTTP_403_FORBIDDEN)
        label = f'{attachment.kind} "{attachment.original_name}" ({attachment.record_type} #{attachment.record_id})'
        attachment.file.delete(save=False)
        attachment.delete()
        log_action(request, 'Deleted Document', f'Deleted {label}')
        return Response(status=status.HTTP_204_NO_CONTENT)

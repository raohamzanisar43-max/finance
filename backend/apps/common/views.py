"""Finance Portal — Portal-wide system views."""
import csv
import io

from django.http import HttpResponse
from rest_framework import status
from rest_framework.parsers import MultiPartParser
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.audit.helpers import log_action

from .datasets import DATASETS
from .helpers import get_role
from .importer import ImportFileError, ImportValidationError, run_import


class HealthCheckView(APIView):
    """GET /api/health/ — liveness probe for the whole portal."""

    permission_classes = []

    def get(self, request):
        return Response({
            'service': 'finance-portal',
            'status': 'healthy',
            'version': '2.0.0',
            'domains': [
                'auth', 'expenses', 'procurement', 'payroll',
                'projects', 'budgeting', 'audit',
            ],
        })


class _ImportBase(APIView):
    permission_classes = [IsAuthenticated]

    def resolve(self, request, dataset_key):
        """Return (dataset, error_response)."""
        dataset = DATASETS.get(dataset_key)
        if dataset is None:
            return None, Response({'detail': 'Unknown dataset.'}, status=status.HTTP_404_NOT_FOUND)
        roles = dataset['roles']
        if roles and get_role(request) not in roles:
            return None, Response(
                {'detail': f'Your role cannot import {dataset["label"]}.'},
                status=status.HTTP_403_FORBIDDEN,
            )
        return dataset, None


class ImportTemplateView(_ImportBase):
    """GET /api/import/<dataset>/template/ — CSV template with an example row."""

    def get(self, request, dataset_key):
        dataset, error = self.resolve(request, dataset_key)
        if error:
            return error
        buffer = io.StringIO()
        writer = csv.writer(buffer)
        writer.writerow(dataset['columns'])
        writer.writerow(dataset['example'])
        # BOM so Excel opens the UTF-8 file correctly.
        response = HttpResponse('﻿' + buffer.getvalue(), content_type='text/csv; charset=utf-8')
        response['Content-Disposition'] = f'attachment; filename="{dataset_key}-import-template.csv"'
        return response


class ImportView(_ImportBase):
    """POST /api/import/<dataset>/ — multipart upload of a .csv or .xlsx file."""
    parser_classes = [MultiPartParser]

    def post(self, request, dataset_key):
        dataset, error = self.resolve(request, dataset_key)
        if error:
            return error
        upload = request.FILES.get('file')
        if upload is None:
            return Response({'detail': 'Attach a .csv or .xlsx file in the "file" field.'},
                            status=status.HTTP_400_BAD_REQUEST)
        try:
            count, ignored = run_import(dataset, upload, request.user, get_role(request))
        except ImportFileError as exc:
            return Response({'detail': str(exc)}, status=status.HTTP_400_BAD_REQUEST)
        except ImportValidationError as exc:
            return Response({
                'detail': f'Nothing was imported: {exc.invalid_rows} of {exc.total_rows} rows have problems. '
                          'Fix them and upload again.',
                'imported': 0,
                'invalid_rows': exc.invalid_rows,
                'total_rows': exc.total_rows,
                'row_errors': exc.problems,
            }, status=status.HTTP_400_BAD_REQUEST)

        log_action(request, 'Imported Data', f'Imported {count} {dataset["label"]} from {upload.name}')
        return Response({
            'detail': f'Imported {count} {dataset["label"]} successfully.',
            'imported': count,
            'ignored_columns': ignored,
        }, status=status.HTTP_201_CREATED)

"""Finance Portal — Portal-wide system views."""
import csv
import io
import json

from django.http import HttpResponse
from rest_framework import status
from rest_framework.parsers import MultiPartParser
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.audit.helpers import log_action

from .datasets import DATASETS
from .helpers import get_role
from apps.customfields.services import active_fields

from .exports import EXPORTERS
from .importer import ImportFileError, ImportValidationError, analyze, run_import
from .xlsx import build_workbook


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


def _template_table(dataset):
    """Template headings and example rows, with the admin-defined columns appended."""
    labels = [f.label for f in active_fields(dataset.get('key'))]
    headers = list(dataset['headers']) + labels
    examples = [list(row) + [''] * len(labels) for row in dataset['examples']]
    return headers, examples


def _build_xlsx(dataset):
    """An Excel template laid out like the real registers (banner, styled header, Grand Total)."""
    headers, examples = _template_table(dataset)
    return build_workbook(
        headers, examples,
        title=dataset.get('title'), subtitle=dataset.get('subtitle'),
        sum_columns=dataset.get('sum_columns', ()), label_column=dataset.get('label_column', 1),
        info_line=dataset.get('info_line', False), sheet_name='Template',
    )


class ImportTemplateView(_ImportBase):
    """GET /api/import/<dataset>/template/?as=xlsx|csv — template with example rows."""

    def get(self, request, dataset_key):
        dataset, error = self.resolve(request, dataset_key)
        if error:
            return error
        if request.query_params.get('as', 'xlsx') == 'csv':
            buffer = io.StringIO()
            writer = csv.writer(buffer)
            headers, examples = _template_table(dataset)
            writer.writerow(headers)
            writer.writerows(examples)
            # BOM so Excel opens the UTF-8 file correctly.
            response = HttpResponse('﻿' + buffer.getvalue(), content_type='text/csv; charset=utf-8')
            response['Content-Disposition'] = f'attachment; filename="{dataset_key}-template.csv"'
            return response
        response = HttpResponse(
            _build_xlsx(dataset),
            content_type='application/vnd.openxmlformats-officedocument.spreadsheetml.sheet')
        response['Content-Disposition'] = f'attachment; filename="{dataset_key}-template.xlsx"'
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
            options = {name: str(request.data.get(name, '')).lower() in ('1', 'true', 'yes')
                       for name in dataset.get('options', [])}
            dry_run = str(request.data.get('dry_run', '')).lower() in ('1', 'true', 'yes')
            mapping = None
            if request.data.get('mapping'):
                try:
                    mapping = json.loads(request.data['mapping'])
                    if not isinstance(mapping, dict):
                        raise ValueError
                except ValueError:
                    return Response({'detail': 'The column mapping is not valid.'}, status=status.HTTP_400_BAD_REQUEST)
            count, ignored, used, skipped = run_import(
                dataset, upload, request.user, get_role(request), options, mapping=mapping, dry_run=dry_run)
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

        sheet_note = ''
        if len(used) > 1 or skipped:
            sheet_note = ' (' + ', '.join(f"{s['sheet']}: {s['rows']}" for s in used) + ')'
        skipped_note = ''
        if skipped:
            shown = '; '.join(f"{s['sheet']} ({s['reason']})" for s in skipped[:3])
            more = f' and {len(skipped) - 3} more' if len(skipped) > 3 else ''
            skipped_note = f' Skipped: {shown}{more}.'
        if dry_run:
            return Response({
                'detail': f'All {count} rows are valid and ready to import.' + sheet_note + skipped_note,
                'dry_run': True, 'would_import': count, 'sheets': used, 'skipped_sheets': skipped,
            }, status=status.HTTP_200_OK)

        log_action(request, 'Imported Data', f'Imported {count} {dataset["label"]} from {upload.name}{sheet_note}')
        return Response({
            'detail': f'Imported {count} {dataset["label"]} successfully.' + sheet_note + skipped_note,
            'imported': count,
            'ignored_columns': ignored,
            'sheets': used,
            'skipped_sheets': skipped,
        }, status=status.HTTP_201_CREATED)


class ImportAnalyzeView(_ImportBase):
    """POST /api/import/<dataset>/analyze/ — inspect any spreadsheet and propose a column mapping (saves nothing)."""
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
            return Response(analyze(dataset, upload, request.user))
        except ImportFileError as exc:
            return Response({'detail': str(exc)}, status=status.HTTP_400_BAD_REQUEST)


class ExportView(APIView):
    """GET /api/export/<dataset>/?period=... — the data as an Excel sheet in the team's own layout."""
    permission_classes = [IsAuthenticated]

    def get(self, request, dataset_key):
        entry = EXPORTERS.get(dataset_key)
        if entry is None:
            return Response({'detail': 'Unknown dataset.'}, status=status.HTTP_404_NOT_FOUND)
        exporter, roles = entry
        if roles and get_role(request) not in roles:
            return Response({'detail': 'Your role cannot export this data.'}, status=status.HTTP_403_FORBIDDEN)
        period = (request.query_params.get('period') or '').strip() or None
        headers, rows, options = exporter(period)
        response = HttpResponse(
            build_workbook(headers, rows, **options),
            content_type='application/vnd.openxmlformats-officedocument.spreadsheetml.sheet')
        suffix = (period or 'all').replace(' ', '-')
        response['Content-Disposition'] = f'attachment; filename="{dataset_key}-{suffix}.xlsx"'
        log_action(request, 'Exported Data', f'Exported {len(rows)} {dataset_key} rows to Excel ({period or "all periods"})')
        return response

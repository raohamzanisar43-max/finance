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


def _build_xlsx(dataset):
    """An Excel template laid out like the real registers (banner, name/month line, styled header)."""
    from openpyxl import Workbook
    from openpyxl.styles import Alignment, Border, Font, PatternFill, Side
    from openpyxl.utils import get_column_letter

    headers, examples = dataset['headers'], dataset['examples']
    title = dataset.get('title')
    wb = Workbook()
    ws = wb.active
    ws.title = 'Template'
    blue = PatternFill('solid', fgColor='1F4E78')
    mid = PatternFill('solid', fgColor='4472C4')
    thin = Side(style='thin', color='999999')
    border = Border(left=thin, right=thin, top=thin, bottom=thin)
    width = len(headers)

    row = 1
    if title:
        ws.merge_cells(start_row=1, start_column=1, end_row=1, end_column=width)
        cell = ws.cell(row=1, column=1, value=title)
        cell.font, cell.fill = Font(bold=True, size=14, color='FFFFFF'), blue
        cell.alignment = Alignment(horizontal='center', vertical='center')
        ws.row_dimensions[1].height = 24
        ws.cell(row=2, column=1, value='Name:').font = Font(italic=True, size=12)
        ws.cell(row=2, column=max(3, width // 2), value='Month:').font = Font(italic=True, size=12)
        row = 3

    for col, header in enumerate(headers, start=1):
        cell = ws.cell(row=row, column=col, value=header)
        cell.font, cell.fill, cell.border = Font(bold=True, color='FFFFFF'), mid, border
        cell.alignment = Alignment(horizontal='center', vertical='center', wrap_text=True)
        ws.column_dimensions[get_column_letter(col)].width = max(12, min(34, len(str(header)) + 4))
    ws.row_dimensions[row].height = 34
    for example in examples:
        row += 1
        for col, value in enumerate(example, start=1):
            cell = ws.cell(row=row, column=col, value=value if value != '' else None)
            cell.border = border
    ws.freeze_panes = ws.cell(row=(4 if title else 2), column=1)
    buffer = io.BytesIO()
    wb.save(buffer)
    return buffer.getvalue()


class ImportTemplateView(_ImportBase):
    """GET /api/import/<dataset>/template/?as=xlsx|csv — template with example rows."""

    def get(self, request, dataset_key):
        dataset, error = self.resolve(request, dataset_key)
        if error:
            return error
        if request.query_params.get('as', 'xlsx') == 'csv':
            buffer = io.StringIO()
            writer = csv.writer(buffer)
            writer.writerow(dataset['headers'])
            writer.writerows(dataset['examples'])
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
            count, ignored = run_import(dataset, upload, request.user, get_role(request), options)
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

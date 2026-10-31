"""
Finance Portal — bulk import from CSV / Excel (.xlsx) files.

Every row is validated with the same serializer the single-record form uses, so
imported data obeys exactly the same rules. Imports are all-or-nothing: if any
row is invalid nothing is saved and every problem is reported with its row number.
"""
import csv
import datetime
import io
import re
from decimal import Decimal, InvalidOperation

from django.db import transaction
from rest_framework import serializers

MAX_FILE_BYTES = 2 * 1024 * 1024
MAX_ROWS = 1000
MAX_ERRORS_REPORTED = 50

DATE_FORMATS = ('%Y-%m-%d', '%d/%m/%Y', '%d-%m-%Y', '%d.%m.%Y', '%m/%d/%Y')
CURRENCY_NOISE = re.compile(r'(?i)\b(pkr|rs\.?|rupees?)\b|[₨,\s]')


class ImportFileError(Exception):
    """The file itself is unusable (wrong type, too large, missing columns...)."""


def _header_key(value):
    key = re.sub(r'[^a-z0-9]+', '_', str(value or '').strip().lower()).strip('_')
    # "Amount (PKR)" -> "amount"
    return re.sub(r'_(pkr|rs|usd)$', '', key)


def _cell(value):
    if value is None:
        return ''
    if isinstance(value, datetime.datetime):
        return value.date().isoformat()
    if isinstance(value, datetime.date):
        return value.isoformat()
    if isinstance(value, float) and value.is_integer():
        return str(int(value))
    return str(value).strip()


def read_table(upload):
    """Return (header_keys, rows) where rows are lists of cleaned strings."""
    if upload.size > MAX_FILE_BYTES:
        raise ImportFileError('File is too large (maximum 2 MB).')
    name = (upload.name or '').lower()
    raw_rows = []

    if name.endswith('.csv'):
        data = upload.read()
        try:
            text = data.decode('utf-8-sig')
        except UnicodeDecodeError:
            text = data.decode('cp1252', errors='replace')
        raw_rows = list(csv.reader(io.StringIO(text)))
    elif name.endswith('.xlsx'):
        from openpyxl import load_workbook
        try:
            workbook = load_workbook(upload, read_only=True, data_only=True)
        except Exception:
            raise ImportFileError('Could not read this Excel file. Save it as .xlsx and try again.')
        sheet = workbook.active
        raw_rows = [list(row) for row in sheet.iter_rows(values_only=True)]
        workbook.close()
    else:
        raise ImportFileError('Unsupported file type. Upload a .csv or .xlsx file.')

    raw_rows = [[_cell(c) for c in row] for row in raw_rows]
    raw_rows = [row for row in raw_rows if any(row)]
    if not raw_rows:
        raise ImportFileError('The file is empty.')
    header, body = raw_rows[0], raw_rows[1:]
    if not body:
        raise ImportFileError('The file has a header row but no data rows.')
    if len(body) > MAX_ROWS:
        raise ImportFileError(f'Too many rows ({len(body)}). Import at most {MAX_ROWS} rows at a time.')
    return [_header_key(h) for h in header], body


def _clean_value(field, value):
    """Coerce spreadsheet text into what the serializer field expects."""
    if value == '':
        return value
    if isinstance(field, serializers.DecimalField):
        cleaned = CURRENCY_NOISE.sub('', value)
        try:
            Decimal(cleaned)
        except InvalidOperation:
            return value  # let the serializer report it
        return cleaned
    if isinstance(field, serializers.DateField):
        for fmt in DATE_FORMATS:
            try:
                return datetime.datetime.strptime(value, fmt).date().isoformat()
            except ValueError:
                continue
        return value
    if isinstance(field, serializers.ChoiceField):
        for choice in field.choices:
            if str(choice).lower() == value.lower():
                return choice
        return value
    return value


def _format_errors(errors):
    out = {}
    for field, messages in errors.items():
        if isinstance(messages, (list, tuple)):
            out[field] = ' '.join(str(m) for m in messages)
        else:
            out[field] = str(messages)
    return out


def run_import(dataset, upload, request_user, request_role):
    """
    Validate and save every row of `upload` for `dataset` (a registry entry).
    Returns (imported_count, ignored_columns). Raises ImportFileError for a bad
    file, or ImportValidationError carrying the per-row problems.
    """
    serializer_class = dataset['serializer']
    probe = serializer_class()
    writable = {name: f for name, f in probe.fields.items() if not f.read_only}
    required = [n for n, f in writable.items() if f.required]

    header, rows = read_table(upload)
    missing = [c for c in required if c not in header]
    if missing:
        raise ImportFileError('Missing required column(s): ' + ', '.join(missing) +
                              '. Download the template to see the expected columns.')
    ignored = [h for h in header if h and h not in writable]

    problems, valid = [], []
    for index, row in enumerate(rows):
        row_number = index + 2  # +1 for header, +1 for 1-based
        payload = {}
        for key, value in zip(header, row):
            if key in writable:
                cleaned = _clean_value(writable[key], value)
                # An empty optional cell means "not provided" so defaults apply.
                if cleaned != '' or writable[key].required:
                    payload[key] = cleaned
        serializer = serializer_class(data=payload)
        if serializer.is_valid():
            valid.append(serializer)
        else:
            problems.append({'row': row_number, 'errors': _format_errors(serializer.errors)})

    if problems:
        raise ImportValidationError(problems, len(rows))

    extra = dataset['extra'](request_user, request_role)
    with transaction.atomic():
        for serializer in valid:
            serializer.save(**extra)
    return len(valid), ignored


class ImportValidationError(Exception):
    def __init__(self, problems, total_rows):
        self.total_rows = total_rows
        self.invalid_rows = len(problems)
        self.problems = problems[:MAX_ERRORS_REPORTED]
        super().__init__(f'{len(problems)} of {total_rows} rows have problems')

"""
Finance Portal — bulk import from CSV / Excel (.xlsx) files.

Works with real-world registers, not just clean tables:
  * the header row is found automatically (title banners and "Name / Month" lines above it are ignored),
  * column names are matched flexibly ("Unit Price (PKR)", "Item / Expense Description", ...),
  * "Total" / summary rows are skipped.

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
HEADER_SCAN_ROWS = 25

DATE_FORMATS = ('%Y-%m-%d', '%d/%m/%Y', '%d-%m-%Y', '%d.%m.%Y', '%d-%b-%Y', '%d %b %Y',
                '%d-%B-%Y', '%d %B %Y', '%d-%b-%y', '%m/%d/%Y')
CURRENCY_NOISE = re.compile(r'(?i)\b(pkr|rs\.?|rupees?)\b|[₨,\s]')


TOTAL_LABEL = re.compile(r'^(grand\s+|sub\s*)?total\b', re.I)
TOTAL_ANYWHERE = re.compile(r'\b(grand\s+|sub\s*)?total\b', re.I)


class ImportFileError(Exception):
    """The file itself is unusable (wrong type, too large, missing columns...)."""


class ImportValidationError(Exception):
    def __init__(self, problems, total_rows):
        self.total_rows = total_rows
        self.invalid_rows = len(problems)
        self.problems = problems[:MAX_ERRORS_REPORTED]
        super().__init__(f'{len(problems)} of {total_rows} rows have problems')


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


def read_sheets(upload):
    """
    Return [(sheet_title, numbered_rows)] for every sheet that has content.
    A CSV is a single sheet. Rows are lists of cleaned strings; numbers are 1-based sheet rows.
    """
    if upload.size > MAX_FILE_BYTES:
        raise ImportFileError('File is too large (maximum 2 MB).')
    name = (upload.name or '').lower()
    raw_sheets = []

    if name.endswith('.csv'):
        data = upload.read()
        try:
            text = data.decode('utf-8-sig')
        except UnicodeDecodeError:
            text = data.decode('cp1252', errors='replace')
        raw_sheets.append(('CSV', list(csv.reader(io.StringIO(text)))))
    elif name.endswith('.xlsx'):
        from openpyxl import load_workbook
        try:
            workbook = load_workbook(upload, read_only=True, data_only=True)
        except Exception:
            raise ImportFileError('Could not read this Excel file. Save it as .xlsx and try again.')
        for sheet in workbook.worksheets:
            raw_sheets.append((sheet.title, [list(row) for row in sheet.iter_rows(values_only=True)]))
        workbook.close()
    else:
        raise ImportFileError('Unsupported file type. Upload a .csv or .xlsx file.')

    sheets = []
    for title, raw_rows in raw_sheets:
        cleaned = [[_cell(c) for c in row] for row in raw_rows]
        numbered = [(i + 1, row) for i, row in enumerate(cleaned) if any(row)]
        if numbered:
            sheets.append((title, numbered))
    if not sheets:
        raise ImportFileError('The file is empty.')
    return sheets


def _canonical(key, aliases):
    return aliases.get(key, key)


def find_header(numbered_rows, known, aliases):
    """
    Pick the row that looks most like a header: the one with the most cells that
    match a known column. Returns (index_in_list, canonical_keys).
    """
    best_index, best_score, best_keys = None, 0, None
    for index, (_, row) in enumerate(numbered_rows[:HEADER_SCAN_ROWS]):
        keys = [_canonical(_header_key(c), aliases) for c in row]
        score = len({k for k in keys if k in known})
        if score > best_score:
            best_index, best_score, best_keys = index, score, keys
    if best_index is None or best_score < 2:
        raise ImportFileError(
            'Could not find the column headings in this file. Download the template to see the expected columns.')
    return best_index, best_keys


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


def _is_summary_row(cells, payload, key_field):
    """A 'Total' line at the bottom of a register, not a record."""
    label = str(payload.get(key_field) or '').strip()
    if label:
        return bool(TOTAL_LABEL.match(label))
    return any(TOTAL_ANYWHERE.search(c) for c in cells)


def run_import(dataset, upload, request_user, request_role, options=None):
    """
    Validate and save every row of every matching sheet in `upload` for `dataset`.

    A workbook may hold many sheets (e.g. an HR master file with employees, attendance and
    two monthly expense registers). Each sheet is checked on its own: sheets whose headings
    fit this dataset are imported, the others are skipped and reported.

    Returns (imported_count, ignored_columns, sheet_summary, skipped_sheets).
    Raises ImportFileError for an unusable file, or ImportValidationError with per-row problems.
    """
    options = options or {}
    serializer_class = dataset['serializer']
    aliases = dataset.get('aliases', {})
    defaults_fn = dataset.get('defaults')
    prepare_fn = dataset.get('prepare')
    context_fn = dataset.get('context')
    key_field = dataset.get('key_field')
    require_any = dataset.get('require_any')
    fallbacks = dataset.get('fallback_for', {})

    probe = serializer_class()
    writable = {name: f for name, f in probe.fields.items() if not f.read_only}
    carry = set(dataset.get('carry', ()))
    known = set(writable) | carry

    sheets = read_sheets(upload)
    multi = len(sheets) > 1
    problems, valid, ignored_all = [], [], set()
    imported_sheets, skipped_sheets = [], []

    for title, numbered in sheets:
        try:
            header_index, header = find_header(numbered, known, aliases)
        except ImportFileError as exc:
            if not multi:
                raise
            skipped_sheets.append({'sheet': title, 'reason': 'no matching column headings'})
            continue

        defaults = defaults_fn(request_user) if defaults_fn else {}
        # Values found in the banner above the header (e.g. "Month of September 2026"),
        # or in the sheet's own name (e.g. "Salary Sep 2026").
        if context_fn:
            banner = [cell for _, row in numbered[:header_index] for cell in row if cell] + [title]
            for key, value in (context_fn(banner) or {}).items():
                defaults[key] = value   # the sheet's own banner beats the built-in default

        required = [n for n, f in writable.items() if f.required and n not in defaults]
        missing = [c for c in required if c not in header and fallbacks.get(c) not in header]
        if missing:
            if not multi:
                raise ImportFileError('Missing required column(s): ' + ', '.join(missing) +
                                      '. Download the template to see the expected columns.')
            skipped_sheets.append({'sheet': title, 'reason': 'missing column(s): ' + ', '.join(missing)})
            continue

        ignored_all |= {h for h in header if h and h not in writable and h not in carry}
        before = len(valid)
        blank_rows = 0
        for sheet_row, cells in numbered[header_index + 1:]:
            payload = {}
            for key, value in zip(header, cells):
                if key in writable:
                    cleaned = _clean_value(writable[key], value)
                    # An empty optional cell means "not provided" so defaults apply.
                    if cleaned != '' or writable[key].required:
                        payload[key] = cleaned
                elif key in carry and value != '':
                    payload[key] = value   # helper column consumed by the dataset's prepare()
            # Pre-numbered empty lines of a register (only an S. No. filled) are not records.
            if not any(payload.values()):
                continue
            if _is_summary_row(cells, payload, key_field):
                continue
            # A pre-filled form line (names, but no amounts yet) is not a record.
            if require_any and not any(payload.get(c) for c in require_any):
                blank_rows += 1
                continue
            for key, value in defaults.items():
                if not payload.get(key):
                    payload[key] = value
            if prepare_fn:
                payload = prepare_fn(payload)

            serializer = serializer_class(data=payload)
            if serializer.is_valid():
                valid.append(serializer)
            else:
                entry = {'row': sheet_row, 'errors': _format_errors(serializer.errors)}
                if multi:
                    entry['sheet'] = title
                problems.append(entry)
        imported_sheets.append({'sheet': title, 'rows': len(valid) - before, 'blank': blank_rows})

    for s in imported_sheets:
        if not s['rows'] and s['blank']:
            skipped_sheets.append({'sheet': s['sheet'],
                                   'reason': f"no amounts filled in yet ({s['blank']} blank rows)"})

    if not imported_sheets:
        names = ', '.join(s['sheet'] for s in skipped_sheets)
        raise ImportFileError(
            f'None of the {len(sheets)} sheets in this file look like {dataset["label"]} '
            f'(checked: {names}). Download the template to see the expected columns.')
    if len(valid) + len(problems) > MAX_ROWS:
        raise ImportFileError(f'Too many rows. Import at most {MAX_ROWS} rows at a time.')
    if problems:
        raise ImportValidationError(problems, len(valid) + len(problems))
    if not valid:
        raise ImportFileError('No rows with data were found to import (rows with names but no amounts are skipped).')

    extra = dataset['extra'](request_user, request_role, options)
    with transaction.atomic():
        for serializer in valid:
            serializer.save(**extra)
    return len(valid), sorted(ignored_all), [s for s in imported_sheets if s['rows']], skipped_sheets

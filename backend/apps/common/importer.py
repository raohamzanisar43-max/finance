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
import difflib
import io
import re
from decimal import Decimal, InvalidOperation

from django.db import transaction
from rest_framework import serializers

from apps.customfields.services import active_fields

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


class _Matcher:
    """Maps a spreadsheet heading to a field name: exact alias, then a close spelling ("Desciption")."""

    def __init__(self, known, aliases):
        self.known, self.aliases = known, aliases
        self.candidates = sorted(set(known) | set(aliases))
        self.cache = {}

    def canonical(self, key):
        if key in self.aliases:
            return self.aliases[key]
        if key in self.known or len(key) < 4 or len(key) > 40 or key.isdigit():
            return key
        if key not in self.cache:
            hit = difflib.get_close_matches(key, self.candidates, n=1, cutoff=0.9)
            self.cache[key] = self.aliases.get(hit[0], hit[0]) if hit else key
        return self.cache[key]


def find_header(numbered_rows, known, aliases, matcher=None):
    """
    Pick the row that looks most like a header: the one with the most cells that
    match a known column. Returns (index_in_list, canonical_keys).
    """
    matcher = matcher or _Matcher(known, aliases)
    best_index, best_score, best_keys = None, 0, None
    for index, (_, row) in enumerate(numbered_rows[:HEADER_SCAN_ROWS]):
        keys = [matcher.canonical(_header_key(c)) for c in row]
        score = len({k for k in keys if k in known})
        if score > best_score:
            best_index, best_score, best_keys = index, score, keys
    if best_index is None or best_score < 2:
        raise ImportFileError(
            'Could not find the column headings in this file. Download the template to see the expected columns.')
    return best_index, best_keys


def _is_number(value):
    try:
        Decimal(CURRENCY_NOISE.sub('', value))
        return True
    except InvalidOperation:
        return False


def _is_date(value):
    for fmt in DATE_FORMATS:
        try:
            datetime.datetime.strptime(value, fmt)
            return True
        except ValueError:
            continue
    return False


def _classify(values):
    """What kind of data does this column hold? date | money | serial | text_long | text."""
    values = [v for v in values if v][:40]
    if not values:
        return None
    n = len(values)
    if sum(_is_date(v) for v in values) / n >= 0.7:
        return 'date'
    numbers = [v for v in values if _is_number(v)]
    if len(numbers) / n >= 0.7:
        ints = [int(CURRENCY_NOISE.sub('', v)) for v in numbers if CURRENCY_NOISE.sub('', v).isdigit()]
        if len(ints) == len(numbers) and ints == list(range(ints[0], ints[0] + len(ints))) and ints[0] <= 2:
            return 'serial'          # 1, 2, 3, ... row numbers
        return 'money'
    return 'text_long' if sum(len(v) for v in values) / n >= 14 else 'text'


def _guess_header(numbered):
    """No recognised headings: the first row with several mostly-text cells is probably the header."""
    for index, (_, row) in enumerate(numbered[:HEADER_SCAN_ROWS]):
        cells = [c for c in row if c]
        if len(cells) >= 3 and sum(1 for c in cells if not _is_number(c)) >= 0.7 * len(cells) \
                and index + 1 < len(numbered):
            return index
    return 0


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
        if isinstance(messages, dict):                  # custom columns: {column label: message}
            out[field] = '; '.join(f'{k}: {" ".join(map(str, v)) if isinstance(v, (list, tuple)) else v}'
                                   for k, v in messages.items())
        elif isinstance(messages, (list, tuple)):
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


def with_custom_fields(dataset):
    """A copy of the dataset whose admin-defined columns can be mapped, imported and are matched by heading."""
    fields = active_fields(dataset.get('key'))
    if not fields:
        return dataset
    merged = dict(dataset)
    aliases = dict(dataset.get('aliases', {}))
    for f in fields:                      # built-in headings win over a custom column with the same name
        aliases.setdefault(_header_key(f.label), f'cf_{f.key}')
        aliases.setdefault(f.key, f'cf_{f.key}')
    merged['aliases'] = aliases
    merged['carry'] = list(dataset.get('carry', ())) + [f'cf_{f.key}' for f in fields]
    merged['custom_labels'] = {f'cf_{f.key}': f.label for f in fields}
    inner = dataset.get('prepare')

    def prepare(payload):
        extra = {k[3:]: payload.pop(k) for k in list(payload) if k.startswith('cf_')}
        if extra:
            payload['extra'] = extra
        return inner(payload) if inner else payload

    merged['prepare'] = prepare
    return merged


def _dataset_parts(dataset):
    probe = dataset['serializer']()
    writable = {name: f for name, f in probe.fields.items() if not f.read_only}
    carry = set(dataset.get('carry', ()))
    known = set(writable) | carry
    return writable, carry, known


def field_catalog(dataset, user=None):
    """Fields a column can be mapped to, with friendly labels and which are required."""
    writable, carry, _ = _dataset_parts(dataset)
    labels = dict(dataset.get('custom_labels', {}))
    for header, column in zip(dataset.get('headers', []), dataset.get('columns', [])):
        if column and header:
            labels[column] = re.sub(r'\s*\(PKR\)\s*$', '', header)
    defaults = dataset['defaults'](user) if user and dataset.get('defaults') else {}
    fallbacks = dataset.get('fallback_for', {})
    order = [c for c in dataset.get('columns', []) if c in writable or c in carry]
    order += [n for n in list(writable) + sorted(carry) if n not in order]
    fields = []
    for name in dict.fromkeys(order):
        required = ((name in writable and writable[name].required) or name in dataset.get('required_extra', ())) \
            and name not in defaults
        fields.append({
            'key': name,
            'label': labels.get(name) or name.lstrip('_').replace('_', ' ').title(),
            'required': bool(required),
            'fallback': fallbacks.get(name),
            'helper': name.startswith('_'),
        })
    return fields


def _missing_required(fields, mapped_keys, dataset):
    mapped = set(mapped_keys)
    satisfied_by = dataset.get('satisfied_by', {})   # e.g. Total can come from Qty x Unit price

    def satisfied(f):
        combo = satisfied_by.get(f['key'])
        return f['key'] in mapped or f['fallback'] in mapped or bool(combo and all(k in mapped for k in combo))

    return [f for f in fields if f['required'] and not satisfied(f)]


def _guess_columns(dataset, columns, body):
    """Fill still-unmapped columns from what their data looks like (dates, amounts, names...)."""
    infer = dataset.get('infer') or {}
    if not infer:
        return
    taken = {c['field'] for c in columns if c['field']}
    money_columns = []
    for column in columns:
        if column['field']:
            continue
        values = [r[column['index']] for _, r in body[:60] if column['index'] < len(r) and r[column['index']]]
        kind = _classify(values)
        if kind == 'money':
            money_columns.append(column)
        elif kind in infer and infer[kind] not in taken:
            column['field'], column['source'] = infer[kind], 'guess'
            taken.add(infer[kind])
    target = infer.get('money')
    if target and target not in taken and money_columns:
        pick = money_columns[-1] if dataset.get('infer_money_pick', 'last') == 'last' else money_columns[0]
        pick['field'], pick['source'] = target, 'guess'


def analyze(dataset, upload, user):
    """
    Look inside any spreadsheet and propose how its columns map onto this dataset, without saving
    anything. Returns the field catalogue plus, per sheet, the detected header row, every column
    with sample values and a suggested field (auto = recognised heading, guess = from the data).
    """
    dataset = with_custom_fields(dataset)
    writable, carry, known = _dataset_parts(dataset)
    aliases = dataset.get('aliases', {})
    matcher = _Matcher(known, aliases)
    fields = field_catalog(dataset, user)
    result = []

    for title, numbered in read_sheets(upload):
        try:
            header_index, keys = find_header(numbered, known, aliases, matcher)
            detected = 'auto'
        except ImportFileError:
            header_index = _guess_header(numbered)
            keys = [matcher.canonical(_header_key(c)) for c in numbered[header_index][1]]
            detected = 'guessed'
        header_cells = numbered[header_index][1]
        body = numbered[header_index + 1:]
        width = max([len(header_cells)] + [len(r) for _, r in body[:200]])
        keys = keys + [''] * (width - len(keys))

        columns = []
        for i in range(width):
            field = keys[i] if keys[i] in known else ''
            columns.append({
                'index': i,
                'header': header_cells[i] if i < len(header_cells) else '',
                'field': field,
                'source': 'header' if field else '',
                'samples': [r[i] for _, r in body if i < len(r) and r[i]][:3],
            })
        recognised = [c['field'] for c in columns if c['field']]
        _guess_columns(dataset, columns, body)

        mapped = [c['field'] for c in columns if c['field']]
        missing = _missing_required(fields, mapped, dataset)
        rows = sum(1 for _, r in body if any(r) and not any(TOTAL_ANYWHERE.search(c) for c in r))
        # "usable" = the sheet's own headings are recognised. Guesses from the data only suggest a
        # mapping for review; on their own they never make a sheet ready.
        usable = (rows > 0 and len(set(recognised)) >= 2 and not _missing_required(fields, recognised, dataset))
        result.append({
            'name': title, 'header_row': numbered[header_index][0], 'detected': detected,
            'row_count': rows, 'columns': [c for c in columns if c['header'] or c['samples']],
            'missing': [m['label'] for m in missing],
            'usable': usable,
            'ready_with_guesses': rows > 0 and not missing,
        })
    return {'filename': upload.name, 'fields': fields, 'sheets': result,
            'satisfied_by': dataset.get('satisfied_by', {})}


def run_import(dataset, upload, request_user, request_role, options=None, mapping=None, dry_run=False):
    """
    Validate and save every row of every selected sheet in `upload` for `dataset`.

    A workbook may hold many sheets (e.g. an HR master file with employees, attendance and
    two monthly expense registers). Each sheet is checked on its own: sheets whose headings
    fit this dataset are imported, the others are skipped and reported.

    `mapping` lets the user override what the importer detected:
        {"Sheet name": {"include": true, "header_row": 4, "columns": {"0": "expense_date", "3": ""}}}
    `dry_run` validates everything exactly as a real import would but saves nothing.

    Returns (imported_count, ignored_columns, sheet_summary, skipped_sheets).
    Raises ImportFileError for an unusable file, or ImportValidationError with per-row problems.
    """
    options = options or {}
    mapping = mapping or {}
    dataset = with_custom_fields(dataset)
    serializer_class = dataset['serializer']
    aliases = dataset.get('aliases', {})
    defaults_fn = dataset.get('defaults')
    prepare_fn = dataset.get('prepare')
    context_fn = dataset.get('context')
    key_field = dataset.get('key_field')
    require_any = dataset.get('require_any')
    fallbacks = dataset.get('fallback_for', {})

    writable, carry, known = _dataset_parts(dataset)
    matcher = _Matcher(known, aliases)
    labels = {f['key']: f['label'] for f in field_catalog(dataset)}

    sheets = read_sheets(upload)
    multi = len(sheets) > 1
    problems, valid, ignored_all = [], [], set()
    imported_sheets, skipped_sheets = [], []

    for title, numbered in sheets:
        spec = mapping.get(title)
        if spec is not None and spec.get('include') is False:
            skipped_sheets.append({'sheet': title, 'reason': 'not selected'})
            continue

        if spec and spec.get('header_row') is not None:
            header_index = next((i for i, (row_no, _) in enumerate(numbered) if row_no == spec['header_row']), None)
            if header_index is None:
                skipped_sheets.append({'sheet': title, 'reason': 'heading row not found'})
                continue
            header = [matcher.canonical(_header_key(c)) for c in numbered[header_index][1]]
        else:
            try:
                header_index, header = find_header(numbered, known, aliases, matcher)
            except ImportFileError:
                if not multi:
                    raise
                skipped_sheets.append({'sheet': title, 'reason': 'no matching column headings'})
                continue

        if spec and spec.get('columns'):
            for index_text, field in spec['columns'].items():
                index = int(index_text)
                header.extend([''] * (index + 1 - len(header)))
                header[index] = field if field in known else ''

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
            names = ', '.join(labels.get(m, m) for m in missing)
            if not multi:
                raise ImportFileError(f'Missing required column(s): {names}. Match them in the column '
                                      'mapping, or download the template to see the expected columns.')
            skipped_sheets.append({'sheet': title, 'reason': f'missing column(s): {names}'})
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
            f'(checked: {names}). Match the columns manually, or download the template.')
    if len(valid) + len(problems) > MAX_ROWS:
        raise ImportFileError(f'Too many rows. Import at most {MAX_ROWS} rows at a time.')
    if problems:
        raise ImportValidationError(problems, len(valid) + len(problems))
    if not valid:
        raise ImportFileError('No rows with data were found to import (rows with names but no amounts are skipped).')

    if not dry_run:
        extra = dataset['extra'](request_user, request_role, options)
        with transaction.atomic():
            for serializer in valid:
                serializer.save(**extra)
    return len(valid), sorted(ignored_all), [s for s in imported_sheets if s['rows']], skipped_sheets

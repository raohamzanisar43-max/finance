"""Finance Portal — reading, validating and exporting custom column values."""
import datetime
import re
from decimal import Decimal, InvalidOperation

from rest_framework import serializers

from .models import CustomField

MAX_FIELDS_PER_DATASET = 20
MAX_TEXT_LENGTH = 200
DATE_FORMATS = ('%Y-%m-%d', '%d/%m/%Y', '%d-%m-%Y', '%d.%m.%Y', '%d-%b-%Y', '%d %b %Y',
                '%d-%B-%Y', '%d %B %Y', '%d-%b-%y', '%m/%d/%Y')
CURRENCY_NOISE = re.compile(r'(?i)\b(pkr|rs\.?|rupees?)\b|[₨,\s]')
YES = {'yes', 'y', 'true', '1', 'paid', 'done'}
NO = {'no', 'n', 'false', '0'}


def active_fields(dataset):
    if dataset not in dict(CustomField.DATASETS):
        return []
    return list(CustomField.objects.filter(dataset=dataset, active=True))


def make_key(dataset, label):
    """Stable slug from the label, unique within the dataset (reused keys include archived ones)."""
    base = re.sub(r'[^a-z0-9]+', '_', label.lower()).strip('_')[:40] or 'column'
    if base[0].isdigit():
        base = f'c_{base}'
    key, n = base, 2
    taken = set(CustomField.objects.filter(dataset=dataset).values_list('key', flat=True))
    while key in taken:
        key = f'{base}_{n}'
        n += 1
    return key


def clean_value(field, raw):
    """Normalise one value for its column type; raises ValueError with a readable message."""
    text = str(raw).strip()
    if field.field_type == 'number':
        cleaned = CURRENCY_NOISE.sub('', text)
        try:
            number = Decimal(cleaned)
        except InvalidOperation:
            raise ValueError('must be a number')
        if not number.is_finite() or abs(number) >= Decimal('1e12'):
            raise ValueError('number is out of range')
        return format(number.normalize(), 'f') if number == number.to_integral() else str(number)
    if field.field_type == 'date':
        for fmt in DATE_FORMATS:
            try:
                return datetime.datetime.strptime(text, fmt).date().isoformat()
            except ValueError:
                continue
        raise ValueError('must be a date (e.g. 2026-12-31)')
    if field.field_type == 'yesno':
        low = text.lower()
        if low in YES:
            return 'Yes'
        if low in NO:
            return 'No'
        raise ValueError('must be Yes or No')
    if len(text) > MAX_TEXT_LENGTH:
        raise ValueError(f'is too long (maximum {MAX_TEXT_LENGTH} characters)')
    return text


def clean_values(dataset, data, partial=False, existing=None):
    """
    Validate the custom values of one record against the active columns.
    Unknown columns are rejected; blanks are dropped (required columns must be filled).
    Values of archived columns on an existing record are kept untouched.
    """
    if data is None:
        data = {}
    if not isinstance(data, dict):
        raise serializers.ValidationError('Custom values must be an object of column -> value.')
    fields = {f.key: f for f in active_fields(dataset)}
    errors, cleaned = {}, {}
    for key in data:
        if key not in fields:
            errors[key] = 'is not a column of this sheet.'
    for key, field in fields.items():
        provided = key in data
        value = data.get(key)
        blank = value is None or str(value).strip() == ''
        if not provided and partial:
            continue
        if blank:
            if field.required:
                errors[key] = 'is required.'
            continue
        try:
            cleaned[key] = clean_value(field, value)
        except ValueError as exc:
            errors[key] = str(exc)
    if errors:
        raise serializers.ValidationError({fields[k].label if k in fields else k: m for k, m in errors.items()})
    merged = dict(existing or {})
    if partial or existing:
        for key, field in fields.items():          # a cleared (blank) value removes the stored one
            if key in data and key not in cleaned:
                merged.pop(key, None)
    merged.update(cleaned)
    return merged


class CustomValuesField(serializers.Field):
    """`extra` on a record: {column_key: value}, validated against the sheet's active custom columns."""

    def __init__(self, dataset, **kwargs):
        self.dataset = dataset
        kwargs.setdefault('required', False)
        super().__init__(**kwargs)

    def get_attribute(self, instance):
        return getattr(instance, 'extra', None) or {}

    def to_representation(self, value):
        return value or {}

    def run_validation(self, data=serializers.empty):
        partial = bool(getattr(self.root, 'partial', False))
        instance = getattr(self.root, 'instance', None)
        if data is serializers.empty:
            if partial:
                raise serializers.SkipField()
            data = {}
        existing = getattr(instance, 'extra', None) if instance is not None and not isinstance(instance, (list, tuple)) else None
        return clean_values(self.dataset, data, partial=partial or existing is not None, existing=existing)

    def to_internal_value(self, data):
        return data

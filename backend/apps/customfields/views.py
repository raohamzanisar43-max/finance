"""Finance Portal — custom column API (everyone reads, only Admin changes)."""
from rest_framework import serializers, status
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.audit.helpers import log_action
from apps.common.helpers import get_role

from .models import CustomField
from .services import MAX_FIELDS_PER_DATASET, make_key


def serialize(f):
    return {'id': f.id, 'dataset': f.dataset, 'key': f.key, 'label': f.label, 'field_type': f.field_type,
            'required': f.required, 'active': f.active, 'created_at': f.created_at.isoformat()}


class FieldInputSerializer(serializers.Serializer):
    dataset    = serializers.ChoiceField(choices=[d for d, _ in CustomField.DATASETS])
    label      = serializers.CharField(max_length=60)
    field_type = serializers.ChoiceField(choices=[t for t, _ in CustomField.TYPES], default='text')
    required   = serializers.BooleanField(default=False)

    def validate_label(self, value):
        value = ' '.join(value.split())
        if not value:
            raise serializers.ValidationError('Give the column a name.')
        return value


def _admin_only(request):
    if get_role(request) != 'admin':
        return Response({'detail': 'Only an Admin can change the sheet columns.'}, status=status.HTTP_403_FORBIDDEN)
    return None


def _bad(detail):
    return Response({'detail': detail}, status=status.HTTP_400_BAD_REQUEST)


class CustomFieldListCreateView(APIView):
    """GET ?dataset=expenses|payroll (+ &all=1 for admins to include archived) / POST (Admin) create a column."""
    permission_classes = [IsAuthenticated]

    def get(self, request):
        qs = CustomField.objects.all()
        if request.query_params.get('dataset'):
            qs = qs.filter(dataset=request.query_params['dataset'])
        include_archived = request.query_params.get('all') and get_role(request) == 'admin'
        if not include_archived:
            qs = qs.filter(active=True)
        return Response([serialize(f) for f in qs])

    def post(self, request):
        denied = _admin_only(request)
        if denied:
            return denied
        s = FieldInputSerializer(data=request.data)
        s.is_valid(raise_exception=True)
        data = s.validated_data
        existing = CustomField.objects.filter(dataset=data['dataset'])
        if existing.filter(active=True).count() >= MAX_FIELDS_PER_DATASET:
            return _bad(f'A sheet can have at most {MAX_FIELDS_PER_DATASET} custom columns.')
        if existing.filter(active=True, label__iexact=data['label']).exists():
            return _bad('A column with this name already exists.')
        field = CustomField.objects.create(
            dataset=data['dataset'], key=make_key(data['dataset'], data['label']), label=data['label'],
            field_type=data['field_type'], required=data['required'], created_by=request.user.email)
        log_action(request, 'Added Column', f'Added "{field.label}" ({field.field_type}) to the {field.dataset} sheet')
        return Response(serialize(field), status=status.HTTP_201_CREATED)


class CustomFieldDetailView(APIView):
    """PATCH (Admin): rename, toggle required, archive/restore. DELETE (Admin) archives; data is always kept."""
    permission_classes = [IsAuthenticated]

    def _get(self, pk):
        try:
            return CustomField.objects.get(pk=pk), None
        except CustomField.DoesNotExist:
            return None, Response({'detail': 'Not found.'}, status=status.HTTP_404_NOT_FOUND)

    def patch(self, request, pk):
        denied = _admin_only(request)
        if denied:
            return denied
        field, missing = self._get(pk)
        if missing:
            return missing
        changes = []
        label = request.data.get('label')
        if label is not None:
            label = ' '.join(str(label).split())
            if not label or len(label) > 60:
                return _bad('The column name must be 1-60 characters.')
            clash = CustomField.objects.filter(dataset=field.dataset, active=True, label__iexact=label).exclude(pk=pk)
            if clash.exists():
                return _bad('A column with this name already exists.')
            if label != field.label:
                changes.append(f'renamed to "{label}"')
            field.label = label
        if 'required' in request.data:
            field.required = bool(request.data['required'])
            changes.append('required' if field.required else 'optional')
        if 'active' in request.data:
            restoring = bool(request.data['active'])
            if restoring and not field.active:
                active = CustomField.objects.filter(dataset=field.dataset, active=True)
                if active.count() >= MAX_FIELDS_PER_DATASET:
                    return _bad(f'A sheet can have at most {MAX_FIELDS_PER_DATASET} custom columns.')
                if active.filter(label__iexact=field.label).exists():
                    return _bad('Another column already uses this name.')
            field.active = restoring
            changes.append('restored' if restoring else 'archived')
        field.save()
        log_action(request, 'Changed Column', f'{field.dataset} column "{field.label}": {", ".join(changes) or "no change"}')
        return Response(serialize(field))

    def delete(self, request, pk):
        denied = _admin_only(request)
        if denied:
            return denied
        field, missing = self._get(pk)
        if missing:
            return missing
        field.active = False
        field.save(update_fields=['active'])
        log_action(request, 'Archived Column', f'Archived "{field.label}" on the {field.dataset} sheet (data kept)')
        return Response(status=status.HTTP_204_NO_CONTENT)

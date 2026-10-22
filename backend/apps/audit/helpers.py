"""Finance Portal — server-side audit trail writer."""
import logging

from .models import AuditLog

logger = logging.getLogger(__name__)

ROLE_LABELS = {
    'admin': 'Admin',
    'cfo': 'CFO',
    'manager': 'Manager',
    'staff': 'Finance Staff',
}


def _client_ip(request):
    forwarded = request.META.get('HTTP_X_FORWARDED_FOR')
    if forwarded:
        return forwarded.split(',')[0].strip()
    return request.META.get('REMOTE_ADDR') or None


def log_action(request, action, detail, service='finance-portal', user=None):
    """
    Record an audit entry attributed to the authenticated user.

    Identity always comes from the verified request, never from client input.
    A failure to write the log must never break the business operation.
    """
    user = user or getattr(request, 'user', None)
    try:
        role = getattr(user, 'role', None)
        return AuditLog.objects.create(
            service=service,
            role=ROLE_LABELS.get(role, 'System'),
            user_email=getattr(user, 'email', '') or '',
            action=action,
            detail=detail,
            ip_address=_client_ip(request),
        )
    except Exception:
        logger.exception('Could not write audit log entry: %s', action)
        return None

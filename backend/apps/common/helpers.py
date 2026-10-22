"""
Finance Portal — Shared view helpers.

When each domain ran as its own service it could not reach the user table, so
every service re-implemented `get_role` by decoding the JWT by hand. Now that
all domains share one database the authenticated user is available directly,
and the token claim is only a fallback.
"""
import re

from rest_framework_simplejwt.authentication import JWTAuthentication


def get_role(request):
    """Return the role of the requesting user, defaulting to 'staff'."""
    role = getattr(request.user, 'role', None)
    if role:
        return role

    # Fallback: read the claim straight off the token.
    try:
        authenticator = JWTAuthentication()
        raw_token = authenticator.get_raw_token(authenticator.get_header(request))
        return authenticator.get_validated_token(raw_token).get('role', 'staff')
    except Exception:
        return 'staff'


def next_ref_id(model, prefix, start, pad=0):
    """
    Build the next human-readable reference ID, e.g. EXP-1007.

    Derived from the highest existing number rather than the row count, so
    deleting a record can never cause a later record to reuse an existing ID.
    """
    pattern = re.compile(rf'^{re.escape(prefix)}-(\d+)$')
    highest = start - 1
    for ref_id in model.objects.values_list('ref_id', flat=True):
        match = pattern.match(ref_id or '')
        if match:
            highest = max(highest, int(match.group(1)))
    number = highest + 1
    return f'{prefix}-{number:0{pad}d}' if pad else f'{prefix}-{number}'

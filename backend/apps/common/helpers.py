"""
Finance Portal — Shared view helpers.

When each domain ran as its own service it could not reach the user table, so
every service re-implemented `get_role` by decoding the JWT by hand. Now that
all domains share one database the authenticated user is available directly,
and the token claim is only a fallback.
"""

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

"""Finance Portal — Permission Classes"""
from rest_framework.permissions import BasePermission, SAFE_METHODS


def _has_role(request, *roles):
    user = request.user
    return bool(user and user.is_authenticated and user.role in roles)


class IsAdmin(BasePermission):
    """Only admin role"""
    def has_permission(self, request, view):
        return _has_role(request, 'admin')


class IsCFO(BasePermission):
    """CFO or Admin"""
    def has_permission(self, request, view):
        return _has_role(request, 'cfo', 'admin')


class IsManagerOrAbove(BasePermission):
    """Manager, CFO, or Admin"""
    def has_permission(self, request, view):
        return _has_role(request, 'manager', 'cfo', 'admin')


class IsFinanceStaffOrAbove(BasePermission):
    """Any authenticated Finance Portal user"""
    def has_permission(self, request, view):
        return _has_role(request, 'staff', 'manager', 'cfo', 'admin')


class IsAdminOrReadOnly(BasePermission):
    """Admin can write; others read-only"""
    def has_permission(self, request, view):
        if request.method in SAFE_METHODS:
            return bool(request.user and request.user.is_authenticated)
        return _has_role(request, 'admin')


class WriteRoles(BasePermission):
    """
    Any signed-in user may read; modifying or deleting an existing record needs
    one of `view.write_roles`. A record's creator may also modify it while
    `view.owner_editable(obj)` is true (e.g. their own claim, still pending).
    """
    def has_permission(self, request, view):
        if not (request.user and request.user.is_authenticated):
            return False
        read_roles = getattr(view, 'read_roles', None)       # e.g. salary data: managers and above only
        return not read_roles or request.user.role in read_roles

    def has_object_permission(self, request, view, obj):
        if request.method in SAFE_METHODS:
            return True
        roles = getattr(view, 'write_roles', ('manager', 'cfo', 'admin'))
        if request.method in ('PUT', 'PATCH'):
            roles = getattr(view, 'edit_roles', roles)       # editing may be open to more roles than deleting
        if _has_role(request, *roles):
            return True
        owner_check = getattr(view, 'owner_editable', None)
        return bool(owner_check and obj.created_by == request.user.email and owner_check(obj))

"""Finance Portal — Auth Service Permission Classes"""
from rest_framework.permissions import BasePermission


class IsAdmin(BasePermission):
    """Only admin role"""
    def has_permission(self, request, view):
        return bool(request.user and request.user.is_authenticated and request.user.role == 'admin')


class IsCFO(BasePermission):
    """CFO or Admin"""
    def has_permission(self, request, view):
        return bool(request.user and request.user.is_authenticated and request.user.role in ('cfo', 'admin'))


class IsManagerOrAbove(BasePermission):
    """Manager, CFO, or Admin"""
    def has_permission(self, request, view):
        return bool(request.user and request.user.is_authenticated and request.user.role in ('manager', 'cfo', 'admin'))


class IsFinanceStaffOrAbove(BasePermission):
    """Any authenticated Finance Portal user"""
    def has_permission(self, request, view):
        return bool(request.user and request.user.is_authenticated and request.user.role in ('staff', 'manager', 'cfo', 'admin'))


class IsAdminOrReadOnly(BasePermission):
    """Admin can write; others read-only"""
    def has_permission(self, request, view):
        if request.method in ('GET', 'HEAD', 'OPTIONS'):
            return bool(request.user and request.user.is_authenticated)
        return bool(request.user and request.user.is_authenticated and request.user.role == 'admin')

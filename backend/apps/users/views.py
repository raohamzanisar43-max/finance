"""Finance Portal — Auth & User Management Views"""
from rest_framework import generics, status, permissions
from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework.throttling import ScopedRateThrottle
from rest_framework_simplejwt.views import TokenObtainPairView
from rest_framework_simplejwt.tokens import RefreshToken
from drf_spectacular.utils import extend_schema

from .models import FinanceUser
from .serializers import (
    FinanceTokenObtainPairSerializer,
    FinanceUserDetailSerializer,
    FinanceUserCreateSerializer,
    FinanceUserUpdateSerializer,
    AdminUserUpdateSerializer,
    ChangePasswordSerializer,
)
from .permissions import IsAdmin, IsCFO
from apps.audit.helpers import log_action


# ─── Login ────────────────────────────────────────────────────────────────
class LoginView(TokenObtainPairView):
    """
    POST /api/auth/login/
    Returns JWT access + refresh tokens along with full user profile.
    """
    serializer_class   = FinanceTokenObtainPairSerializer
    throttle_classes   = [ScopedRateThrottle]
    throttle_scope     = 'login'

    @extend_schema(
        summary='User Login',
        description='Authenticate with email/password. Returns JWT tokens + user profile.',
        tags=['Authentication']
    )
    def post(self, request, *args, **kwargs):
        response = super().post(request, *args, **kwargs)
        if response.status_code == 200:
            user = FinanceUser.objects.filter(pk=response.data['user']['id']).first()
            if user:
                log_action(request, 'User Login', f'{user.email} signed in', service='auth', user=user)
        return response


# ─── Logout ───────────────────────────────────────────────────────────────
class LogoutView(APIView):
    """
    POST /api/auth/logout/
    Blacklists the refresh token, invalidating the session.
    """
    permission_classes = [permissions.IsAuthenticated]

    @extend_schema(summary='User Logout', tags=['Authentication'])
    def post(self, request):
        refresh_token = request.data.get('refresh')
        if not refresh_token:
            return Response({'detail': 'Refresh token is required.'}, status=status.HTTP_400_BAD_REQUEST)
        try:
            RefreshToken(refresh_token).blacklist()
        except Exception:
            return Response({'detail': 'Invalid or already expired token.'}, status=status.HTTP_400_BAD_REQUEST)
        log_action(request, 'User Logout', f'{request.user.email} signed out', service='auth')
        return Response({'detail': 'Successfully logged out.'}, status=status.HTTP_200_OK)


# ─── Current User (Me) ────────────────────────────────────────────────────
class MeView(APIView):
    """GET/PATCH /api/auth/me/ — Current authenticated user profile"""
    permission_classes = [permissions.IsAuthenticated]

    @extend_schema(summary='Get Current User Profile', tags=['Users'])
    def get(self, request):
        return Response(FinanceUserDetailSerializer(request.user).data)

    @extend_schema(summary='Update Current User Profile', tags=['Users'],
                   request=FinanceUserUpdateSerializer, responses=FinanceUserDetailSerializer)
    def patch(self, request):
        serializer = FinanceUserUpdateSerializer(request.user, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return Response(FinanceUserDetailSerializer(request.user).data)


# ─── Change Password ──────────────────────────────────────────────────────
class ChangePasswordView(APIView):
    """POST /api/auth/change-password/"""
    permission_classes = [permissions.IsAuthenticated]

    @extend_schema(summary='Change Password', tags=['Users'], request=ChangePasswordSerializer)
    def post(self, request):
        serializer = ChangePasswordSerializer(data=request.data, context={'request': request})
        serializer.is_valid(raise_exception=True)
        request.user.set_password(serializer.validated_data['new_password'])
        request.user.save()
        log_action(request, 'Changed Password', f'{request.user.email} changed their password', service='auth')
        return Response({'detail': 'Password updated successfully.'})


# ─── User Management (Admin/CFO) ──────────────────────────────────────────
class UserListCreateView(generics.ListCreateAPIView):
    """
    GET  /api/auth/users/  — List all users (CFO/Admin)
    POST /api/auth/users/  — Create new user (Admin only)
    """
    queryset = FinanceUser.objects.all().order_by('role', 'first_name')

    def get_serializer_class(self):
        return FinanceUserCreateSerializer if self.request.method == 'POST' else FinanceUserDetailSerializer

    def get_permissions(self):
        return [IsAdmin()] if self.request.method == 'POST' else [IsCFO()]

    @extend_schema(summary='List All Users', tags=['User Management'])
    def get(self, request, *args, **kwargs):
        return super().get(request, *args, **kwargs)

    @extend_schema(summary='Create New User', tags=['User Management'],
                   responses=FinanceUserDetailSerializer)
    def post(self, request, *args, **kwargs):
        serializer = FinanceUserCreateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        user = serializer.save()
        log_action(request, 'Created User', f'Created {user.role} account for {user.email}', service='auth')
        return Response(FinanceUserDetailSerializer(user).data, status=status.HTTP_201_CREATED)


class UserDetailView(generics.RetrieveUpdateDestroyAPIView):
    """
    GET    /api/auth/users/{id}/
    PATCH  /api/auth/users/{id}/  (Admin: role, active state, profile)
    DELETE /api/auth/users/{id}/  (Admin only, never your own account)
    """
    queryset           = FinanceUser.objects.all()
    permission_classes = [IsAdmin]
    http_method_names  = ['get', 'patch', 'delete', 'head', 'options']

    def get_serializer_class(self):
        if self.request.method == 'PATCH':
            return AdminUserUpdateSerializer
        return FinanceUserDetailSerializer

    @extend_schema(summary='Get User Detail', tags=['User Management'])
    def get(self, request, *args, **kwargs):
        return super().get(request, *args, **kwargs)

    @extend_schema(summary='Update User', tags=['User Management'],
                   request=AdminUserUpdateSerializer, responses=FinanceUserDetailSerializer)
    def patch(self, request, *args, **kwargs):
        user = self.get_object()
        serializer = AdminUserUpdateSerializer(user, data=request.data, partial=True,
                                               context={'request': request})
        serializer.is_valid(raise_exception=True)
        serializer.save()
        log_action(request, 'Updated User',
                   f'Updated account {user.email} ({", ".join(sorted(serializer.validated_data)) or "no changes"})',
                   service='auth')
        return Response(FinanceUserDetailSerializer(user).data)

    @extend_schema(summary='Delete User', tags=['User Management'])
    def delete(self, request, *args, **kwargs):
        user = self.get_object()
        if user.pk == request.user.pk:
            return Response({'detail': 'You cannot delete your own account.'}, status=status.HTTP_400_BAD_REQUEST)
        email = user.email
        user.delete()
        log_action(request, 'Deleted User', f'Deleted account {email}', service='auth')
        return Response(status=status.HTTP_204_NO_CONTENT)

"""Finance Portal — Auth Service Views"""
from rest_framework import generics, status, permissions
from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework_simplejwt.views import TokenObtainPairView
from rest_framework_simplejwt.tokens import RefreshToken
from drf_spectacular.utils import extend_schema, OpenApiParameter
from django.utils import timezone

from .models import FinanceUser
from .serializers import (
    FinanceTokenObtainPairSerializer,
    FinanceUserDetailSerializer,
    FinanceUserCreateSerializer,
    FinanceUserUpdateSerializer,
    ChangePasswordSerializer,
)
from .permissions import IsAdmin, IsCFO


# ─── Login ────────────────────────────────────────────────────────────────
class LoginView(TokenObtainPairView):
    """
    POST /api/auth/login/
    Returns JWT access + refresh tokens along with full user profile.
    """
    serializer_class = FinanceTokenObtainPairSerializer

    @extend_schema(
        summary='User Login',
        description='Authenticate with email/password. Returns JWT tokens + user profile.',
        tags=['Authentication']
    )
    def post(self, request, *args, **kwargs):
        response = super().post(request, *args, **kwargs)
        if response.status_code == 200:
            # Update last_login timestamp
            email = request.data.get('email')
            if email:
                FinanceUser.objects.filter(email=email).update(last_login=timezone.now())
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
        try:
            refresh_token = request.data.get('refresh')
            if not refresh_token:
                return Response({'detail': 'Refresh token is required.'}, status=status.HTTP_400_BAD_REQUEST)
            token = RefreshToken(refresh_token)
            token.blacklist()
            return Response({'detail': 'Successfully logged out.'}, status=status.HTTP_200_OK)
        except Exception:
            return Response({'detail': 'Invalid or already expired token.'}, status=status.HTTP_400_BAD_REQUEST)


# ─── Current User (Me) ────────────────────────────────────────────────────
class MeView(APIView):
    """GET/PATCH /api/auth/me/ — Current authenticated user profile"""
    permission_classes = [permissions.IsAuthenticated]

    @extend_schema(summary='Get Current User Profile', tags=['Users'])
    def get(self, request):
        serializer = FinanceUserDetailSerializer(request.user)
        return Response(serializer.data)

    @extend_schema(summary='Update Current User Profile', tags=['Users'])
    def patch(self, request):
        serializer = FinanceUserUpdateSerializer(request.user, data=request.data, partial=True)
        if serializer.is_valid():
            serializer.save()
            return Response(FinanceUserDetailSerializer(request.user).data)
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)


# ─── Change Password ──────────────────────────────────────────────────────
class ChangePasswordView(APIView):
    """POST /api/auth/change-password/"""
    permission_classes = [permissions.IsAuthenticated]

    @extend_schema(summary='Change Password', tags=['Users'])
    def post(self, request):
        serializer = ChangePasswordSerializer(data=request.data, context={'request': request})
        if serializer.is_valid():
            request.user.set_password(serializer.validated_data['new_password'])
            request.user.save()
            return Response({'detail': 'Password updated successfully.'})
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)


# ─── User Management (Admin/CFO) ──────────────────────────────────────────
class UserListCreateView(generics.ListCreateAPIView):
    """
    GET  /api/auth/users/  — List all users (Admin/CFO)
    POST /api/auth/users/  — Create new user (Admin only)
    """
    queryset            = FinanceUser.objects.all().order_by('role', 'first_name')
    permission_classes  = [IsCFO]

    def get_serializer_class(self):
        if self.request.method == 'POST':
            return FinanceUserCreateSerializer
        return FinanceUserDetailSerializer

    def get_permissions(self):
        if self.request.method == 'POST':
            return [IsAdmin()]
        return [IsCFO()]

    @extend_schema(summary='List All Users', tags=['User Management'])
    def get(self, request, *args, **kwargs):
        return super().get(request, *args, **kwargs)

    @extend_schema(summary='Create New User', tags=['User Management'])
    def post(self, request, *args, **kwargs):
        return super().post(request, *args, **kwargs)


class UserDetailView(generics.RetrieveUpdateDestroyAPIView):
    """
    GET    /api/auth/users/{id}/
    PATCH  /api/auth/users/{id}/
    DELETE /api/auth/users/{id}/  (Admin only)
    """
    queryset            = FinanceUser.objects.all()
    permission_classes  = [IsAdmin]
    serializer_class    = FinanceUserDetailSerializer

    def get_serializer_class(self):
        if self.request.method in ('PUT', 'PATCH'):
            return FinanceUserUpdateSerializer
        return FinanceUserDetailSerializer

    @extend_schema(summary='Get User Detail', tags=['User Management'])
    def get(self, request, *args, **kwargs):
        return super().get(request, *args, **kwargs)

    @extend_schema(summary='Update User', tags=['User Management'])
    def patch(self, request, *args, **kwargs):
        return super().partial_update(request, *args, **kwargs)

    @extend_schema(summary='Delete User', tags=['User Management'])
    def delete(self, request, *args, **kwargs):
        return super().destroy(request, *args, **kwargs)


# ─── Health Check ─────────────────────────────────────────────────────────
class HealthCheckView(APIView):
    """GET /api/auth/health/ — Service liveness probe"""
    permission_classes = [permissions.AllowAny]

    @extend_schema(summary='Health Check', tags=['System'])
    def get(self, request):
        return Response({
            'service': 'auth-service',
            'status': 'healthy',
            'version': '1.0.0',
        })

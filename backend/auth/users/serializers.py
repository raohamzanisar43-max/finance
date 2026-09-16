"""Finance Portal — Auth Service Serializers"""
from rest_framework import serializers
from rest_framework_simplejwt.serializers import TokenObtainPairSerializer
from django.contrib.auth import authenticate
from .models import FinanceUser


# ─── JWT Token with custom claims ─────────────────────────────────────────
class FinanceTokenObtainPairSerializer(TokenObtainPairSerializer):
    @classmethod
    def get_token(cls, user):
        token = super().get_token(user)
        # Embed user info directly in the JWT payload
        token['email']      = user.email
        token['full_name']  = user.full_name
        token['role']       = user.role
        token['department'] = user.department
        return token

    def validate(self, attrs):
        data = super().validate(attrs)
        # Attach user data to the response body too
        data['user'] = FinanceUserDetailSerializer(self.user).data
        return data


# ─── User Serializers ──────────────────────────────────────────────────────
class FinanceUserDetailSerializer(serializers.ModelSerializer):
    full_name    = serializers.ReadOnlyField()
    role_display = serializers.ReadOnlyField()

    class Meta:
        model  = FinanceUser
        fields = [
            'id', 'email', 'first_name', 'last_name', 'full_name',
            'role', 'role_display', 'department', 'avatar_url',
            'is_active', 'created_at', 'last_login',
        ]
        read_only_fields = ['id', 'created_at', 'last_login']


class FinanceUserCreateSerializer(serializers.ModelSerializer):
    password  = serializers.CharField(write_only=True, min_length=8, style={'input_type': 'password'})
    password2 = serializers.CharField(write_only=True, style={'input_type': 'password'}, label='Confirm password')

    class Meta:
        model  = FinanceUser
        fields = ['email', 'first_name', 'last_name', 'role', 'department', 'password', 'password2']

    def validate(self, attrs):
        if attrs['password'] != attrs.pop('password2'):
            raise serializers.ValidationError({'password2': 'Passwords do not match.'})
        return attrs

    def create(self, validated_data):
        return FinanceUser.objects.create_user(**validated_data)


class FinanceUserUpdateSerializer(serializers.ModelSerializer):
    class Meta:
        model  = FinanceUser
        fields = ['first_name', 'last_name', 'department', 'avatar_url']


class ChangePasswordSerializer(serializers.Serializer):
    old_password = serializers.CharField(required=True, style={'input_type': 'password'})
    new_password = serializers.CharField(required=True, min_length=8, style={'input_type': 'password'})

    def validate_old_password(self, value):
        user = self.context['request'].user
        if not user.check_password(value):
            raise serializers.ValidationError('Current password is incorrect.')
        return value

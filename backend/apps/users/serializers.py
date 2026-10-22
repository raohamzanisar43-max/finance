"""Finance Portal — Auth Serializers"""
from django.contrib.auth.password_validation import validate_password
from rest_framework import serializers
from rest_framework_simplejwt.serializers import TokenObtainPairSerializer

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
        # Emails are stored lower-cased; don't make users remember their casing.
        attrs['email'] = attrs.get('email', '').strip().lower()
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

    def validate_email(self, value):
        return value.lower()

    def validate(self, attrs):
        if attrs['password'] != attrs.pop('password2'):
            raise serializers.ValidationError({'password2': 'Passwords do not match.'})
        candidate = FinanceUser(
            email=attrs.get('email', ''),
            first_name=attrs.get('first_name', ''),
            last_name=attrs.get('last_name', ''),
        )
        try:
            validate_password(attrs['password'], candidate)
        except Exception as exc:
            raise serializers.ValidationError({'password': list(getattr(exc, 'messages', [str(exc)]))})
        return attrs

    def create(self, validated_data):
        return FinanceUser.objects.create_user(**validated_data)


class FinanceUserUpdateSerializer(serializers.ModelSerializer):
    """What a user may change about their own profile."""
    class Meta:
        model  = FinanceUser
        fields = ['first_name', 'last_name', 'department', 'avatar_url']


class AdminUserUpdateSerializer(serializers.ModelSerializer):
    """What an administrator may change about any account, including its access."""
    class Meta:
        model  = FinanceUser
        fields = ['first_name', 'last_name', 'department', 'avatar_url', 'role', 'is_active']

    def validate(self, attrs):
        request = self.context.get('request')
        if request and self.instance and self.instance.pk == request.user.pk:
            if attrs.get('role', self.instance.role) != 'admin':
                raise serializers.ValidationError({'role': 'You cannot remove your own administrator role.'})
            if not attrs.get('is_active', True):
                raise serializers.ValidationError({'is_active': 'You cannot deactivate your own account.'})
        return attrs


class ChangePasswordSerializer(serializers.Serializer):
    old_password = serializers.CharField(required=True, style={'input_type': 'password'})
    new_password = serializers.CharField(required=True, min_length=8, style={'input_type': 'password'})

    def validate_old_password(self, value):
        user = self.context['request'].user
        if not user.check_password(value):
            raise serializers.ValidationError('Current password is incorrect.')
        return value

    def validate_new_password(self, value):
        try:
            validate_password(value, self.context['request'].user)
        except Exception as exc:
            raise serializers.ValidationError(list(getattr(exc, 'messages', [str(exc)])))
        return value

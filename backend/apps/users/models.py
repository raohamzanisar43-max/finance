"""
Finance Portal — Custom User Model
Extends Django's AbstractBaseUser with role-based access control
"""
from django.contrib.auth.models import AbstractBaseUser, BaseUserManager, PermissionsMixin
from django.db import models


class FinanceUserManager(BaseUserManager):
    def create_user(self, email, password=None, **extra_fields):
        if not email:
            raise ValueError('Email address is required')
        email = self.normalize_email(email)
        user = self.model(email=email, **extra_fields)
        user.set_password(password)
        user.save(using=self._db)
        return user

    def create_superuser(self, email, password=None, **extra_fields):
        extra_fields.setdefault('role', 'admin')
        extra_fields.setdefault('is_staff', True)
        extra_fields.setdefault('is_superuser', True)
        return self.create_user(email, password, **extra_fields)


class FinanceUser(AbstractBaseUser, PermissionsMixin):
    ROLE_CHOICES = [
        ('admin',   'Administrator'),
        ('cfo',     'Chief Financial Officer'),
        ('manager', 'Department Manager'),
        ('staff',   'Finance Staff'),
    ]

    DEPARTMENT_CHOICES = [
        ('Engineering', 'Engineering'),
        ('Product',     'Product'),
        ('Marketing',   'Marketing'),
        ('Sales',       'Sales'),
        ('Operations',  'Operations'),
        ('HR',          'HR'),
        ('Finance',     'Finance'),
    ]

    email       = models.EmailField(unique=True, db_index=True)
    first_name  = models.CharField(max_length=100)
    last_name   = models.CharField(max_length=100)
    role        = models.CharField(max_length=20, choices=ROLE_CHOICES, default='staff')
    department  = models.CharField(max_length=100, choices=DEPARTMENT_CHOICES, blank=True)
    avatar_url  = models.URLField(blank=True)

    is_active   = models.BooleanField(default=True)
    is_staff    = models.BooleanField(default=False)

    created_at  = models.DateTimeField(auto_now_add=True)
    updated_at  = models.DateTimeField(auto_now=True)
    last_login  = models.DateTimeField(null=True, blank=True)

    objects = FinanceUserManager()

    USERNAME_FIELD  = 'email'
    REQUIRED_FIELDS = ['first_name', 'last_name', 'role']

    class Meta:
        db_table    = 'finance_users'
        ordering    = ['-created_at']
        verbose_name        = 'Finance User'
        verbose_name_plural = 'Finance Users'

    def __str__(self):
        return f'{self.full_name} ({self.role}) — {self.email}'

    @property
    def full_name(self):
        return f'{self.first_name} {self.last_name}'.strip()

    @property
    def role_display(self):
        return dict(self.ROLE_CHOICES).get(self.role, self.role)

    def has_role(self, *roles):
        return self.role in roles

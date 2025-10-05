"""
User Model for Kama Chat
Supports three roles: Admin, Manager, User
"""
from django.contrib.auth.models import AbstractUser
from django.db import models
from django.utils.translation import gettext_lazy as _


class User(AbstractUser):
    """
    Custom User Model with roles
    الصلاحيات: مستخدم – مدير – أدمن
    """
    
    class Role(models.TextChoices):
        ADMIN = 'admin', _('أدمن')
        MANAGER = 'manager', _('مدير')
        USER = 'user', _('مستخدم')
    
    email = models.EmailField(_('البريد الإلكتروني'), unique=True)
    role = models.CharField(
        _('الدور'),
        max_length=10,
        choices=Role.choices,
        default=Role.USER
    )
    avatar = models.ImageField(
        _('الصورة الشخصية'),
        upload_to='avatars/',
        null=True,
        blank=True
    )
    bio = models.TextField(_('نبذة'), blank=True)
    phone = models.CharField(_('رقم الهاتف'), max_length=20, blank=True)
    is_online = models.BooleanField(_('متصل'), default=False)
    last_seen = models.DateTimeField(_('آخر ظهور'), auto_now=True)
    fcm_token = models.CharField(
        _('FCM Token'),
        max_length=255,
        blank=True,
        help_text='Firebase Cloud Messaging token for push notifications'
    )
    
    created_at = models.DateTimeField(_('تاريخ الإنشاء'), auto_now_add=True)
    updated_at = models.DateTimeField(_('تاريخ التحديث'), auto_now=True)
    
    class Meta:
        verbose_name = _('مستخدم')
        verbose_name_plural = _('المستخدمون')
        ordering = ['-created_at']
    
    def __str__(self):
        return f"{self.get_full_name() or self.username} ({self.get_role_display()})"
    
    @property
    def is_admin(self):
        return self.role.upper() == 'ADMIN' or self.role.lower() == 'admin'

    @property
    def is_manager(self):
        return self.role.upper() == 'MANAGER' or self.role.lower() == 'manager'

    @property
    def is_regular_user(self):
        return self.role.upper() == 'USER' or self.role.lower() == 'user'
    
    def can_manage_users(self):
        """Only admins can manage users"""
        return self.is_admin
    
    def can_manage_communities(self):
        """Admins and managers can manage communities"""
        return self.is_admin or self.is_manager
    
    def can_manage_groups(self):
        """Admins and managers can manage groups"""
        return self.is_admin or self.is_manager


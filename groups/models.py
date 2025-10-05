"""
Groups Model
الجروبات - Groups within communities
"""
from django.db import models
from django.conf import settings
from django.utils.translation import gettext_lazy as _
from communities.models import Community


class Group(models.Model):
    """
    Group model - الجروب
    Groups belong to communities
    """
    name = models.CharField(_('اسم الجروب'), max_length=200)
    description = models.TextField(_('الوصف'), blank=True)
    avatar = models.ImageField(
        _('الصورة الرمزية'),
        upload_to='groups/',
        null=True,
        blank=True
    )
    community = models.ForeignKey(
        Community,
        on_delete=models.CASCADE,
        related_name='groups',
        verbose_name=_('المجتمع')
    )
    created_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        related_name='created_groups',
        verbose_name=_('أنشئ بواسطة')
    )
    members = models.ManyToManyField(
        settings.AUTH_USER_MODEL,
        through='GroupMember',
        related_name='member_of_groups',
        verbose_name=_('الأعضاء')
    )
    
    created_at = models.DateTimeField(_('تاريخ الإنشاء'), auto_now_add=True)
    updated_at = models.DateTimeField(_('تاريخ التحديث'), auto_now=True)
    
    class Meta:
        verbose_name = _('جروب')
        verbose_name_plural = _('الجروبات')
        ordering = ['-updated_at']
    
    def __str__(self):
        return f"{self.name} ({self.community.name})"
    
    @property
    def member_count(self):
        return self.members.count()


class GroupMember(models.Model):
    """
    Through model for Group members
    """
    group = models.ForeignKey(
        Group,
        on_delete=models.CASCADE,
        related_name='group_members'
    )
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='group_memberships'
    )
    joined_at = models.DateTimeField(_('تاريخ الانضمام'), auto_now_add=True)
    
    class Meta:
        verbose_name = _('عضو جروب')
        verbose_name_plural = _('أعضاء الجروبات')
        unique_together = ('group', 'user')
        ordering = ['-joined_at']
    
    def __str__(self):
        return f"{self.user.username} في {self.group.name}"


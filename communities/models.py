"""
Communities Model
المجتمعات - Communities with members and groups
"""
from django.db import models
from django.conf import settings
from django.utils.translation import gettext_lazy as _


class Community(models.Model):
    """
    Community model - المجتمع
    """
    name = models.CharField(_('اسم المجتمع'), max_length=200)
    description = models.TextField(_('الوصف'), blank=True)
    avatar = models.ImageField(
        _('الصورة الرمزية'),
        upload_to='communities/',
        null=True,
        blank=True
    )
    created_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        related_name='created_communities',
        verbose_name=_('أنشئ بواسطة')
    )
    members = models.ManyToManyField(
        settings.AUTH_USER_MODEL,
        through='CommunityMember',
        related_name='communities',
        verbose_name=_('الأعضاء')
    )
    
    created_at = models.DateTimeField(_('تاريخ الإنشاء'), auto_now_add=True)
    updated_at = models.DateTimeField(_('تاريخ التحديث'), auto_now=True)
    
    class Meta:
        verbose_name = _('مجتمع')
        verbose_name_plural = _('المجتمعات')
        ordering = ['-created_at']
    
    def __str__(self):
        return self.name
    
    @property
    def member_count(self):
        return self.members.count()
    
    @property
    def last_activity(self):
        """Get last activity from groups in this community"""
        from groups.models import Group
        last_group = Group.objects.filter(community=self).order_by('-updated_at').first()
        return last_group.updated_at if last_group else self.updated_at


class CommunityMember(models.Model):
    """
    Through model for Community members
    """
    community = models.ForeignKey(
        Community,
        on_delete=models.CASCADE,
        related_name='community_members'
    )
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='community_memberships'
    )
    joined_at = models.DateTimeField(_('تاريخ الانضمام'), auto_now_add=True)
    
    class Meta:
        verbose_name = _('عضو مجتمع')
        verbose_name_plural = _('أعضاء المجتمعات')
        unique_together = ('community', 'user')
        ordering = ['-joined_at']
    
    def __str__(self):
        return f"{self.user.username} في {self.community.name}"


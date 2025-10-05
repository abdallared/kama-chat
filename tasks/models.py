"""
Tasks Model
المهام - Task management system
"""
from django.db import models
from django.conf import settings
from django.utils.translation import gettext_lazy as _


class Task(models.Model):
    """
    Task model - المهمة
    تبويبات: الكل – قيد الانتظار – قيد التنفيذ – مكتملة
    """
    
    class Status(models.TextChoices):
        PENDING = 'pending', _('قيد الانتظار')
        IN_PROGRESS = 'in_progress', _('قيد التنفيذ')
        COMPLETED = 'completed', _('مكتملة')
    
    class Priority(models.TextChoices):
        LOW = 'low', _('منخفضة')
        MEDIUM = 'medium', _('متوسطة')
        HIGH = 'high', _('عالية')
        URGENT = 'urgent', _('عاجلة')
    
    title = models.CharField(_('العنوان'), max_length=200)
    description = models.TextField(_('الوصف'), blank=True)
    
    status = models.CharField(
        _('الحالة'),
        max_length=20,
        choices=Status.choices,
        default=Status.PENDING
    )
    priority = models.CharField(
        _('الأولوية'),
        max_length=10,
        choices=Priority.choices,
        default=Priority.MEDIUM
    )
    
    assigned_to = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='assigned_tasks',
        verbose_name=_('مكلف به')
    )
    created_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        related_name='created_tasks',
        verbose_name=_('أنشئ بواسطة')
    )
    
    due_date = models.DateTimeField(_('تاريخ الاستحقاق'), null=True, blank=True)
    completed_at = models.DateTimeField(_('تاريخ الإكمال'), null=True, blank=True)
    
    created_at = models.DateTimeField(_('تاريخ الإنشاء'), auto_now_add=True)
    updated_at = models.DateTimeField(_('تاريخ التحديث'), auto_now=True)
    
    class Meta:
        verbose_name = _('مهمة')
        verbose_name_plural = _('المهام')
        ordering = ['-created_at']
    
    def __str__(self):
        return f"{self.title} ({self.get_status_display()})"
    
    @property
    def is_overdue(self):
        """Check if task is overdue"""
        from django.utils import timezone
        if self.due_date and self.status != self.Status.COMPLETED:
            return timezone.now() > self.due_date
        return False


class TaskAttachment(models.Model):
    """
    Task attachments - مرفقات المهام
    """
    task = models.ForeignKey(
        Task,
        on_delete=models.CASCADE,
        related_name='attachments',
        verbose_name=_('المهمة')
    )
    file = models.FileField(
        _('الملف'),
        upload_to='task_attachments/'
    )
    uploaded_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        verbose_name=_('رفع بواسطة')
    )
    uploaded_at = models.DateTimeField(_('تاريخ الرفع'), auto_now_add=True)
    
    class Meta:
        verbose_name = _('مرفق مهمة')
        verbose_name_plural = _('مرفقات المهام')
        ordering = ['-uploaded_at']
    
    def __str__(self):
        return f"مرفق: {self.file.name}"


class TaskComment(models.Model):
    """
    Task comments - تعليقات المهام
    """
    task = models.ForeignKey(
        Task,
        on_delete=models.CASCADE,
        related_name='comments',
        verbose_name=_('المهمة')
    )
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        verbose_name=_('المستخدم')
    )
    comment = models.TextField(_('التعليق'))
    created_at = models.DateTimeField(_('تاريخ الإنشاء'), auto_now_add=True)
    
    class Meta:
        verbose_name = _('تعليق مهمة')
        verbose_name_plural = _('تعليقات المهام')
        ordering = ['created_at']
    
    def __str__(self):
        return f"تعليق من {self.user.username if self.user else 'مجهول'}"


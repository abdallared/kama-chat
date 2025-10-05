"""
Chats and Messages Models
المحادثات والرسائل - Private and Group chats
"""
from django.db import models
from django.conf import settings
from django.utils.translation import gettext_lazy as _
from groups.models import Group


class Chat(models.Model):
    """
    Chat model - can be private (1-on-1) or group chat
    """
    class ChatType(models.TextChoices):
        PRIVATE = 'private', _('خاص')
        GROUP = 'group', _('جروب')
    
    chat_type = models.CharField(
        _('نوع المحادثة'),
        max_length=10,
        choices=ChatType.choices,
        default=ChatType.PRIVATE
    )
    participants = models.ManyToManyField(
        settings.AUTH_USER_MODEL,
        related_name='chats',
        verbose_name=_('المشاركون')
    )
    group = models.OneToOneField(
        Group,
        on_delete=models.CASCADE,
        null=True,
        blank=True,
        related_name='chat',
        verbose_name=_('الجروب')
    )
    
    created_at = models.DateTimeField(_('تاريخ الإنشاء'), auto_now_add=True)
    updated_at = models.DateTimeField(_('تاريخ التحديث'), auto_now=True)
    
    class Meta:
        verbose_name = _('محادثة')
        verbose_name_plural = _('المحادثات')
        ordering = ['-updated_at']
    
    def __str__(self):
        if self.chat_type == self.ChatType.GROUP and self.group:
            return f"محادثة جروب: {self.group.name}"
        return f"محادثة خاصة #{self.id}"
    
    @property
    def last_message(self):
        return self.messages.order_by('-created_at').first()


class Message(models.Model):
    """
    Message model - supports multiple message types
    أنواع الرسائل: نصوص، صور، فيديو، صوت، ملفات، جهات اتصال، مواقع، ملصقات، GIF
    """
    class MessageType(models.TextChoices):
        TEXT = 'text', _('نص')
        IMAGE = 'image', _('صورة')
        VIDEO = 'video', _('فيديو')
        AUDIO = 'audio', _('صوت')
        FILE = 'file', _('ملف')
        CONTACT = 'contact', _('جهة اتصال')
        LOCATION = 'location', _('موقع')
        STICKER = 'sticker', _('ملصق')
        GIF = 'gif', _('GIF')
        SYSTEM = 'system', _('رسالة نظام')
    
    chat = models.ForeignKey(
        Chat,
        on_delete=models.CASCADE,
        related_name='messages',
        verbose_name=_('المحادثة')
    )
    sender = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        related_name='sent_messages',
        verbose_name=_('المرسل')
    )
    message_type = models.CharField(
        _('نوع الرسالة'),
        max_length=10,
        choices=MessageType.choices,
        default=MessageType.TEXT
    )
    
    # Text content
    content = models.TextField(_('المحتوى'), blank=True)
    
    # Media files
    media_file = models.FileField(
        _('ملف الوسائط'),
        upload_to='messages/',
        null=True,
        blank=True
    )
    
    # Location data (JSON)
    location_data = models.JSONField(
        _('بيانات الموقع'),
        null=True,
        blank=True,
        help_text='{"latitude": 0.0, "longitude": 0.0, "address": ""}'
    )
    
    # Contact data (JSON)
    contact_data = models.JSONField(
        _('بيانات جهة الاتصال'),
        null=True,
        blank=True,
        help_text='{"name": "", "phone": "", "email": ""}'
    )
    
    # Reply to another message
    reply_to = models.ForeignKey(
        'self',
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='replies',
        verbose_name=_('رد على')
    )
    
    # Read status
    read_by = models.ManyToManyField(
        settings.AUTH_USER_MODEL,
        related_name='read_messages',
        blank=True,
        verbose_name=_('قرأها')
    )
    
    created_at = models.DateTimeField(_('تاريخ الإرسال'), auto_now_add=True)
    updated_at = models.DateTimeField(_('تاريخ التحديث'), auto_now=True)
    
    class Meta:
        verbose_name = _('رسالة')
        verbose_name_plural = _('الرسائل')
        ordering = ['created_at']
    
    def __str__(self):
        return f"{self.sender.username if self.sender else 'نظام'}: {self.get_message_type_display()}"
    
    @property
    def is_read_by_all(self):
        """Check if message is read by all participants except sender"""
        participants = self.chat.participants.exclude(id=self.sender.id if self.sender else None)
        return self.read_by.filter(id__in=participants).count() == participants.count()


class GroupTask(models.Model):
    """
    Group Task model - Tasks assigned to group members
    المهام الجماعية - مهام تُعيّن لأعضاء المجموعة
    """
    class Priority(models.TextChoices):
        LOW = 'LOW', _('منخفضة')
        MEDIUM = 'MEDIUM', _('متوسطة')
        HIGH = 'HIGH', _('عالية')

    class Status(models.TextChoices):
        PENDING = 'PENDING', _('قيد الانتظار')
        IN_PROGRESS = 'IN_PROGRESS', _('قيد التنفيذ')
        COMPLETED = 'COMPLETED', _('مكتملة')

    group = models.ForeignKey(
        Group,
        on_delete=models.CASCADE,
        related_name='tasks',
        verbose_name=_('المجموعة')
    )
    title = models.CharField(_('العنوان'), max_length=255)
    description = models.TextField(_('الوصف'))
    priority = models.CharField(
        _('الأولوية'),
        max_length=10,
        choices=Priority.choices,
        default=Priority.MEDIUM
    )
    status = models.CharField(
        _('الحالة'),
        max_length=15,
        choices=Status.choices,
        default=Status.PENDING
    )
    deadline = models.DateTimeField(_('الموعد النهائي'))

    # Creator of the task (manager or admin)
    created_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        related_name='created_group_tasks',
        verbose_name=_('أنشأها')
    )

    # Assigned members (can be multiple)
    assigned_to = models.ManyToManyField(
        settings.AUTH_USER_MODEL,
        related_name='assigned_group_tasks',
        verbose_name=_('معيّنة إلى')
    )

    created_at = models.DateTimeField(_('تاريخ الإنشاء'), auto_now_add=True)
    updated_at = models.DateTimeField(_('تاريخ التحديث'), auto_now=True)

    class Meta:
        verbose_name = _('مهمة جماعية')
        verbose_name_plural = _('المهام الجماعية')
        ordering = ['-created_at']

    def __str__(self):
        return f"{self.title} - {self.group.name}"

    def can_update_status(self, user):
        """Check if user can update task status (only assigned members)"""
        return self.assigned_to.filter(id=user.id).exists()

    def can_view(self, user):
        """Check if user can view task (creator or assigned members)"""
        return user == self.created_by or self.assigned_to.filter(id=user.id).exists()


from django.db import models
from django.contrib.auth import get_user_model

User = get_user_model()


class FCMToken(models.Model):
    """Store FCM tokens for users"""
    user = models.ForeignKey(User, on_delete=models.CASCADE, related_name='fcm_tokens')
    token = models.CharField(max_length=255, unique=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)
    is_active = models.BooleanField(default=True)

    class Meta:
        db_table = 'fcm_tokens'
        ordering = ['-created_at']

    def __str__(self):
        return f"{self.user.username} - {self.token[:20]}..."


class Notification(models.Model):
    """Store notification history"""
    NOTIFICATION_TYPES = (
        ('task_assigned', 'Task Assigned'),
        ('private_message', 'Private Message'),
        ('group_message', 'Group Message'),
        ('community_invite', 'Community Invite'),
        ('group_invite', 'Group Invite'),
    )

    user = models.ForeignKey(User, on_delete=models.CASCADE, related_name='notifications')
    notification_type = models.CharField(max_length=50, choices=NOTIFICATION_TYPES)
    title = models.CharField(max_length=255)
    body = models.TextField()
    data = models.JSONField(default=dict, blank=True)
    is_read = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'notifications'
        ordering = ['-created_at']

    def __str__(self):
        return f"{self.user.username} - {self.notification_type} - {self.title}"

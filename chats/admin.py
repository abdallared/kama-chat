"""
Admin interface for Chats
"""
from django.contrib import admin
from .models import Chat, Message, GroupTask


class MessageInline(admin.TabularInline):
    model = Message
    extra = 0
    fields = ('sender', 'message_type', 'content', 'created_at')
    readonly_fields = ('created_at',)


@admin.register(Chat)
class ChatAdmin(admin.ModelAdmin):
    list_display = ('id', 'chat_type', 'group', 'created_at', 'updated_at')
    list_filter = ('chat_type', 'created_at')
    search_fields = ('group__name',)
    inlines = [MessageInline]


@admin.register(Message)
class MessageAdmin(admin.ModelAdmin):
    list_display = ('id', 'chat', 'sender', 'message_type', 'content_preview', 'created_at')
    list_filter = ('message_type', 'created_at')
    search_fields = ('content', 'sender__username')
    
    def content_preview(self, obj):
        if obj.content:
            return obj.content[:50] + '...' if len(obj.content) > 50 else obj.content
        return f"[{obj.get_message_type_display()}]"
    content_preview.short_description = 'المحتوى'


@admin.register(GroupTask)
class GroupTaskAdmin(admin.ModelAdmin):
    list_display = ('id', 'title', 'group', 'priority', 'status', 'deadline', 'created_by', 'created_at')
    list_filter = ('priority', 'status', 'created_at', 'deadline')
    search_fields = ('title', 'description', 'group__name')
    filter_horizontal = ('assigned_to',)
    readonly_fields = ('created_by', 'created_at', 'updated_at')

    fieldsets = (
        ('معلومات المهمة', {
            'fields': ('group', 'title', 'description')
        }),
        ('التفاصيل', {
            'fields': ('priority', 'status', 'deadline')
        }),
        ('التعيين', {
            'fields': ('created_by', 'assigned_to')
        }),
        ('التواريخ', {
            'fields': ('created_at', 'updated_at')
        }),
    )


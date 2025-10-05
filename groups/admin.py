"""
Admin interface for Groups
"""
from django.contrib import admin
from .models import Group, GroupMember


class GroupMemberInline(admin.TabularInline):
    model = GroupMember
    extra = 1


@admin.register(Group)
class GroupAdmin(admin.ModelAdmin):
    list_display = ('name', 'community', 'created_by', 'member_count', 'created_at')
    list_filter = ('community', 'created_at')
    search_fields = ('name', 'description', 'community__name')
    inlines = [GroupMemberInline]
    
    def member_count(self, obj):
        return obj.member_count
    member_count.short_description = 'عدد الأعضاء'


@admin.register(GroupMember)
class GroupMemberAdmin(admin.ModelAdmin):
    list_display = ('user', 'group', 'joined_at')
    list_filter = ('joined_at', 'group__community')
    search_fields = ('user__username', 'group__name')


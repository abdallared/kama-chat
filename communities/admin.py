"""
Admin interface for Communities
"""
from django.contrib import admin
from .models import Community, CommunityMember


class CommunityMemberInline(admin.TabularInline):
    model = CommunityMember
    extra = 1


@admin.register(Community)
class CommunityAdmin(admin.ModelAdmin):
    list_display = ('name', 'created_by', 'member_count', 'created_at')
    list_filter = ('created_at',)
    search_fields = ('name', 'description')
    inlines = [CommunityMemberInline]
    
    def member_count(self, obj):
        return obj.member_count
    member_count.short_description = 'عدد الأعضاء'


@admin.register(CommunityMember)
class CommunityMemberAdmin(admin.ModelAdmin):
    list_display = ('user', 'community', 'joined_at')
    list_filter = ('joined_at', 'community')
    search_fields = ('user__username', 'community__name')


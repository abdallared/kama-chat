"""
Serializers for Communities API
"""
from rest_framework import serializers
from .models import Community, CommunityMember
from accounts.serializers import UserSerializer


class CommunityMemberSerializer(serializers.ModelSerializer):
    """Serializer for community members"""
    user = UserSerializer(read_only=True)
    
    class Meta:
        model = CommunityMember
        fields = ('id', 'user', 'joined_at')


class CommunitySerializer(serializers.ModelSerializer):
    """Serializer for Community model"""
    created_by = UserSerializer(read_only=True)
    member_count = serializers.IntegerField(read_only=True)
    last_activity = serializers.DateTimeField(read_only=True)
    is_member = serializers.SerializerMethodField()
    
    class Meta:
        model = Community
        fields = (
            'id', 'name', 'description', 'avatar', 'created_by',
            'member_count', 'last_activity', 'is_member',
            'created_at', 'updated_at'
        )
        read_only_fields = ('id', 'created_at', 'updated_at')
    
    def get_is_member(self, obj):
        request = self.context.get('request')
        if request and request.user.is_authenticated:
            return obj.members.filter(id=request.user.id).exists()
        return False


class CommunityDetailSerializer(CommunitySerializer):
    """Detailed serializer with members list"""
    members_list = CommunityMemberSerializer(source='community_members', many=True, read_only=True)
    
    class Meta(CommunitySerializer.Meta):
        fields = CommunitySerializer.Meta.fields + ('members_list',)


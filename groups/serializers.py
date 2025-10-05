"""
Serializers for Groups API
"""
from rest_framework import serializers
from .models import Group, GroupMember
from accounts.serializers import UserSerializer


class GroupMemberSerializer(serializers.ModelSerializer):
    """Serializer for group members"""
    user = UserSerializer(read_only=True)
    
    class Meta:
        model = GroupMember
        fields = ('id', 'user', 'joined_at')


class GroupSerializer(serializers.ModelSerializer):
    """Serializer for Group model"""
    created_by = UserSerializer(read_only=True)
    member_count = serializers.IntegerField(read_only=True)
    is_member = serializers.SerializerMethodField()
    community_name = serializers.CharField(source='community.name', read_only=True)
    chat = serializers.SerializerMethodField()

    class Meta:
        model = Group
        fields = (
            'id', 'name', 'description', 'avatar', 'community', 'community_name',
            'created_by', 'member_count', 'is_member', 'chat',
            'created_at', 'updated_at'
        )
        read_only_fields = ('id', 'created_at', 'updated_at')

    def get_is_member(self, obj):
        request = self.context.get('request')
        if request and request.user.is_authenticated:
            return obj.members.filter(id=request.user.id).exists()
        return False

    def get_chat(self, obj):
        """Get chat info if exists"""
        try:
            from chats.models import Chat
            chat = Chat.objects.get(group=obj)
            return {'id': chat.id, 'chat_type': chat.chat_type}
        except:
            return None


class GroupDetailSerializer(GroupSerializer):
    """Detailed serializer with members list"""
    members_list = GroupMemberSerializer(source='group_members', many=True, read_only=True)
    
    class Meta(GroupSerializer.Meta):
        fields = GroupSerializer.Meta.fields + ('members_list',)


"""
Serializers for Chats API
"""
from rest_framework import serializers
from .models import Chat, Message, GroupTask
from accounts.serializers import UserSerializer


class MessageSerializer(serializers.ModelSerializer):
    """Serializer for Message model"""
    sender = UserSerializer(read_only=True)
    is_read = serializers.SerializerMethodField()
    unread_count = serializers.SerializerMethodField()

    class Meta:
        model = Message
        fields = (
            'id', 'chat', 'sender', 'message_type', 'content',
            'media_file', 'location_data', 'contact_data',
            'reply_to', 'is_read', 'unread_count',
            'created_at', 'updated_at'
        )
        read_only_fields = ('id', 'chat', 'sender', 'created_at', 'updated_at')
    
    def get_is_read(self, obj):
        request = self.context.get('request')
        if request and request.user.is_authenticated:
            return obj.read_by.filter(id=request.user.id).exists()
        return False
    
    def get_unread_count(self, obj):
        """Get count of users who haven't read this message"""
        participants = obj.chat.participants.exclude(id=obj.sender.id if obj.sender else None)
        read_count = obj.read_by.filter(id__in=participants).count()
        return participants.count() - read_count


class ChatSerializer(serializers.ModelSerializer):
    """Serializer for Chat model"""
    last_message = MessageSerializer(read_only=True)
    unread_count = serializers.SerializerMethodField()
    participants_list = UserSerializer(source='participants', many=True, read_only=True)
    group_name = serializers.CharField(source='group.name', read_only=True, allow_null=True)
    
    class Meta:
        model = Chat
        fields = (
            'id', 'chat_type', 'group', 'group_name',
            'participants_list', 'last_message', 'unread_count',
            'created_at', 'updated_at'
        )
        read_only_fields = ('id', 'created_at', 'updated_at')
    
    def get_unread_count(self, obj):
        """Get count of unread messages for current user"""
        request = self.context.get('request')
        if request and request.user.is_authenticated:
            return obj.messages.exclude(
                read_by=request.user
            ).exclude(
                sender=request.user
            ).count()
        return 0


class GroupTaskSerializer(serializers.ModelSerializer):
    """Serializer for GroupTask model"""
    created_by = UserSerializer(read_only=True)
    assigned_to_list = UserSerializer(source='assigned_to', many=True, read_only=True)
    assigned_to_ids = serializers.ListField(
        child=serializers.IntegerField(),
        write_only=True,
        required=True
    )
    can_update_status = serializers.SerializerMethodField()
    group_name = serializers.CharField(source='group.name', read_only=True)

    class Meta:
        model = GroupTask
        fields = (
            'id', 'group', 'group_name', 'title', 'description',
            'priority', 'status', 'deadline',
            'created_by', 'assigned_to_list', 'assigned_to_ids',
            'can_update_status', 'created_at', 'updated_at'
        )
        read_only_fields = ('id', 'created_by', 'created_at', 'updated_at')

    def get_can_update_status(self, obj):
        """Check if current user can update task status"""
        request = self.context.get('request')
        if request and request.user.is_authenticated:
            return obj.can_update_status(request.user)
        return False

    def create(self, validated_data):
        """Create task and assign to members"""
        assigned_to_ids = validated_data.pop('assigned_to_ids')
        task = GroupTask.objects.create(**validated_data)
        task.assigned_to.set(assigned_to_ids)
        return task

    def update(self, instance, validated_data):
        """Update task and assigned members"""
        assigned_to_ids = validated_data.pop('assigned_to_ids', None)

        for attr, value in validated_data.items():
            setattr(instance, attr, value)
        instance.save()

        if assigned_to_ids is not None:
            instance.assigned_to.set(assigned_to_ids)

        return instance


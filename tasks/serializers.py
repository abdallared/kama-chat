"""
Serializers for Tasks API
"""
from rest_framework import serializers
from .models import Task, TaskAttachment, TaskComment
from accounts.serializers import UserSerializer


class TaskAttachmentSerializer(serializers.ModelSerializer):
    """Serializer for task attachments"""
    uploaded_by = UserSerializer(read_only=True)
    
    class Meta:
        model = TaskAttachment
        fields = ('id', 'task', 'file', 'uploaded_by', 'uploaded_at')
        read_only_fields = ('id', 'uploaded_at')


class TaskCommentSerializer(serializers.ModelSerializer):
    """Serializer for task comments"""
    user = UserSerializer(read_only=True)
    
    class Meta:
        model = TaskComment
        fields = ('id', 'task', 'user', 'comment', 'created_at')
        read_only_fields = ('id', 'created_at')


class TaskSerializer(serializers.ModelSerializer):
    """Serializer for Task model"""
    assigned_to_details = UserSerializer(source='assigned_to', read_only=True)
    created_by_details = UserSerializer(source='created_by', read_only=True)
    is_overdue = serializers.BooleanField(read_only=True)
    attachments = TaskAttachmentSerializer(many=True, read_only=True)
    comments = TaskCommentSerializer(many=True, read_only=True)
    
    class Meta:
        model = Task
        fields = (
            'id', 'title', 'description', 'status', 'priority',
            'assigned_to', 'assigned_to_details',
            'created_by', 'created_by_details',
            'due_date', 'completed_at', 'is_overdue',
            'attachments', 'comments',
            'created_at', 'updated_at'
        )
        read_only_fields = ('id', 'created_by', 'completed_at', 'created_at', 'updated_at')
    
    def create(self, validated_data):
        """Set created_by when creating a task"""
        request = self.context.get('request')
        if request and request.user:
            validated_data['created_by'] = request.user
        return super().create(validated_data)


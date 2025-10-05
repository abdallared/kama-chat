"""
API Views for Chats and Messages
"""
from rest_framework import viewsets, status
from rest_framework.decorators import action
from rest_framework.response import Response
from rest_framework.permissions import IsAuthenticated
from django_filters.rest_framework import DjangoFilterBackend
from django.db.models import Q
from .models import Chat, Message, GroupTask
from .serializers import ChatSerializer, MessageSerializer, GroupTaskSerializer
from accounts.permissions import IsAdminUser


class ChatViewSet(viewsets.ModelViewSet):
    """
    ViewSet for Chat management
    """
    serializer_class = ChatSerializer
    permission_classes = [IsAuthenticated]
    
    def get_queryset(self):
        """Return chats where user is a participant"""
        return Chat.objects.filter(participants=self.request.user)
    
    @action(detail=False, methods=['post'])
    def create_private_chat(self, request):
        """Create or get existing private chat with another user"""
        other_user_id = request.data.get('user_id')
        
        if not other_user_id:
            return Response(
                {'error': 'user_id مطلوب'},
                status=status.HTTP_400_BAD_REQUEST
            )
        
        from django.contrib.auth import get_user_model
        User = get_user_model()
        
        try:
            other_user = User.objects.get(id=other_user_id)
        except User.DoesNotExist:
            return Response(
                {'error': 'المستخدم غير موجود'},
                status=status.HTTP_404_NOT_FOUND
            )
        
        # Check if chat already exists
        existing_chat = Chat.objects.filter(
            chat_type=Chat.ChatType.PRIVATE,
            participants=request.user
        ).filter(
            participants=other_user
        ).first()
        
        if existing_chat:
            serializer = self.get_serializer(existing_chat)
            return Response(serializer.data)
        
        # Create new chat
        chat = Chat.objects.create(chat_type=Chat.ChatType.PRIVATE)
        chat.participants.add(request.user, other_user)
        
        serializer = self.get_serializer(chat)
        return Response(serializer.data, status=status.HTTP_201_CREATED)
    
    @action(detail=True, methods=['get'])
    def messages(self, request, pk=None):
        """Get all messages in a chat"""
        chat = self.get_object()
        messages = chat.messages.all()
        
        # Pagination
        page = self.paginate_queryset(messages)
        if page is not None:
            serializer = MessageSerializer(page, many=True, context={'request': request})
            return self.get_paginated_response(serializer.data)
        
        serializer = MessageSerializer(messages, many=True, context={'request': request})
        return Response(serializer.data)
    
    @action(detail=True, methods=['post'])
    def send_message(self, request, pk=None):
        """Send a message in a chat"""
        chat = self.get_object()
        
        serializer = MessageSerializer(data=request.data, context={'request': request})
        serializer.is_valid(raise_exception=True)
        
        message = serializer.save(chat=chat, sender=request.user)
        
        # Mark as read by sender
        message.read_by.add(request.user)
        
        # Update chat timestamp
        chat.save()
        
        return Response(MessageSerializer(message, context={'request': request}).data, status=status.HTTP_201_CREATED)
    
    @action(detail=True, methods=['post'])
    def mark_as_read(self, request, pk=None):
        """Mark all messages in chat as read"""
        chat = self.get_object()

        # Mark all unread messages as read
        unread_messages = chat.messages.exclude(read_by=request.user)
        for message in unread_messages:
            message.read_by.add(request.user)

        return Response({'message': 'تم تحديد الرسائل كمقروءة'})

    @action(detail=False, methods=['post'])
    def create_private_chat(self, request):
        """Create or get private chat with a user"""
        user_id = request.data.get('user_id')

        if not user_id:
            return Response(
                {'error': 'user_id مطلوب'},
                status=status.HTTP_400_BAD_REQUEST
            )

        from django.contrib.auth import get_user_model
        User = get_user_model()

        try:
            other_user = User.objects.get(id=user_id)
        except User.DoesNotExist:
            return Response(
                {'error': 'المستخدم غير موجود'},
                status=status.HTTP_404_NOT_FOUND
            )

        # Check if private chat already exists between these two users
        existing_chat = Chat.objects.filter(
            chat_type='PRIVATE',
            participants=request.user
        ).filter(
            participants=other_user
        ).first()

        if existing_chat:
            serializer = ChatSerializer(existing_chat, context={'request': request})
            return Response(serializer.data)

        # Create new private chat
        chat = Chat.objects.create(chat_type='PRIVATE')
        chat.participants.add(request.user, other_user)

        serializer = ChatSerializer(chat, context={'request': request})
        return Response(serializer.data, status=status.HTTP_201_CREATED)


class MessageViewSet(viewsets.ModelViewSet):
    """
    ViewSet for Message management
    """
    serializer_class = MessageSerializer
    permission_classes = [IsAuthenticated]
    filter_backends = [DjangoFilterBackend]
    filterset_fields = ['chat', 'message_type']
    
    def get_queryset(self):
        """Return messages from chats where user is a participant"""
        user_chats = Chat.objects.filter(participants=self.request.user)
        return Message.objects.filter(chat__in=user_chats)
    
    def perform_create(self, serializer):
        """Set sender when creating a message"""
        message = serializer.save(sender=self.request.user)
        message.read_by.add(self.request.user)

        # Send notifications
        from notifications.services import notification_service

        if message.chat.chat_type == 'private':
            # Send notification to the other participant
            other_participant = message.chat.participants.exclude(id=self.request.user.id).first()
            if other_participant:
                notification_service.send_private_message_notification(message, other_participant)
        else:
            # Send notification to all group members except sender
            if hasattr(message.chat, 'group'):
                group_members = message.chat.group.members.all()
                notification_service.send_group_message_notification(message, group_members)
    
    @action(detail=True, methods=['post'])
    def mark_read(self, request, pk=None):
        """Mark a specific message as read"""
        message = self.get_object()
        message.read_by.add(request.user)
        return Response({'message': 'تم تحديد الرسالة كمقروءة'})
    
    @action(detail=True, methods=['delete'])
    def delete_message(self, request, pk=None):
        """Delete a message (only sender or admin)"""
        message = self.get_object()
        
        if message.sender != request.user and not request.user.is_admin:
            return Response(
                {'error': 'ليس لديك صلاحية لحذف هذه الرسالة'},
                status=status.HTTP_403_FORBIDDEN
            )
        
        message.delete()
        return Response({'message': 'تم حذف الرسالة'})
    
    @action(detail=False, methods=['get'], permission_classes=[IsAdminUser])
    def hawk_eye(self, request):
        """
        عين الصقر - Admin monitoring of all messages in real-time
        """
        messages = Message.objects.all().order_by('-created_at')[:100]
        serializer = self.get_serializer(messages, many=True)
        return Response(serializer.data)


class GroupTaskViewSet(viewsets.ModelViewSet):
    """
    ViewSet for Group Task management
    """
    serializer_class = GroupTaskSerializer
    permission_classes = [IsAuthenticated]
    filter_backends = [DjangoFilterBackend]
    filterset_fields = ['group', 'status', 'priority']

    def get_queryset(self):
        """
        Return tasks that user can view:
        - Tasks created by the user
        - Tasks assigned to the user
        """
        user = self.request.user
        return GroupTask.objects.filter(
            Q(created_by=user) | Q(assigned_to=user)
        ).distinct()

    def perform_create(self, serializer):
        """Set the creator when creating a task"""
        # Check if user is manager or admin
        if self.request.user.role not in ['manager', 'admin']:
            from rest_framework.exceptions import PermissionDenied
            raise PermissionDenied('فقط المديرون والأدمن يمكنهم إنشاء المهام')

        serializer.save(created_by=self.request.user)

    def update(self, request, *args, **kwargs):
        """Update task - only status can be updated by assigned members"""
        instance = self.get_object()

        # If user is not creator, they can only update status
        if request.user != instance.created_by:
            if not instance.can_update_status(request.user):
                return Response(
                    {'error': 'ليس لديك صلاحية لتحديث هذه المهمة'},
                    status=status.HTTP_403_FORBIDDEN
                )

            # Only allow status update
            if set(request.data.keys()) - {'status'}:
                return Response(
                    {'error': 'يمكنك فقط تحديث حالة المهمة'},
                    status=status.HTTP_403_FORBIDDEN
                )

        return super().update(request, *args, **kwargs)

    @action(detail=False, methods=['get'])
    def my_tasks(self, request):
        """Get tasks assigned to current user"""
        tasks = GroupTask.objects.filter(assigned_to=request.user)
        serializer = self.get_serializer(tasks, many=True)
        return Response(serializer.data)

    @action(detail=True, methods=['post'])
    def start_task(self, request, pk=None):
        """Start a task (change status to IN_PROGRESS)"""
        task = self.get_object()

        if not task.can_update_status(request.user):
            return Response(
                {'error': 'ليس لديك صلاحية لبدء هذه المهمة'},
                status=status.HTTP_403_FORBIDDEN
            )

        task.status = GroupTask.Status.IN_PROGRESS
        task.save()

        serializer = self.get_serializer(task)
        return Response(serializer.data)

    @action(detail=True, methods=['post'])
    def complete_task(self, request, pk=None):
        """Complete a task (change status to COMPLETED)"""
        task = self.get_object()

        if not task.can_update_status(request.user):
            return Response(
                {'error': 'ليس لديك صلاحية لإنهاء هذه المهمة'},
                status=status.HTTP_403_FORBIDDEN
            )

        task.status = GroupTask.Status.COMPLETED
        task.save()

        serializer = self.get_serializer(task)
        return Response(serializer.data)


"""
API Views for Tasks
"""
from rest_framework import viewsets, status
from rest_framework.decorators import action
from rest_framework.response import Response
from rest_framework.permissions import IsAuthenticated
from django_filters.rest_framework import DjangoFilterBackend
from django.utils import timezone
from .models import Task, TaskAttachment, TaskComment
from .serializers import TaskSerializer, TaskAttachmentSerializer, TaskCommentSerializer
from accounts.permissions import IsAdminOrManager


class TaskViewSet(viewsets.ModelViewSet):
    """
    ViewSet for Task management
    تبويبات: الكل – قيد الانتظار – قيد التنفيذ – مكتملة
    """
    queryset = Task.objects.all()
    serializer_class = TaskSerializer
    permission_classes = [IsAuthenticated]
    filter_backends = [DjangoFilterBackend]
    filterset_fields = ['status', 'priority', 'assigned_to']
    
    def get_queryset(self):
        """Filter tasks based on user role"""
        user = self.request.user
        
        # Admins and managers see all tasks
        if user.is_admin or user.is_manager:
            return Task.objects.all()
        
        # Regular users see only their assigned tasks
        return Task.objects.filter(assigned_to=user)
    
    def get_permissions(self):
        """Admins and managers can create, update, delete tasks"""
        if self.action in ['create', 'update', 'partial_update', 'destroy']:
            return [IsAdminOrManager()]
        return super().get_permissions()

    def perform_create(self, serializer):
        """Send notifications when task is created"""
        task = serializer.save()

        # Send notifications to assigned users
        from notifications.services import notification_service
        assigned_users = task.assigned_to.all()
        if assigned_users.exists():
            notification_service.send_task_assigned_notification(task, assigned_users)

    def perform_update(self, serializer):
        """Send notifications when task is updated (if new users are assigned)"""
        old_task = self.get_object()
        old_assigned = set(old_task.assigned_to.all())

        task = serializer.save()
        new_assigned = set(task.assigned_to.all())

        # Find newly assigned users
        newly_assigned = new_assigned - old_assigned

        if newly_assigned:
            from notifications.services import notification_service
            notification_service.send_task_assigned_notification(task, list(newly_assigned))

    @action(detail=False, methods=['get'])
    def pending(self, request):
        """Get pending tasks"""
        tasks = self.get_queryset().filter(status=Task.Status.PENDING)
        serializer = self.get_serializer(tasks, many=True)
        return Response(serializer.data)
    
    @action(detail=False, methods=['get'])
    def in_progress(self, request):
        """Get in-progress tasks"""
        tasks = self.get_queryset().filter(status=Task.Status.IN_PROGRESS)
        serializer = self.get_serializer(tasks, many=True)
        return Response(serializer.data)
    
    @action(detail=False, methods=['get'])
    def completed(self, request):
        """Get completed tasks"""
        tasks = self.get_queryset().filter(status=Task.Status.COMPLETED)
        serializer = self.get_serializer(tasks, many=True)
        return Response(serializer.data)
    
    @action(detail=False, methods=['get'])
    def my_tasks(self, request):
        """Get tasks assigned to current user"""
        tasks = Task.objects.filter(assigned_to=request.user)
        serializer = self.get_serializer(tasks, many=True)
        return Response(serializer.data)
    
    @action(detail=True, methods=['post'])
    def mark_completed(self, request, pk=None):
        """Mark task as completed"""
        task = self.get_object()
        task.status = Task.Status.COMPLETED
        task.completed_at = timezone.now()
        task.save()
        
        serializer = self.get_serializer(task)
        return Response(serializer.data)
    
    @action(detail=True, methods=['post'])
    def add_attachment(self, request, pk=None):
        """Add attachment to task"""
        task = self.get_object()
        
        serializer = TaskAttachmentSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        serializer.save(task=task, uploaded_by=request.user)
        
        return Response(serializer.data, status=status.HTTP_201_CREATED)
    
    @action(detail=True, methods=['post'])
    def add_comment(self, request, pk=None):
        """Add comment to task"""
        task = self.get_object()
        
        serializer = TaskCommentSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        serializer.save(task=task, user=request.user)
        
        return Response(serializer.data, status=status.HTTP_201_CREATED)


class TaskAttachmentViewSet(viewsets.ModelViewSet):
    """ViewSet for task attachments"""
    queryset = TaskAttachment.objects.all()
    serializer_class = TaskAttachmentSerializer
    permission_classes = [IsAuthenticated]
    
    def perform_create(self, serializer):
        serializer.save(uploaded_by=self.request.user)


class TaskCommentViewSet(viewsets.ModelViewSet):
    """ViewSet for task comments"""
    queryset = TaskComment.objects.all()
    serializer_class = TaskCommentSerializer
    permission_classes = [IsAuthenticated]
    filter_backends = [DjangoFilterBackend]
    filterset_fields = ['task']
    
    def perform_create(self, serializer):
        serializer.save(user=self.request.user)


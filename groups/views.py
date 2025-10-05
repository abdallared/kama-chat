"""
API Views for Groups
"""
from rest_framework import viewsets, status
from rest_framework.decorators import action
from rest_framework.response import Response
from rest_framework.permissions import IsAuthenticated
from django_filters.rest_framework import DjangoFilterBackend
from .models import Group, GroupMember
from .serializers import GroupSerializer, GroupDetailSerializer
from accounts.permissions import IsAdminOrManager


class GroupViewSet(viewsets.ModelViewSet):
    """
    ViewSet for Group management
    """
    queryset = Group.objects.all()
    serializer_class = GroupSerializer
    permission_classes = [IsAuthenticated]
    filter_backends = [DjangoFilterBackend]
    filterset_fields = ['community']
    
    def get_serializer_class(self):
        if self.action == 'retrieve':
            return GroupDetailSerializer
        return GroupSerializer
    
    def get_permissions(self):
        """Admins and managers can create, update, delete"""
        if self.action in ['create', 'update', 'partial_update', 'destroy']:
            return [IsAdminOrManager()]
        return super().get_permissions()
    
    def perform_create(self, serializer):
        """Set the creator when creating a group and add them as a member"""
        group = serializer.save(created_by=self.request.user)
        # Automatically add the creator as a member
        GroupMember.objects.create(group=group, user=self.request.user)
    
    @action(detail=True, methods=['post'])
    def join(self, request, pk=None):
        """Join a group"""
        group = self.get_object()
        
        if group.members.filter(id=request.user.id).exists():
            return Response(
                {'message': 'أنت عضو بالفعل في هذا الجروب'},
                status=status.HTTP_400_BAD_REQUEST
            )
        
        GroupMember.objects.create(group=group, user=request.user)
        return Response({'message': 'تم الانضمام للجروب بنجاح'})
    
    @action(detail=True, methods=['post'])
    def leave(self, request, pk=None):
        """Leave a group"""
        group = self.get_object()
        
        membership = GroupMember.objects.filter(
            group=group,
            user=request.user
        ).first()
        
        if not membership:
            return Response(
                {'message': 'أنت لست عضواً في هذا الجروب'},
                status=status.HTTP_400_BAD_REQUEST
            )
        
        membership.delete()
        return Response({'message': 'تم مغادرة الجروب بنجاح'})
    
    @action(detail=True, methods=['post'], permission_classes=[IsAdminOrManager])
    def add_member(self, request, pk=None):
        """Add a member to group (Admin/Manager only)"""
        group = self.get_object()
        user_id = request.data.get('user_id')
        
        if not user_id:
            return Response(
                {'error': 'user_id مطلوب'},
                status=status.HTTP_400_BAD_REQUEST
            )
        
        from django.contrib.auth import get_user_model
        User = get_user_model()
        
        try:
            user = User.objects.get(id=user_id)
        except User.DoesNotExist:
            return Response(
                {'error': 'المستخدم غير موجود'},
                status=status.HTTP_404_NOT_FOUND
            )
        
        if group.members.filter(id=user.id).exists():
            return Response(
                {'message': 'المستخدم عضو بالفعل'},
                status=status.HTTP_400_BAD_REQUEST
            )
        
        GroupMember.objects.create(group=group, user=user)
        return Response({'message': 'تم إضافة العضو بنجاح'})
    
    @action(detail=True, methods=['post'], permission_classes=[IsAdminOrManager])
    def remove_member(self, request, pk=None):
        """Remove a member from group (Admin/Manager only)"""
        group = self.get_object()
        user_id = request.data.get('user_id')

        if not user_id:
            return Response(
                {'error': 'user_id مطلوب'},
                status=status.HTTP_400_BAD_REQUEST
            )

        membership = GroupMember.objects.filter(
            group=group,
            user_id=user_id
        ).first()

        if not membership:
            return Response(
                {'error': 'العضو غير موجود في الجروب'},
                status=status.HTTP_404_NOT_FOUND
            )

        membership.delete()
        return Response({'message': 'تم إزالة العضو بنجاح'})

    @action(detail=True, methods=['get'], permission_classes=[IsAdminOrManager])
    def members(self, request, pk=None):
        """Get all members of a group (Admin/Manager only)"""
        group = self.get_object()
        members = group.members.all()

        from accounts.serializers import UserSerializer
        serializer = UserSerializer(members, many=True)
        return Response(serializer.data)

    @action(detail=True, methods=['post'], permission_classes=[IsAdminOrManager])
    def add_member(self, request, pk=None):
        """Add a member to group (Admin/Manager only)"""
        group = self.get_object()
        user_id = request.data.get('user_id')

        if not user_id:
            return Response(
                {'error': 'user_id مطلوب'},
                status=status.HTTP_400_BAD_REQUEST
            )

        from django.contrib.auth import get_user_model
        User = get_user_model()

        try:
            user = User.objects.get(id=user_id)
        except User.DoesNotExist:
            return Response(
                {'error': 'المستخدم غير موجود'},
                status=status.HTTP_404_NOT_FOUND
            )

        # Check if already a member
        if GroupMember.objects.filter(group=group, user=user).exists():
            return Response(
                {'error': 'المستخدم عضو بالفعل'},
                status=status.HTTP_400_BAD_REQUEST
            )

        # Add member
        GroupMember.objects.create(group=group, user=user)
        return Response({'message': 'تم إضافة العضو بنجاح'})

    @action(detail=True, methods=['post'], url_path='kick/(?P<user_id>[^/.]+)', permission_classes=[IsAdminOrManager])
    def kick(self, request, pk=None, user_id=None):
        """Kick a member from group (Admin/Manager only)"""
        group = self.get_object()

        if not user_id:
            return Response(
                {'error': 'user_id مطلوب'},
                status=status.HTTP_400_BAD_REQUEST
            )

        membership = GroupMember.objects.filter(
            group=group,
            user_id=user_id
        ).first()

        if not membership:
            return Response(
                {'error': 'العضو غير موجود في الجروب'},
                status=status.HTTP_404_NOT_FOUND
            )

        membership.delete()
        return Response({'message': 'تم طرد العضو بنجاح'})

    @action(detail=True, methods=['get', 'post'])
    def get_or_create_chat(self, request, pk=None):
        """Get or create a chat for this group"""
        group = self.get_object()

        # Import here to avoid circular imports
        from chats.models import Chat
        from chats.serializers import ChatSerializer

        # Check if chat already exists
        try:
            chat = Chat.objects.get(group=group)
        except Chat.DoesNotExist:
            # Create new chat for this group
            chat = Chat.objects.create(
                chat_type='group',  # Fixed: lowercase 'group'
                group=group
            )
            # Add all group members to the chat
            chat.participants.set(group.members.all())

        serializer = ChatSerializer(chat, context={'request': request})
        return Response(serializer.data)


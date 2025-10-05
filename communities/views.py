"""
API Views for Communities
"""
from rest_framework import viewsets, status
from rest_framework.decorators import action
from rest_framework.response import Response
from rest_framework.permissions import IsAuthenticated
from .models import Community, CommunityMember
from .serializers import CommunitySerializer, CommunityDetailSerializer
from accounts.permissions import IsAdminOrManager


class CommunityViewSet(viewsets.ModelViewSet):
    """
    ViewSet for Community management
    """
    queryset = Community.objects.all()
    serializer_class = CommunitySerializer
    permission_classes = [IsAuthenticated]
    
    def get_serializer_class(self):
        if self.action == 'retrieve':
            return CommunityDetailSerializer
        return CommunitySerializer
    
    def get_permissions(self):
        """Admins and managers can create, update, delete"""
        if self.action in ['create', 'update', 'partial_update', 'destroy']:
            return [IsAdminOrManager()]
        return super().get_permissions()
    
    def perform_create(self, serializer):
        """Set the creator when creating a community and add them as a member"""
        community = serializer.save(created_by=self.request.user)
        # Automatically add the creator as a member
        CommunityMember.objects.create(community=community, user=self.request.user)
    
    @action(detail=True, methods=['post'])
    def join(self, request, pk=None):
        """Join a community"""
        community = self.get_object()
        
        if community.members.filter(id=request.user.id).exists():
            return Response(
                {'message': 'أنت عضو بالفعل في هذا المجتمع'},
                status=status.HTTP_400_BAD_REQUEST
            )
        
        CommunityMember.objects.create(community=community, user=request.user)
        return Response({'message': 'تم الانضمام للمجتمع بنجاح'})
    
    @action(detail=True, methods=['post'])
    def leave(self, request, pk=None):
        """Leave a community"""
        community = self.get_object()
        
        membership = CommunityMember.objects.filter(
            community=community,
            user=request.user
        ).first()
        
        if not membership:
            return Response(
                {'message': 'أنت لست عضواً في هذا المجتمع'},
                status=status.HTTP_400_BAD_REQUEST
            )
        
        membership.delete()
        return Response({'message': 'تم مغادرة المجتمع بنجاح'})
    
    @action(detail=True, methods=['post'], permission_classes=[IsAdminOrManager])
    def add_member(self, request, pk=None):
        """Add a member to community (Admin/Manager only)"""
        community = self.get_object()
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
        
        if community.members.filter(id=user.id).exists():
            return Response(
                {'message': 'المستخدم عضو بالفعل'},
                status=status.HTTP_400_BAD_REQUEST
            )
        
        CommunityMember.objects.create(community=community, user=user)
        return Response({'message': 'تم إضافة العضو بنجاح'})
    
    @action(detail=True, methods=['post'], permission_classes=[IsAdminOrManager])
    def remove_member(self, request, pk=None):
        """Remove a member from community (Admin/Manager only)"""
        community = self.get_object()
        user_id = request.data.get('user_id')

        if not user_id:
            return Response(
                {'error': 'user_id مطلوب'},
                status=status.HTTP_400_BAD_REQUEST
            )

        membership = CommunityMember.objects.filter(
            community=community,
            user_id=user_id
        ).first()

        if not membership:
            return Response(
                {'error': 'العضو غير موجود في المجتمع'},
                status=status.HTTP_404_NOT_FOUND
            )

        membership.delete()
        return Response({'message': 'تم إزالة العضو بنجاح'})

    @action(detail=True, methods=['get'], permission_classes=[IsAdminOrManager])
    def members(self, request, pk=None):
        """Get all members of a community (Admin/Manager only)"""
        community = self.get_object()
        members = community.members.all()

        from accounts.serializers import UserSerializer
        serializer = UserSerializer(members, many=True)
        return Response(serializer.data)

    @action(detail=True, methods=['post'], permission_classes=[IsAdminOrManager])
    def add_member(self, request, pk=None):
        """Add a member to community (Admin/Manager only)"""
        community = self.get_object()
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
        if CommunityMember.objects.filter(community=community, user=user).exists():
            return Response(
                {'error': 'المستخدم عضو بالفعل'},
                status=status.HTTP_400_BAD_REQUEST
            )

        # Add member
        CommunityMember.objects.create(community=community, user=user)
        return Response({'message': 'تم إضافة العضو بنجاح'})

    @action(detail=True, methods=['post'], url_path='kick/(?P<user_id>[^/.]+)', permission_classes=[IsAdminOrManager])
    def kick(self, request, pk=None, user_id=None):
        """Kick a member from community (Admin/Manager only)"""
        community = self.get_object()

        if not user_id:
            return Response(
                {'error': 'user_id مطلوب'},
                status=status.HTTP_400_BAD_REQUEST
            )

        membership = CommunityMember.objects.filter(
            community=community,
            user_id=user_id
        ).first()

        if not membership:
            return Response(
                {'error': 'العضو غير موجود في المجتمع'},
                status=status.HTTP_404_NOT_FOUND
            )

        membership.delete()
        return Response({'message': 'تم طرد العضو بنجاح'})


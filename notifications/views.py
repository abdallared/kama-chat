from rest_framework import viewsets, status
from rest_framework.decorators import action
from rest_framework.response import Response
from rest_framework.permissions import IsAuthenticated
from .models import FCMToken, Notification
from .serializers import FCMTokenSerializer, NotificationSerializer


class NotificationViewSet(viewsets.ModelViewSet):
    """API endpoints for notifications"""
    permission_classes = [IsAuthenticated]
    serializer_class = NotificationSerializer

    def get_queryset(self):
        return Notification.objects.filter(user=self.request.user)

    @action(detail=False, methods=['post'], url_path='save-token')
    def save_token(self, request):
        """Save FCM token for the current user"""
        fcm_token = request.data.get('fcm_token')

        if not fcm_token:
            return Response(
                {'error': 'fcm_token مطلوب'},
                status=status.HTTP_400_BAD_REQUEST
            )

        # Check if token already exists
        token_obj, created = FCMToken.objects.get_or_create(
            token=fcm_token,
            defaults={'user': request.user, 'is_active': True}
        )

        if not created:
            # Update existing token
            token_obj.user = request.user
            token_obj.is_active = True
            token_obj.save()

        return Response({
            'message': 'تم حفظ الرمز بنجاح',
            'created': created
        })

    @action(detail=False, methods=['post'], url_path='mark-read')
    def mark_read(self, request):
        """Mark notification as read"""
        notification_id = request.data.get('notification_id')

        if not notification_id:
            return Response(
                {'error': 'notification_id مطلوب'},
                status=status.HTTP_400_BAD_REQUEST
            )

        try:
            notification = Notification.objects.get(
                id=notification_id,
                user=request.user
            )
            notification.is_read = True
            notification.save()

            return Response({'message': 'تم تحديث الإشعار'})

        except Notification.DoesNotExist:
            return Response(
                {'error': 'الإشعار غير موجود'},
                status=status.HTTP_404_NOT_FOUND
            )

    @action(detail=False, methods=['post'], url_path='mark-all-read')
    def mark_all_read(self, request):
        """Mark all notifications as read"""
        Notification.objects.filter(
            user=request.user,
            is_read=False
        ).update(is_read=True)

        return Response({'message': 'تم تحديث جميع الإشعارات'})

    @action(detail=False, methods=['get'], url_path='unread-count')
    def unread_count(self, request):
        """Get count of unread notifications"""
        count = Notification.objects.filter(
            user=request.user,
            is_read=False
        ).count()

        return Response({'count': count})

"""
URL routing for tasks app
"""
from django.urls import path, include
from rest_framework.routers import DefaultRouter
from .views import TaskViewSet, TaskAttachmentViewSet, TaskCommentViewSet

router = DefaultRouter()
router.register(r'', TaskViewSet, basename='task')
router.register(r'attachments', TaskAttachmentViewSet, basename='task-attachment')
router.register(r'comments', TaskCommentViewSet, basename='task-comment')

urlpatterns = [
    path('', include(router.urls)),
]


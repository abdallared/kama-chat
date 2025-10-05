"""
URL routing for chats app
"""
from django.urls import path, include
from rest_framework.routers import DefaultRouter
from .views import ChatViewSet, MessageViewSet, GroupTaskViewSet

router = DefaultRouter()
router.register(r'chats', ChatViewSet, basename='chat')
router.register(r'messages', MessageViewSet, basename='message')
router.register(r'group-tasks', GroupTaskViewSet, basename='grouptask')

urlpatterns = [
    path('', include(router.urls)),
]


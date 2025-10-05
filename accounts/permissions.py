"""
Custom permissions for Kama Chat
"""
from rest_framework import permissions


class IsAdminUser(permissions.BasePermission):
    """
    Permission class for admin-only actions
    """
    def has_permission(self, request, view):
        return request.user and request.user.is_authenticated and request.user.is_admin


class IsAdminOrManager(permissions.BasePermission):
    """
    Permission class for admin or manager actions
    """
    def has_permission(self, request, view):
        return (
            request.user and 
            request.user.is_authenticated and 
            (request.user.is_admin or request.user.is_manager)
        )


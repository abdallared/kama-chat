import os
import json
import firebase_admin
from firebase_admin import credentials, messaging
from django.conf import settings
from .models import FCMToken, Notification


class FirebaseNotificationService:
    """Service to send Firebase Cloud Messaging notifications using Firebase Admin SDK"""

    def __init__(self):
        # Initialize Firebase Admin SDK if not already initialized
        if not firebase_admin._apps:
            # Try to load from environment variable first (for Render/production)
            firebase_creds_json = os.environ.get('FIREBASE_CREDENTIALS_JSON')

            if firebase_creds_json:
                # Production: Load from environment variable
                try:
                    cred_dict = json.loads(firebase_creds_json)
                    cred = credentials.Certificate(cred_dict)
                    firebase_admin.initialize_app(cred)
                    print("✅ Firebase Admin SDK initialized from environment variable!")
                except Exception as e:
                    print(f"⚠️ Error loading Firebase credentials from environment: {e}")
            else:
                # Development: Load from file
                cred_path = os.path.join(settings.BASE_DIR, 'kamachat-7ce0d-firebase-adminsdk-fbsvc-ba59319f27.json')

                if os.path.exists(cred_path):
                    cred = credentials.Certificate(cred_path)
                    firebase_admin.initialize_app(cred)
                    print("✅ Firebase Admin SDK initialized from file!")
                else:
                    print("⚠️ Firebase service account file not found!")

        self.initialized = len(firebase_admin._apps) > 0

    def send_notification(self, user, title, body, notification_type, data=None, click_action=None):
        """
        Send notification to a specific user
        
        Args:
            user: User object
            title: Notification title
            body: Notification body
            notification_type: Type of notification (task_assigned, private_message, etc.)
            data: Additional data to send with notification
            click_action: URL to open when notification is clicked
        """
        if data is None:
            data = {}

        # Get user's FCM tokens
        tokens = FCMToken.objects.filter(user=user, is_active=True)

        if not tokens.exists():
            print(f"No FCM tokens found for user {user.username}")
            return False

        # Save notification to database
        notification = Notification.objects.create(
            user=user,
            notification_type=notification_type,
            title=title,
            body=body,
            data=data
        )

        # Send to all user's devices
        success_count = 0
        for fcm_token in tokens:
            if self._send_to_token(fcm_token.token, title, body, data, click_action):
                success_count += 1
            else:
                # Mark token as inactive if send fails
                fcm_token.is_active = False
                fcm_token.save()

        return success_count > 0

    def send_to_multiple_users(self, users, title, body, notification_type, data=None, click_action=None):
        """Send notification to multiple users"""
        if data is None:
            data = {}

        success_count = 0
        for user in users:
            if self.send_notification(user, title, body, notification_type, data, click_action):
                success_count += 1

        return success_count

    def _send_to_token(self, token, title, body, data, click_action):
        """Send notification to a specific FCM token using Firebase Admin SDK"""
        if not self.initialized:
            print("Firebase Admin SDK not initialized")
            return False

        try:
            # Create notification message
            message = messaging.Message(
                notification=messaging.Notification(
                    title=title,
                    body=body,
                ),
                data={
                    'click_action': click_action or '/',
                    **{k: str(v) for k, v in data.items()}  # Convert all data values to strings
                },
                token=token,
                android=messaging.AndroidConfig(
                    priority='high',
                    notification=messaging.AndroidNotification(
                        icon='/static/icons/icon-192x192.png',
                        color='#D62828',
                        sound='default',
                    ),
                ),
                webpush=messaging.WebpushConfig(
                    notification=messaging.WebpushNotification(
                        icon='/static/icons/icon-192x192.png',
                        badge='/static/icons/icon-96x96.png',
                    ),
                    fcm_options=messaging.WebpushFCMOptions(
                        link=click_action or '/',
                    ),
                ),
            )

            # Send message
            response = messaging.send(message)
            print(f"✅ Notification sent successfully! Message ID: {response}")
            return True

        except messaging.UnregisteredError:
            print(f"❌ Token is invalid or unregistered: {token[:20]}...")
            return False
        except Exception as e:
            print(f"❌ Error sending notification: {str(e)}")
            return False

    def send_task_assigned_notification(self, task, assigned_users):
        """Send notification when task is assigned"""
        title = "مهمة جديدة"
        body = f"تم تعيين مهمة جديدة لك: {task.title}"
        data = {
            'task_id': str(task.id),
            'group_id': str(task.group.id),
        }
        click_action = f"/groups/{task.group.id}/tasks/{task.id}"

        return self.send_to_multiple_users(
            assigned_users,
            title,
            body,
            'task_assigned',
            data,
            click_action
        )

    def send_private_message_notification(self, message, recipient):
        """Send notification for private message"""
        sender = message.sender
        title = f"رسالة جديدة من {sender.first_name or sender.username}"
        
        # Truncate message if too long
        body = message.content[:100] + '...' if len(message.content) > 100 else message.content
        
        data = {
            'message_id': str(message.id),
            'chat_id': str(message.chat.id),
            'sender_id': str(sender.id),
        }
        click_action = f"/chats/{message.chat.id}"

        return self.send_notification(
            recipient,
            title,
            body,
            'private_message',
            data,
            click_action
        )

    def send_group_message_notification(self, message, group_members):
        """Send notification for group message"""
        sender = message.sender
        group = message.chat.group
        
        title = f"{sender.first_name or sender.username} في {group.name}"
        
        # Truncate message if too long
        body = message.content[:100] + '...' if len(message.content) > 100 else message.content
        
        data = {
            'message_id': str(message.id),
            'chat_id': str(message.chat.id),
            'group_id': str(group.id),
            'sender_id': str(sender.id),
        }
        click_action = f"/groups/{group.id}/chat"

        # Don't send notification to the sender
        recipients = [member.user for member in group_members if member.user != sender]

        return self.send_to_multiple_users(
            recipients,
            title,
            body,
            'group_message',
            data,
            click_action
        )


# Create global instance
notification_service = FirebaseNotificationService()


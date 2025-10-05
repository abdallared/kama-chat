/**
 * Firebase Configuration and Messaging Setup
 */

// Firebase configuration
const firebaseConfig = {
    apiKey: "AIzaSyA-996VT3YNK9nJjssGOwN8GogMwE6XzJI",
    authDomain: "kamachat-7ce0d.firebaseapp.com",
    projectId: "kamachat-7ce0d",
    storageBucket: "kamachat-7ce0d.firebasestorage.app",
    messagingSenderId: "59533218947",
    appId: "1:59533218947:web:5a242b8d3dc86c14ab37b6",
    measurementId: "G-TZ6SF2CFE6"
};

// VAPID key for web push
const vapidKey = "BEqH-JEGwmgVqaK7agn8E-kgwAcdHGZr1j1gUhgNbdgvYMpQdr-nHaFxXa8-0z_lL4azL-GkARA";

class FirebaseNotificationService {
    constructor() {
        this.messaging = null;
        this.currentToken = null;
    }

    /**
     * Initialize Firebase
     */
    async init() {
        try {
            // Initialize Firebase app
            if (!firebase.apps.length) {
                firebase.initializeApp(firebaseConfig);
            }

            // Check if messaging is supported
            if (!firebase.messaging.isSupported()) {
                console.warn('Firebase Messaging is not supported in this browser');
                return false;
            }

            // Wait for service worker to be ready
            if ('serviceWorker' in navigator) {
                await navigator.serviceWorker.ready;
            }

            // Initialize messaging
            this.messaging = firebase.messaging();

            // Request permission and get token
            await this.requestPermission();

            // Handle foreground messages
            this.handleForegroundMessages();

            return true;
        } catch (error) {
            console.error('Failed to initialize Firebase:', error);
            console.error('Error details:', error.message);

            // If it's a service worker error, provide helpful message
            if (error.message && error.message.includes('ServiceWorker')) {
                console.error('Service Worker issue detected. Make sure you are using HTTPS or localhost.');
            }

            return false;
        }
    }

    /**
     * Request notification permission
     */
    async requestPermission() {
        try {
            const permission = await Notification.requestPermission();
            
            if (permission === 'granted') {
                console.log('Notification permission granted');
                await this.getToken();
            } else {
                console.log('Notification permission denied');
            }
        } catch (error) {
            console.error('Error requesting permission:', error);
        }
    }

    /**
     * Get FCM token
     */
    async getToken() {
        try {
            const token = await this.messaging.getToken({ vapidKey });
            
            if (token) {
                console.log('FCM Token:', token);
                this.currentToken = token;
                
                // Save token to backend
                await this.saveTokenToBackend(token);
            } else {
                console.log('No registration token available');
            }
        } catch (error) {
            console.error('Error getting token:', error);
        }
    }

    /**
     * Save FCM token to backend
     */
    async saveTokenToBackend(token) {
        try {
            const response = await fetch('/api/notifications/save-token/', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${localStorage.getItem('access_token')}`
                },
                body: JSON.stringify({ fcm_token: token })
            });

            if (response.ok) {
                console.log('Token saved to backend');
            } else {
                console.error('Failed to save token to backend');
            }
        } catch (error) {
            console.error('Error saving token:', error);
        }
    }

    /**
     * Handle foreground messages (when app is open)
     */
    handleForegroundMessages() {
        this.messaging.onMessage((payload) => {
            console.log('Foreground message received:', payload);

            const { title, body, icon, click_action } = payload.notification;

            // Show notification
            this.showNotification(title, body, icon, click_action);

            // Play notification sound
            this.playNotificationSound();
        });
    }

    /**
     * Show notification
     */
    showNotification(title, body, icon, clickAction) {
        // Create notification element
        const notification = document.createElement('div');
        notification.className = 'toast-notification';
        notification.innerHTML = `
            <div class="toast-icon">${icon || '🔔'}</div>
            <div class="toast-content">
                <div class="toast-title">${title}</div>
                <div class="toast-body">${body}</div>
            </div>
            <button class="toast-close" onclick="this.parentElement.remove()">×</button>
        `;

        // Add click handler
        if (clickAction) {
            notification.style.cursor = 'pointer';
            notification.onclick = () => {
                window.location.href = clickAction;
                notification.remove();
            };
        }

        // Add to page
        document.body.appendChild(notification);

        // Auto remove after 5 seconds
        setTimeout(() => {
            notification.remove();
        }, 5000);
    }

    /**
     * Play notification sound
     */
    playNotificationSound() {
        try {
            const audio = new Audio('/static/sounds/notification.mp3');
            audio.volume = 0.5;
            audio.play().catch(err => console.log('Could not play sound:', err));
        } catch (error) {
            console.log('Notification sound not available');
        }
    }
}

// Create global instance
const firebaseNotifications = new FirebaseNotificationService();


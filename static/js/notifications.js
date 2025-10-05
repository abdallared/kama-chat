/**
 * Push Notifications Handler for Kama Chat
 * Uses Firebase Cloud Messaging
 */

class NotificationManager {
    constructor() {
        this.messaging = null;
        this.init();
    }

    /**
     * Initialize Firebase and request notification permission
     */
    async init() {
        // Check if notifications are supported
        if (!('Notification' in window)) {
            console.log('This browser does not support notifications');
            return;
        }

        // Request permission
        const permission = await Notification.requestPermission();
        
        if (permission === 'granted') {
            console.log('Notification permission granted');
            // Initialize Firebase if config is available
            this.initFirebase();
        } else {
            console.log('Notification permission denied');
        }
    }

    /**
     * Initialize Firebase Cloud Messaging
     */
    initFirebase() {
        // Firebase configuration should be added here
        // This is a placeholder - actual config should come from backend
        
        try {
            // Check if Firebase is loaded
            if (typeof firebase === 'undefined') {
                console.log('Firebase not loaded');
                return;
            }

            // Initialize Firebase (config should be provided by backend)
            // firebase.initializeApp(firebaseConfig);
            // this.messaging = firebase.messaging();
            
            // Get FCM token
            // this.getFCMToken();
            
            console.log('Firebase initialized (placeholder)');
        } catch (error) {
            console.error('Firebase initialization error:', error);
        }
    }

    /**
     * Get FCM token and register with backend
     */
    async getFCMToken() {
        try {
            const token = await this.messaging.getToken({
                vapidKey: 'YOUR_VAPID_KEY' // Should come from backend
            });

            if (token) {
                console.log('FCM Token:', token);
                // Register token with backend
                await api.registerFCMToken(token);
            }
        } catch (error) {
            console.error('Error getting FCM token:', error);
        }
    }

    /**
     * Show local notification
     */
    showNotification(title, options = {}) {
        if (Notification.permission === 'granted') {
            const notification = new Notification(title, {
                icon: '/static/icons/icon-192x192.png',
                badge: '/static/icons/icon-192x192.png',
                dir: 'rtl',
                lang: 'ar',
                ...options
            });

            notification.onclick = () => {
                window.focus();
                notification.close();
            };

            return notification;
        }
    }

    /**
     * Handle incoming messages
     */
    onMessage(callback) {
        if (this.messaging) {
            this.messaging.onMessage((payload) => {
                console.log('Message received:', payload);
                
                // Show notification
                this.showNotification(
                    payload.notification.title,
                    {
                        body: payload.notification.body,
                        data: payload.data
                    }
                );

                // Call callback
                if (callback) callback(payload);
            });
        }
    }
}

// Initialize notification manager
window.notificationManager = new NotificationManager();


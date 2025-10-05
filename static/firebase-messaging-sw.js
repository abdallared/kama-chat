/**
 * Firebase Cloud Messaging Service Worker
 * Handles background notifications when app is closed
 */

// Import Firebase scripts
importScripts('https://www.gstatic.com/firebasejs/10.7.1/firebase-app-compat.js');
importScripts('https://www.gstatic.com/firebasejs/10.7.1/firebase-messaging-compat.js');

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

// Initialize Firebase
firebase.initializeApp(firebaseConfig);

// Initialize Firebase Messaging
const messaging = firebase.messaging();

// Handle background messages
messaging.onBackgroundMessage((payload) => {
    console.log('[firebase-messaging-sw.js] Received background message ', payload);

    const notificationTitle = payload.notification.title;
    const notificationOptions = {
        body: payload.notification.body,
        icon: payload.notification.icon || '/static/images/logo.png',
        badge: '/static/images/badge.png',
        data: {
            click_action: payload.notification.click_action || '/'
        },
        requireInteraction: false,
        vibrate: [200, 100, 200]
    };

    return self.registration.showNotification(notificationTitle, notificationOptions);
});

// Handle notification click
self.addEventListener('notificationclick', (event) => {
    console.log('[firebase-messaging-sw.js] Notification click received.');

    event.notification.close();

    // Get the click action URL
    const clickAction = event.notification.data.click_action || '/';

    // Open the URL
    event.waitUntil(
        clients.openWindow(clickAction)
    );
});


/**
 * Authentication utilities for Kama Chat
 */

class Auth {
    static isAuthenticated() {
        return !!localStorage.getItem('access_token');
    }

    static getToken() {
        return localStorage.getItem('access_token');
    }

    static getUser() {
        const userStr = localStorage.getItem('user');
        return userStr ? JSON.parse(userStr) : null;
    }

    static setTokens(accessToken, refreshToken) {
        localStorage.setItem('access_token', accessToken);
        localStorage.setItem('refresh_token', refreshToken);
    }

    static setUser(user) {
        localStorage.setItem('user', JSON.stringify(user));
    }

    static clearAuth() {
        localStorage.removeItem('access_token');
        localStorage.removeItem('refresh_token');
        localStorage.removeItem('user');
    }
}

window.Auth = Auth;


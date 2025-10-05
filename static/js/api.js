/**
 * API Handler for Kama Chat
 * Handles all API requests to the Django backend
 */

const API_BASE_URL = window.location.origin + '/api';

class API {
    constructor() {
        this.token = localStorage.getItem('access_token');
    }

    /**
     * Get authorization headers
     */
    getHeaders(includeAuth = true) {
        const headers = {
            'Content-Type': 'application/json',
        };

        if (includeAuth && this.token) {
            headers['Authorization'] = `Bearer ${this.token}`;
        }

        return headers;
    }

    /**
     * Make API request with retry logic
     */
    async request(endpoint, options = {}) {
        const maxRetries = options.retries || 0;
        const retryDelay = options.retryDelay || 1000;

        for (let attempt = 0; attempt <= maxRetries; attempt++) {
            try {
                return await this._makeRequest(endpoint, options);
            } catch (error) {
                // Only retry on network errors, not on validation errors
                if (error.isNetworkError && attempt < maxRetries) {
                    console.log(`Retry attempt ${attempt + 1}/${maxRetries} after ${retryDelay}ms...`);
                    await this.sleep(retryDelay);
                    continue;
                }
                throw error;
            }
        }
    }

    /**
     * Internal method to make the actual request
     */
    async _makeRequest(endpoint, options = {}) {
        const url = `${API_BASE_URL}${endpoint}`;
        const config = {
            ...options,
            headers: this.getHeaders(options.auth !== false),
        };

        try {
            const response = await fetch(url, config);

            if (response.status === 401) {
                // Token expired, try to refresh
                const refreshed = await this.refreshToken();
                if (refreshed) {
                    // Retry the request
                    config.headers['Authorization'] = `Bearer ${this.token}`;
                    const retryResponse = await fetch(url, config);
                    return await this.handleResponse(retryResponse);
                } else {
                    // Refresh failed, logout
                    this.logout();
                    throw new Error('انتهت الجلسة. يرجى تسجيل الدخول مرة أخرى');
                }
            }

            return await this.handleResponse(response);
        } catch (error) {
            // Check if it's a network error (fetch failed)
            if (error instanceof TypeError && (error.message.includes('fetch') || error.message.includes('Failed to fetch'))) {
                console.error('Network Error:', error);
                const networkError = new Error('فشل الاتصال بالخادم. يرجى التحقق من الاتصال بالإنترنت والمحاولة مرة أخرى');
                networkError.isNetworkError = true;
                throw networkError;
            }

            console.error('API Error:', error);
            throw error;
        }
    }

    /**
     * Sleep helper for retry logic
     */
    sleep(ms) {
        return new Promise(resolve => setTimeout(resolve, ms));
    }

    /**
     * Handle API response
     */
    async handleResponse(response) {
        // Try to parse JSON response
        let data = {};
        try {
            const text = await response.text();
            if (text) {
                data = JSON.parse(text);
            }
        } catch (e) {
            console.warn('Failed to parse response as JSON:', e);
        }

        if (!response.ok) {
            // Create detailed error based on status code
            let errorMessage = '';
            let errorDetails = {};

            // Extract error details from response
            if (data.detail) {
                errorDetails.detail = data.detail;
            }
            if (data.message) {
                errorDetails.message = data.message;
            }

            // Handle field-specific errors (validation errors)
            const fieldErrors = [];
            for (const [field, errors] of Object.entries(data)) {
                if (Array.isArray(errors)) {
                    fieldErrors.push({ field, errors });
                } else if (typeof errors === 'string' && field !== 'detail' && field !== 'message') {
                    fieldErrors.push({ field, errors: [errors] });
                }
            }

            // Determine error message based on status code
            if (response.status === 400) {
                // Bad Request - Validation Error
                if (fieldErrors.length > 0) {
                    const firstError = fieldErrors[0];
                    const fieldName = this.getArabicFieldName(firstError.field);
                    const errorText = Array.isArray(firstError.errors) ? firstError.errors[0] : firstError.errors;
                    errorMessage = `${fieldName}: ${this.translateError(errorText)}`;
                    errorDetails.fieldErrors = fieldErrors;
                } else {
                    errorMessage = data.detail || data.message || 'بيانات غير صحيحة. يرجى التحقق من المدخلات';
                }
            } else if (response.status === 401) {
                errorMessage = 'غير مصرح. يرجى تسجيل الدخول';
            } else if (response.status === 403) {
                errorMessage = 'ليس لديك صلاحية للقيام بهذا الإجراء';
            } else if (response.status === 404) {
                errorMessage = 'المورد المطلوب غير موجود';
            } else if (response.status === 409) {
                errorMessage = data.detail || data.message || 'تعارض في البيانات';
            } else if (response.status >= 500) {
                errorMessage = 'خطأ في الخادم. يرجى المحاولة لاحقاً';
            } else {
                errorMessage = data.detail || data.message || 'حدث خطأ غير متوقع';
            }

            const error = new Error(errorMessage);
            error.status = response.status;
            error.details = errorDetails;
            error.fieldErrors = fieldErrors;
            throw error;
        }

        return data;
    }

    /**
     * Get Arabic field name
     */
    getArabicFieldName(field) {
        const fieldNames = {
            'username': 'اسم المستخدم',
            'email': 'البريد الإلكتروني',
            'password': 'كلمة المرور',
            'first_name': 'الاسم الأول',
            'last_name': 'الاسم الأخير',
            'role': 'الدور',
            'name': 'الاسم',
            'description': 'الوصف',
            'title': 'العنوان',
        };
        return fieldNames[field] || field;
    }

    /**
     * Translate common error messages to Arabic
     */
    translateError(error) {
        const translations = {
            'This field is required.': 'هذا الحقل مطلوب',
            'This field may not be blank.': 'هذا الحقل لا يمكن أن يكون فارغاً',
            'Enter a valid email address.': 'أدخل عنوان بريد إلكتروني صحيح',
            'A user with that username already exists.': 'اسم المستخدم موجود بالفعل',
            'user with this email already exists.': 'البريد الإلكتروني موجود بالفعل',
            'This password is too short.': 'كلمة المرور قصيرة جداً',
            'This password is too common.': 'كلمة المرور شائعة جداً',
            'Ensure this field has at least': 'تأكد من أن هذا الحقل يحتوي على الأقل',
        };

        // Check for exact match
        if (translations[error]) {
            return translations[error];
        }

        // Check for partial match
        for (const [eng, ar] of Object.entries(translations)) {
            if (error.includes(eng)) {
                return error.replace(eng, ar);
            }
        }

        return error;
    }

    /**
     * Refresh access token
     */
    async refreshToken() {
        const refreshToken = localStorage.getItem('refresh_token');
        if (!refreshToken) return false;

        try {
            const response = await fetch(`${API_BASE_URL}/auth/refresh/`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ refresh: refreshToken }),
            });

            if (response.ok) {
                const data = await response.json();
                this.token = data.access;
                localStorage.setItem('access_token', data.access);
                return true;
            }
        } catch (error) {
            console.error('Token refresh failed:', error);
        }

        return false;
    }

    /**
     * Logout user
     */
    logout() {
        localStorage.removeItem('access_token');
        localStorage.removeItem('refresh_token');
        localStorage.removeItem('user');
        window.location.reload();
    }

    // ========== Auth Endpoints ==========
    
    async login(username, password) {
        const data = await this.request('/auth/login/', {
            method: 'POST',
            auth: false,
            body: JSON.stringify({ username, password }),
        });

        this.token = data.access;
        localStorage.setItem('access_token', data.access);
        localStorage.setItem('refresh_token', data.refresh);

        return data;
    }

    async getCurrentUser() {
        return await this.request('/auth/users/me/');
    }

    async updateProfile(data) {
        return await this.request('/auth/users/update_profile/', {
            method: 'PATCH',
            body: JSON.stringify(data),
        });
    }

    async registerFCMToken(token) {
        return await this.request('/auth/users/register_fcm_token/', {
            method: 'POST',
            body: JSON.stringify({ fcm_token: token }),
        });
    }

    async getUsers() {
        return await this.request('/auth/users/');
    }

    async createUser(data) {
        return await this.request('/auth/users/', {
            method: 'POST',
            body: JSON.stringify(data),
        });
    }

    async updateUser(id, data) {
        return await this.request(`/auth/users/${id}/`, {
            method: 'PATCH',
            body: JSON.stringify(data),
        });
    }

    async deleteUser(id) {
        return await this.request(`/auth/users/${id}/`, {
            method: 'DELETE',
        });
    }

    // ========== Communities Endpoints ==========

    async getCommunities() {
        return await this.request('/communities/');
    }

    async getCommunity(id) {
        return await this.request(`/communities/${id}/`);
    }

    async createCommunity(data) {
        return await this.request('/communities/', {
            method: 'POST',
            body: JSON.stringify(data),
        });
    }

    async joinCommunity(id) {
        return await this.request(`/communities/${id}/join/`, {
            method: 'POST',
        });
    }

    async leaveCommunity(id) {
        return await this.request(`/communities/${id}/leave/`, {
            method: 'POST',
        });
    }

    async updateCommunity(id, data) {
        return await this.request(`/communities/${id}/`, {
            method: 'PATCH',
            body: JSON.stringify(data),
        });
    }

    async deleteCommunity(id) {
        return await this.request(`/communities/${id}/`, {
            method: 'DELETE',
        });
    }

    async getCommunityMembers(id) {
        return await this.request(`/communities/${id}/members/`);
    }

    async addCommunityMember(communityId, userId) {
        return await this.request(`/communities/${communityId}/add_member/`, {
            method: 'POST',
            body: JSON.stringify({ user_id: userId }),
        });
    }

    async kickCommunityMember(communityId, userId) {
        return await this.request(`/communities/${communityId}/kick/${userId}/`, {
            method: 'POST',
        });
    }

    // ========== Groups Endpoints ==========

    async getGroups(communityId = null) {
        const params = communityId ? `?community=${communityId}` : '';
        return await this.request(`/groups/${params}`);
    }

    async getGroup(id) {
        return await this.request(`/groups/${id}/`);
    }

    async createGroup(data) {
        return await this.request('/groups/', {
            method: 'POST',
            body: JSON.stringify(data),
        });
    }

    async joinGroup(id) {
        return await this.request(`/groups/${id}/join/`, {
            method: 'POST',
        });
    }

    async leaveGroup(id) {
        return await this.request(`/groups/${id}/leave/`, {
            method: 'POST',
        });
    }

    async updateGroup(id, data) {
        return await this.request(`/groups/${id}/`, {
            method: 'PATCH',
            body: JSON.stringify(data),
        });
    }

    async deleteGroup(id) {
        return await this.request(`/groups/${id}/`, {
            method: 'DELETE',
        });
    }

    async getGroupMembers(id) {
        return await this.request(`/groups/${id}/members/`);
    }

    async addGroupMember(groupId, userId) {
        return await this.request(`/groups/${groupId}/add_member/`, {
            method: 'POST',
            body: JSON.stringify({ user_id: userId }),
        });
    }

    async kickGroupMember(groupId, userId) {
        return await this.request(`/groups/${groupId}/kick/${userId}/`, {
            method: 'POST',
        });
    }

    async getOrCreateGroupChat(groupId) {
        return await this.request(`/groups/${groupId}/get_or_create_chat/`, {
            method: 'POST',
        });
    }

    // ========== Chats Endpoints ==========
    
    async getChats() {
        return await this.request('/chats/chats/');
    }

    async getChat(id) {
        return await this.request(`/chats/chats/${id}/`);
    }

    async getChatMessages(chatId) {
        return await this.request(`/chats/chats/${chatId}/messages/`);
    }

    async sendMessage(chatId, data) {
        return await this.request(`/chats/chats/${chatId}/send_message/`, {
            method: 'POST',
            body: JSON.stringify(data),
        });
    }

    async markChatAsRead(chatId) {
        return await this.request(`/chats/chats/${chatId}/mark_as_read/`, {
            method: 'POST',
        });
    }

    async createPrivateChat(userId) {
        return await this.request('/chats/chats/create_private_chat/', {
            method: 'POST',
            body: JSON.stringify({ user_id: userId }),
        });
    }

    async createPrivateChat(userId) {
        return await this.request('/chats/chats/create_private_chat/', {
            method: 'POST',
            body: JSON.stringify({ user_id: userId }),
        });
    }

    // ========== Tasks Endpoints ==========
    
    async getTasks(status = null) {
        if (status && status !== 'all') {
            return await this.request(`/tasks/${status}/`);
        }
        return await this.request('/tasks/');
    }

    async getTask(id) {
        return await this.request(`/tasks/${id}/`);
    }

    async createTask(data) {
        return await this.request('/tasks/', {
            method: 'POST',
            body: JSON.stringify(data),
        });
    }

    async updateTask(id, data) {
        return await this.request(`/tasks/${id}/`, {
            method: 'PATCH',
            body: JSON.stringify(data),
        });
    }

    async markTaskCompleted(id) {
        return await this.request(`/tasks/${id}/mark_completed/`, {
            method: 'POST',
        });
    }

    async addTaskComment(taskId, comment) {
        return await this.request(`/tasks/${taskId}/add_comment/`, {
            method: 'POST',
            body: JSON.stringify({ comment }),
        });
    }

    // ========== Group Tasks API ==========

    /**
     * Get group tasks for a specific group
     */
    async getGroupTasks(groupId) {
        return await this.request(`/chats/group-tasks/?group=${groupId}`);
    }

    /**
     * Get tasks assigned to current user
     */
    async getMyGroupTasks() {
        return await this.request('/chats/group-tasks/my_tasks/');
    }

    /**
     * Create a new group task
     */
    async createGroupTask(taskData) {
        return await this.request('/chats/group-tasks/', {
            method: 'POST',
            body: JSON.stringify(taskData),
        });
    }

    /**
     * Update group task
     */
    async updateGroupTask(taskId, data) {
        return await this.request(`/chats/group-tasks/${taskId}/`, {
            method: 'PATCH',
            body: JSON.stringify(data),
        });
    }

    /**
     * Start a group task
     */
    async startGroupTask(taskId) {
        return await this.request(`/chats/group-tasks/${taskId}/start_task/`, {
            method: 'POST',
        });
    }

    /**
     * Complete a group task
     */
    async completeGroupTask(taskId) {
        return await this.request(`/chats/group-tasks/${taskId}/complete_task/`, {
            method: 'POST',
        });
    }

    /**
     * Get group members
     */
    async getGroupMembers(groupId) {
        return await this.request(`/groups/${groupId}/members/`);
    }
}

// Create global API instance
window.api = new API();


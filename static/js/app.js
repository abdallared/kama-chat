/**
 * Main App Controller for Kama Chat
 * القماش شات - Version 1.0.0+1
 */

class KamaChat {
    constructor() {
        this.currentUser = null;
        this.currentPage = 'communities';
        this.currentCommunity = null;
        this.currentChat = null;
        this.mediaRecorder = null;
        this.audioChunks = [];
        this.recordingInterval = null;
        this.recordingStartTime = null;
        this.selectedFiles = [];
        this.chatSocket = null;
        this.deferredPrompt = null; // For PWA install prompt
        this.init();
    }

    /**
     * Initialize the app
     */
    async init() {
        // Check if user is logged in
        const token = localStorage.getItem('access_token');

        if (token) {
            try {
                await this.loadUser();
                this.showMainScreen();
                this.initDesktopMode();
            } catch (error) {
                console.error('Failed to load user:', error);
                this.showLoginScreen();
            }
        } else {
            this.showLoginScreen();
        }

        this.setupEventListeners();
        this.setupDropdownCloseOnClickOutside();
        this.setupPWAInstall();
    }

    /**
     * Setup dropdown close on click outside
     */
    setupDropdownCloseOnClickOutside() {
        document.addEventListener('click', (e) => {
            // Close all dropdowns if click is outside
            if (!e.target.closest('.dropdown-menu-container')) {
                this.closeAllDropdowns();
            }
        });
    }

    /**
     * Toggle dropdown menu
     */
    toggleDropdown(id) {
        const dropdown = document.getElementById(`dropdown-${id}`);
        if (!dropdown) return;

        // Close all other dropdowns
        this.closeAllDropdowns(id);

        // Toggle current dropdown
        dropdown.classList.toggle('show');
    }

    /**
     * Close all dropdowns
     */
    closeAllDropdowns(exceptId = null) {
        const dropdowns = document.querySelectorAll('.dropdown-menu');
        dropdowns.forEach(dropdown => {
            if (!exceptId || dropdown.id !== `dropdown-${exceptId}`) {
                dropdown.classList.remove('show');
            }
        });
    }

    /**
     * Setup PWA install prompt
     */
    setupPWAInstall() {
        // Listen for beforeinstallprompt event
        window.addEventListener('beforeinstallprompt', (e) => {
            // Prevent the mini-infobar from appearing on mobile
            e.preventDefault();
            // Stash the event so it can be triggered later
            this.deferredPrompt = e;
            // Show install button
            this.showInstallButton();
            console.log('PWA install prompt available');
        });

        // Listen for app installed event
        window.addEventListener('appinstalled', () => {
            console.log('PWA installed successfully!');
            this.deferredPrompt = null;
            this.hideInstallButton();
            this.showToast('تم تثبيت التطبيق بنجاح! ✨', 'success');
        });

        // Check if already installed
        if (window.matchMedia('(display-mode: standalone)').matches) {
            console.log('App is running in standalone mode (installed)');
        }
    }

    /**
     * Show install button
     */
    showInstallButton() {
        // Create install button if it doesn't exist
        let installBtn = document.getElementById('pwa-install-btn');
        if (!installBtn) {
            installBtn = document.createElement('button');
            installBtn.id = 'pwa-install-btn';
            installBtn.className = 'pwa-install-btn';
            installBtn.innerHTML = `
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                    <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path>
                    <polyline points="7 10 12 15 17 10"></polyline>
                    <line x1="12" y1="15" x2="12" y2="3"></line>
                </svg>
                <span>تثبيت التطبيق</span>
            `;
            installBtn.onclick = () => this.installPWA();
            document.body.appendChild(installBtn);
        }
        installBtn.style.display = 'flex';
    }

    /**
     * Hide install button
     */
    hideInstallButton() {
        const installBtn = document.getElementById('pwa-install-btn');
        if (installBtn) {
            installBtn.style.display = 'none';
        }
    }

    /**
     * Install PWA
     */
    async installPWA() {
        if (!this.deferredPrompt) {
            console.log('No install prompt available');
            return;
        }

        // Show the install prompt
        this.deferredPrompt.prompt();

        // Wait for the user to respond to the prompt
        const { outcome } = await this.deferredPrompt.userChoice;

        if (outcome === 'accepted') {
            console.log('User accepted the install prompt');
        } else {
            console.log('User dismissed the install prompt');
        }

        // Clear the deferredPrompt
        this.deferredPrompt = null;
        this.hideInstallButton();
    }

    /**
     * Initialize desktop mode
     */
    initDesktopMode() {
        if (window.innerWidth >= 1024) {
            // Move pages to sidebar on desktop
            const sidebarContent = document.getElementById('desktop-sidebar-content');
            const mainContent = document.getElementById('desktop-main-content');

            if (sidebarContent && mainContent) {
                // Move list pages to sidebar
                const listPages = ['communities-page', 'chats-page', 'tasks-page', 'users-page'];
                listPages.forEach(pageId => {
                    const page = document.getElementById(pageId);
                    if (page && page.parentElement !== sidebarContent) {
                        sidebarContent.appendChild(page);
                    }
                });

                // Move detail pages to main area
                const detailPages = ['community-detail-page', 'chat-interface-page'];
                detailPages.forEach(pageId => {
                    const page = document.getElementById(pageId);
                    if (page && page.parentElement !== mainContent) {
                        mainContent.appendChild(page);
                    }
                });

                // Show welcome screen initially
                const welcome = document.getElementById('desktop-welcome');
                if (welcome) welcome.style.display = 'flex';
            }

            // Update desktop tabs
            this.updateDesktopTabs();
        }
    }

    /**
     * Update desktop tabs active state
     */
    updateDesktopTabs() {
        const tabs = document.querySelectorAll('.desktop-tab');
        tabs.forEach(tab => {
            if (tab.dataset.page === this.currentPage) {
                tab.classList.add('active');
            } else {
                tab.classList.remove('active');
            }
        });
    }

    /**
     * Switch tab (for desktop mode)
     */
    switchTab(page) {
        this.currentPage = page;

        // Update mobile navigation
        document.querySelectorAll('.nav-item').forEach(item => {
            if (item.dataset.page === page) {
                item.classList.add('active');
            } else {
                item.classList.remove('active');
            }
        });

        // Update desktop tabs
        this.updateDesktopTabs();

        // Show the correct page
        document.querySelectorAll('.page').forEach(p => {
            if (p.id === `${page}-page`) {
                p.classList.add('active');
            } else {
                p.classList.remove('active');
            }
        });

        // Load data for the page
        if (page === 'main') {
            this.loadMainDashboard();
        } else if (page === 'communities') {
            this.loadCommunities();
        } else if (page === 'chats') {
            this.loadChats();
        } else if (page === 'tasks') {
            this.loadTasks();
        } else if (page === 'users') {
            this.loadUsers();
        }

        // Hide detail pages on desktop when switching tabs
        if (window.innerWidth >= 1024) {
            document.getElementById('community-detail-page')?.classList.remove('active');
            document.getElementById('chat-interface-page')?.classList.remove('active');
            const welcome = document.getElementById('desktop-welcome');
            if (welcome) welcome.style.display = 'flex';
        }
    }

    /**
     * Load current user data
     */
    async loadUser() {
        this.currentUser = await api.getCurrentUser();
        localStorage.setItem('user', JSON.stringify(this.currentUser));
        
        // Show/hide admin buttons based on role
        this.updateUIForRole();
    }

    /**
     * Update UI based on user role
     */
    updateUIForRole() {
        if (!this.currentUser) {
            console.warn('No current user, skipping role UI update');
            return;
        }

        const role = (this.currentUser.role || '').toUpperCase();
        const isAdminOrManager = role === 'ADMIN' || role === 'MANAGER';
        const isAdmin = role === 'ADMIN';

        console.log(`🔐 Updating UI for role: ${role} (Admin: ${isAdmin}, Manager: ${isAdminOrManager})`);

        // Show/hide add buttons
        const addCommunityBtn = document.getElementById('add-community-btn');
        const addTaskBtn = document.getElementById('add-task-btn');
        const addUserBtn = document.getElementById('add-user-btn');
        const usersNavBtn = document.getElementById('users-nav-btn');

        // Only admins can add/remove communities and groups
        if (addCommunityBtn) addCommunityBtn.style.display = isAdmin ? 'block' : 'none';
        if (addTaskBtn) addTaskBtn.style.display = isAdminOrManager ? 'block' : 'none';
        if (addUserBtn) addUserBtn.style.display = isAdmin ? 'block' : 'none';
        if (usersNavBtn) usersNavBtn.style.display = isAdmin ? 'flex' : 'none';

        // Hide/show admin-only features in community/group cards
        this.updateAdminButtonsInCards(isAdmin);
    }

    /**
     * Update admin-only buttons in community and group cards
     */
    updateAdminButtonsInCards(isAdmin) {
        // Hide edit/delete buttons for non-admins
        const editButtons = document.querySelectorAll('[data-admin-only="true"]');
        editButtons.forEach(btn => {
            btn.style.display = isAdmin ? 'block' : 'none';
        });

        // Hide three-dot menus for non-admins
        const dropdownToggles = document.querySelectorAll('.dropdown-toggle');
        dropdownToggles.forEach(toggle => {
            // Check if this is a community or group dropdown
            if (toggle.closest('.community-card') || toggle.closest('.group-card')) {
                toggle.style.display = isAdmin ? 'block' : 'none';
            }
        });

        // Hide kick/add member buttons for non-admins
        const kickButtons = document.querySelectorAll('button[onclick*="kick"]');
        kickButtons.forEach(btn => {
            if (!isAdmin && !btn.closest('.chat-container')) {
                btn.style.display = 'none';
            }
        });
    }

    /**
     * Setup event listeners
     */
    setupEventListeners() {
        // Login form
        const loginForm = document.getElementById('login-form');
        if (loginForm) {
            loginForm.addEventListener('submit', (e) => this.handleLogin(e));
        }

        // Bottom navigation
        document.querySelectorAll('.nav-item').forEach(item => {
            item.addEventListener('click', () => {
                const page = item.dataset.page;
                this.navigateTo(page);
            });
        });

        // Task tabs
        document.querySelectorAll('.tab').forEach(tab => {
            tab.addEventListener('click', () => {
                const status = tab.dataset.status;
                this.loadTasks(status);

                // Update active tab
                document.querySelectorAll('.tab').forEach(t => t.classList.remove('active'));
                tab.classList.add('active');
            });
        });

        // Add community button
        const addCommunityBtn = document.getElementById('add-community-btn');
        if (addCommunityBtn) {
            addCommunityBtn.addEventListener('click', () => this.showAddCommunityModal());
        }

        // Add task button
        const addTaskBtn = document.getElementById('add-task-btn');
        if (addTaskBtn) {
            addTaskBtn.addEventListener('click', () => this.showAddTaskModal());
        }

        // Add user button
        const addUserBtn = document.getElementById('add-user-btn');
        if (addUserBtn) {
            addUserBtn.addEventListener('click', () => this.showAddUserModal());
        }

        // Add group button
        const addGroupBtn = document.getElementById('add-group-btn');
        if (addGroupBtn) {
            addGroupBtn.addEventListener('click', () => this.showAddGroupModal());
        }

        // Chat input and send
        const messageInput = document.getElementById('message-input');
        const sendBtn = document.getElementById('send-message-btn');
        if (messageInput && sendBtn) {
            messageInput.addEventListener('keypress', (e) => {
                if (e.key === 'Enter') {
                    this.sendMessage();
                }
            });
            sendBtn.addEventListener('click', () => this.sendMessage());
        }

        // Attach file button
        const attachBtn = document.getElementById('attach-file-btn');
        const fileInput = document.getElementById('file-input');
        if (attachBtn && fileInput) {
            attachBtn.addEventListener('click', () => fileInput.click());
            fileInput.addEventListener('change', (e) => this.handleFileAttach(e));
        }

        // Voice record button
        const voiceBtn = document.getElementById('voice-record-btn');
        if (voiceBtn) {
            voiceBtn.addEventListener('click', () => this.handleVoiceRecord());
        }

        // Users search
        const usersSearch = document.getElementById('users-search');
        if (usersSearch) {
            usersSearch.addEventListener('input', (e) => this.searchUsers(e.target.value));
        }

        // Close modals when clicking outside
        document.querySelectorAll('.modal-overlay').forEach(overlay => {
            overlay.addEventListener('click', (e) => {
                if (e.target === overlay) {
                    overlay.classList.remove('active');
                }
            });
        });
    }

    /**
     * Handle login form submission
     */
    async handleLogin(e) {
        e.preventDefault();
        
        const username = document.getElementById('username').value;
        const password = document.getElementById('password').value;
        const errorDiv = document.getElementById('login-error');

        try {
            await api.login(username, password);
            await this.loadUser();
            this.showMainScreen();
        } catch (error) {
            errorDiv.textContent = 'اسم المستخدم أو كلمة المرور غير صحيحة';
            errorDiv.style.display = 'block';
        }
    }

    /**
     * Show login screen
     */
    showLoginScreen() {
        document.getElementById('loading-screen').style.display = 'none';
        document.getElementById('login-screen').style.display = 'block';
        document.getElementById('main-screen').style.display = 'none';
    }

    /**
     * Show main screen
     */
    showMainScreen() {
        document.getElementById('loading-screen').style.display = 'none';
        document.getElementById('login-screen').style.display = 'none';
        document.getElementById('main-screen').style.display = 'flex';

        // Load main dashboard first
        this.loadMainDashboard();

        // Load initial data for other pages
        this.loadCommunities();
        this.loadChats();
        this.loadTasks('all');
        this.loadProfile();
    }

    /**
     * Navigate to a page
     */
    navigateTo(page) {
        // Update navigation
        document.querySelectorAll('.nav-item').forEach(item => {
            item.classList.remove('active');
        });
        document.querySelector(`[data-page="${page}"]`).classList.add('active');

        // Update pages
        document.querySelectorAll('.page').forEach(p => {
            p.classList.remove('active');
        });
        document.getElementById(`${page}-page`).classList.add('active');

        this.currentPage = page;

        // Load page data
        if (page === 'users') {
            this.loadUsers();
        }
    }

    /**
     * Load communities
     */
    async loadCommunities() {
        try {
            const response = await api.getCommunities();
            // Handle both array and paginated response
            const communities = Array.isArray(response) ? response : (response.results || []);
            this.allCommunities = communities; // Store for search
            this.renderCommunities(communities);
            this.setupCommunitiesSearch();
        } catch (error) {
            console.error('Failed to load communities:', error);
        }
    }

    /**
     * Setup communities search functionality
     */
    setupCommunitiesSearch() {
        const searchInput = document.getElementById('communities-search');
        const clearBtn = document.getElementById('communities-search-clear');

        if (!searchInput) return;

        // Search input handler
        searchInput.addEventListener('input', (e) => {
            const query = e.target.value.trim().toLowerCase();

            // Show/hide clear button
            if (query) {
                clearBtn.style.display = 'flex';
            } else {
                clearBtn.style.display = 'none';
            }

            // Filter communities
            this.filterCommunities(query);
        });

        // Clear button handler
        clearBtn.addEventListener('click', () => {
            searchInput.value = '';
            clearBtn.style.display = 'none';
            this.filterCommunities('');
            searchInput.focus();
        });
    }

    /**
     * Filter communities based on search query
     */
    filterCommunities(query) {
        if (!this.allCommunities) return;

        if (!query) {
            // Show all communities
            this.renderCommunities(this.allCommunities);
            return;
        }

        // Filter communities by name or description
        const filtered = this.allCommunities.filter(community => {
            const nameMatch = community.name.toLowerCase().includes(query);
            const descMatch = community.description?.toLowerCase().includes(query);
            return nameMatch || descMatch;
        });

        this.renderCommunities(filtered);
    }

    /**
     * Render communities list
     */
    renderCommunities(communities) {
        const container = document.getElementById('communities-list');
        const searchInput = document.getElementById('communities-search');
        const isSearching = searchInput && searchInput.value.trim() !== '';
        const isAdmin = (this.currentUser.role || '').toUpperCase() === 'ADMIN';

        if (communities.length === 0) {
            const message = isSearching ? 'لا توجد نتائج للبحث' : 'لا توجد مجتمعات';
            container.innerHTML = this.renderEmptyState(message, 'communities');
            return;
        }

        container.innerHTML = communities.map(community => `
            <div class="card" style="position: relative;">
                <div style="display: flex; align-items: center; gap: 12px;" onclick="app.viewCommunity(${community.id})">
                    <div style="width: 50px; height: 50px; border-radius: 50%; background: var(--primary-red-light); display: flex; align-items: center; justify-content: center; font-size: 1.5rem; font-weight: 700; color: var(--primary-red);">
                        ${community.name.charAt(0)}
                    </div>
                    <div style="flex: 1;">
                        <h3 style="font-size: 1.1rem; font-weight: 700; margin-bottom: 4px;">${community.name}</h3>
                        <p style="font-size: 0.9rem; color: var(--text-secondary);">
                            ${community.member_count} عضو
                        </p>
                    </div>
                    <div style="text-align: left;">
                        <span style="font-size: 0.8rem; color: var(--text-helper);">
                            ${this.formatDate(community.last_activity)}
                        </span>
                    </div>
                </div>
                ${isAdmin ? `
                    <div class="dropdown-menu-container" style="position: absolute; top: 12px; left: 12px;">
                        <button class="dropdown-menu-btn" onclick="event.stopPropagation(); app.toggleDropdown('community-${community.id}')">
                            <svg viewBox="0 0 24 24" fill="currentColor">
                                <circle cx="12" cy="5" r="2"></circle>
                                <circle cx="12" cy="12" r="2"></circle>
                                <circle cx="12" cy="19" r="2"></circle>
                            </svg>
                        </button>
                        <div class="dropdown-menu" id="dropdown-community-${community.id}">
                            <button class="dropdown-menu-item edit" onclick="event.stopPropagation(); app.closeAllDropdowns(); app.showEditCommunityModal(${community.id}, '${community.name.replace(/'/g, "\\'")}', '${(community.description || '').replace(/'/g, "\\'")}');">
                                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                                    <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"></path>
                                    <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"></path>
                                </svg>
                                <span>تعديل</span>
                            </button>
                            <button class="dropdown-menu-item manage" onclick="event.stopPropagation(); app.closeAllDropdowns(); app.showManageCommunityMembersModal(${community.id}, '${community.name.replace(/'/g, "\\'")}')" >
                                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                                    <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"></path>
                                    <circle cx="9" cy="7" r="4"></circle>
                                    <path d="M23 21v-2a4 4 0 0 0-3-3.87"></path>
                                    <path d="M16 3.13a4 4 0 0 1 0 7.75"></path>
                                </svg>
                                <span>إدارة الأعضاء</span>
                            </button>
                            <div class="dropdown-menu-divider"></div>
                            <button class="dropdown-menu-item delete" onclick="event.stopPropagation(); app.closeAllDropdowns(); app.showDeleteCommunityConfirm(${community.id}, '${community.name.replace(/'/g, "\\'")}');">
                                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                                    <polyline points="3 6 5 6 21 6"></polyline>
                                    <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path>
                                </svg>
                                <span>حذف</span>
                            </button>
                        </div>
                    </div>
                ` : ''}
            </div>
        `).join('');
    }

    /**
     * Load chats
     */
    async loadChats() {
        try {
            const [chatsResponse, usersResponse] = await Promise.all([
                api.getChats(),
                api.getUsers()
            ]);

            // Handle both array and paginated response
            const chats = Array.isArray(chatsResponse) ? chatsResponse : (chatsResponse.results || []);
            const users = Array.isArray(usersResponse) ? usersResponse : (usersResponse.results || []);

            console.log('Loaded chats:', chats);
            console.log('Loaded users:', users);

            this.allChats = chats; // Store for search
            this.allUsers = users; // Store for search
            this.renderChats(chats, users);
            this.setupChatsSearch();
        } catch (error) {
            console.error('Failed to load chats:', error);
        }
    }

    /**
     * Setup chats search functionality
     */
    setupChatsSearch() {
        const searchInput = document.getElementById('chats-search');
        const clearBtn = document.getElementById('chats-search-clear');

        if (!searchInput) return;

        // Remove old listeners by cloning
        const newSearchInput = searchInput.cloneNode(true);
        searchInput.parentNode.replaceChild(newSearchInput, searchInput);
        const newClearBtn = clearBtn.cloneNode(true);
        clearBtn.parentNode.replaceChild(newClearBtn, clearBtn);

        // Search input handler
        newSearchInput.addEventListener('input', (e) => {
            const query = e.target.value.trim().toLowerCase();

            // Show/hide clear button
            if (query) {
                newClearBtn.style.display = 'flex';
            } else {
                newClearBtn.style.display = 'none';
            }

            // Filter chats
            this.filterChats(query);
        });

        // Clear button handler
        newClearBtn.addEventListener('click', () => {
            newSearchInput.value = '';
            newClearBtn.style.display = 'none';
            this.filterChats('');
            newSearchInput.focus();
        });
    }

    /**
     * Filter chats based on search query
     */
    filterChats(query) {
        if (!this.allChats) return;

        if (!query) {
            // Show all chats
            this.renderChats(this.allChats, this.allUsers);
            return;
        }

        // Filter chats by participant name or group name
        const filtered = this.allChats.filter(chat => {
            const isGroupChat = chat.chat_type && chat.chat_type.toLowerCase() === 'group';

            if (isGroupChat) {
                // Search in group name
                const groupName = chat.group?.name || '';
                return groupName.toLowerCase().includes(query);
            } else {
                // Search in participant username
                const otherUser = chat.participants_list?.find(p => p.id !== this.currentUser.id);
                const username = otherUser?.username || '';
                const firstName = otherUser?.first_name || '';
                const lastName = otherUser?.last_name || '';
                return username.toLowerCase().includes(query) ||
                       firstName.toLowerCase().includes(query) ||
                       lastName.toLowerCase().includes(query);
            }
        });

        this.renderChats(filtered, this.allUsers);
    }

    /**
     * Render chats list
     */
    renderChats(chats, users = []) {
        const container = document.getElementById('chats-list');
        const searchInput = document.getElementById('chats-search');
        const isSearching = searchInput && searchInput.value.trim() !== '';

        let html = '';

        // Add search section for new chats (only when not searching)
        if (!isSearching) {
            html += `
                <div style="margin-bottom: 20px;">
                    <h3 style="font-size: 1rem; font-weight: 600; margin-bottom: 12px; color: var(--text-secondary);">بدء محادثة جديدة</h3>
                    <div class="search-bar">
                        <svg class="search-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                            <circle cx="11" cy="11" r="8"></circle>
                            <path d="m21 21-4.35-4.35"></path>
                        </svg>
                        <input type="text" id="chats-user-search" class="search-input" placeholder="ابحث عن مستخدم للمحادثة..." oninput="app.searchUsersInChats(this.value)">
                    </div>
                    <div id="chats-users-list" style="margin-top: 12px;"></div>
                </div>
            `;
        }

        // Add existing chats section
        if (chats.length > 0) {
            html += `<h3 style="font-size: 1rem; font-weight: 600; margin-bottom: 12px; color: var(--text-secondary);">${isSearching ? 'نتائج البحث' : 'المحادثات الحالية'}</h3>`;

            html += chats.map(chat => {
                const otherUser = chat.participants_list?.find(p => p.id !== this.currentUser.id);
                const isGroupChat = chat.chat_type && chat.chat_type.toLowerCase() === 'group';
                const displayName = isGroupChat ? (chat.group?.name || 'مجموعة') : (otherUser?.username || 'محادثة');
                const lastMessage = chat.last_message?.content || 'لا توجد رسائل';

                return `
                    <div class="card" onclick="app.openChat(${chat.id}, '${chat.chat_type}', '${displayName}')">
                        <div style="display: flex; align-items: center; gap: 12px;">
                            <div style="width: 50px; height: 50px; border-radius: 50%; background: var(--primary-gold-light); display: flex; align-items: center; justify-content: center; font-size: 1.5rem; font-weight: 700; color: var(--primary-gold-dark);">
                                ${displayName.charAt(0)}
                            </div>
                            <div style="flex: 1;">
                                <h3 style="font-size: 1.1rem; font-weight: 700; margin-bottom: 4px;">${displayName}</h3>
                                <p style="font-size: 0.9rem; color: var(--text-secondary); overflow: hidden; text-overflow: ellipsis; white-space: nowrap;">
                                    ${lastMessage}
                                </p>
                            </div>
                            ${chat.unread_count > 0 ? `
                                <div style="background: var(--primary-red); color: white; border-radius: 50%; width: 24px; height: 24px; display: flex; align-items: center; justify-content: center; font-size: 0.8rem; font-weight: 700;">
                                    ${chat.unread_count}
                                </div>
                            ` : ''}
                        </div>
                    </div>
                `;
            }).join('');
        } else {
            const message = isSearching ? 'لا توجد نتائج للبحث' : 'لا توجد محادثات حالية';
            html += `<p style="text-align: center; color: var(--text-secondary); padding: 20px;">${message}</p>`;
        }

        container.innerHTML = html;

        // Store users for search
        this.allUsers = users;
    }

    /**
     * Search users in chats page
     */
    searchUsersInChats(query) {
        const searchTerm = query.toLowerCase().trim();
        const container = document.getElementById('chats-users-list');

        if (!searchTerm) {
            container.innerHTML = '';
            return;
        }

        if (!this.allUsers || this.allUsers.length === 0) {
            container.innerHTML = '<p style="text-align: center; color: var(--text-secondary); padding: 12px;">لا يوجد مستخدمين</p>';
            return;
        }

        // Filter only active users who can log in
        const filtered = this.allUsers.filter(user => {
            // Skip current user
            if (user.id === this.currentUser.id) return false;

            // Only show active users (is_active = true)
            if (!user.is_active) return false;

            // Search filter
            const fullName = `${user.first_name || ''} ${user.last_name || ''}`.toLowerCase();
            const username = user.username.toLowerCase();
            const email = user.email.toLowerCase();
            return fullName.includes(searchTerm) || username.includes(searchTerm) || email.includes(searchTerm);
        });

        if (filtered.length === 0) {
            container.innerHTML = '<p style="text-align: center; color: var(--text-secondary); padding: 12px;">لا توجد نتائج</p>';
            return;
        }

        container.innerHTML = filtered.map(user => `
            <div class="card" onclick="app.startChatWithUser(${user.id}, '${user.first_name || user.username}')" style="cursor: pointer; margin-bottom: 8px;">
                <div style="display: flex; align-items: center; gap: 12px;">
                    <div style="width: 40px; height: 40px; border-radius: 50%; background: var(--primary-gold-light); display: flex; align-items: center; justify-content: center; font-size: 1rem; font-weight: 700; color: var(--primary-gold);">
                        ${user.first_name ? user.first_name.charAt(0) : user.username.charAt(0)}
                    </div>
                    <div style="flex: 1;">
                        <h4 style="font-size: 1rem; font-weight: 600; margin-bottom: 2px;">
                            ${user.first_name || user.username} ${user.last_name || ''}
                        </h4>
                        <p style="font-size: 0.85rem; color: var(--text-secondary);">
                            ${user.email}
                        </p>
                    </div>
                    <svg viewBox="0 0 24 24" fill="none" stroke="var(--primary-red)" stroke-width="2" style="width: 20px; height: 20px;">
                        <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"></path>
                    </svg>
                </div>
            </div>
        `).join('');
    }

    /**
     * Load tasks
     */
    async loadTasks(status = 'all') {
        try {
            const response = await api.getTasks(status);
            // Handle both array and paginated response
            const tasks = Array.isArray(response) ? response : (response.results || []);
            this.renderTasks(tasks);
        } catch (error) {
            console.error('Failed to load tasks:', error);
        }
    }

    /**
     * Render tasks list
     */
    renderTasks(tasks) {
        const container = document.getElementById('tasks-list');
        
        if (tasks.length === 0) {
            container.innerHTML = this.renderEmptyState('لا توجد مهام', 'tasks');
            return;
        }

        container.innerHTML = tasks.map(task => {
            const priorityColors = {
                low: '#10B981',
                medium: '#F59E0B',
                high: '#EF4444',
                urgent: '#DC2626'
            };
            
            return `
                <div class="card" onclick="app.viewTask(${task.id})">
                    <div style="display: flex; align-items: start; gap: 12px;">
                        <div style="flex: 1;">
                            <div style="display: flex; align-items: center; gap: 8px; margin-bottom: 8px;">
                                <h3 style="font-size: 1.1rem; font-weight: 700;">${task.title}</h3>
                                <span style="background: ${priorityColors[task.priority]}; color: white; padding: 2px 8px; border-radius: 4px; font-size: 0.75rem; font-weight: 600;">
                                    ${this.getPriorityLabel(task.priority)}
                                </span>
                            </div>
                            ${task.description ? `<p style="font-size: 0.9rem; color: var(--text-secondary); margin-bottom: 8px;">${task.description}</p>` : ''}
                            <div style="display: flex; gap: 12px; font-size: 0.85rem; color: var(--text-helper);">
                                ${task.assigned_to_details ? `<span>👤 ${task.assigned_to_details.username}</span>` : ''}
                                ${task.due_date ? `<span>📅 ${this.formatDate(task.due_date)}</span>` : ''}
                            </div>
                        </div>
                        <div style="background: ${this.getStatusColor(task.status)}; color: white; padding: 4px 12px; border-radius: 6px; font-size: 0.85rem; font-weight: 600; white-space: nowrap;">
                            ${this.getStatusLabel(task.status)}
                        </div>
                    </div>
                </div>
            `;
        }).join('');
    }

    /**
     * Load profile
     */
    async loadProfile() {
        const container = document.getElementById('profile-content');
        
        container.innerHTML = `
            <div class="card" style="text-align: center; margin-bottom: 16px;">
                <div style="width: 100px; height: 100px; border-radius: 50%; background: var(--primary-red); color: white; display: flex; align-items: center; justify-content: center; font-size: 3rem; font-weight: 700; margin: 0 auto 16px;">
                    ${this.currentUser.username.charAt(0).toUpperCase()}
                </div>
                <h2 style="font-size: 1.5rem; font-weight: 700; margin-bottom: 4px;">${this.currentUser.first_name || this.currentUser.username}</h2>
                <p style="color: var(--text-secondary); margin-bottom: 8px;">${this.currentUser.email}</p>
                <span style="background: var(--primary-gold); color: white; padding: 4px 12px; border-radius: 6px; font-size: 0.9rem; font-weight: 600;">
                    ${this.getRoleLabel(this.currentUser.role)}
                </span>
            </div>
            
            <div class="card" style="cursor: pointer;" onclick="app.logout()">
                <div style="display: flex; align-items: center; gap: 12px; color: var(--primary-red);">
                    <svg style="width: 24px; height: 24px;" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                        <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"></path>
                        <polyline points="16 17 21 12 16 7"></polyline>
                        <line x1="21" y1="12" x2="9" y2="12"></line>
                    </svg>
                    <span style="font-weight: 600;">تسجيل الخروج</span>
                </div>
            </div>
        `;
    }

    /**
     * Logout
     */
    logout() {
        if (confirm('هل أنت متأكد من تسجيل الخروج؟')) {
            api.logout();
        }
    }

    /**
     * Render empty state
     */
    renderEmptyState(message, icon) {
        return `
            <div style="text-align: center; padding: 60px 20px; color: var(--text-helper);">
                <div style="font-size: 4rem; margin-bottom: 16px;">📭</div>
                <p style="font-size: 1.1rem; font-weight: 600;">${message}</p>
            </div>
        `;
    }

    /**
     * Load main dashboard
     */
    async loadMainDashboard() {
        const mainContent = document.getElementById('main-content');
        if (!mainContent) return;

        try {
            // Load stats
            const [communities, chats] = await Promise.all([
                api.getCommunities().catch(() => ({ results: [] })),
                api.getChats().catch(() => ({ results: [] }))
            ]);

            const communitiesCount = Array.isArray(communities) ? communities.length : (communities.results?.length || 0);
            const chatsCount = Array.isArray(chats) ? chats.length : (chats.results?.length || 0);

            // Render dashboard
            mainContent.innerHTML = `
                <!-- Welcome Section -->
                <div class="welcome-card">
                    <h1 class="welcome-title">مرحباً، ${this.currentUser.first_name || this.currentUser.username}!</h1>
                    <p class="welcome-subtitle">أهلاً بك في القماش شات</p>

                    <!-- Logout Button - Full Width on Mobile -->
                    <button onclick="app.logout()" class="btn btn-danger" style="margin-top: 16px; width: 100%; padding: 12px; font-size: 1rem; display: flex; align-items: center; justify-content: center; gap: 8px;">
                        <svg style="width: 20px; height: 20px;" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                            <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"></path>
                            <polyline points="16 17 21 12 16 7"></polyline>
                            <line x1="21" y1="12" x2="9" y2="12"></line>
                        </svg>
                        <span>تسجيل الخروج</span>
                    </button>
                </div>

                <!-- Stats Cards -->
                <div class="stats-grid">
                    <div class="stat-card">
                        <div class="stat-icon" style="background: var(--primary-red-light);">
                            <svg viewBox="0 0 24 24" fill="none" stroke="var(--primary-red)" stroke-width="2">
                                <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"></path>
                                <circle cx="9" cy="7" r="4"></circle>
                                <path d="M23 21v-2a4 4 0 0 0-3-3.87"></path>
                                <path d="M16 3.13a4 4 0 0 1 0 7.75"></path>
                            </svg>
                        </div>
                        <div class="stat-info">
                            <h3 class="stat-value">${communitiesCount}</h3>
                            <p class="stat-label">المجتمعات</p>
                        </div>
                    </div>

                    <div class="stat-card">
                        <div class="stat-icon" style="background: var(--primary-gold-light);">
                            <svg viewBox="0 0 24 24" fill="none" stroke="var(--primary-gold)" stroke-width="2">
                                <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"></path>
                            </svg>
                        </div>
                        <div class="stat-info">
                            <h3 class="stat-value">${chatsCount}</h3>
                            <p class="stat-label">المحادثات</p>
                        </div>
                    </div>
                </div>

                <!-- Quick Actions -->
                <div class="quick-actions">
                    <h3 style="margin-bottom: 16px; color: var(--text-primary);">إجراءات سريعة</h3>
                    <div class="action-buttons">
                        <button class="action-btn" onclick="app.switchTab('communities')">
                            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                                <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"></path>
                                <circle cx="9" cy="7" r="4"></circle>
                            </svg>
                            <span>تصفح المجتمعات</span>
                        </button>
                        <button class="action-btn" onclick="app.switchTab('chats')">
                            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                                <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"></path>
                            </svg>
                            <span>المحادثات</span>
                        </button>
                    </div>
                </div>
            `;
        } catch (error) {
            console.error('Failed to load dashboard:', error);
            mainContent.innerHTML = `
                <div class="welcome-card">
                    <h1 class="welcome-title">مرحباً، ${this.currentUser?.first_name || this.currentUser?.username || 'المستخدم'}!</h1>
                    <p class="welcome-subtitle">أهلاً بك في القماش شات</p>

                    <!-- Logout Button - Full Width on Mobile -->
                    <button onclick="app.logout()" class="btn btn-danger" style="margin-top: 16px; width: 100%; padding: 12px; font-size: 1rem; display: flex; align-items: center; justify-content: center; gap: 8px;">
                        <svg style="width: 20px; height: 20px;" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                            <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"></path>
                            <polyline points="16 17 21 12 16 7"></polyline>
                            <line x1="21" y1="12" x2="9" y2="12"></line>
                        </svg>
                        <span>تسجيل الخروج</span>
                    </button>
                </div>
            `;
        }
    }

    /**
     * Helper functions
     */
    formatDate(dateString) {
        const date = new Date(dateString);
        const now = new Date();
        const diff = now - date;
        const days = Math.floor(diff / (1000 * 60 * 60 * 24));
        
        if (days === 0) return 'اليوم';
        if (days === 1) return 'أمس';
        if (days < 7) return `منذ ${days} أيام`;
        
        return date.toLocaleDateString('ar-SA');
    }

    getPriorityLabel(priority) {
        const labels = {
            low: 'منخفضة',
            medium: 'متوسطة',
            high: 'عالية',
            urgent: 'عاجلة'
        };
        return labels[priority] || priority;
    }

    getStatusLabel(status) {
        const labels = {
            pending: 'قيد الانتظار',
            in_progress: 'قيد التنفيذ',
            completed: 'مكتملة'
        };
        return labels[status] || status;
    }

    getStatusColor(status) {
        const colors = {
            pending: '#6B7280',
            in_progress: '#F59E0B',
            completed: '#10B981'
        };
        return colors[status] || '#6B7280';
    }

    getRoleLabel(role) {
        const labels = {
            admin: 'أدمن',
            manager: 'مدير',
            user: 'مستخدم'
        };
        return labels[role] || role;
    }

    /**
     * Load users (Admin only)
     */
    async loadUsers() {
        try {
            const response = await api.getUsers();
            console.log('Users API response:', response);

            const users = Array.isArray(response) ? response : (response.results || []);
            console.log('Parsed users:', users);

            // Filter only active users (is_active is true or undefined - default to true)
            const activeUsers = users.filter(user => user.is_active !== false);
            console.log('Active users:', activeUsers);

            this.allUsersForSearch = activeUsers; // Store for search
            this.renderUsers(activeUsers);
            this.setupUsersSearch();
        } catch (error) {
            console.error('Failed to load users:', error);
            this.showToast('فشل تحميل المستخدمين', 'error');
        }
    }

    /**
     * Setup users search functionality
     */
    setupUsersSearch() {
        const searchInput = document.getElementById('users-search');
        const clearBtn = document.getElementById('users-search-clear');

        if (!searchInput) return;

        // Remove old listeners by cloning
        const newSearchInput = searchInput.cloneNode(true);
        searchInput.parentNode.replaceChild(newSearchInput, searchInput);
        const newClearBtn = clearBtn.cloneNode(true);
        clearBtn.parentNode.replaceChild(newClearBtn, clearBtn);

        // Search input handler
        newSearchInput.addEventListener('input', (e) => {
            const query = e.target.value.trim().toLowerCase();

            // Show/hide clear button
            if (query) {
                newClearBtn.style.display = 'flex';
            } else {
                newClearBtn.style.display = 'none';
            }

            // Filter users
            this.filterUsers(query);
        });

        // Clear button handler
        newClearBtn.addEventListener('click', () => {
            newSearchInput.value = '';
            newClearBtn.style.display = 'none';
            this.filterUsers('');
            newSearchInput.focus();
        });
    }

    /**
     * Filter users based on search query
     */
    filterUsers(query) {
        if (!this.allUsersForSearch) return;

        if (!query) {
            // Show all users
            this.renderUsers(this.allUsersForSearch);
            return;
        }

        // Filter users by username, first name, last name, or email
        const filtered = this.allUsersForSearch.filter(user => {
            const fullName = `${user.first_name || ''} ${user.last_name || ''}`.toLowerCase();
            const username = user.username.toLowerCase();
            const email = (user.email || '').toLowerCase();

            return fullName.includes(query) ||
                   username.includes(query) ||
                   email.includes(query);
        });

        this.renderUsers(filtered);
    }

    /**
     * Render users list
     */
    renderUsers(users) {
        const container = document.getElementById('users-list');
        const searchInput = document.getElementById('users-search');
        const isSearching = searchInput && searchInput.value.trim() !== '';

        console.log('Rendering users:', users.length);

        if (!users || users.length === 0) {
            const message = isSearching ? 'لا توجد نتائج للبحث' : 'لا يوجد مستخدمين';
            container.innerHTML = this.renderEmptyState(message, 'users');
            return;
        }

        const userCards = users.map(user => {
            // Don't show current user
            if (user.id === this.currentUser.id) {
                console.log('Skipping current user:', user.username);
                return '';
            }

            // Get display name
            const displayName = user.first_name
                ? `${user.first_name} ${user.last_name || ''}`.trim()
                : user.username;

            // Get initial for avatar
            const initial = user.first_name
                ? user.first_name.charAt(0).toUpperCase()
                : user.username.charAt(0).toUpperCase();

            // Escape quotes in names for onclick
            const safeName = displayName.replace(/'/g, "\\'");

            return `
                <div class="card" onclick="app.startChatWithUser(${user.id}, '${safeName}')" style="cursor: pointer;">
                    <div style="display: flex; align-items: center; gap: 12px;">
                        <div style="width: 50px; height: 50px; border-radius: 50%; background: var(--primary-gold-light); display: flex; align-items: center; justify-content: center; font-size: 1.2rem; font-weight: 700; color: var(--primary-gold);">
                            ${initial}
                        </div>
                        <div style="flex: 1;">
                            <h3 style="font-size: 1.1rem; font-weight: 700; margin-bottom: 4px;">
                                ${displayName}
                            </h3>
                            <p style="font-size: 0.9rem; color: var(--text-secondary);">
                                ${user.email || user.username}
                            </p>
                        </div>
                        <div style="text-align: left; display: flex; flex-direction: column; gap: 8px; align-items: flex-end;">
                            <span style="padding: 4px 12px; border-radius: 12px; font-size: 0.85rem; font-weight: 600; background: var(--primary-gold-light); color: var(--primary-gold);">
                                ${this.getRoleLabel(user.role)}
                            </span>
                            <button class="btn-icon" style="background: var(--primary-red); color: white; padding: 8px;" onclick="event.stopPropagation(); app.startChatWithUser(${user.id}, '${safeName}')">
                                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="width: 20px; height: 20px;">
                                    <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"></path>
                                </svg>
                            </button>
                        </div>
                    </div>
                </div>
            `;
        }).filter(html => html).join('');

        console.log('Generated HTML length:', userCards.length);
        container.innerHTML = userCards;
    }

    /**
     * Search users
     */
    searchUsers(query) {
        const searchTerm = query.toLowerCase().trim();

        if (!searchTerm) {
            this.loadUsers();
            return;
        }

        // Filter users based on search term (only active users)
        api.getUsers().then(response => {
            const users = Array.isArray(response) ? response : (response.results || []);
            const filtered = users.filter(user => {
                // Only show active users who can log in
                if (!user.is_active) return false;

                const fullName = `${user.first_name || ''} ${user.last_name || ''}`.toLowerCase();
                const username = user.username.toLowerCase();
                const email = user.email.toLowerCase();

                return fullName.includes(searchTerm) ||
                       username.includes(searchTerm) ||
                       email.includes(searchTerm);
            });

            this.renderUsers(filtered);
        });
    }

    /**
     * Start chat with user
     */
    async startChatWithUser(userId, userName) {
        try {
            this.showToast('جاري فتح المحادثة...', 'info');

            // Create or get private chat
            const chat = await api.createPrivateChat(userId);

            console.log('Private chat created/retrieved:', chat);

            // Open the chat
            await this.openChat(chat.id, 'PRIVATE', userName);

        } catch (error) {
            console.error('Failed to start chat:', error);
            this.showToast('فشل فتح المحادثة: ' + (error.message || ''), 'error');
        }
    }

    /**
     * Show add community modal
     */
    showAddCommunityModal() {
        this.openModal('add-community-modal');
        // Clear form
        document.getElementById('community-name').value = '';
        document.getElementById('community-description').value = '';
    }

    /**
     * Submit community form
     */
    async submitCommunityForm() {
        const name = document.getElementById('community-name').value.trim();
        const description = document.getElementById('community-description').value.trim();

        if (!name) {
            alert('الرجاء إدخال اسم المجتمع');
            return;
        }

        try {
            await api.createCommunity({ name, description });
            this.closeModal('add-community-modal');
            this.showToast('تم إنشاء المجتمع بنجاح!', 'success');
            this.loadCommunities();
        } catch (error) {
            this.showToast('فشل إنشاء المجتمع: ' + error.message, 'error');
        }
    }

    /**
     * Custom confirmation modal
     */
    showConfirmModal(title, message, onConfirm) {
        document.getElementById('confirm-title').textContent = title;
        document.getElementById('confirm-message').textContent = message;
        this.confirmCallback = onConfirm;
        this.openModal('confirm-modal');
    }

    closeConfirmModal() {
        this.closeModal('confirm-modal');
        this.confirmCallback = null;
    }

    confirmAction() {
        if (this.confirmCallback) {
            this.confirmCallback();
        }
        this.closeConfirmModal();
    }

    /**
     * Show delete community confirmation
     */
    showDeleteCommunityConfirm(id, name) {
        this.showConfirmModal(
            'حذف المجتمع',
            `هل أنت متأكد من حذف المجتمع "${name}"؟\n\nسيتم حذف جميع المجموعات والمحادثات المرتبطة به.`,
            () => this.deleteCommunity(id)
        );
    }

    /**
     * Delete community (Admin only)
     */
    async deleteCommunity(id) {
        try {
            await api.deleteCommunity(id);
            this.showToast('تم حذف المجتمع بنجاح!', 'success');
            this.loadCommunities();
        } catch (error) {
            this.showToast('فشل حذف المجتمع: ' + (error.message || 'خطأ غير معروف'), 'error');
        }
    }

    /**
     * Show edit community modal
     */
    showEditCommunityModal(id, name, description) {
        this.editingCommunityId = id;
        document.getElementById('edit-community-name').value = name;
        document.getElementById('edit-community-description').value = description;
        this.openModal('edit-community-modal');
    }

    /**
     * Submit edit community form
     */
    async submitEditCommunityForm() {
        const name = document.getElementById('edit-community-name').value.trim();
        const description = document.getElementById('edit-community-description').value.trim();

        if (!name) {
            this.showToast('الرجاء إدخال اسم المجتمع', 'error');
            return;
        }

        try {
            await api.updateCommunity(this.editingCommunityId, { name, description });
            this.closeModal('edit-community-modal');
            this.showToast('تم تحديث المجتمع بنجاح!', 'success');
            this.loadCommunities();
        } catch (error) {
            this.showToast('فشل تحديث المجتمع: ' + (error.message || 'خطأ غير معروف'), 'error');
        }
    }

    /**
     * Show manage community members modal
     */
    async showManageCommunityMembersModal(id, name) {
        this.managingCommunityId = id;
        this.openModal('manage-community-members-modal');

        try {
            // Get all users and community members
            const [usersResponse, members] = await Promise.all([
                api.getUsers(),
                api.getCommunityMembers(id)
            ]);

            // Handle paginated response or direct array
            const allUsers = Array.isArray(usersResponse) ? usersResponse : (usersResponse.results || []);

            this.renderCommunityMembers(allUsers, members);
        } catch (error) {
            console.error('Error loading members:', error);
            this.showToast('فشل تحميل الأعضاء: ' + (error.message || 'خطأ غير معروف'), 'error');
        }
    }

    /**
     * Render community members list (all users with add/kick buttons)
     */
    renderCommunityMembers(allUsers, members) {
        const container = document.getElementById('community-members-list');
        const isAdmin = (this.currentUser.role || '').toUpperCase() === 'ADMIN';

        if (!allUsers || allUsers.length === 0) {
            container.innerHTML = '<p style="text-align: center; color: var(--text-secondary); padding: 20px;">لا يوجد مستخدمين</p>';
            return;
        }

        // Create a Set of member IDs for quick lookup
        const memberIds = new Set(members.map(m => m.id));

        container.innerHTML = allUsers.map(user => {
            const isMember = memberIds.has(user.id);
            const isCurrentUser = user.id === this.currentUser.id;

            return `
                <div class="card" style="margin-bottom: 12px;">
                    <div style="display: flex; align-items: center; gap: 12px;">
                        <div style="width: 40px; height: 40px; border-radius: 50%; background: var(--primary-gold-light); display: flex; align-items: center; justify-content: center; font-size: 1.2rem; font-weight: 700; color: var(--primary-gold);">
                            ${(user.first_name || user.username).charAt(0).toUpperCase()}
                        </div>
                        <div style="flex: 1;">
                            <h4 style="font-size: 1rem; font-weight: 600; margin-bottom: 2px;">
                                ${user.first_name ? `${user.first_name} ${user.last_name || ''}` : user.username}
                            </h4>
                            <p style="font-size: 0.85rem; color: var(--text-secondary);">
                                @${user.username}
                                ${isMember ? '<span style="color: var(--primary-gold); margin-right: 8px;">• عضو</span>' : ''}
                            </p>
                        </div>
                        ${!isCurrentUser && isAdmin ? (
                            isMember ? `
                                <button onclick="app.kickCommunityMemberById(${user.id})"
                                        class="btn btn-danger" style="padding: 8px 16px; font-size: 0.9rem;">
                                    طرد
                                </button>
                            ` : `
                                <button onclick="app.addCommunityMemberById(${user.id})"
                                        class="btn btn-primary" style="padding: 8px 16px; font-size: 0.9rem;">
                                    إضافة
                                </button>
                            `
                        ) : isCurrentUser ? `
                            <span style="color: var(--text-helper); font-size: 0.85rem;">أنت</span>
                        ` : isMember ? `
                            <span style="color: var(--primary-gold); font-size: 0.85rem;">عضو</span>
                        ` : ''}
                    </div>
                </div>
            `;
        }).join('');
    }

    /**
     * Add member to community by ID
     */
    async addCommunityMemberById(userId) {
        try {
            await api.addCommunityMember(this.managingCommunityId, userId);
            this.showToast('تم إضافة العضو بنجاح!', 'success');

            // Reload members
            const [usersResponse, members] = await Promise.all([
                api.getUsers(),
                api.getCommunityMembers(this.managingCommunityId)
            ]);
            const allUsers = Array.isArray(usersResponse) ? usersResponse : (usersResponse.results || []);
            this.renderCommunityMembers(allUsers, members);
        } catch (error) {
            console.error('Error adding member:', error);
            this.showToast('فشل إضافة العضو: ' + (error.message || 'خطأ غير معروف'), 'error');
        }
    }

    /**
     * Kick member from community by ID
     */
    async kickCommunityMemberById(userId) {
        try {
            await api.kickCommunityMember(this.managingCommunityId, userId);
            this.showToast('تم طرد العضو بنجاح!', 'success');

            // Reload members
            const [usersResponse, members] = await Promise.all([
                api.getUsers(),
                api.getCommunityMembers(this.managingCommunityId)
            ]);
            const allUsers = Array.isArray(usersResponse) ? usersResponse : (usersResponse.results || []);
            this.renderCommunityMembers(allUsers, members);
        } catch (error) {
            console.error('Error kicking member:', error);
            this.showToast('فشل طرد العضو: ' + (error.message || 'خطأ غير معروف'), 'error');
        }
    }

    /**
     * Show add task modal
     */
    showAddTaskModal() {
        this.openModal('add-task-modal');
        // Clear form
        document.getElementById('task-title').value = '';
        document.getElementById('task-description').value = '';
        document.getElementById('task-priority').value = 'MEDIUM';
        document.getElementById('task-due-date').value = '';
    }

    /**
     * Submit task form
     */
    async submitTaskForm() {
        const title = document.getElementById('task-title').value.trim();
        const description = document.getElementById('task-description').value.trim();
        const priority = document.getElementById('task-priority').value;
        const dueDate = document.getElementById('task-due-date').value;

        if (!title) {
            alert('الرجاء إدخال عنوان المهمة');
            return;
        }

        const data = { title, description, priority };
        if (dueDate) {
            data.due_date = dueDate;
        }

        try {
            await api.createTask(data);
            this.closeModal('add-task-modal');
            this.showToast('تم إنشاء المهمة بنجاح!', 'success');
            this.loadTasks('all');
        } catch (error) {
            this.showToast('فشل إنشاء المهمة: ' + error.message, 'error');
        }
    }

    /**
     * Show add user modal
     */
    showAddUserModal() {
        this.openModal('add-user-modal');
        // Clear form
        document.getElementById('user-username').value = '';
        document.getElementById('user-email').value = '';
        document.getElementById('user-password').value = '';
        document.getElementById('user-first-name').value = '';
        document.getElementById('user-last-name').value = '';
        document.getElementById('user-role').value = 'user';

        // Reset password visibility
        const passwordInput = document.getElementById('user-password');
        if (passwordInput) {
            passwordInput.type = 'password';
        }
    }

    /**
     * Toggle password visibility
     */
    togglePasswordVisibility(inputId, button) {
        const input = document.getElementById(inputId);
        if (!input) return;

        if (input.type === 'password') {
            input.type = 'text';
            button.classList.add('active');
        } else {
            input.type = 'password';
            button.classList.remove('active');
        }
    }

    /**
     * Submit user form
     */
    async submitUserForm() {
        const username = document.getElementById('user-username').value.trim();
        const email = document.getElementById('user-email').value.trim();
        const password = document.getElementById('user-password').value;
        const firstName = document.getElementById('user-first-name').value.trim();
        const lastName = document.getElementById('user-last-name').value.trim();
        const role = document.getElementById('user-role').value;

        // Validation
        if (!username || !email || !password) {
            this.showToast('الرجاء إدخال جميع الحقول المطلوبة (اسم المستخدم، البريد الإلكتروني، كلمة المرور)', 'error');
            return;
        }

        // Validate email format
        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        if (!emailRegex.test(email)) {
            this.showToast('الرجاء إدخال بريد إلكتروني صحيح', 'error');
            return;
        }

        // Validate password length
        if (password.length < 6) {
            this.showToast('كلمة المرور يجب أن تكون 6 أحرف على الأقل', 'error');
            return;
        }

        // Validate username (no spaces, special characters)
        const usernameRegex = /^[a-zA-Z0-9_]+$/;
        if (!usernameRegex.test(username)) {
            this.showToast('اسم المستخدم يجب أن يحتوي على حروف وأرقام فقط (بدون مسافات)', 'error');
            return;
        }

        const data = {
            username,
            email,
            password,
            first_name: firstName,
            last_name: lastName,
            role: role.toLowerCase() // Ensure lowercase for backend
        };

        try {
            console.log('Creating user with data:', { ...data, password: '***' }); // Log without password
            const newUser = await api.createUser(data);
            console.log('User created successfully:', newUser);

            // Close modal first
            this.closeModal('add-user-modal');

            // Show success message
            this.showToast(`تم إنشاء المستخدم "${username}" بنجاح! 🎉`, 'success');

            // Wait a bit then reload users list to ensure it shows
            setTimeout(() => {
                this.loadUsers();
            }, 300);

        } catch (error) {
            console.error('Failed to create user:', error);
            console.error('Error status:', error.status);
            console.error('Error details:', error.details);
            console.error('Field errors:', error.fieldErrors);

            // Show specific error message based on error type
            let errorMessage = '';

            // Network error
            if (error.isNetworkError) {
                errorMessage = error.message; // Already in Arabic from API
            }
            // Field validation errors
            else if (error.fieldErrors && error.fieldErrors.length > 0) {
                // Show the first field error in a user-friendly way
                const firstError = error.fieldErrors[0];
                const fieldName = this.getArabicFieldName(firstError.field);

                // Get the error text
                let errorText = '';
                if (Array.isArray(firstError.errors)) {
                    errorText = firstError.errors[0];
                } else if (typeof firstError.errors === 'string') {
                    errorText = firstError.errors;
                } else {
                    errorText = JSON.stringify(firstError.errors);
                }

                // Translate the error text
                errorText = this.translateErrorMessage(errorText);

                errorMessage = `${fieldName}: ${errorText}`;

                // If there are more errors, log them
                if (error.fieldErrors.length > 1) {
                    console.warn('Additional field errors:', error.fieldErrors.slice(1));
                }
            }
            // Server error with message
            else if (error.message) {
                errorMessage = error.message;
            }
            // Generic error
            else {
                errorMessage = 'فشل إنشاء المستخدم. يرجى المحاولة مرة أخرى';
            }

            this.showToast(errorMessage, 'error');
        }
    }

    /**
     * Get Arabic field name (helper for error messages)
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
        };
        return fieldNames[field] || field;
    }

    /**
     * Translate error message to Arabic
     */
    translateErrorMessage(errorText) {
        if (!errorText) return '';

        const translations = {
            'A user with that username already exists.': 'اسم المستخدم موجود بالفعل',
            'user with this username already exists.': 'اسم المستخدم موجود بالفعل',
            'user with this email already exists.': 'البريد الإلكتروني موجود بالفعل',
            'Enter a valid email address.': 'أدخل عنوان بريد إلكتروني صحيح',
            'This field is required.': 'هذا الحقل مطلوب',
            'This field may not be blank.': 'هذا الحقل لا يمكن أن يكون فارغاً',
            'This password is too short.': 'كلمة المرور قصيرة جداً',
            'This password is too common.': 'كلمة المرور شائعة جداً',
        };

        // Check for exact match
        if (translations[errorText]) {
            return translations[errorText];
        }

        // Check for partial match
        for (const [eng, ar] of Object.entries(translations)) {
            if (errorText.includes(eng)) {
                return errorText.replace(eng, ar);
            }
        }

        // Return original if no translation found
        return errorText;
    }

    /**
     * Open modal
     */
    openModal(modalId) {
        const modal = document.getElementById(modalId);
        if (modal) {
            modal.classList.add('active');
        }
    }

    /**
     * Close modal
     */
    closeModal(modalId) {
        const modal = document.getElementById(modalId);
        if (modal) {
            modal.classList.remove('active');
        }
    }

    /**
     * Show toast notification
     */
    showToast(message, type = 'info') {
        // Create toast element
        const toast = document.createElement('div');
        toast.className = `toast toast-${type}`;
        toast.textContent = message;

        // Check if mobile
        const isMobile = window.innerWidth < 768;

        toast.style.cssText = `
            position: fixed;
            top: ${isMobile ? '70px' : '80px'};
            right: ${isMobile ? '10px' : '20px'};
            left: ${isMobile ? '10px' : 'auto'};
            max-width: ${isMobile ? 'calc(100% - 20px)' : '400px'};
            background: ${type === 'success' ? '#10B981' : type === 'error' ? '#EF4444' : '#3B82F6'};
            color: white;
            padding: ${isMobile ? '12px 16px' : '16px 24px'};
            border-radius: 12px;
            box-shadow: 0 4px 6px rgba(0, 0, 0, 0.1);
            z-index: 2000;
            font-weight: 600;
            font-size: ${isMobile ? '0.9rem' : '1rem'};
            animation: slideInRight 0.3s ease-out;
            text-align: center;
        `;

        document.body.appendChild(toast);

        // Remove after 3 seconds
        setTimeout(() => {
            toast.style.animation = 'slideOutRight 0.3s ease-out';
            setTimeout(() => {
                if (document.body.contains(toast)) {
                    document.body.removeChild(toast);
                }
            }, 300);
        }, 3000);
    }

    /**
     * View community details
     */
    async viewCommunity(id) {
        try {
            const community = await api.getCommunity(id);
            this.currentCommunity = community;

            // Hide welcome screen on desktop
            if (window.innerWidth >= 1024) {
                const welcome = document.getElementById('desktop-welcome');
                if (welcome) welcome.style.display = 'none';
            }

            // Show community detail page
            document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
            document.getElementById('community-detail-page').classList.add('active');

            // Update title and info
            document.getElementById('community-detail-title').textContent = community.name;
            document.getElementById('community-detail-info').innerHTML = `
                <h3 style="font-size: 1.2rem; font-weight: 700; margin-bottom: 8px;">${community.name}</h3>
                <p style="color: var(--text-secondary); margin-bottom: 12px;">${community.description || 'لا يوجد وصف'}</p>
                <div style="display: flex; gap: 16px; font-size: 0.9rem; color: var(--text-helper);">
                    <span>👥 ${community.member_count || 0} عضو</span>
                    <span>📅 ${this.formatDate(community.created_at)}</span>
                </div>
            `;

            // Load groups for this community
            this.loadCommunityGroups(id);

            // Show add group button for admins only
            const role = (this.currentUser.role || '').toUpperCase();
            const isAdmin = role === 'ADMIN';
            const addGroupBtn = document.getElementById('add-group-btn');
            if (addGroupBtn) addGroupBtn.style.display = isAdmin ? 'block' : 'none';

        } catch (error) {
            console.error('Failed to load community:', error);
            this.showToast('فشل تحميل المجتمع', 'error');
        }
    }

    /**
     * Load groups for a community
     */
    async loadCommunityGroups(communityId) {
        try {
            const response = await api.getGroups(communityId);
            const groups = Array.isArray(response) ? response : (response.results || []);
            this.allGroups = groups; // Store for search
            this.renderCommunityGroups(groups);
            this.setupGroupsSearch();
        } catch (error) {
            console.error('Failed to load groups:', error);
        }
    }

    /**
     * Setup groups search functionality
     */
    setupGroupsSearch() {
        const searchInput = document.getElementById('groups-search');
        const clearBtn = document.getElementById('groups-search-clear');

        if (!searchInput) return;

        // Remove old listeners by cloning
        const newSearchInput = searchInput.cloneNode(true);
        searchInput.parentNode.replaceChild(newSearchInput, searchInput);
        const newClearBtn = clearBtn.cloneNode(true);
        clearBtn.parentNode.replaceChild(newClearBtn, clearBtn);

        // Search input handler
        newSearchInput.addEventListener('input', (e) => {
            const query = e.target.value.trim().toLowerCase();

            // Show/hide clear button
            if (query) {
                newClearBtn.style.display = 'flex';
            } else {
                newClearBtn.style.display = 'none';
            }

            // Filter groups
            this.filterGroups(query);
        });

        // Clear button handler
        newClearBtn.addEventListener('click', () => {
            newSearchInput.value = '';
            newClearBtn.style.display = 'none';
            this.filterGroups('');
            newSearchInput.focus();
        });
    }

    /**
     * Filter groups based on search query
     */
    filterGroups(query) {
        if (!this.allGroups) return;

        if (!query) {
            // Show all groups
            this.renderCommunityGroups(this.allGroups);
            return;
        }

        // Filter groups by name or description
        const filtered = this.allGroups.filter(group => {
            const nameMatch = group.name.toLowerCase().includes(query);
            const descMatch = group.description?.toLowerCase().includes(query);
            return nameMatch || descMatch;
        });

        this.renderCommunityGroups(filtered);
    }

    /**
     * Render community groups
     */
    renderCommunityGroups(groups) {
        const container = document.getElementById('community-groups-list');
        const searchInput = document.getElementById('groups-search');
        const isSearching = searchInput && searchInput.value.trim() !== '';
        const isAdmin = (this.currentUser.role || '').toUpperCase() === 'ADMIN';

        if (groups.length === 0) {
            const message = isSearching ? 'لا توجد نتائج للبحث' : 'لا توجد مجموعات';
            container.innerHTML = this.renderEmptyState(message, 'groups');
            return;
        }

        container.innerHTML = groups.map(group => `
            <div class="card" style="position: relative;">
                <div style="display: flex; align-items: center; gap: 12px;" onclick="app.openGroupChat(${group.id}, '${group.name.replace(/'/g, "\\'")}')">
                    <div style="width: 50px; height: 50px; border-radius: 50%; background: var(--primary-gold-light); display: flex; align-items: center; justify-content: center; font-size: 1.5rem; font-weight: 700; color: var(--primary-gold);">
                        ${group.name.charAt(0)}
                    </div>
                    <div style="flex: 1;">
                        <h3 style="font-size: 1.1rem; font-weight: 700; margin-bottom: 4px;">${group.name}</h3>
                        <p style="font-size: 0.9rem; color: var(--text-secondary);">
                            ${group.member_count || 0} عضو
                        </p>
                    </div>
                    <div style="text-align: left;">
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="width: 20px; height: 20px; color: var(--text-helper);">
                            <polyline points="9 18 15 12 9 6"></polyline>
                        </svg>
                    </div>
                </div>
                ${isAdmin ? `
                    <div class="dropdown-menu-container" style="position: absolute; top: 12px; left: 12px;">
                        <button class="dropdown-menu-btn" onclick="event.stopPropagation(); app.toggleDropdown('group-${group.id}')">
                            <svg viewBox="0 0 24 24" fill="currentColor">
                                <circle cx="12" cy="5" r="2"></circle>
                                <circle cx="12" cy="12" r="2"></circle>
                                <circle cx="12" cy="19" r="2"></circle>
                            </svg>
                        </button>
                        <div class="dropdown-menu" id="dropdown-group-${group.id}">
                            <button class="dropdown-menu-item edit" onclick="event.stopPropagation(); app.closeAllDropdowns(); app.showEditGroupModal(${group.id}, '${group.name.replace(/'/g, "\\'")}', '${(group.description || '').replace(/'/g, "\\'")}');">
                                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                                    <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"></path>
                                    <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"></path>
                                </svg>
                                <span>تعديل</span>
                            </button>
                            <button class="dropdown-menu-item manage" onclick="event.stopPropagation(); app.closeAllDropdowns(); app.showManageGroupMembersModal(${group.id}, '${group.name.replace(/'/g, "\\'")}')" >
                                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                                    <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"></path>
                                    <circle cx="9" cy="7" r="4"></circle>
                                    <path d="M23 21v-2a4 4 0 0 0-3-3.87"></path>
                                    <path d="M16 3.13a4 4 0 0 1 0 7.75"></path>
                                </svg>
                                <span>إدارة الأعضاء</span>
                            </button>
                            <div class="dropdown-menu-divider"></div>
                            <button class="dropdown-menu-item delete" onclick="event.stopPropagation(); app.closeAllDropdowns(); app.showDeleteGroupConfirm(${group.id}, '${group.name.replace(/'/g, "\\'")}');">
                                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                                    <polyline points="3 6 5 6 21 6"></polyline>
                                    <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path>
                                </svg>
                                <span>حذف</span>
                            </button>
                        </div>
                    </div>
                ` : ''}
            </div>
        `).join('');
    }

    /**
     * Open group chat (get or create chat for group)
     */
    async openGroupChat(groupId, groupName) {
        try {
            console.log('Opening group chat for group:', groupId, groupName);

            this.showToast('جاري فتح المحادثة...', 'info');

            // Get or create chat for this group
            const chat = await api.getOrCreateGroupChat(groupId);

            console.log('Got chat for group:', chat);

            if (!chat || !chat.id) {
                throw new Error('Chat ID not returned from server');
            }

            // Store that this is from a community (for back navigation)
            this.chatOpenedFrom = 'community';

            // Open the chat interface
            await this.openChat(chat.id, 'GROUP', groupName);

        } catch (error) {
            console.error('Failed to open group chat:', error);
            this.showToast('فشل فتح المحادثة: ' + (error.message || 'خطأ غير معروف'), 'error');
        }
    }

    /**
     * Back to communities list
     */
    backToCommunities() {
        this.currentCommunity = null;
        document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
        document.getElementById('communities-page').classList.add('active');
    }

    /**
     * Open chat interface
     */
    async openChat(chatId, type = 'private', name = 'المحادثة') {
        if (!chatId) {
            this.showToast('المحادثة غير متوفرة', 'error');
            return;
        }

        try {
            console.log('Opening chat:', chatId, 'type:', type, 'name:', name);

            const chat = await api.getChat(chatId);
            this.currentChat = chat;

            console.log('Chat loaded successfully:', chat);

            // If not already set (from openGroupChat), mark as opened from chats
            if (!this.chatOpenedFrom) {
                this.chatOpenedFrom = 'chats';
            }

            // Hide welcome screen on desktop
            if (window.innerWidth >= 1024) {
                const welcome = document.getElementById('desktop-welcome');
                if (welcome) welcome.style.display = 'none';
            }

            // Show chat interface page
            document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
            document.getElementById('chat-interface-page').classList.add('active');

            // Update chat name
            document.getElementById('chat-name').textContent = name;

            // Show/hide tabs based on chat type (only for GROUP chats)
            const chatTabs = document.getElementById('chat-tabs');
            const addTaskBtn = document.getElementById('add-group-task-btn');

            // Check if this is a group chat (case-insensitive)
            const isGroupChat = (type && type.toLowerCase() === 'group') ||
                               (chat.chat_type && chat.chat_type.toLowerCase() === 'group') ||
                               (chat.group !== null && chat.group !== undefined);

            console.log('Chat type check:', {
                type: type,
                chat_type: chat.chat_type,
                group: chat.group,
                isGroupChat: isGroupChat
            });

            if (isGroupChat) {
                // Show tabs for group chats
                chatTabs.style.display = 'flex';

                // Show add task button only for managers and admins
                if (this.currentUser.role === 'manager' || this.currentUser.role === 'admin') {
                    addTaskBtn.style.display = 'flex';
                    addTaskBtn.onclick = () => this.showAddGroupTaskModal();
                } else {
                    addTaskBtn.style.display = 'none';
                }

                // Switch to messages tab by default
                this.switchChatTab('messages');
            } else {
                // Hide tabs for private chats
                chatTabs.style.display = 'none';
                addTaskBtn.style.display = 'none';

                // Show messages tab content
                document.getElementById('chat-messages-tab').classList.add('active');
                document.getElementById('chat-tasks-tab').classList.remove('active');
            }

            // Connect to WebSocket for real-time messaging
            this.connectWebSocket(chatId);

            // Load messages
            this.loadChatMessages(chatId);

        } catch (error) {
            console.error('Failed to load chat:', error);
            this.showToast('فشل تحميل المحادثة: ' + (error.message || 'غير موجود'), 'error');
        }
    }

    /**
     * Switch between chat tabs (Messages / Tasks)
     */
    switchChatTab(tabName) {
        console.log('Switching to tab:', tabName);

        // Update tab buttons
        document.querySelectorAll('.chat-tab').forEach(tab => {
            if (tab.dataset.tab === tabName) {
                tab.classList.add('active');
            } else {
                tab.classList.remove('active');
            }
        });

        // Update tab content
        if (tabName === 'messages') {
            document.getElementById('chat-messages-tab').classList.add('active');
            document.getElementById('chat-tasks-tab').classList.remove('active');
            document.getElementById('add-group-task-btn').style.display = 'none';
        } else if (tabName === 'tasks') {
            document.getElementById('chat-messages-tab').classList.remove('active');
            document.getElementById('chat-tasks-tab').classList.add('active');

            // Show add task button only for managers and admins
            if (this.currentUser.role === 'manager' || this.currentUser.role === 'admin') {
                document.getElementById('add-group-task-btn').style.display = 'flex';
            }

            // Load group tasks
            this.loadGroupTasks();
        }
    }

    /**
     * Load group tasks for current chat
     */
    async loadGroupTasks() {
        if (!this.currentChat || this.currentChat.chat_type !== 'group') {
            console.log('Not a group chat, skipping task load');
            return;
        }

        try {
            console.log('Loading tasks for group:', this.currentChat.group);

            // Get tasks for this group
            const response = await api.getGroupTasks(this.currentChat.group);
            console.log('Group tasks response:', response);
            console.log('Type of response:', typeof response);

            // Handle different response formats
            let tasks = [];
            if (Array.isArray(response)) {
                tasks = response;
            } else if (response && Array.isArray(response.results)) {
                // Paginated response
                tasks = response.results;
            } else if (response && response.data && Array.isArray(response.data)) {
                tasks = response.data;
            } else {
                console.warn('Unexpected response format:', response);
                tasks = [];
            }

            console.log('Processed tasks:', tasks);
            this.renderGroupTasks(tasks);

        } catch (error) {
            console.error('Failed to load group tasks:', error);
            this.showToast('فشل تحميل المهام', 'error');
            // Render empty list on error
            this.renderGroupTasks([]);
        }
    }

    /**
     * Render group tasks list
     */
    renderGroupTasks(tasks) {
        const container = document.getElementById('group-tasks-list');

        // Ensure tasks is an array
        if (!Array.isArray(tasks)) {
            console.error('renderGroupTasks: tasks is not an array:', tasks);
            tasks = [];
        }

        if (!tasks || tasks.length === 0) {
            container.innerHTML = this.renderEmptyState('لا توجد مهام حالياً', 'tasks');
            return;
        }

        container.innerHTML = tasks.map(task => {
            const priorityClass = task.priority;
            const priorityLabel = {
                'LOW': '🟢 منخفضة',
                'MEDIUM': '🟡 متوسطة',
                'HIGH': '🔴 عالية'
            }[task.priority];

            const statusLabel = {
                'PENDING': 'قيد الانتظار',
                'IN_PROGRESS': 'قيد التنفيذ',
                'COMPLETED': 'مكتملة'
            }[task.status];

            const deadline = new Date(task.deadline).toLocaleDateString('ar-EG', {
                year: 'numeric',
                month: 'long',
                day: 'numeric',
                hour: '2-digit',
                minute: '2-digit'
            });

            const assignedUsers = task.assigned_to_list.map(user =>
                `<span class="task-assigned-user">${user.first_name || user.username}</span>`
            ).join('');

            return `
                <div class="task-card">
                    <div class="task-card-header">
                        <h3 class="task-title">${task.title}</h3>
                        <span class="task-priority ${priorityClass}">${priorityLabel}</span>
                    </div>
                    <p class="task-description">${task.description}</p>
                    <div class="task-meta">
                        <div class="task-meta-item">
                            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                                <rect x="3" y="4" width="18" height="18" rx="2" ry="2"></rect>
                                <line x1="16" y1="2" x2="16" y2="6"></line>
                                <line x1="8" y1="2" x2="8" y2="6"></line>
                                <line x1="3" y1="10" x2="21" y2="10"></line>
                            </svg>
                            <span>${deadline}</span>
                        </div>
                        <div class="task-meta-item">
                            <span class="task-status-badge ${task.status}">${statusLabel}</span>
                        </div>
                    </div>
                    <div class="task-assigned-users">
                        ${assignedUsers}
                    </div>
                    ${task.can_update_status ? `
                        <div class="task-actions">
                            ${task.status === 'PENDING' ? `
                                <button class="btn btn-primary" onclick="app.startGroupTask(${task.id})">
                                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="width: 18px; height: 18px;">
                                        <polygon points="5 3 19 12 5 21 5 3"></polygon>
                                    </svg>
                                    بدء المهمة
                                </button>
                            ` : ''}
                            ${task.status === 'IN_PROGRESS' ? `
                                <button class="btn btn-success" onclick="app.completeGroupTask(${task.id})">
                                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="width: 18px; height: 18px;">
                                        <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"></path>
                                        <polyline points="22 4 12 14.01 9 11.01"></polyline>
                                    </svg>
                                    إنهاء المهمة
                                </button>
                            ` : ''}
                        </div>
                    ` : ''}
                </div>
            `;
        }).join('');
    }

    /**
     * Show add group task modal
     */
    async showAddGroupTaskModal() {
        // Check if this is a group chat
        const isGroupChat = this.currentChat && (
            (this.currentChat.chat_type && this.currentChat.chat_type.toLowerCase() === 'group') ||
            (this.currentChat.group !== null && this.currentChat.group !== undefined)
        );

        if (!isGroupChat) {
            this.showToast('المهام متاحة فقط في المجموعات', 'error');
            return;
        }

        // Load group members
        await this.loadGroupMembersForTask();

        // Clear form
        document.getElementById('group-task-title').value = '';
        document.getElementById('group-task-description').value = '';
        document.getElementById('group-task-priority').value = 'MEDIUM';
        document.getElementById('group-task-deadline').value = '';

        // Set minimum date to today
        const now = new Date();
        now.setMinutes(now.getMinutes() - now.getTimezoneOffset());
        document.getElementById('group-task-deadline').min = now.toISOString().slice(0, 16);

        this.openModal('add-group-task-modal');
    }

    /**
     * Load group members for task assignment
     */
    async loadGroupMembersForTask() {
        try {
            if (!this.currentChat || !this.currentChat.group) {
                console.error('No group found for current chat');
                return;
            }

            // Get group members
            const membersResponse = await api.getGroupMembers(this.currentChat.group);
            console.log('Group members response:', membersResponse);

            // Handle paginated response or direct array
            const members = Array.isArray(membersResponse) ? membersResponse : (membersResponse.results || []);
            console.log('Group members:', members);

            const container = document.getElementById('group-members-list');

            if (!members || members.length === 0) {
                container.innerHTML = '<p style="text-align: center; color: var(--text-secondary);">لا يوجد أعضاء في المجموعة</p>';
                return;
            }

            container.innerHTML = members.map(member => {
                const initial = member.first_name
                    ? member.first_name.charAt(0).toUpperCase()
                    : member.username.charAt(0).toUpperCase();

                const displayName = member.first_name
                    ? `${member.first_name} ${member.last_name || ''}`.trim()
                    : member.username;

                return `
                    <div class="member-checkbox-item">
                        <input type="checkbox" id="member-${member.id}" value="${member.id}">
                        <label for="member-${member.id}">
                            <div class="member-avatar">${initial}</div>
                            <span>${displayName}</span>
                        </label>
                    </div>
                `;
            }).join('');

        } catch (error) {
            console.error('Failed to load group members:', error);
            this.showToast('فشل تحميل أعضاء المجموعة', 'error');
        }
    }

    /**
     * Submit group task form
     */
    async submitGroupTaskForm() {
        const title = document.getElementById('group-task-title').value.trim();
        const description = document.getElementById('group-task-description').value.trim();
        const priority = document.getElementById('group-task-priority').value;
        const deadline = document.getElementById('group-task-deadline').value;

        // Get selected members
        const selectedMembers = Array.from(
            document.querySelectorAll('#group-members-list input[type="checkbox"]:checked')
        ).map(cb => parseInt(cb.value));

        // Validation
        if (!title || !description || !deadline) {
            this.showToast('الرجاء إدخال جميع الحقول المطلوبة', 'error');
            return;
        }

        if (selectedMembers.length === 0) {
            this.showToast('الرجاء اختيار عضو واحد على الأقل', 'error');
            return;
        }

        try {
            const taskData = {
                title,
                description,
                priority,
                deadline,
                assigned_to_ids: selectedMembers,
                group: this.currentChat.group
            };

            console.log('Creating group task:', taskData);

            // Call API to create task
            const newTask = await api.createGroupTask(taskData);
            console.log('Task created successfully:', newTask);

            this.closeModal('add-group-task-modal');
            this.showToast(`تم إنشاء المهمة "${title}" بنجاح! 🎉`, 'success');

            // Reload tasks
            this.loadGroupTasks();

        } catch (error) {
            console.error('Failed to create group task:', error);

            let errorMessage = 'فشل إنشاء المهمة';
            if (error.message) {
                errorMessage += ': ' + error.message;
            }

            this.showToast(errorMessage, 'error');
        }
    }

    /**
     * Start a group task
     */
    async startGroupTask(taskId) {
        try {
            await api.startGroupTask(taskId);
            this.showToast('تم بدء المهمة بنجاح', 'success');
            this.loadGroupTasks();
        } catch (error) {
            console.error('Failed to start task:', error);
            this.showToast('فشل بدء المهمة', 'error');
        }
    }

    /**
     * Complete a group task
     */
    async completeGroupTask(taskId) {
        try {
            await api.completeGroupTask(taskId);
            this.showToast('تم إنهاء المهمة بنجاح! 🎉', 'success');
            this.loadGroupTasks();
        } catch (error) {
            console.error('Failed to complete task:', error);
            this.showToast('فشل إنهاء المهمة', 'error');
        }
    }

    /**
     * Connect to WebSocket for real-time messaging
     */
    connectWebSocket(chatId) {
        // Close existing connection if any
        if (this.chatSocket) {
            this.chatSocket.close();
        }

        // Determine WebSocket protocol (ws or wss)
        const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
        const wsUrl = `${protocol}//${window.location.host}/ws/chat/${chatId}/`;

        console.log('Connecting to WebSocket:', wsUrl);

        this.chatSocket = new WebSocket(wsUrl);

        this.chatSocket.onopen = () => {
            console.log('WebSocket connected for chat:', chatId);
        };

        this.chatSocket.onmessage = (event) => {
            const data = JSON.parse(event.data);
            console.log('WebSocket message received:', data);

            if (data.type === 'chat_message') {
                // Add new message to chat in real-time
                this.addMessageToChat(data);
            } else if (data.type === 'typing') {
                // Show typing indicator
                this.showTypingIndicator(data.user, data.is_typing);
            }
        };

        this.chatSocket.onclose = (event) => {
            console.log('WebSocket disconnected', event.code, event.reason);

            // Only show error if it's not a normal closure
            if (event.code !== 1000 && event.code !== 1001) {
                console.warn('WebSocket closed unexpectedly. Real-time messaging may not work.');
                console.warn('Make sure Django Channels server is running with: daphne -b 0.0.0.0 -p 6349 kamachat.asgi:application');
            }
        };

        this.chatSocket.onerror = (error) => {
            console.error('WebSocket error:', error);
            console.error('WebSocket connection failed. Real-time messaging will not work.');
            console.error('To enable real-time messaging, run: daphne -b 0.0.0.0 -p 6349 kamachat.asgi:application');
        };
    }

    /**
     * Add message to chat in real-time
     */
    addMessageToChat(data) {
        const container = document.getElementById('chat-messages');
        if (!container) return;

        const isSent = data.sender.id === this.currentUser.id;
        const senderName = data.sender.first_name || data.sender.username;

        const messageHtml = `
            <div class="message ${isSent ? 'sent' : 'received'}">
                <div class="message-avatar">${senderName.charAt(0)}</div>
                <div class="message-content">
                    <div class="message-bubble">${data.message.content || ''}</div>
                    <div class="message-time">${this.formatTime(data.timestamp || new Date().toISOString())}</div>
                </div>
            </div>
        `;

        container.insertAdjacentHTML('beforeend', messageHtml);
        container.scrollTop = container.scrollHeight;
    }

    /**
     * Show typing indicator
     */
    showTypingIndicator(user, isTyping) {
        // TODO: Implement typing indicator UI
        console.log(`${user} is ${isTyping ? 'typing' : 'stopped typing'}...`);
    }

    /**
     * Load chat messages
     */
    async loadChatMessages(chatId) {
        try {
            const response = await api.getChatMessages(chatId);
            const messages = Array.isArray(response) ? response : (response.results || []);
            this.renderChatMessages(messages);
        } catch (error) {
            console.error('Failed to load messages:', error);
        }
    }

    /**
     * Render chat messages
     */
    renderChatMessages(messages) {
        const container = document.getElementById('chat-messages');

        if (messages.length === 0) {
            container.innerHTML = `
                <div style="text-align: center; padding: 40px; color: var(--text-helper);">
                    <p>لا توجد رسائل</p>
                    <p style="font-size: 0.9rem; margin-top: 8px;">ابدأ المحادثة بإرسال رسالة</p>
                </div>
            `;
            return;
        }

        container.innerHTML = messages.map(msg => {
            const isSent = msg.sender.id === this.currentUser.id;
            const senderName = msg.sender.first_name || msg.sender.username;

            let messageContent = '';

            // Handle different message types
            if (msg.message_type === 'audio' && msg.media_file) {
                messageContent = `
                    <div class="message-audio">
                        <audio controls>
                            <source src="${msg.media_file}" type="audio/webm">
                            <source src="${msg.media_file}" type="audio/mpeg">
                            متصفحك لا يدعم تشغيل الصوت
                        </audio>
                    </div>
                `;
            } else if (msg.message_type === 'image' && msg.media_file) {
                messageContent = `
                    <img src="${msg.media_file}" alt="صورة" style="max-width: 200px; border-radius: 8px; cursor: pointer;" onclick="window.open('${msg.media_file}', '_blank')">
                    ${msg.content && msg.content !== 'صورة' ? `<p style="margin-top: 8px;">${msg.content}</p>` : ''}
                `;
            } else if (msg.message_type === 'video' && msg.media_file) {
                messageContent = `
                    <video controls style="max-width: 200px; border-radius: 8px;">
                        <source src="${msg.media_file}" type="video/mp4">
                        متصفحك لا يدعم تشغيل الفيديو
                    </video>
                    ${msg.content && msg.content !== 'فيديو' ? `<p style="margin-top: 8px;">${msg.content}</p>` : ''}
                `;
            } else if (msg.message_type === 'file' && msg.media_file) {
                const fileName = msg.content || 'ملف';
                messageContent = `
                    <div style="display: flex; align-items: center; gap: 12px; padding: 8px; background: rgba(255,255,255,0.1); border-radius: 8px;">
                        <div style="font-size: 24px;">📄</div>
                        <div style="flex: 1;">
                            <div style="font-weight: 600;">${fileName}</div>
                            <a href="${msg.media_file}" download="${fileName}" style="color: var(--primary-gold); text-decoration: none; font-size: 0.9rem;">
                                تحميل ⬇
                            </a>
                        </div>
                    </div>
                `;
            } else {
                messageContent = msg.content || '';
            }

            return `
                <div class="message ${isSent ? 'sent' : 'received'}">
                    <div class="message-avatar">${senderName.charAt(0)}</div>
                    <div class="message-content">
                        <div class="message-bubble">${messageContent}</div>
                        <div class="message-time">${this.formatTime(msg.created_at)}</div>
                    </div>
                </div>
            `;
        }).join('');

        // Scroll to bottom
        container.scrollTop = container.scrollHeight;
    }

    /**
     * Send message
     */
    async sendMessage() {
        const input = document.getElementById('message-input');
        const content = input.value.trim();

        if (!content || !this.currentChat) {
            console.log('Cannot send: content or chat missing', {content, chat: this.currentChat});
            return;
        }

        try {
            console.log('Sending message:', content, 'to chat:', this.currentChat.id);

            // Send via API (saves to database)
            const response = await api.sendMessage(this.currentChat.id, {
                message_type: 'text',
                content: content
            });

            console.log('Message sent successfully:', response);

            input.value = '';

            // Send via WebSocket for real-time delivery
            if (this.chatSocket && this.chatSocket.readyState === WebSocket.OPEN) {
                this.chatSocket.send(JSON.stringify({
                    type: 'chat_message',
                    message: response,
                    sender: {
                        id: this.currentUser.id,
                        first_name: this.currentUser.first_name,
                        username: this.currentUser.username
                    },
                    message_id: response.id,
                    timestamp: response.created_at
                }));
            }

        } catch (error) {
            console.error('Failed to send message:', error);
            this.showToast('فشل إرسال الرسالة: ' + (error.message || 'خطأ غير معروف'), 'error');
        }
    }

    /**
     * Handle file attach
     */
    handleFileAttach(event) {
        const files = event.target.files;
        if (files.length === 0) return;

        this.selectedFiles = Array.from(files);
        this.showFilePreview();

        // Reset file input
        event.target.value = '';
    }

    /**
     * Show file preview overlay
     */
    showFilePreview() {
        if (this.selectedFiles.length === 0) return;

        const overlay = document.getElementById('file-preview-overlay');
        const content = document.getElementById('file-preview-content');

        content.innerHTML = '';

        this.selectedFiles.forEach((file, index) => {
            const fileType = file.type.split('/')[0];

            if (fileType === 'image') {
                // Image preview
                const img = document.createElement('img');
                img.className = 'file-preview-item';
                img.src = URL.createObjectURL(file);
                content.appendChild(img);
            } else if (fileType === 'video') {
                // Video preview
                const video = document.createElement('video');
                video.className = 'file-preview-item';
                video.src = URL.createObjectURL(file);
                video.controls = true;
                content.appendChild(video);
            } else {
                // Generic file info
                const fileInfo = document.createElement('div');
                fileInfo.className = 'file-info';
                fileInfo.innerHTML = `
                    <div class="file-icon">📄</div>
                    <div class="file-details">
                        <div class="file-name">${file.name}</div>
                        <div class="file-size">${this.formatFileSize(file.size)}</div>
                    </div>
                `;
                content.appendChild(fileInfo);
            }
        });

        overlay.classList.add('active');
        document.getElementById('file-caption-input').value = '';
        document.getElementById('file-caption-input').focus();
    }

    /**
     * Cancel file attachment
     */
    cancelFileAttachment() {
        this.selectedFiles = [];
        document.getElementById('file-preview-overlay').classList.remove('active');
    }

    /**
     * Send file attachment
     */
    async sendFileAttachment() {
        if (this.selectedFiles.length === 0 || !this.currentChat) return;

        const caption = document.getElementById('file-caption-input').value.trim();

        try {
            for (const file of this.selectedFiles) {
                const formData = new FormData();

                // Determine message type based on file type
                const fileType = file.type.split('/')[0];
                let messageType = 'file';
                if (fileType === 'image') messageType = 'image';
                else if (fileType === 'video') messageType = 'video';
                else if (fileType === 'audio') messageType = 'audio';

                formData.append('message_type', messageType);
                formData.append('content', caption || file.name);
                formData.append('media_file', file);

                // Send to API
                const response = await fetch(`/api/chats/chats/${this.currentChat.id}/send_message/`, {
                    method: 'POST',
                    headers: {
                        'Authorization': `Bearer ${localStorage.getItem('access_token')}`
                    },
                    body: formData
                });

                if (!response.ok) {
                    throw new Error('Failed to send file');
                }
            }

            this.showToast('تم إرسال الملف بنجاح', 'success');
            this.cancelFileAttachment();
            this.loadChatMessages(this.currentChat.id);

        } catch (error) {
            console.error('Failed to send file:', error);
            this.showToast('فشل إرسال الملف', 'error');
        }
    }

    /**
     * Format file size
     */
    formatFileSize(bytes) {
        if (bytes === 0) return '0 Bytes';
        const k = 1024;
        const sizes = ['Bytes', 'KB', 'MB', 'GB'];
        const i = Math.floor(Math.log(bytes) / Math.log(k));
        return Math.round(bytes / Math.pow(k, i) * 100) / 100 + ' ' + sizes[i];
    }

    /**
     * Handle voice record
     */
    async handleVoiceRecord() {
        try {
            // Request microphone permission
            const stream = await navigator.mediaDevices.getUserMedia({ audio: true });

            // Show recording overlay
            document.getElementById('voice-recording-overlay').classList.add('active');

            // Initialize MediaRecorder
            this.mediaRecorder = new MediaRecorder(stream);
            this.audioChunks = [];

            this.mediaRecorder.ondataavailable = (event) => {
                this.audioChunks.push(event.data);
            };

            this.mediaRecorder.onstop = () => {
                stream.getTracks().forEach(track => track.stop());
            };

            // Start recording
            this.mediaRecorder.start();
            this.recordingStartTime = Date.now();

            // Update timer
            this.recordingInterval = setInterval(() => {
                const elapsed = Math.floor((Date.now() - this.recordingStartTime) / 1000);
                const minutes = Math.floor(elapsed / 60).toString().padStart(2, '0');
                const seconds = (elapsed % 60).toString().padStart(2, '0');
                document.getElementById('recording-time').textContent = `${minutes}:${seconds}`;
            }, 1000);

        } catch (error) {
            console.error('Failed to start recording:', error);
            if (error.name === 'NotAllowedError') {
                this.showToast('الرجاء السماح بالوصول إلى الميكروفون', 'error');
            } else if (error.name === 'NotFoundError') {
                this.showToast('تعذر العثور على جهاز الميكروفون', 'error');
            } else {
                this.showToast('فشل بدء التسجيل: ' + error.message, 'error');
            }
        }
    }

    /**
     * Cancel voice recording
     */
    cancelVoiceRecording() {
        if (this.mediaRecorder && this.mediaRecorder.state !== 'inactive') {
            this.mediaRecorder.stop();
        }

        clearInterval(this.recordingInterval);
        this.audioChunks = [];
        document.getElementById('voice-recording-overlay').classList.remove('active');
        document.getElementById('recording-time').textContent = '00:00';
    }

    /**
     * Send voice recording
     */
    async sendVoiceRecording() {
        if (!this.mediaRecorder || !this.currentChat) return;

        // Stop recording
        this.mediaRecorder.stop();
        clearInterval(this.recordingInterval);

        // Wait for the recording to finish
        await new Promise(resolve => {
            this.mediaRecorder.onstop = () => {
                this.mediaRecorder.stream.getTracks().forEach(track => track.stop());
                resolve();
            };
        });

        // Create audio blob
        const audioBlob = new Blob(this.audioChunks, { type: 'audio/webm' });

        // Hide overlay
        document.getElementById('voice-recording-overlay').classList.remove('active');
        document.getElementById('recording-time').textContent = '00:00';

        try {
            // Create FormData to upload audio
            const formData = new FormData();
            formData.append('message_type', 'audio');
            formData.append('content', 'رسالة صوتية');
            formData.append('media_file', audioBlob, 'voice-message.webm');

            // Send to API
            const response = await fetch(`/api/chats/chats/${this.currentChat.id}/send_message/`, {
                method: 'POST',
                headers: {
                    'Authorization': `Bearer ${localStorage.getItem('access_token')}`
                },
                body: formData
            });

            if (!response.ok) {
                throw new Error('Failed to send voice message');
            }

            this.showToast('تم إرسال الرسالة الصوتية', 'success');
            this.loadChatMessages(this.currentChat.id);

        } catch (error) {
            console.error('Failed to send voice message:', error);
            console.error('Error details:', error.message);
            console.error('Error stack:', error.stack);
            if (error.response) {
                console.error('Server response:', error.response);
            }
            this.showToast('فشل إرسال الرسالة الصوتية: ' + (error.message || 'خطأ غير معروف'), 'error');
        }

        this.audioChunks = [];
    }

    /**
     * Back to chats list or community (depending on where chat was opened from)
     */
    backToChats() {
        this.currentChat = null;

        // Check where the chat was opened from
        if (this.chatOpenedFrom === 'community' && this.currentCommunity) {
            // Navigate back to community detail page
            document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
            document.getElementById('community-detail-page').classList.add('active');
        } else {
            // Navigate back to chats page
            document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
            document.getElementById('chats-page').classList.add('active');
        }

        // Reset the flag
        this.chatOpenedFrom = null;
    }

    /**
     * Show add group modal
     */
    showAddGroupModal() {
        if (!this.currentCommunity) {
            this.showToast('الرجاء اختيار مجتمع أولاً', 'error');
            return;
        }
        this.openModal('add-group-modal');
        document.getElementById('group-name').value = '';
        document.getElementById('group-description').value = '';
    }

    /**
     * Submit group form
     */
    async submitGroupForm() {
        const name = document.getElementById('group-name').value.trim();
        const description = document.getElementById('group-description').value.trim();

        if (!name) {
            alert('الرجاء إدخال اسم المجموعة');
            return;
        }

        if (!this.currentCommunity) {
            this.showToast('خطأ: لا يوجد مجتمع محدد', 'error');
            return;
        }

        try {
            await api.createGroup({
                name,
                description,
                community: this.currentCommunity.id
            });
            this.closeModal('add-group-modal');
            this.showToast('تم إنشاء المجموعة بنجاح!', 'success');
            this.loadCommunityGroups(this.currentCommunity.id);
        } catch (error) {
            this.showToast('فشل إنشاء المجموعة: ' + error.message, 'error');
        }
    }

    /**
     * Show delete group confirmation
     */
    showDeleteGroupConfirm(id, name) {
        this.showConfirmModal(
            'حذف المجموعة',
            `هل أنت متأكد من حذف المجموعة "${name}"؟\n\nسيتم حذف جميع المحادثات والمهام المرتبطة بها.`,
            () => this.deleteGroup(id)
        );
    }

    /**
     * Delete group (Admin only)
     */
    async deleteGroup(id) {
        try {
            await api.deleteGroup(id);
            this.showToast('تم حذف المجموعة بنجاح!', 'success');

            // Reload groups for current community
            if (this.currentCommunity) {
                this.loadCommunityGroups(this.currentCommunity.id);
            }
        } catch (error) {
            this.showToast('فشل حذف المجموعة: ' + (error.message || 'خطأ غير معروف'), 'error');
        }
    }

    /**
     * Show edit group modal
     */
    showEditGroupModal(id, name, description) {
        this.editingGroupId = id;
        document.getElementById('edit-group-name').value = name;
        document.getElementById('edit-group-description').value = description;
        this.openModal('edit-group-modal');
    }

    /**
     * Submit edit group form
     */
    async submitEditGroupForm() {
        const name = document.getElementById('edit-group-name').value.trim();
        const description = document.getElementById('edit-group-description').value.trim();

        if (!name) {
            this.showToast('الرجاء إدخال اسم المجموعة', 'error');
            return;
        }

        try {
            await api.updateGroup(this.editingGroupId, { name, description });
            this.closeModal('edit-group-modal');
            this.showToast('تم تحديث المجموعة بنجاح!', 'success');

            // Reload groups for current community
            if (this.currentCommunity) {
                this.loadCommunityGroups(this.currentCommunity.id);
            }
        } catch (error) {
            this.showToast('فشل تحديث المجموعة: ' + (error.message || 'خطأ غير معروف'), 'error');
        }
    }

    /**
     * Show manage group members modal
     */
    async showManageGroupMembersModal(id, name) {
        this.managingGroupId = id;
        this.openModal('manage-group-members-modal');

        try {
            // Get all users and group members
            const [usersResponse, members] = await Promise.all([
                api.getUsers(),
                api.getGroupMembers(id)
            ]);

            // Handle paginated response or direct array
            const allUsers = Array.isArray(usersResponse) ? usersResponse : (usersResponse.results || []);

            this.renderGroupMembers(allUsers, members);
        } catch (error) {
            console.error('Error loading group members:', error);
            this.showToast('فشل تحميل الأعضاء: ' + (error.message || 'خطأ غير معروف'), 'error');
        }
    }

    /**
     * Render group members list (all users with add/kick buttons)
     */
    renderGroupMembers(allUsers, members) {
        const container = document.getElementById('group-members-manage-list');
        const isAdmin = (this.currentUser.role || '').toUpperCase() === 'ADMIN';

        if (!allUsers || allUsers.length === 0) {
            container.innerHTML = '<p style="text-align: center; color: var(--text-secondary); padding: 20px;">لا يوجد مستخدمين</p>';
            return;
        }

        // Create a Set of member IDs for quick lookup
        const memberIds = new Set(members.map(m => m.id));

        container.innerHTML = allUsers.map(user => {
            const isMember = memberIds.has(user.id);
            const isCurrentUser = user.id === this.currentUser.id;

            return `
                <div class="card" style="margin-bottom: 12px;">
                    <div style="display: flex; align-items: center; gap: 12px;">
                        <div style="width: 40px; height: 40px; border-radius: 50%; background: var(--primary-gold-light); display: flex; align-items: center; justify-content: center; font-size: 1.2rem; font-weight: 700; color: var(--primary-gold);">
                            ${(user.first_name || user.username).charAt(0).toUpperCase()}
                        </div>
                        <div style="flex: 1;">
                            <h4 style="font-size: 1rem; font-weight: 600; margin-bottom: 2px;">
                                ${user.first_name ? `${user.first_name} ${user.last_name || ''}` : user.username}
                            </h4>
                            <p style="font-size: 0.85rem; color: var(--text-secondary);">
                                @${user.username}
                                ${isMember ? '<span style="color: var(--primary-gold); margin-right: 8px;">• عضو</span>' : ''}
                            </p>
                        </div>
                        ${!isCurrentUser && isAdmin ? (
                            isMember ? `
                                <button onclick="app.kickGroupMemberById(${user.id})"
                                        class="btn btn-danger" style="padding: 8px 16px; font-size: 0.9rem;">
                                    طرد
                                </button>
                            ` : `
                                <button onclick="app.addGroupMemberById(${user.id})"
                                        class="btn btn-primary" style="padding: 8px 16px; font-size: 0.9rem;">
                                    إضافة
                                </button>
                            `
                        ) : isCurrentUser ? `
                            <span style="color: var(--text-helper); font-size: 0.85rem;">أنت</span>
                        ` : isMember ? `
                            <span style="color: var(--primary-gold); font-size: 0.85rem;">عضو</span>
                        ` : ''}
                    </div>
                </div>
            `;
        }).join('');
    }

    /**
     * Add member to group by ID
     */
    async addGroupMemberById(userId) {
        try {
            await api.addGroupMember(this.managingGroupId, userId);
            this.showToast('تم إضافة العضو بنجاح!', 'success');

            // Reload members
            const [usersResponse, members] = await Promise.all([
                api.getUsers(),
                api.getGroupMembers(this.managingGroupId)
            ]);
            const allUsers = Array.isArray(usersResponse) ? usersResponse : (usersResponse.results || []);
            this.renderGroupMembers(allUsers, members);
        } catch (error) {
            console.error('Error adding group member:', error);
            this.showToast('فشل إضافة العضو: ' + (error.message || 'خطأ غير معروف'), 'error');
        }
    }

    /**
     * Kick member from group by ID
     */
    async kickGroupMemberById(userId) {
        try {
            await api.kickGroupMember(this.managingGroupId, userId);
            this.showToast('تم طرد العضو بنجاح!', 'success');

            // Reload members
            const [usersResponse, members] = await Promise.all([
                api.getUsers(),
                api.getGroupMembers(this.managingGroupId)
            ]);
            const allUsers = Array.isArray(usersResponse) ? usersResponse : (usersResponse.results || []);
            this.renderGroupMembers(allUsers, members);
        } catch (error) {
            console.error('Error kicking group member:', error);
            this.showToast('فشل طرد العضو: ' + (error.message || 'خطأ غير معروف'), 'error');
        }
    }

    /**
     * Format time for messages
     */
    formatTime(dateString) {
        const date = new Date(dateString);
        const now = new Date();
        const diff = now - date;
        const hours = date.getHours().toString().padStart(2, '0');
        const minutes = date.getMinutes().toString().padStart(2, '0');

        if (diff < 86400000) { // Less than 24 hours
            return `${hours}:${minutes}`;
        } else {
            return `${date.getDate()}/${date.getMonth() + 1} ${hours}:${minutes}`;
        }
    }

    viewTask(id) {
        console.log('View task:', id);
    }
}

// Initialize app when DOM is ready
document.addEventListener('DOMContentLoaded', () => {
    window.app = new KamaChat();
});


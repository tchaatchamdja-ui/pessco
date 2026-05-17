/**
 * PESSCO Shell - Portal screen, module loader, navigation
 * Includes: Gestion des Accès, Paramètres, Profil pages
 */

window.PESSCO = {
    currentModule: null,
    currentPortalPage: null, // 'acces' | 'parametres' | 'profil' | null
    portalSubPage: '',
    user: null,
    lang: localStorage.getItem('pr_lang') || 'fr',
    theme: localStorage.getItem('pr_theme') || 'blue-dark',
    sharedData: {},
    portalSidebarCollapsed: false,
    portalNotifOpen: false,
    notifications: [] // {id, type, message, date, read, module}
};

// ── Shell Icons ──
const SHELL_ICONS = {
    plus: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>',
    edit: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>',
    eye: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>',
    refresh: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="23 4 23 10 17 10"/><path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10"/></svg>',
    user: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>',
    close: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>',
    check: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="20 6 9 17 4 12"/></svg>',
    back: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M19 12H5"/><polyline points="12 19 5 12 12 5"/></svg>',
    delete: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>',
    camera: '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/><circle cx="12" cy="13" r="4"/></svg>',
    settings: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>',
    lock: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="11" width="18" height="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>',
    userProfile: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>',
    bell: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/></svg>',
    chevron: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="15 18 9 12 15 6"/></svg>',
    home: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/></svg>',
    logout: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/></svg>',
    menu: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="3" y1="12" x2="21" y2="12"/><line x1="3" y1="6" x2="21" y2="6"/><line x1="3" y1="18" x2="21" y2="18"/></svg>',
};

// ── Module Registry ──
const MODULES = [
    {
        id: 'profil-risque',
        icon: `<svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5">
            <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>
            <path d="M9 12l2 2 4-4" stroke-width="2"/>
        </svg>`,
        titleKey: 'mod_profil_risque',
        descKey: 'mod_profil_desc',
        available: true,
        css: '/modules/profil_risque/static/css/styles.css',
        js: ['/modules/profil_risque/static/js/utils.js', '/modules/profil_risque/static/js/app.js'],
        color: '#2563eb',
        roleKey: 'role_m1'
    },
    {
        id: 'planification',
        icon: `<svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5">
            <rect x="3" y="4" width="18" height="18" rx="2"/>
            <line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/>
            <line x1="3" y1="10" x2="21" y2="10"/>
            <path d="M8 14h.01M12 14h.01M16 14h.01M8 18h.01M12 18h.01" stroke-width="2"/>
        </svg>`,
        titleKey: 'mod_planification',
        descKey: 'mod_planification_desc',
        available: true,
        css: ['/modules/profil_risque/static/css/styles.css', '/modules/planification/static/css/planification.css'],
        js: ['/modules/planification/static/js/app.js'],
        color: '#059669',
        roleKey: 'role_m2'
    },
    {
        id: 'execution',
        icon: `<svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5">
            <path d="M9 5H7a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2h-2"/>
            <rect x="9" y="3" width="6" height="4" rx="1"/>
            <path d="M9 14l2 2 4-4" stroke-width="2"/>
        </svg>`,
        titleKey: 'mod_execution',
        descKey: 'mod_execution_desc',
        available: true,
        css: ['/modules/profil_risque/static/css/styles.css', '/modules/execution/static/css/execution.css'],
        js: ['/modules/execution/static/js/app.js'],
        color: '#d97706',
        roleKey: 'role_m3'
    },
    {
        id: 'suivi',
        icon: `<svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5">
            <path d="M22 12h-4l-3 9L9 3l-3 9H2"/>
        </svg>`,
        titleKey: 'mod_suivi',
        descKey: 'mod_suivi_desc',
        available: false,
        color: '#dc2626',
        roleKey: 'role_m4'
    }
];

// Role options per module
const ROLE_OPTIONS = {
    role_m1: ['M1_Non Autorisé', 'M1_Consultation', 'M1_Contributeur', 'M1_Validateur', 'M1_Administrateur'],
    role_m2: ['M2_Non Autorisé', 'M2_Consultation', 'M2_Contributeur', 'M2_Validateur', 'M2_Administrateur'],
    role_m3: ['M3_Non Autorisé', 'M3_Consultation', 'M3_Contributeur', 'M3_Validateur', 'M3_Administrateur', 'M3_Prestataire'],
    role_m4: ['M4_Non Autorisé', 'M4_Consultation', 'M4_Contributeur', 'M4_Validateur', 'M4_Administrateur']
};

// ── Shell Initialization ──
async function initShell() {
    const token = localStorage.getItem('pr_token');
    const userStr = localStorage.getItem('pr_user');
    if (!token || !userStr) {
        window.location.href = '/login';
        return;
    }
    try {
        PESSCO.user = JSON.parse(userStr);
    } catch {
        window.location.href = '/login';
        return;
    }
    document.documentElement.setAttribute('data-theme', PESSCO.theme);
    await loadSharedData();
    // Populate bell notifications (non-blocking for the initial render)
    _generatePortalNotifications().then(() => {
        const header = document.querySelector('.portal-header');
        if (header) header.outerHTML = portalHeaderHtml();
    });
    renderShell();
}

// ── Render Shell ──
function renderShell() {
    const app = document.getElementById('app');
    if (PESSCO.currentModule) {
        // Module is loaded - don't re-render
        return;
    } else if (PESSCO.currentPortalPage) {
        renderPortalPage(app);
    } else {
        renderPortal(app);
    }
}

// ── Portal Sidebar (shared) ──
function portalSidebarHtml() {
    const aac = PESSCO.sharedData.aac || {};
    const isAdmin = PESSCO.user?.role === 'Administrateur';
    const collapsed = PESSCO.portalSidebarCollapsed;
    const currentPage = PESSCO.currentPortalPage;

    const navItems = [
        { id: null, icon: SHELL_ICONS.home, label: pt('home'), always: true },
    ];
    if (isAdmin) {
        navItems.push({ id: 'acces', icon: SHELL_ICONS.lock, label: pt('access_mgmt'), always: false });
        navItems.push({ id: 'parametres', icon: SHELL_ICONS.settings, label: pt('parameters'), always: false });
    }
    navItems.push({ id: 'profil', icon: SHELL_ICONS.userProfile, label: pt('profile'), always: true });

    const navHtml = navItems.map(item => `
        <button class="portal-nav-btn ${currentPage === item.id ? 'active' : ''}" onclick="${item.id ? `openPortalPage('${item.id}')` : 'backToPortalHome()'}" title="${item.label}">
            ${item.icon} <span>${item.label}</span>
        </button>
    `).join('');

    return `
    <aside class="portal-sidebar ${collapsed ? 'collapsed' : ''}">
        ${aac.logo_data ? `
        <div class="portal-sidebar-logo">
            <img src="${aac.logo_data}" alt="Logo">
        </div>` : ''}
        <button class="portal-sidebar-toggle" onclick="togglePortalSidebar()" title="Toggle">
            ${SHELL_ICONS.chevron}
        </button>
        <nav class="portal-sidebar-nav">
            <div class="portal-sidebar-section">${pt('portal_title')}</div>
            ${navHtml}
        </nav>
        <div class="portal-sidebar-footer">
            <div class="portal-theme-selector">
                ${['blue-dark','orange-dark','violet','green','grey'].map(t =>
                    `<div class="theme-dot ${PESSCO.theme===t?'active':''}" onclick="setShellTheme('${t}')" data-theme="${t}" title="${t}"></div>`
                ).join('')}
            </div>
            <div class="portal-lang-selector">
                ${['fr','en','pt'].map(l =>
                    `<button class="lang-btn ${PESSCO.lang===l?'active':''}" onclick="setShellLang('${l}')">${l.toUpperCase()}</button>`
                ).join('')}
            </div>
            <button class="portal-nav-btn" onclick="shellLogout()" title="${pt('logout')}" style="border-left:none;color:rgba(255,255,255,.6);">
                ${SHELL_ICONS.logout} <span>${pt('logout')}</span>
            </button>
        </div>
    </aside>
    <div class="portal-sidebar-backdrop" onclick="togglePortalMobileSidebar()"></div>`;
}

// ── Portal Header (slim top bar) ──
function portalHeaderHtml() {
    const userName = PESSCO.user?.nom || '';
    const initials = (userName || 'U').split(' ').map(w => w[0]).join('').substring(0, 2).toUpperCase();
    // Only unread notifications are shown. When marked as read, an item disappears from the list.
    const visibleNotifs = PESSCO.notifications.filter(n => !n.read);
    const unreadCount = visibleNotifs.length;
    return `
    <header class="portal-header">
        <div class="portal-header-left">
            <button class="portal-mobile-menu-btn" onclick="togglePortalMobileSidebar()">${SHELL_ICONS.menu}</button>
            <span class="portal-header-brand">
                <span class="portal-header-brand-sigle">PESSCO</span>
                <span class="portal-header-brand-sep">|</span>
                <span class="portal-header-brand-tagline">Plateforme de Planification, d'Exécution et de Suivi de la Surveillance Continue</span>
            </span>
        </div>
        <div class="portal-header-right">
            <span class="portal-welcome">${pt('welcome')}, <strong>${userName}</strong></span>
            <div class="portal-notif-bell" onclick="togglePortalNotifPanel()" title="${pt('notifications')}" style="position:relative;">
                ${SHELL_ICONS.bell}
                ${unreadCount > 0 ? `<span class="portal-notif-badge">${unreadCount}</span>` : ''}
                <div class="portal-notif-panel" id="portalNotifPanel" style="display:${PESSCO.portalNotifOpen ? 'block' : 'none'};">
                    <div class="portal-notif-panel-header">
                        <span>${pt('notifications')}</span>
                        ${unreadCount > 0 ? `<button onclick="markAllPortalNotifsRead(event)">${pt('mark_all_read')}</button>` : ''}
                    </div>
                    <div class="portal-notif-list">
                        ${visibleNotifs.length === 0 ? `<div class="portal-notif-empty">${pt('no_notifications')}</div>` :
                        visibleNotifs.slice(0, 20).map(n => {
                            const sev = n.severity || '';
                            const msgColor = sev === 'overdue' ? '#b91c1c' : (sev === 'red' ? '#dc2626' : (sev === 'orange' ? '#ea580c' : ''));
                            const msgWeight = sev === 'overdue' ? '700' : '';
                            const msgStyle = (msgColor || msgWeight) ? `color:${msgColor};${msgWeight ? `font-weight:${msgWeight};` : ''}` : '';
                            return `
                            <div class="portal-notif-item unread" onclick="handlePortalNotifClick('${n.id}', event)">
                                <div class="portal-notif-dot"${msgColor ? ` style="background:${msgColor};"` : ''}></div>
                                <div class="portal-notif-text">
                                    <strong style="${msgStyle}">${n.message}</strong>
                                    <small>${n.date || ''} &middot; ${n.module || ''}</small>
                                </div>
                                <button class="portal-notif-mark" onclick="dismissPortalNotif('${n.id}', event)" title="${pt('mark_as_read') || 'Marquer comme lu'}" style="background:none;border:none;cursor:pointer;color:var(--text-muted);padding:0.1rem 0.3rem;border-radius:4px;display:flex;align-items:center;justify-content:center;flex-shrink:0;" onmouseover="this.style.background='rgba(0,0,0,0.06)';this.style.color='var(--primary)';" onmouseout="this.style.background='none';this.style.color='var(--text-muted)';">
                                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>
                                </button>
                            </div>
                        `;}).join('')}
                    </div>
                </div>
            </div>
            <div class="portal-user-info">
                <div class="portal-user-avatar">${initials}</div>
                <span class="portal-user-name">${userName}</span>
            </div>
        </div>
    </header>`;
}

// ── Render Portal Home ──
function renderPortal(container) {
    const aac = PESSCO.sharedData.aac || {};
    const isAdmin = PESSCO.user?.role === 'Administrateur';
    const collapsed = PESSCO.portalSidebarCollapsed;

    // Filter modules: only show those the user has access to (hide blocked ones entirely).
    const visibleModules = MODULES.filter(m => {
        if (isAdmin) return true;
        const userModRole = PESSCO.user?.[m.roleKey] || '';
        const isBlocked = userModRole.includes('Non Autorisé') || !userModRole;
        return !isBlocked || !m.available;
    });

    const modulesHtml = visibleModules.map(m => {
        const isDisabled = !m.available;
        return `
        <div class="portal-card ${isDisabled ? 'disabled' : ''}" onclick="${!isDisabled ? `openModule('${m.id}')` : ''}" style="--module-color: ${m.color}">
            <div class="portal-card-icon" style="color: ${m.color}">${m.icon}</div>
            <h3 class="portal-card-title">${pt(m.titleKey)}</h3>
            <p class="portal-card-desc">${pt(m.descKey)}</p>
            ${!m.available ? `<span class="portal-card-badge">${pt('coming_soon')}</span>` : ''}
        </div>`;
    }).join('');

    container.innerHTML = `
    <div class="portal-wrapper ${collapsed ? 'sidebar-collapsed' : ''}">
        ${portalSidebarHtml()}
        <div class="portal-body">
            ${portalHeaderHtml()}
            <main class="portal-main">
                <div class="portal-skyfx" aria-hidden="true">
                    <svg class="portal-plane portal-plane--1" viewBox="0 0 64 64">
                        <path d="M2 34 L26 30 L44 14 L50 14 L38 32 L56 32 L62 26 L64 28 L58 36 L38 36 L50 54 L44 54 L26 38 L2 38 Z" fill="currentColor"/>
                    </svg>
                    <svg class="portal-plane portal-plane--2" viewBox="0 0 64 64">
                        <path d="M2 34 L26 30 L44 14 L50 14 L38 32 L56 32 L62 26 L64 28 L58 36 L38 36 L50 54 L44 54 L26 38 L2 38 Z" fill="currentColor"/>
                    </svg>
                    <svg class="portal-plane portal-plane--3" viewBox="0 0 64 64">
                        <path d="M2 34 L26 30 L44 14 L50 14 L38 32 L56 32 L62 26 L64 28 L58 36 L38 36 L50 54 L44 54 L26 38 L2 38 Z" fill="currentColor"/>
                    </svg>

                    <!-- Hélicoptères : corps + poutre de queue + pales rotatives -->
                    <div class="portal-heli portal-heli--1">
                        <svg class="portal-heli-body" viewBox="0 0 120 60">
                            <!-- Cabine + poutre de queue -->
                            <path d="M18 34 Q18 20 38 20 L60 20 Q72 20 76 30 L100 32 L104 34 L100 36 L76 38 Q72 46 60 46 L38 46 Q18 46 18 34 Z" fill="currentColor"/>
                            <!-- Dérive verticale de queue -->
                            <path d="M100 30 L110 24 L112 30 L102 34 Z" fill="currentColor"/>
                            <!-- Patins -->
                            <rect x="26" y="50" width="40" height="2" fill="currentColor"/>
                            <line x1="32" y1="46" x2="32" y2="50" stroke="currentColor" stroke-width="1.5"/>
                            <line x1="58" y1="46" x2="58" y2="50" stroke="currentColor" stroke-width="1.5"/>
                            <!-- Mât rotor -->
                            <rect x="44" y="14" width="4" height="8" fill="currentColor"/>
                        </svg>
                        <svg class="portal-heli-rotor" viewBox="-40 -4 80 8">
                            <rect x="-38" y="-1.5" width="76" height="3" rx="1.5" fill="currentColor"/>
                        </svg>
                        <svg class="portal-heli-tailrotor" viewBox="-10 -10 20 20">
                            <rect x="-9" y="-1" width="18" height="2" rx="1" fill="currentColor"/>
                        </svg>
                    </div>
                    <div class="portal-heli portal-heli--2">
                        <svg class="portal-heli-body" viewBox="0 0 120 60">
                            <path d="M18 34 Q18 20 38 20 L60 20 Q72 20 76 30 L100 32 L104 34 L100 36 L76 38 Q72 46 60 46 L38 46 Q18 46 18 34 Z" fill="currentColor"/>
                            <path d="M100 30 L110 24 L112 30 L102 34 Z" fill="currentColor"/>
                            <rect x="26" y="50" width="40" height="2" fill="currentColor"/>
                            <line x1="32" y1="46" x2="32" y2="50" stroke="currentColor" stroke-width="1.5"/>
                            <line x1="58" y1="46" x2="58" y2="50" stroke="currentColor" stroke-width="1.5"/>
                            <rect x="44" y="14" width="4" height="8" fill="currentColor"/>
                        </svg>
                        <svg class="portal-heli-rotor" viewBox="-40 -4 80 8">
                            <rect x="-38" y="-1.5" width="76" height="3" rx="1.5" fill="currentColor"/>
                        </svg>
                        <svg class="portal-heli-tailrotor" viewBox="-10 -10 20 20">
                            <rect x="-9" y="-1" width="18" height="2" rx="1" fill="currentColor"/>
                        </svg>
                    </div>

                    <!-- Aéroport : terminal + piste au sol -->
                    <svg class="portal-airport" viewBox="0 0 400 120" preserveAspectRatio="xMidYEnd meet" aria-hidden="true">
                        <!-- Piste -->
                        <rect x="0" y="108" width="400" height="4" fill="currentColor" opacity="0.55"/>
                        <!-- Marques de piste -->
                        <g fill="currentColor" opacity="0.55">
                            <rect x="20" y="109" width="14" height="2"/>
                            <rect x="50" y="109" width="14" height="2"/>
                            <rect x="80" y="109" width="14" height="2"/>
                            <rect x="110" y="109" width="14" height="2"/>
                            <rect x="310" y="109" width="14" height="2"/>
                            <rect x="340" y="109" width="14" height="2"/>
                            <rect x="370" y="109" width="14" height="2"/>
                        </g>
                        <!-- Terminal : bâtiment principal bas et large -->
                        <path d="M140 108 L140 78 Q140 70 150 70 L250 70 Q260 70 260 78 L260 108 Z" fill="currentColor"/>
                        <!-- Extensions latérales (finger piers) -->
                        <rect x="110" y="92" width="35" height="16" fill="currentColor"/>
                        <rect x="255" y="92" width="38" height="16" fill="currentColor"/>
                        <!-- Toit courbé (verrière) -->
                        <path d="M150 70 Q200 54 250 70 L250 74 Q200 58 150 74 Z" fill="currentColor" opacity="0.85"/>
                        <!-- Fenêtres du terminal -->
                        <g fill="#fff" opacity="0.45">
                            <rect x="150" y="82" width="6" height="8"/>
                            <rect x="162" y="82" width="6" height="8"/>
                            <rect x="174" y="82" width="6" height="8"/>
                            <rect x="186" y="82" width="6" height="8"/>
                            <rect x="198" y="82" width="6" height="8"/>
                            <rect x="210" y="82" width="6" height="8"/>
                            <rect x="222" y="82" width="6" height="8"/>
                            <rect x="234" y="82" width="6" height="8"/>
                            <rect x="246" y="82" width="6" height="8"/>
                            <rect x="150" y="95" width="6" height="8"/>
                            <rect x="162" y="95" width="6" height="8"/>
                            <rect x="174" y="95" width="6" height="8"/>
                            <rect x="186" y="95" width="6" height="8"/>
                            <rect x="198" y="95" width="6" height="8"/>
                            <rect x="210" y="95" width="6" height="8"/>
                            <rect x="222" y="95" width="6" height="8"/>
                            <rect x="234" y="95" width="6" height="8"/>
                            <rect x="246" y="95" width="6" height="8"/>
                        </g>
                    </svg>

                    <!-- Tour de contrôle : mât + cabine vitrée + antenne -->
                    <svg class="portal-tower" viewBox="0 0 80 200" preserveAspectRatio="xMidYEnd meet" aria-hidden="true">
                        <!-- Base évasée -->
                        <path d="M26 200 L54 200 L50 180 L30 180 Z" fill="currentColor"/>
                        <!-- Mât vertical -->
                        <rect x="35" y="60" width="10" height="122" fill="currentColor"/>
                        <!-- Cabine vitrée (tronconique) -->
                        <path d="M20 60 L60 60 L56 42 L24 42 Z" fill="currentColor"/>
                        <!-- Vitrage -->
                        <rect x="25" y="46" width="30" height="10" fill="#fff" opacity="0.45"/>
                        <!-- Toit -->
                        <path d="M22 42 L58 42 L54 34 L26 34 Z" fill="currentColor" opacity="0.85"/>
                        <!-- Antenne -->
                        <rect x="39" y="6" width="2" height="28" fill="currentColor"/>
                        <circle cx="40" cy="4" r="3" fill="currentColor"/>
                        <!-- Balise rouge clignotante -->
                        <circle class="portal-tower-beacon" cx="40" cy="4" r="3" fill="#ef4444"/>
                    </svg>
                </div>
                ${visibleModules.length ? `
                <h2 class="portal-section-title">${pt('portal_title')}</h2>
                <div class="portal-grid">
                    ${modulesHtml}
                </div>` : ''}

                <div class="portal-brand">
                    <div class="portal-brand-sigle">PESSCO</div>
                    <div class="portal-brand-rule"></div>
                    <div class="portal-brand-tagline">Plateforme de Planification, d'Exécution et de Suivi de la Surveillance Continue</div>
                </div>
            </main>
            <footer class="portal-footer">
                &copy; ${new Date().getFullYear()} ${aac.sigle || 'AAC'} / UEMOA - URSAC
            </footer>
        </div>
    </div>`;
}

// ── Open Portal Page ──
function openPortalPage(page) {
    PESSCO.currentPortalPage = page;
    PESSCO.portalSubPage = '';
    renderShell();
}

function backToPortalHome() {
    PESSCO.currentPortalPage = null;
    PESSCO.portalSubPage = '';
    renderShell();
}

// ── Render Portal Page ──
function renderPortalPage(container) {
    const aac = PESSCO.sharedData.aac || {};
    const collapsed = PESSCO.portalSidebarCollapsed;
    let content = '';
    switch (PESSCO.currentPortalPage) {
        case 'acces': content = renderShellAcces(); break;
        case 'parametres': content = renderShellParametres(); break;
        case 'profil': content = renderShellProfil(); break;
        default: content = '<div class="text-center">' + pt('no_data') + '</div>';
    }

    container.innerHTML = `
    <div class="portal-wrapper ${collapsed ? 'sidebar-collapsed' : ''}">
        ${portalSidebarHtml()}
        <div class="portal-body">
            ${portalHeaderHtml()}
            <main class="portal-main portal-page-content">
                ${content}
            </main>
            <footer class="portal-footer">
                &copy; ${new Date().getFullYear()} ${aac.sigle || 'AAC'} / UEMOA - URSAC
            </footer>
        </div>
    </div>`;

    // Post-render hooks
    if (PESSCO.currentPortalPage === 'acces') setTimeout(loadShellUsersTable, 50);
    if (PESSCO.currentPortalPage === 'profil') setTimeout(loadProfileData, 50);
}

// ══════════════════════════════════════
//  GESTION DES ACCÈS (Portal Level)
// ══════════════════════════════════════

function renderShellAcces() {
    return `
    <div class="portal-page-header">
        <h2>${pt('access_mgmt')}</h2>
        <div class="portal-page-actions">
            <input type="text" class="shell-input" id="shellUserSearch" placeholder="${pt('search')}" oninput="filterShellUsers()">
            <button class="shell-btn shell-btn-primary" onclick="openShellUserModal()" style="white-space:nowrap;flex-shrink:0;">${SHELL_ICONS.plus} ${pt('new_user')}</button>
        </div>
    </div>
    <div id="shellUsersTable"><div class="loading-spinner"></div></div>`;
}

let _shellUsersCache = [];

async function loadShellUsersTable() {
    try {
        _shellUsersCache = await api('/api/users');
        renderShellUsersFiltered();
    } catch (e) { console.error(e); }
}

function filterShellUsers() {
    renderShellUsersFiltered();
}

function renderShellUsersFiltered() {
    const el = document.getElementById('shellUsersTable');
    if (!el) return;
    const domaines = PESSCO.sharedData.domaines || [];
    const prestataires = PESSCO.sharedData.prestataires || [];
    const searchVal = (document.getElementById('shellUserSearch')?.value || '').toLowerCase();
    const users = _shellUsersCache.filter(u => !searchVal
        || (u.nom_utilisateur || u.nom || '').toLowerCase().includes(searchVal)
        || (u.nom || '').toLowerCase().includes(searchVal)
        || (u.prenom || '').toLowerCase().includes(searchVal)
        || (u.email || '').toLowerCase().includes(searchVal));

    // Helper : un mini-badge pour un rôle Mx. "Non Autorisé" => grisé compact,
    // sinon badge actif affichant la valeur (ex. "Administrateur").
    const roleBadge = (prefix, role) => {
        const r = role || (prefix + '_Non Autorisé');
        const na = r.includes('Non Autorisé');
        const label = r.replace(prefix + '_', '');
        const title = prefix + ' : ' + label;
        const cls = na ? 'badge-inactive' : 'badge-active';
        const text = na ? prefix : `${prefix}·${label}`;
        return `<span class="shell-badge ${cls}" title="${title}" style="font-size:0.65rem;padding:0.1rem 0.35rem;">${text}</span>`;
    };

    el.innerHTML = `<div class="shell-table-container">
        <style>
            .shell-users-table tbody tr { min-height: calc(4 * 1.4em + 0.8rem); }
            .shell-users-table tbody td { min-height: calc(4 * 1.4em + 0.8rem); height: calc(4 * 1.4em + 0.8rem); vertical-align: middle; padding-top: 0.5rem; padding-bottom: 0.5rem; }
        </style>
        <table class="shell-table shell-table-compact shell-users-table">
        <thead><tr>
            <th>${pt('username_label')}</th>
            <th>${pt('name')}</th>
            <th>${pt('email')}</th>
            <th>${pt('password')}</th>
            <th>Rôles</th>
            <th>${pt('prestataire')}</th>
            <th>Catégorie</th>
            <th>${pt('domains')}</th>
            <th>${pt('status')}</th>
            <th>${pt('actions')}</th>
        </tr></thead>
        <tbody>${users.map(u => {
            const doms = (u.domaines || []).map(d => {
                const dom = domaines.find(x => x.id === d);
                return dom ? dom.code : d;
            }).join(', ');
            const roleM3 = u.role_m3 || 'M3_Non Autorisé';
            const isPrest = roleM3 === 'M3_Prestataire';
            const prest = isPrest ? prestataires.find(p => p.id === u.prestataire_id) : null;
            const prestLabel = isPrest ? (prest ? (prest.trigramme || prest.nom) : '<span style="color:#dc2626;">—</span>') : '<span style="color:var(--text-muted);">—</span>';
            const fullName = [u.nom || '', u.prenom || ''].filter(Boolean).join(' ') || '—';
            return `<tr class="${u.actif === false || u.actif === 0 ? 'row-inactive' : ''}">
                <td><strong>${u.nom_utilisateur || u.nom || ''}</strong></td>
                <td>${fullName}</td>
                <td style="word-break:break-all;">${u.email || ''}</td>
                <td style="white-space:nowrap;">
                    <span id="shell-pw-mask-${u.id}" style="font-family:monospace;letter-spacing:2px;">••••••••</span>
                    <span id="shell-pw-clear-${u.id}" style="display:none;font-family:monospace;font-weight:600;color:var(--primary);"></span>
                    ${u.has_temp_password ? `<button class="shell-btn-icon" onclick="shellRevealPassword('${u.id}')" title="${pt('show_password')}">${SHELL_ICONS.eye}</button>` : ''}
                </td>
                <td><div style="display:flex;flex-wrap:wrap;gap:0.2rem;max-width:180px;">
                    ${roleBadge('M1', u.role_m1)}
                    ${roleBadge('M2', u.role_m2)}
                    ${roleBadge('M3', u.role_m3)}
                    ${roleBadge('M4', u.role_m4)}
                </div></td>
                <td>${prestLabel}</td>
                <td style="font-size:0.78rem;">${(() => {
                    const catLbl = u.categorie === 'inspecteur' ? 'Inspecteur'
                                 : u.categorie === 'agent_technique' ? 'Agent technique'
                                 : u.categorie === 'autre' ? 'Autre' : '';
                    if (!catLbl) return '<span style="color:var(--text-muted);">—</span>';
                    let linkHtml = '';
                    if (u.inspecteur_id) {
                        const insp = (PESSCO.sharedData.inspecteurs || []).find(x => x.id === u.inspecteur_id);
                        if (insp) {
                            const nom = `${insp.nom || ''} ${insp.prenom || ''}`.trim();
                            linkHtml = ` <span style="color:var(--text-muted);font-size:0.7rem;">→ ${nom}${insp.numero_inspecteur?' #'+insp.numero_inspecteur:''}</span>`;
                        }
                    }
                    return `<span class="shell-badge" style="background:#e0e7ff;color:#3730a3;">${catLbl}</span>${linkHtml}`;
                })()}</td>
                <td style="max-width:120px;white-space:normal;">${doms || '-'}</td>
                <td><span class="shell-badge ${u.actif !== false && u.actif !== 0 ? 'badge-active' : 'badge-inactive'}">${u.actif !== false && u.actif !== 0 ? pt('active') : pt('inactive')}</span></td>
                <td class="actions-cell">
                    <button class="shell-btn-icon" onclick="openShellUserModal('${u.id}')" title="${pt('edit')}">${SHELL_ICONS.edit}</button>
                    <button class="shell-btn-icon" onclick="shellResetUserPw('${u.id}')" title="${pt('reset_password')}">${SHELL_ICONS.refresh}</button>
                    <button class="shell-btn-icon" onclick="shellShowUserLogs('${u.id}')" title="${pt('connection_logs')}">${SHELL_ICONS.user}</button>
                </td>
            </tr>`;
        }).join('')}</tbody>
    </table></div>`;
}

async function openShellUserModal(userId) {
    const domaines = PESSCO.sharedData.domaines || [];
    const prestataires = PESSCO.sharedData.prestataires || [];
    const inspecteurs = (PESSCO.sharedData.inspecteurs || []).slice().sort((a, b) =>
        (a.nom || '').localeCompare(b.nom || '') || (a.prenom || '').localeCompare(b.prenom || ''));
    let user = null;
    if (userId) {
        user = _shellUsersCache.find(u => u.id === userId);
        if (!user) {
            const users = await api('/api/users');
            user = users.find(u => u.id === userId);
        }
    }

    shellShowModal(userId ? pt('edit') + ' ' + pt('users') : pt('new_user'), `
        <div class="shell-form-row">
            <div class="shell-form-group"><label>${pt('username_label')}</label><input id="suNomUtilisateur" class="shell-input" value="${user?.nom_utilisateur || user?.nom || ''}"></div>
            <div class="shell-form-group"><label>${pt('email')}</label><input id="suEmail" class="shell-input" value="${user?.email || ''}"></div>
        </div>
        <div class="shell-form-row">
            <div class="shell-form-group"><label>${pt('name')}</label><input id="suNom" class="shell-input" value="${user?.nom || ''}"></div>
            <div class="shell-form-group"><label>${pt('first_name')}</label><input id="suPrenom" class="shell-input" value="${user?.prenom || ''}"></div>
        </div>
        <div class="shell-form-row">
            <div class="shell-form-group"><label>${pt('status')}</label>
                <select id="suActif" class="shell-input">
                    <option value="true" ${user?.actif !== false ? 'selected' : ''}>${pt('active')}</option>
                    <option value="false" ${user?.actif === false ? 'selected' : ''}>${pt('inactive')}</option>
                </select>
            </div>
            <div class="shell-form-group"><label>Catégorie</label>
                <select id="suCategorie" class="shell-input" onchange="shellToggleInspecteurField()">
                    <option value="" ${!user?.categorie?'selected':''}>—</option>
                    <option value="inspecteur"      ${user?.categorie==='inspecteur'?'selected':''}>Inspecteur</option>
                    <option value="agent_technique" ${user?.categorie==='agent_technique'?'selected':''}>Agent technique</option>
                    <option value="autre"           ${user?.categorie==='autre'?'selected':''}>Autre</option>
                </select>
            </div>
        </div>
        <div class="shell-form-row" id="suInspecteurRow" style="display:${(user?.categorie==='inspecteur'||user?.categorie==='agent_technique')?'flex':'none'};">
            <div class="shell-form-group" style="flex:1;">
                <label>Inspecteur lié (liste des inspecteurs)</label>
                <select id="suInspecteurId" class="shell-input">
                    <option value="">— Aucun lien —</option>
                    ${inspecteurs.map(i => {
                        const nom = `${i.nom || ''} ${i.prenom || ''}`.trim();
                        const num = i.numero_inspecteur ? ` (#${i.numero_inspecteur})` : '';
                        return `<option value="${i.id}" ${user?.inspecteur_id===i.id?'selected':''}>${nom}${num}</option>`;
                    }).join('')}
                </select>
            </div>
        </div>
        <fieldset class="shell-fieldset"><legend>${pt('role')} - ${pt('domains')}</legend>
            <div class="shell-form-row">
                <div class="shell-form-group"><label>${pt('role_m1')} (${pt('mod_profil_risque')})</label>
                    <select id="suRoleM1" class="shell-input">
                        ${ROLE_OPTIONS.role_m1.map(r => `<option value="${r}" ${user?.role_m1===r?'selected':''}>${r}</option>`).join('')}
                    </select>
                </div>
                <div class="shell-form-group"><label>${pt('role_m2')} (${pt('mod_planification')})</label>
                    <select id="suRoleM2" class="shell-input">
                        ${ROLE_OPTIONS.role_m2.map(r => `<option value="${r}" ${user?.role_m2===r?'selected':''}>${r}</option>`).join('')}
                    </select>
                </div>
            </div>
            <div class="shell-form-row">
                <div class="shell-form-group"><label>${pt('role_m3')} (${pt('mod_execution')})</label>
                    <select id="suRoleM3" class="shell-input" onchange="shellTogglePrestataireField()">
                        ${ROLE_OPTIONS.role_m3.map(r => `<option value="${r}" ${user?.role_m3===r?'selected':''}>${r}</option>`).join('')}
                    </select>
                </div>
                <div class="shell-form-group"><label>${pt('role_m4')} (${pt('mod_suivi')})</label>
                    <select id="suRoleM4" class="shell-input">
                        ${ROLE_OPTIONS.role_m4.map(r => `<option value="${r}" ${user?.role_m4===r?'selected':''}>${r}</option>`).join('')}
                    </select>
                </div>
            </div>
            <div class="shell-form-group"><label>${pt('prestataire')}</label>
                <select id="suPrestataire" class="shell-input" ${user?.role_m3==='M3_Prestataire' ? '' : 'disabled'}>
                    <option value="">--</option>
                    ${prestataires.map(p => `<option value="${p.id}" ${user?.prestataire_id===p.id?'selected':''}>${p.trigramme ? p.trigramme + ' - ' : ''}${p.nom}</option>`).join('')}
                </select>
            </div>
            <div class="shell-form-group"><label>${pt('domains')}</label>
                <div style="display:flex;flex-wrap:wrap;gap:0.5rem;">
                    ${domaines.map(d => `<label style="display:flex;align-items:center;gap:0.25rem;font-size:0.85rem;">
                        <input type="checkbox" class="suDomCheck" value="${d.id}" ${(user?.domaines||[]).includes(d.id)?'checked':''}> ${d.code}
                    </label>`).join('')}
                </div>
            </div>
        </fieldset>
    `, `<button class="shell-btn shell-btn-outline" onclick="shellCloseModal()">${pt('cancel')}</button>
        <button class="shell-btn shell-btn-primary" onclick="shellSaveUser('${userId || ''}')">${pt('save')}</button>`);
}

async function shellSaveUser(userId) {
    // Determine the global role from the highest module role
    const roleM1 = document.getElementById('suRoleM1').value;
    const roleM2 = document.getElementById('suRoleM2').value;
    const roleM3 = document.getElementById('suRoleM3').value;
    const roleM4 = document.getElementById('suRoleM4').value;

    // Derive global role from module roles (highest privilege)
    const roleHierarchy = ['Non Autorisé', 'Consultation', 'Contributeur', 'Validateur', 'Administrateur'];
    const getLevel = (r) => { const base = r.split('_').slice(1).join('_'); return roleHierarchy.indexOf(base); };
    const maxLevel = Math.max(getLevel(roleM1), getLevel(roleM2), getLevel(roleM3), getLevel(roleM4));
    const globalRole = maxLevel >= 4 ? 'Administrateur' : maxLevel >= 3 ? 'Validateur' : maxLevel >= 2 ? 'Evaluateur' : maxLevel >= 1 ? 'Consultation' : 'Consultation';

    const categorie = document.getElementById('suCategorie')?.value || '';
    const inspecteur_id = (categorie === 'inspecteur' || categorie === 'agent_technique')
        ? (document.getElementById('suInspecteurId')?.value || '')
        : '';
    const data = {
        nom: document.getElementById('suNom').value,
        nom_utilisateur: document.getElementById('suNomUtilisateur').value,
        prenom: document.getElementById('suPrenom').value,
        email: document.getElementById('suEmail').value,
        role: globalRole,
        role_m1: roleM1,
        role_m2: roleM2,
        role_m3: roleM3,
        role_m4: roleM4,
        prestataire_id: roleM3 === 'M3_Prestataire' ? (document.getElementById('suPrestataire').value || '') : '',
        categorie,
        inspecteur_id,
        actif: document.getElementById('suActif').value === 'true',
        domaines: [...document.querySelectorAll('.suDomCheck:checked')].map(c => c.value)
    };
    if (roleM3 === 'M3_Prestataire' && !data.prestataire_id) {
        shellShowToast(pt('prestataire') + ' ' + (pt('required_field') || 'requis'), 'error');
        return;
    }
    try {
        if (userId) {
            await api(`/api/users/${userId}`, { method: 'PUT', body: JSON.stringify(data) });
        } else {
            const res = await api('/api/users', { method: 'POST', body: JSON.stringify(data) });
            if (res.temp_password) shellShowToast(`${pt('password_gen')}: ${res.temp_password}`, 'warning');
        }
        shellCloseModal();
        await loadShellUsersTable();
    } catch (e) { shellShowToast(e.message, 'error'); }
}

function shellTogglePrestataireField() {
    const role = document.getElementById('suRoleM3')?.value;
    const sel = document.getElementById('suPrestataire');
    if (!sel) return;
    if (role === 'M3_Prestataire') {
        sel.disabled = false;
    } else {
        sel.disabled = true;
        sel.value = '';
    }
}

// Show/hide the "Inspecteur lié" row based on the selected categorie
function shellToggleInspecteurField() {
    const cat = document.getElementById('suCategorie')?.value;
    const row = document.getElementById('suInspecteurRow');
    const sel = document.getElementById('suInspecteurId');
    if (!row) return;
    if (cat === 'inspecteur' || cat === 'agent_technique') {
        row.style.display = 'flex';
    } else {
        row.style.display = 'none';
        if (sel) sel.value = '';
    }
}

async function shellResetUserPw(userId) {
    if (!confirm(pt('confirm_action'))) return;
    try {
        const res = await api(`/api/users/${userId}/reset-password`, { method: 'POST' });
        shellShowToast(`${pt('password_gen')}: ${res.new_password}`, 'warning');
        const user = _shellUsersCache.find(u => u.id === userId);
        if (user?.email) {
            const subject = encodeURIComponent('Réinitialisation de mot de passe - PESSCO');
            const body = encodeURIComponent(`Bonjour,\n\nVotre mot de passe a été réinitialisé.\n\nNom d'utilisateur : ${user.email}\nNouveau mot de passe : ${res.new_password}\n\nVeuillez changer votre mot de passe lors de votre prochaine connexion.\n\nCordialement`);
            window.location.href = `mailto:${user.email}?subject=${subject}&body=${body}`;
        }
    } catch (e) { shellShowToast(e.message, 'error'); }
}

async function shellRevealPassword(userId) {
    shellShowModal(pt('confirm_admin_password'), `
        <div class="shell-form-group">
            <label>${pt('admin_password')}</label>
            <input type="password" id="shellAdminPwConfirm" class="shell-input" placeholder="${pt('password')}">
        </div>
    `, `<button class="shell-btn shell-btn-outline" onclick="shellCloseModal()">${pt('cancel')}</button>
        <button class="shell-btn shell-btn-primary" onclick="shellDoRevealPassword('${userId}')">${pt('confirm_password_label')}</button>`);
    setTimeout(() => document.getElementById('shellAdminPwConfirm')?.focus(), 200);
}

async function shellDoRevealPassword(userId) {
    const adminPw = document.getElementById('shellAdminPwConfirm')?.value;
    if (!adminPw) { shellShowToast(pt('required_field'), 'error'); return; }
    try {
        const res = await api(`/api/users/${userId}/reveal-password`, {
            method: 'POST', body: JSON.stringify({ admin_password: adminPw })
        });
        shellCloseModal();
        const maskEl = document.getElementById(`shell-pw-mask-${userId}`);
        const clearEl = document.getElementById(`shell-pw-clear-${userId}`);
        if (maskEl && clearEl && res.temp_password) {
            maskEl.style.display = 'none';
            clearEl.textContent = res.temp_password;
            clearEl.style.display = 'inline';
            setTimeout(() => {
                maskEl.style.display = 'inline';
                clearEl.style.display = 'none';
                clearEl.textContent = '';
            }, 10000);
        }
    } catch (e) { shellShowToast(e.message, 'error'); }
}

async function shellShowUserLogs(userId) {
    const user = _shellUsersCache.find(u => u.id === userId);
    if (!user) return;
    const logs = user.logs || [];
    shellShowModal(`${pt('connection_logs')} - ${user.nom}`, `
        <div class="shell-log-list">
            ${logs.map(l => `<div class="shell-log-item">
                <span class="shell-log-action">${l.action}</span>
                <span class="shell-log-date">${l.date || '-'}</span>
            </div>`).join('') || `<div class="text-center">${pt('no_data')}</div>`}
        </div>
    `);
}


// ══════════════════════════════════════
//  CONFIGURATION (Portal Level) - was Paramètres
// ══════════════════════════════════════

let _configSidebarCollapsed = false;

// ── Filter states ──
window._domFilters = { domaine: '', secteur: '', sa: '', search: '' };
window._orgFilters = { administration: '', direction: '', service: '', division: '', search: '' };
window._themeFilters = { domaine: '', secteur: '', sa: '', search: '' };
window._exFilters = { domaine: '', secteur: '', sa: '', theme: '', search: '' };
window._inspFilters = { domaine: '', niveau: '', search: '' };
window._prestFilters = { domaine: '', secteur: '', search: '' };
window._nqFilters = { search: '' };

// ── Accordion toggle ──
function toggleAccordion(el) {
    const item = el.closest('.cfg-acc-item, .org-acc-item, .accordion-item');
    if (!item) return;
    item.classList.toggle('expanded');
    const isOpen = item.classList.contains('expanded');
    // Propage l'état au header et au corps directs (modèle indicateurs : classe expanded sur chacun)
    const h = item.querySelector(':scope > .accordion-header');
    const b = item.querySelector(':scope > .accordion-body');
    if (h) h.classList.toggle('expanded', isOpen);
    if (b) b.classList.toggle('expanded', isOpen);
}

const PARAM_TABS = [
    { id: 'aac', labelKey: 'admin_aac', icon: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="2" y="3" width="20" height="14" rx="2" ry="2"/><line x1="8" y1="21" x2="16" y2="21"/><line x1="12" y1="17" x2="12" y2="21"/></svg>' },
    { id: 'organisation', labelKey: 'organisation', icon: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>' },
    { id: 'organigramme', labelKey: 'organigramme', icon: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="9" y="2" width="6" height="4" rx="1"/><rect x="2" y="14" width="6" height="4" rx="1"/><rect x="9" y="14" width="6" height="4" rx="1"/><rect x="16" y="14" width="6" height="4" rx="1"/><path d="M12 6v4M5 14v-2h14v2"/></svg>' },
    { id: 'domaines', labelKey: 'domaines_secteurs', icon: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><line x1="2" y1="12" x2="22" y2="12"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/></svg>' },
    { id: 'themes_supervision', labelKey: 'themes_supervision', icon: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1z"/><line x1="4" y1="22" x2="4" y2="15"/></svg>' },
    { id: 'exigences', labelKey: 'requirements_list', icon: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/></svg>' },
    { id: 'prestataires', labelKey: 'prestataires', icon: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="2" y="7" width="20" height="14" rx="2" ry="2"/><path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"/></svg>' },
    { id: 'inspecteurs', labelKey: 'inspectors_list', icon: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 11h-6M19 8v6"/></svg>' },
    { id: 'autres_config', labelKey: 'autres_configurations', icon: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>' }
];

function renderShellParametres() {
    const activeSub = PESSCO.portalSubPage || 'aac';
    const collapsed = _configSidebarCollapsed;

    const sidebarItems = PARAM_TABS.map(tab =>
        `<button class="cfg-sidebar-item ${activeSub===tab.id?'active':''}" onclick="PESSCO.portalSubPage='${tab.id}';renderShell();" title="${pt(tab.labelKey)}">
            <span class="cfg-sidebar-icon">${tab.icon}</span>
            <span class="cfg-sidebar-label">${pt(tab.labelKey)}</span>
        </button>`
    ).join('');

    let content = '';
    switch (activeSub) {
        case 'organisation': content = renderParamOrganisation(); break;
        case 'organigramme': content = renderParamOrganigramme(); break;
        case 'prestataires': content = renderParamPrestataires(); break;
        case 'inspecteurs': content = renderParamInspecteurs(); break;
        case 'exigences': content = renderParamExigences(); break;
        case 'themes_supervision': content = renderParamThemesOnly(); break;
        case 'autres_config': content = renderParamAutresConfig(); break;
        case 'domaines': content = renderParamDomainesShell(); break;
        case 'aac': content = renderParamAACShell(); break;
        default: content = renderParamAACShell();
    }

    return `
    <div class="portal-page-header"><h2>${pt('parameters')}</h2></div>
    <div class="cfg-layout">
        <div class="cfg-sidebar ${collapsed ? 'collapsed' : ''}">
            <button class="cfg-sidebar-toggle" onclick="toggleConfigSidebar()" title="${collapsed ? 'Ouvrir' : 'Réduire'}">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                    ${collapsed ? '<polyline points="9 18 15 12 9 6"/>' : '<polyline points="15 18 9 12 15 6"/>'}
                </svg>
            </button>
            ${sidebarItems}
        </div>
        <div class="cfg-content">${content}</div>
    </div>`;
}

function toggleConfigSidebar() {
    _configSidebarCollapsed = !_configSidebarCollapsed;
    renderShell();
}

// ── Generic toolbar for config tables ──
function configToolbar(tableName, title, addFn) {
    return `
    <div class="portal-page-header">
        <h3>${title}</h3>
        <div class="portal-page-actions">
            <button class="shell-btn shell-btn-primary shell-btn-sm" onclick="${addFn}">${SHELL_ICONS.plus} ${pt('add')}</button>
            <button class="shell-btn shell-btn-primary shell-btn-sm" onclick="shellExport('${tableName}','xlsx')" title="Exporter Excel">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg> Exporter Excel
            </button>
            <button class="shell-btn shell-btn-primary shell-btn-sm" onclick="shellExport('${tableName}','pdf')" title="Exporter PDF">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/></svg> Exporter PDF
            </button>
            <button class="shell-btn shell-btn-primary shell-btn-sm" onclick="shellImport('${tableName}')" title="Importer Excel">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/></svg> Importer Excel
            </button>
        </div>
    </div>`;
}

// ── Export / Import helpers ──
function shellExport(tableName, format) {
    const token = localStorage.getItem('pr_token');
    const url = `/api/export/${tableName}?format=${format}`;
    // Use a temporary link to trigger download
    const a = document.createElement('a');
    fetch(url, { headers: { 'Authorization': 'Bearer ' + token } })
        .then(res => {
            if (!res.ok) throw new Error('Export failed');
            return res.blob();
        })
        .then(blob => {
            const blobUrl = URL.createObjectURL(blob);
            a.href = blobUrl;
            a.download = `${tableName}.${format}`;
            a.click();
            URL.revokeObjectURL(blobUrl);
            shellShowToast('OK');
        })
        .catch(e => shellShowToast(e.message, 'error'));
}

function shellImport(tableName) {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.xlsx';
    input.onchange = async (e) => {
        const file = e.target.files[0];
        if (!file) return;
        const formData = new FormData();
        formData.append('file', file);
        try {
            const token = localStorage.getItem('pr_token');
            const res = await fetch(`/api/import/${tableName}`, {
                method: 'POST',
                headers: { 'Authorization': 'Bearer ' + token },
                body: formData
            });
            const result = await res.json();
            if (!res.ok) throw new Error(result.error || 'Erreur');
            shellShowToast(`${pt('import_success')}: ${result.imported} ${pt('rows_imported')}`);
            if (result.errors && result.errors.length) {
                console.warn('Import errors:', result.errors);
            }
            await loadSharedData();
            renderShell();
        } catch (err) { shellShowToast(err.message, 'error'); }
    };
    input.click();
}

// ── Generic toggle statut ──
async function shellToggleStatut(apiPath, itemId, currentStatut) {
    const newStatut = currentStatut === 'actif' ? 'inactif' : 'actif';
    const msg = newStatut === 'inactif' ? pt('confirm_deactivate') : pt('confirm_activate');
    if (!confirm(msg)) return;
    try {
        await api(`${apiPath}/${itemId}`, { method: 'PUT', body: JSON.stringify({ statut: newStatut }) });
        await loadSharedData();
        renderShell();
    } catch (e) { shellShowToast(e.message, 'error'); }
}

// ── Generic delete ──
async function shellDeleteItem(apiPath, itemId) {
    if (!confirm(pt('confirm_delete'))) return;
    try {
        await api(`${apiPath}/${itemId}`, { method: 'DELETE' });
        shellCloseModal();
        await loadSharedData();
        renderShell();
    } catch (e) { shellShowToast(e.message, 'error'); }
}

// ══════════ Organisation ══════════
function renderParamOrganisation() {
    const org = PESSCO.sharedData.organisation || [];
    const levels = (PESSCO.sharedData.organisationLevels || []).slice().sort((a, b) => (a.ordre || 0) - (b.ordre || 0));

    // Affichage générique basé sur parent_id (toute la hiérarchie, quel que soit le type).
    // Insensible à la casse + accents pour le regroupement par type.
    const _norm = s => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
    const byParent = {};
    org.forEach(o => {
        const p = o.parent_id || '_root';
        (byParent[p] = byParent[p] || []).push(o);
    });
    Object.values(byParent).forEach(list => list.sort((a, b) =>
        (a.type || '').localeCompare(b.type || '') ||
        (a.sigle || '').localeCompare(b.sigle || '')));

    // Couleurs par niveau (cycliques)
    const lvlColors = ['#1d4ed8', '#0891b2', '#0d9488', '#7c3aed', '#d97706', '#dc2626', '#059669'];
    function _colorForType(type) {
        // Position du type dans les niveaux hiérarchiques (sinon hash fallback)
        const idx = levels.findIndex(l => _norm(l.type) === _norm(type));
        return lvlColors[(idx >= 0 ? idx : Math.abs((_norm(type).charCodeAt(0) || 0)) % lvlColors.length)];
    }
    function _typeBadge(type) {
        const c = _colorForType(type);
        const lbl = String(type || '').charAt(0).toUpperCase() + String(type || '').slice(1);
        return `<span class="shell-badge" style="background:${c}22;color:${c};border:1px solid ${c}55;font-size:0.68rem;padding:0 6px;">${lbl}</span>`;
    }

    function renderNode(o, depth) {
        const children = byParent[o.id] || [];
        const hasChildren = children.length > 0;
        const lvl = Math.min(depth + 1, 4);
        const editBtn = `<button class="shell-btn-icon" onclick="event.stopPropagation();openOrgModal('${o.id}')" title="${pt('edit')}">${SHELL_ICONS.edit}</button>`;
        const delBtn  = `<button class="shell-btn-icon" onclick="event.stopPropagation();shellDeleteItem('/api/organisation','${o.id}')" title="${pt('delete')}">${SHELL_ICONS.delete}</button>`;
        // Construction du titre : "SIGLE - Libellé"
        const titleText = (o.sigle || '') + (o.libelle ? ' - ' + o.libelle : '');
        if (!hasChildren) {
            return `<div class="indicator-item">
                <div class="indicator-header">
                    <span class="acc-code">${o.sigle || ''}</span>
                    <span class="acc-label">${o.libelle || ''}</span>
                    ${editBtn}${delBtn}
                </div>
            </div>`;
        }
        return `<div class="accordion-item acc-level-${lvl} expanded">
            <div class="accordion-header expanded" onclick="toggleAccordion(this)">
                <span class="chevron">▶</span>
                <span class="acc-title">${titleText}</span>
                <span class="acc-count">${children.length} enfant(s)</span>
                <span class="acc-actions">${editBtn}${delBtn}</span>
            </div>
            <div class="accordion-body expanded">
                ${children.map(c => renderNode(c, depth + 1)).join('')}
            </div>
        </div>`;
    }

    // Racines : éléments sans parent_id valide
    const idSet = new Set(org.map(o => o.id));
    const roots = org.filter(o => !o.parent_id || !idSet.has(o.parent_id))
        .sort((a, b) => (a.type || '').localeCompare(b.type || '') || (a.sigle || '').localeCompare(b.sigle || ''));
    const accordionHtml = roots.map(r => renderNode(r, 0)).join('');

    // Charte indicateurs (Profil de risque › Paramètres › Indicateurs)
    const orgStyles = `
    <style>
        .org-ind-tree { padding:0.25rem; }
        .org-ind-tree .accordion-item { border:1px solid var(--border, #e5e7eb); border-radius:8px; margin-bottom:0.4rem; overflow:hidden; background:#fff; }
        .org-ind-tree .accordion-header { display:flex; align-items:center; gap:0.5rem; padding:0.5rem 0.85rem; cursor:pointer; transition:background 0.15s; user-select:none; }
        .org-ind-tree .accordion-header:hover { filter:brightness(0.97); }
        .org-ind-tree .accordion-header .chevron { transition:transform 0.25s; flex-shrink:0; display:inline-block; width:14px; text-align:center; font-size:0.75rem; }
        .org-ind-tree .accordion-header.expanded .chevron { transform:rotate(90deg); }
        .org-ind-tree .accordion-header .acc-title { flex:1; min-width:0; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
        .org-ind-tree .accordion-header .acc-count { font-size:0.72rem; opacity:0.8; font-weight:400; flex-shrink:0; }
        .org-ind-tree .accordion-header .acc-actions { display:flex; gap:0.15rem; flex-shrink:0; }
        .org-ind-tree .accordion-body { max-height:0; overflow:hidden; transition:max-height 0.3s ease, padding 0.2s; padding:0 0.85rem; }
        .org-ind-tree .accordion-body.expanded { max-height:50000px; padding:0.5rem 0.85rem 0.75rem; }
        /* Niveaux hiérarchiques — palette de la capture indicateurs */
        .org-ind-tree .acc-level-1 > .accordion-header { background:#1a365d; color:#fff; font-size:0.92rem; font-weight:600; padding:0.7rem 0.95rem; }
        .org-ind-tree .acc-level-1 > .accordion-header:hover { background:#15294a; }
        .org-ind-tree .acc-level-1 > .accordion-header .acc-count { color:rgba(255,255,255,0.85); font-weight:400; font-size:0.78rem; }
        .org-ind-tree .acc-level-2 > .accordion-header { background:#eef0f3; color:#1a365d; font-size:0.88rem; font-weight:600; padding:0.55rem 0.85rem; }
        .org-ind-tree .acc-level-2 > .accordion-header:hover { background:#e3e7ec; }
        .org-ind-tree .acc-level-2 > .accordion-header .acc-count { color:#5b6573; font-weight:400; font-size:0.78rem; }
        .org-ind-tree .acc-level-3 > .accordion-header { background:#f6f7f9; color:#1a365d; font-size:0.84rem; font-weight:500; padding:0.5rem 0.85rem; }
        .org-ind-tree .acc-level-3 > .accordion-header:hover { background:#eef0f3; }
        .org-ind-tree .acc-level-3 > .accordion-header .acc-count { color:#5b6573; font-weight:400; font-size:0.76rem; }
        .org-ind-tree .acc-level-4 > .accordion-header { background:#fbfbfc; color:#1a365d; font-size:0.82rem; font-weight:500; padding:0.45rem 0.85rem; }
        .org-ind-tree .acc-level-4 > .accordion-header:hover { background:#f6f7f9; }
        .org-ind-tree .acc-level-4 > .accordion-header .acc-count { color:#5b6573; font-weight:400; font-size:0.75rem; }
        /* Bordure et radius uniformes sur tous les niveaux */
        .org-ind-tree .accordion-item { border:1px solid #e3e7ec; border-radius:8px; }
        .org-ind-tree .accordion-body { background:#fff; }
        /* Feuilles (entités sans enfant) */
        .org-ind-tree .indicator-item { border-bottom:1px solid var(--border, #e5e7eb); padding:0.45rem 0.5rem; }
        .org-ind-tree .indicator-item:last-child { border-bottom:none; }
        .org-ind-tree .indicator-header { display:flex; align-items:center; gap:0.5rem; }
        .org-ind-tree .indicator-header .acc-code { font-family:ui-monospace, SFMono-Regular, Menlo, monospace; font-size:0.78rem; color:#374151; min-width:70px; flex-shrink:0; font-weight:600; }
        .org-ind-tree .indicator-header .acc-label { flex:1; font-size:0.84rem; font-weight:500; color:#1f2937; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
    </style>`;

    // Totaux par type (dynamique)
    const totByType = {};
    org.forEach(o => { const k = _norm(o.type); totByType[k] = (totByType[k] || 0) + 1; });
    const totaux = (levels.length ? levels.map(l => l.type) : Object.keys(totByType))
        .map(t => {
            const cnt = totByType[_norm(t)] || 0;
            const c = _colorForType(t);
            return `<span class="shell-badge" style="background:${c}1A;color:${c};">${cnt} ${t}</span>`;
        }).join(' ');

    return `
    ${orgStyles}
    ${configToolbar('organisation', pt('organisation'), "openOrgModal()")}
    <div class="cfg-acc-hier-toolbar">
        <span>Totaux :</span>
        ${totaux}
        <span style="flex:1"></span>
        <button onclick="_hierExpandAll(true,'cfg-acc-organisation')" title="Tout déplier">&#x25BC; Tout déplier</button>
        <button onclick="_hierExpandAll(false,'cfg-acc-organisation')" title="Tout replier">&#x25B2; Tout replier</button>
    </div>
    <div class="cfg-acc-organisation org-ind-tree">
        ${accordionHtml || `<div class="text-center" style="padding:2rem;color:var(--text-muted);">${pt('no_data')}</div>`}
    </div>`;
}

// Expand/collapse all accordion items (scoped to the currently-rendered hierarchy)
function _hierExpandAll(expand, scope) {
    const root = scope ? document.querySelector('.' + scope) : document;
    if (!root) return;
    root.querySelectorAll('.cfg-acc-item, .org-acc-item').forEach(el => {
        el.classList.toggle('expanded', !!expand);
    });
}

async function openOrgModal(itemId) {
    const org = PESSCO.sharedData.organisation || [];
    let item = null;
    if (itemId) item = org.find(o => o.id === itemId);

    // Types alimentés dynamiquement depuis les Niveaux hiérarchiques (Administration AAC).
    // Fallback sur la liste canonique si aucun niveau n'a été configuré.
    const levels = (PESSCO.sharedData.organisationLevels || []).slice().sort((a, b) => (a.ordre || 0) - (b.ordre || 0));
    const typeOptions = levels.length
        ? levels.map(l => l.type)
        : ['administration', 'direction', 'service', 'division'];
    // Pour l'ordre des parents on autorise tous les niveaux SAUF le plus bas (dernier dans l'ordre)
    const lowestType = typeOptions[typeOptions.length - 1];
    const parentOptions = org.filter(o => o.type !== lowestType);

    shellShowModal(itemId ? pt('edit') : pt('add') + ' - ' + pt('organisation'), `
        <div class="shell-form-row">
            <div class="shell-form-group"><label>${pt('type')}</label>
                <select id="orgType" class="shell-input">
                    ${typeOptions.map(t => `<option value="${t}" ${item?.type===t?'selected':''}>${t.charAt(0).toUpperCase() + t.slice(1)}</option>`).join('')}
                </select>
            </div>
            <div class="shell-form-group"><label>${pt('sigle')}</label><input id="orgSigle" class="shell-input" value="${item?.sigle||''}"></div>
        </div>
        <div class="shell-form-group"><label>${pt('libelle')}</label><input id="orgLibelle" class="shell-input" value="${item?.libelle||''}"></div>
        <div class="shell-form-group"><label>${pt('parent')}</label>
            <select id="orgParent" class="shell-input">
                <option value="">-- Aucun --</option>
                ${parentOptions.map(p => `<option value="${p.id}" ${item?.parent_id===p.id?'selected':''}>${p.type}: ${p.sigle} - ${p.libelle}</option>`).join('')}
            </select>
        </div>
    `, `<button class="shell-btn shell-btn-outline" onclick="shellCloseModal()">${pt('cancel')}</button>
        <button class="shell-btn shell-btn-primary" onclick="saveOrgItem('${itemId||''}')">${pt('save')}</button>`);
}

async function saveOrgItem(itemId) {
    const data = {
        type: document.getElementById('orgType').value,
        sigle: document.getElementById('orgSigle').value,
        libelle: document.getElementById('orgLibelle').value,
        parent_id: document.getElementById('orgParent').value
    };
    try {
        if (itemId) await api(`/api/organisation/${itemId}`, { method: 'PUT', body: JSON.stringify(data) });
        else await api('/api/organisation', { method: 'POST', body: JSON.stringify(data) });
        shellCloseModal();
        await loadSharedData();
        renderShell();
    } catch (e) { shellShowToast(e.message, 'error'); }
}

// ══════════ Organigramme ══════════
// State for the organigramme drag&drop and filters
if (!window._orgChartFilters) window._orgChartFilters = { search: '', type: '', administration: '', onlyWithResp: false, onlyWithoutResp: false, peopleSearch: '' };

function renderParamOrganigramme() {
    const org = PESSCO.sharedData.organisation || [];
    const users = PESSCO.sharedData.users || [];
    const inspecteurs = PESSCO.sharedData.inspecteurs || [];
    const assignments = PESSCO.sharedData.organisationAssignments || [];
    // Defensive: ensure all expected filter keys are present (old sessions may have a stale shape)
    window._orgChartFilters = Object.assign({ search:'', type:'', libelle:'', onlyWithResp:false, onlyWithoutResp:false, peopleSearch:'', selectedNode:'' }, window._orgChartFilters || {});
    const f = window._orgChartFilters;

    const _esc = s => String(s||'').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

    // Type colors
    const typeColors = {
        administration: '#1d4ed8',
        direction:      '#0891b2',
        service:        '#0d9488',
        division:       '#7c3aed'
    };

    // Hierarchy helpers — apply filters BEFORE computing the tree
    const orgIndex = {}; org.forEach(o => { orgIndex[o.id] = o; });
    const search = (f.search || '').toLowerCase();
    function _matchesNode(o) {
        if (f.type && o.type !== f.type) return false;
        if (f.libelle && o.id !== f.libelle) return false;
        if (search) {
            const txt = `${o.sigle || ''} ${o.libelle || ''} ${o.type || ''}`.toLowerCase();
            if (!txt.includes(search)) return false;
        }
        const myAssigns = assignments.filter(a => a.org_id === o.id);
        const hasResp = myAssigns.some(a => a.role === 'responsable');
        if (f.onlyWithResp && !hasResp) return false;
        if (f.onlyWithoutResp && hasResp) return false;
        return true;
    }
    const anyStrictFilter = !!(f.type || f.libelle || f.search || f.onlyWithResp || f.onlyWithoutResp);
    // Strict mode : when a niveau/libellé/search/responsable filter is active, ONLY the matching nodes are kept.
    // Pas d'ancêtres ni de descendants — l'utilisateur veut voir exactement les cartes filtrées.
    const visibleOrg = anyStrictFilter ? org.filter(_matchesNode) : org.slice();

    const visible = new Set(visibleOrg.map(o => o.id));
    const byParent = {};
    visibleOrg.forEach(o => {
        // En mode strict, on aplatit tout sous la racine pour aligner sans liens hiérarchiques.
        const p = anyStrictFilter
            ? '_root'
            : ((o.parent_id && visible.has(o.parent_id)) ? o.parent_id : '_root');
        if (!byParent[p]) byParent[p] = [];
        byParent[p].push(o);
    });
    Object.values(byParent).forEach(list => list.sort((a, b) => (a.ordre || 0) - (b.ordre || 0) || (a.libelle || '').localeCompare(b.libelle || '')));

    function personLabel(personId, personType) {
        if (personType === 'user') {
            const u = users.find(x => x.id === personId);
            if (!u) return '(inconnu)';
            return (`${u.prenom || ''} ${u.nom || ''}`.trim()) || u.nom_utilisateur || u.email || personId;
        }
        const i = inspecteurs.find(x => x.id === personId);
        if (!i) return '(inconnu)';
        return (`${i.prenom || ''} ${i.nom || ''}`.trim()) || i.numero_inspecteur || personId;
    }

    function renderNode(node) {
        const children = byParent[node.id] || [];
        const color = typeColors[node.type] || '#6b7280';
        const myAssigns = assignments.filter(a => a.org_id === node.id);
        const responsable = myAssigns.find(a => a.role === 'responsable');
        const rattaches = myAssigns.filter(a => a.role === 'rattache');
        const respName = responsable ? personLabel(responsable.person_id, responsable.person_type) : '';
        const respHtml = responsable
            ? `<div class="orgchart-resp" data-aid="${responsable.id}" title="${_esc(respName)}"><span class="resp-icon">★</span> ${_esc(respName)} <button class="shell-btn-icon" style="padding:2px;float:right;" onclick="event.stopPropagation();orgChartUnassign('${responsable.id}')" title="Retirer">✕</button></div>`
            : '';
        const rattCount = rattaches.length;
        const rattHtml = rattCount
            ? `<div class="orgchart-ratt-list">${rattaches.map(r => `<span class="orgchart-ratt-chip" title="${_esc(personLabel(r.person_id, r.person_type))}"><span class="rc-name">${_esc(personLabel(r.person_id, r.person_type))}</span><button class="rc-x" onclick="event.stopPropagation();orgChartUnassign('${r.id}')" title="Retirer">✕</button></span>`).join('')}</div>`
            : '';
        const fullTip = `${node.sigle}\n${node.libelle}${respName ? '\nResponsable : ' + respName : ''}${rattCount ? '\n' + rattCount + ' rattaché(s)' : ''}`;
        const isSelected = f.selectedNode === node.id;
        const card = `<div class="orgchart-node ${isSelected ? 'is-selected' : ''}" data-org-id="${node.id}" title="${_esc(fullTip)}"
                onclick="orgChartSelectNode('${node.id}')"
                ondragover="event.preventDefault();this.classList.add('drag-over');"
                ondragleave="this.classList.remove('drag-over');"
                ondrop="event.preventDefault();this.classList.remove('drag-over');orgChartDropPerson(event, '${node.id}')">
            <div class="orgchart-type" style="background:${color};">${node.type}</div>
            <div class="orgchart-sigle">${_esc(node.sigle)}</div>
            ${respHtml}
            ${rattHtml}
        </div>`;
        // Each child wrapped in a cell so siblings align horizontally at the same level via flex
        const childrenHtml = children.length
            ? `<ul class="orgchart-children">${children.map(c => `<li class="orgchart-cell">${renderNode(c)}</li>`).join('')}</ul>`
            : '';
        return `<div class="orgchart-branch">${card}${childrenHtml}</div>`;
    }

    const roots = byParent._root || [];
    const treeHtml = roots.length
        ? `<ul class="orgchart-tree">${roots.map(r => `<li class="orgchart-cell">${renderNode(r)}</li>`).join('')}</ul>`
        : `<div class="text-center" style="padding:1rem;color:var(--text-muted);font-style:italic;">Aucune fonction définie ou aucun résultat avec les filtres courants.</div>`;

    // ── Table view of the org chart (dynamic based on filters + selection) ──
    // Build the descendant set when a card is selected (selected node + all descendants).
    let tableNodes = visibleOrg.slice();
    if (f.selectedNode) {
        const childrenByParent = {};
        org.forEach(o => { if (o.parent_id) { (childrenByParent[o.parent_id] = childrenByParent[o.parent_id] || []).push(o); } });
        const keep = new Set();
        function _walk(id) { keep.add(id); (childrenByParent[id] || []).forEach(c => _walk(c.id)); }
        _walk(f.selectedNode);
        tableNodes = org.filter(o => keep.has(o.id));
    }
    // Sort tableNodes by ancestry path for readable hierarchy display
    function _pathOf(o) {
        const path = [];
        let cur = o;
        while (cur) { path.unshift((cur.sigle || '') + '|' + (cur.libelle || '')); cur = cur.parent_id ? orgIndex[cur.parent_id] : null; }
        return path.join(' / ');
    }
    function _depthOf(o) {
        let d = 0, cur = o;
        while (cur && cur.parent_id) { d++; cur = orgIndex[cur.parent_id]; }
        return d;
    }
    tableNodes = tableNodes.slice().sort((a, b) => _pathOf(a).localeCompare(_pathOf(b)));

    const tableRowsHtml = tableNodes.map(n => {
        const tColor = typeColors[n.type] || '#6b7280';
        const myAssigns = assignments.filter(a => a.org_id === n.id);
        const responsable = myAssigns.find(a => a.role === 'responsable');
        const rattaches = myAssigns.filter(a => a.role === 'rattache');
        const respCell = responsable ? _esc(personLabel(responsable.person_id, responsable.person_type)) : '<span style="color:var(--text-muted);">—</span>';
        const rattCell = rattaches.length
            ? `<div style="display:flex;flex-direction:column;gap:0.1rem;">${rattaches.map(r => `<span> - ${_esc(personLabel(r.person_id, r.person_type))}</span>`).join('')}</div>`
            : '<span style="color:var(--text-muted);">—</span>';
        const parent = n.parent_id ? orgIndex[n.parent_id] : null;
        const parentCell = parent ? `${_esc(parent.sigle)} <span style="color:var(--text-muted);font-size:0.7rem;">(${_esc(parent.type)})</span>` : '<span style="color:var(--text-muted);">—</span>';
        const depth = _depthOf(n);
        return `<tr ${f.selectedNode===n.id?'style="background:#eff6ff;"':''}>
            <td style="padding-left:${0.5 + depth * 0.8}rem;"><span class="orgchart-type" style="background:${tColor};font-size:0.6rem;padding:0.05rem 0.35rem;">${n.type}</span></td>
            <td><strong>${_esc(n.sigle)}</strong></td>
            <td>${_esc(n.libelle)}</td>
            <td>${parentCell}</td>
            <td>${respCell}</td>
            <td>${rattCell}</td>
        </tr>`;
    }).join('');

    const tableHtml = `<div class="orgchart-table-wrap">
        <div class="orgchart-table-header">
            <strong style="font-size:0.85rem;">Vue tableau de l'organigramme</strong>
            <span style="color:var(--text-muted);font-size:0.78rem;margin-left:0.5rem;">
                ${tableNodes.length} ligne${tableNodes.length>1?'s':''}${f.selectedNode ? ' — Sélection : ' + _esc(orgIndex[f.selectedNode]?.sigle || '') : ''}
            </span>
            <span style="margin-left:auto;display:flex;gap:0.3rem;">
                ${f.selectedNode ? `<button class="shell-btn shell-btn-sm" style="font-size:0.72rem;padding:0.15rem 0.4rem;" onclick="orgChartSelectNode('')">↺ Effacer</button>` : ''}
                <button class="shell-btn shell-btn-primary shell-btn-sm" style="font-size:0.72rem;padding:0.15rem 0.5rem;" onclick="orgChartExportTable('excel')" title="Exporter en Excel">📊 Excel</button>
                <button class="shell-btn shell-btn-primary shell-btn-sm" style="font-size:0.72rem;padding:0.15rem 0.5rem;" onclick="orgChartExportTable('pdf')" title="Exporter en PDF">📄 PDF</button>
            </span>
        </div>
        <div class="orgchart-table-scroll">
            <table class="shell-table shell-table-compact orgchart-table">
                <thead><tr>
                    <th>Niveau</th>
                    <th>Sigle</th>
                    <th>Libellé</th>
                    <th>Rattaché à</th>
                    <th>Responsable</th>
                    <th>Rattachements</th>
                </tr></thead>
                <tbody>${tableRowsHtml || `<tr><td colspan="6" class="text-center" style="color:var(--text-muted);font-style:italic;padding:1rem;">Aucune ligne à afficher.</td></tr>`}</tbody>
            </table>
        </div>
    </div>`;

    // Right panel : draggable people (filter by separate search field)
    const psearch = (f.peopleSearch || '').toLowerCase();
    function _personMatches(displayName) { return !psearch || displayName.toLowerCase().includes(psearch); }

    const assignedIds = new Set(assignments.map(a => a.person_type + ':' + a.person_id));
    // Set of inspecteur ids that are linked to a user account (for dedup in the right panel)
    const linkedInspIds = new Set(users.filter(u => u.inspecteur_id).map(u => u.inspecteur_id));
    // Map inspecteur_id → linked user (used to display the user's name on the inspecteur chip)
    const userByInspId = {};
    users.forEach(u => { if (u.inspecteur_id) userByInspId[u.inspecteur_id] = u; });

    // Users : exclude prestataire-role users (M3_Prestataire) and those linked to an inspecteur
    // (linked ones appear in the Inspecteur section instead).
    const visibleUsers = users.filter(u =>
        u.role_m3 !== 'M3_Prestataire' && u.role !== 'Prestataire' && !u.inspecteur_id);

    const userChips = visibleUsers.filter(u => {
        const name = (`${u.prenom || ''} ${u.nom || ''}`.trim()) || u.nom_utilisateur || u.email || u.id;
        return _personMatches(name);
    }).map(u => {
        const name = (`${u.prenom || ''} ${u.nom || ''}`.trim()) || u.nom_utilisateur || u.email || u.id;
        const isAssigned = assignedIds.has('user:' + u.id);
        return `<div class="orgchart-chip ${isAssigned ? 'is-assigned' : ''}" ${isAssigned ? '' : 'draggable="true"'}
            ${isAssigned ? '' : `ondragstart="orgChartDragStart(event,'user','${u.id}')"`}
            title="${_esc(name)}${u.email ? ' — ' + _esc(u.email) : ''}${isAssigned ? ' — déjà affecté' : ''}">
            <span class="orgchart-chip-avatar" style="background:${isAssigned ? '#9ca3af' : '#3b82f6'};">${_esc((u.prenom?.[0] || '') + (u.nom?.[0] || u.email?.[0] || '?'))}</span>
            <span class="orgchart-chip-name">${_esc(name)}</span>
            ${isAssigned ? '<span class="orgchart-chip-dot" title="Déjà affecté">✓</span>' : ''}
        </div>`;
    }).join('');

    const inspChips = inspecteurs.filter(i => {
        // Display name : use the linked user's identity when available (so it matches "Gestion des Accès")
        const linkedUser = userByInspId[i.id];
        const name = linkedUser
            ? ((`${linkedUser.prenom || ''} ${linkedUser.nom || ''}`.trim()) || linkedUser.nom_utilisateur || linkedUser.email || linkedUser.id)
            : ((`${i.prenom || ''} ${i.nom || ''}`.trim()) || i.numero_inspecteur || i.id);
        return _personMatches(name);
    }).map(i => {
        const linkedUser = userByInspId[i.id];
        const name = linkedUser
            ? ((`${linkedUser.prenom || ''} ${linkedUser.nom || ''}`.trim()) || linkedUser.nom_utilisateur || linkedUser.email || linkedUser.id)
            : ((`${i.prenom || ''} ${i.nom || ''}`.trim()) || i.numero_inspecteur || i.id);
        // When linked, the affectation is keyed on the user account (single source of truth)
        const dragType = linkedUser ? 'user' : 'inspecteur';
        const dragId   = linkedUser ? linkedUser.id : i.id;
        const isAssigned = assignedIds.has(`${dragType}:${dragId}`)
            // backward-compat: an existing affectation may still be keyed on the inspecteur id
            || assignedIds.has(`inspecteur:${i.id}`);
        const linkBadge = linkedUser ? ' <span class="orgchart-chip-link" title="Compte utilisateur lié">⛓</span>' : '';
        return `<div class="orgchart-chip ${isAssigned ? 'is-assigned' : ''}" ${isAssigned ? '' : 'draggable="true"'}
            ${isAssigned ? '' : `ondragstart="orgChartDragStart(event,'${dragType}','${dragId}')"`}
            title="${_esc(name)}${i.numero_inspecteur ? ' — ' + _esc(i.numero_inspecteur) : ''}${linkedUser ? ' — lié au compte ' + _esc(linkedUser.email || linkedUser.nom_utilisateur || '') : ''}${isAssigned ? ' — déjà affecté' : ''}">
            <span class="orgchart-chip-avatar" style="background:${isAssigned ? '#9ca3af' : '#059669'};">${_esc((i.prenom?.[0] || '') + (i.nom?.[0] || '?'))}</span>
            <span class="orgchart-chip-name">${_esc(name)}${linkBadge}</span>
            ${isAssigned ? '<span class="orgchart-chip-dot" title="Déjà affecté">✓</span>' : ''}
        </div>`;
    }).join('');

    // Libellé options : tous les nœuds, triés alphabétiquement
    const libelleOptions = (org || [])
        .slice()
        .sort((a, b) => (a.libelle || '').localeCompare(b.libelle || ''));
    const filtersBar = `<div class="orgchart-filters">
        <input type="text" id="orgChartSearchInput" placeholder="🔎 Rechercher..." value="${_esc(f.search)}"
            oninput="orgChartOnSearch(this.value)">
        <select onchange="window._orgChartFilters.libelle=this.value;renderShell();" title="Libellé">
            <option value="">Tous les libellés</option>
            ${libelleOptions.map(o => `<option value="${o.id}" ${f.libelle===o.id?'selected':''}>${_esc(o.sigle)} — ${_esc(o.libelle)}</option>`).join('')}
        </select>
        <label class="orgchart-chk">
            <input type="checkbox" ${f.onlyWithResp?'checked':''} onchange="window._orgChartFilters.onlyWithResp=this.checked;if(this.checked)window._orgChartFilters.onlyWithoutResp=false;renderShell();">
            Avec resp.
        </label>
        <label class="orgchart-chk">
            <input type="checkbox" ${f.onlyWithoutResp?'checked':''} onchange="window._orgChartFilters.onlyWithoutResp=this.checked;if(this.checked)window._orgChartFilters.onlyWithResp=false;renderShell();">
            Sans resp.
        </label>
        <button class="shell-btn shell-btn-sm" onclick="window._orgChartFilters={search:'',type:'',libelle:'',onlyWithResp:false,onlyWithoutResp:false,peopleSearch:window._orgChartFilters.peopleSearch||'',selectedNode:''};renderShell();" title="Réinitialiser">↺</button>
        <span class="orgchart-spacer"></span>
        <button class="shell-btn shell-btn-sm" onclick="orgChartZoom(-0.1)" title="Réduire">−</button>
        <button class="shell-btn shell-btn-sm" onclick="orgChartZoom(0.1)" title="Agrandir">+</button>
        <button class="shell-btn shell-btn-sm" onclick="orgChartZoom(0,true)" title="Réinitialiser le zoom">100%</button>
    </div>`;

    return `
    <div class="portal-page-header">
        <h3>${pt('organigramme')}</h3>
        <div class="portal-page-actions">
            <small style="color:var(--text-muted);">Glissez-déposez une personne sur un poste. Survolez une carte pour voir le libellé complet.</small>
        </div>
    </div>
    <style>
        .orgchart-wrap { display:flex; gap:0.75rem; align-items:flex-start; }
        .orgchart-canvas { flex:1; overflow:auto; padding:1rem; background:var(--bg); border:1px solid var(--border); border-radius:8px; min-height:60vh; }
        .orgchart-zoom-wrap { transform-origin: top center; }
        .orgchart-people { width:280px; flex-shrink:0; background:var(--bg-card); border:1px solid var(--border); border-radius:8px; padding:0.6rem; max-height:75vh; overflow:auto; position:sticky; top:0.5rem; }
        .orgchart-people h4 { margin:0.4rem 0 0.3rem; font-size:0.8rem; color:#374151; text-transform:uppercase; letter-spacing:0.04em; }
        .orgchart-chip { display:flex; align-items:center; gap:0.4rem; padding:0.3rem 0.45rem; background:var(--bg); border:1px solid var(--border); border-radius:6px; margin-bottom:0.25rem; cursor:grab; font-size:0.78rem; user-select:none; }
        .orgchart-chip:hover { border-color:#3b82f6; background:#eff6ff; }
        .orgchart-chip.is-assigned { opacity:0.5; background:#f3f4f6; cursor:not-allowed; pointer-events:auto; }
        .orgchart-chip.is-assigned:hover { border-color:var(--border); background:#f3f4f6; }
        .orgchart-chip.is-assigned .orgchart-chip-name { text-decoration:line-through; color:var(--text-muted); }
        .orgchart-chip-avatar { width:22px;height:22px;border-radius:50%;color:#fff;font-weight:700;font-size:0.7rem;display:inline-flex;align-items:center;justify-content:center; }
        .orgchart-chip-name { flex:1; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
        .orgchart-chip-dot { color:#22c55e; font-weight:800; }
        .orgchart-chip-link { color:#7c3aed; font-size:0.78rem; margin-left:2px; }

        .orgchart-filters { display:flex; flex-wrap:nowrap; gap:0.4rem; align-items:center; margin-bottom:0.6rem; padding:0.4rem 0.55rem; background:var(--bg-card); border:1px solid var(--border); border-radius:8px; font-size:0.78rem; overflow-x:auto; white-space:nowrap; }
        .orgchart-filters > * { flex:0 0 auto; }
        .orgchart-filters input[type=text], .orgchart-filters select { padding:0.22rem 0.4rem; border:1px solid var(--border); border-radius:4px; font-size:0.78rem; background:var(--bg); }
        .orgchart-filters input[type=text] { min-width:160px; max-width:220px; flex:1 1 180px; }
        .orgchart-filters select { max-width:240px; }
        .orgchart-chk { display:inline-flex; align-items:center; gap:0.25rem; font-size:0.74rem; white-space:nowrap; }
        .orgchart-spacer { flex:1 1 0; min-width:8px; }

        /* ── Tree using nested <ul><li> with CSS connectors (Mermaid-style) ── */
        .orgchart-tree, .orgchart-children { list-style:none; padding:0; margin:0; display:flex; justify-content:center; align-items:flex-start; }
        .orgchart-tree { padding-top:0.25rem; }
        .orgchart-children { padding-top:32px; position:relative; gap:0; }
        .orgchart-cell { flex:0 0 auto; padding:0 6px; position:relative; display:flex; justify-content:center; }
        /* Vertical line going down from each parent (drawn under .orgchart-children::before) */
        .orgchart-children::before { content:''; position:absolute; top:0; left:50%; width:2px; height:16px; background:#94a3b8; transform:translateX(-1px); }
        /* Horizontal bar above each child cell — width covers half on the left + half on the right except for ends */
        .orgchart-cell::before { content:''; position:absolute; top:0; left:0; right:0; height:2px; background:#94a3b8; }
        /* Vertical line from horizontal bar down to the child card */
        .orgchart-cell::after { content:''; position:absolute; top:0; left:50%; width:2px; height:16px; background:#94a3b8; transform:translateX(-1px); }
        /* Hide outer half of the horizontal bar for first/last cells so it only spans between siblings */
        .orgchart-cell:first-child::before { left:50%; }
        .orgchart-cell:last-child::before  { right:50%; }
        .orgchart-cell:only-child::before  { display:none; }
        .orgchart-branch { display:flex; flex-direction:column; align-items:center; gap:0; }

        .orgchart-node { width:150px; min-height:78px; background:#fff; border:2px solid var(--border); border-radius:8px; padding:0.45rem 0.5rem; box-shadow:0 1px 3px rgba(0,0,0,0.06); transition:all 0.15s ease; text-align:center; cursor:pointer; }
        .orgchart-node:hover { border-color:#3b82f6; }
        .orgchart-node.drag-over { border-color:#1d4ed8; background:#eff6ff; transform:scale(1.04); }
        .orgchart-node.is-selected { border-color:#7c3aed; box-shadow:0 0 0 3px rgba(124,58,237,0.18); background:#faf5ff; }
        .orgchart-table-wrap { background:var(--bg-card); border:1px solid var(--border); border-radius:8px; }
        .orgchart-table-header { display:flex; align-items:center; padding:0.4rem 0.65rem; border-bottom:1px solid var(--border); }
        .orgchart-table-scroll { max-height:42vh; overflow:auto; }
        .orgchart-table th, .orgchart-table td { font-size:0.78rem; }
        .orgchart-table .orgchart-type { display:inline-block; color:#fff; border-radius:3px; text-transform:uppercase; letter-spacing:0.05em; font-weight:700; }
        .orgchart-type { display:inline-block;color:#fff;border-radius:3px;font-size:0.62rem;text-transform:uppercase;letter-spacing:0.05em;padding:0.05rem 0.4rem;margin-bottom:0.2rem;font-weight:700; }
        .orgchart-sigle { font-size:1rem; font-weight:800; color:#1f2937; line-height:1.1; word-break:break-word; }
        .orgchart-resp { font-size:0.7rem; padding:0.15rem 0.3rem; background:#fef3c7; border-radius:4px; margin:0.3rem 0 0.1rem; color:#92400e; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
        .orgchart-resp .resp-icon { color:#d97706; font-weight:900; margin-right:2px; }
        .orgchart-ratt-list { display:flex; flex-wrap:wrap; gap:0.15rem; margin-top:0.25rem; justify-content:center; }
        .orgchart-ratt-chip { display:inline-flex; align-items:center; gap:0.15rem; background:#dbeafe; border-radius:3px; padding:0.05rem 0.25rem; font-size:0.65rem; color:#1d4ed8; max-width:130px; }
        .orgchart-ratt-chip .rc-name { overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
        .orgchart-ratt-chip .rc-x { background:none; border:none; color:#1d4ed8; cursor:pointer; padding:0 2px; font-size:0.65rem; line-height:1; }
        .orgchart-ratt-chip .rc-x:hover { color:#dc2626; }
    </style>
    ${filtersBar}
    <div class="orgchart-wrap">
        <div style="flex:1;display:flex;flex-direction:column;gap:0.6rem;">
            <div class="orgchart-canvas">
                <div class="orgchart-zoom-wrap" id="orgChartZoomWrap" style="transform:scale(${window._orgChartZoom || 1});">${treeHtml}</div>
            </div>
            ${tableHtml}
        </div>
        <div class="orgchart-people">
            <input type="text" id="orgChartPeopleSearch" placeholder="${pt('search')} (personnes)..." value="${_esc(f.peopleSearch || '')}" class="shell-input" style="width:100%;font-size:0.78rem;padding:0.3rem 0.4rem;margin-bottom:0.4rem;" oninput="orgChartOnPeopleSearch(this.value)">
            <h4>Utilisateurs (${visibleUsers.length})</h4>
            <div>${userChips || '<div style="color:var(--text-muted);font-style:italic;font-size:0.75rem;">Aucun résultat</div>'}</div>
            <h4>Inspecteurs (${inspecteurs.length})</h4>
            <div>${inspChips || '<div style="color:var(--text-muted);font-style:italic;font-size:0.75rem;">Aucun résultat</div>'}</div>
        </div>
    </div>`;
}

// Export the org chart table to Excel (.xls — html/excel format) or PDF (print-window)
function orgChartExportTable(format) {
    const f = window._orgChartFilters || {};
    const org = (PESSCO.sharedData.organisation || []);
    const orgIndex = {}; org.forEach(o => { orgIndex[o.id] = o; });
    const assignments = PESSCO.sharedData.organisationAssignments || [];
    const users = PESSCO.sharedData.users || [];
    const inspecteurs = PESSCO.sharedData.inspecteurs || [];
    const _esc = s => String(s||'').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
    function personLabel(pid, ptype) {
        if (ptype === 'user') {
            const u = users.find(x => x.id === pid);
            if (!u) return '(inconnu)';
            return (`${u.prenom || ''} ${u.nom || ''}`.trim()) || u.nom_utilisateur || u.email || pid;
        }
        const i = inspecteurs.find(x => x.id === pid);
        if (!i) return '(inconnu)';
        return (`${i.prenom || ''} ${i.nom || ''}`.trim()) || i.numero_inspecteur || pid;
    }
    // Replay the filter logic
    const search = (f.search || '').toLowerCase();
    function _matchesNode(o) {
        if (f.type && o.type !== f.type) return false;
        if (f.libelle && o.id !== f.libelle) return false;
        if (search) {
            const txt = `${o.sigle || ''} ${o.libelle || ''} ${o.type || ''}`.toLowerCase();
            if (!txt.includes(search)) return false;
        }
        const myA = assignments.filter(a => a.org_id === o.id);
        const hasResp = myA.some(a => a.role === 'responsable');
        if (f.onlyWithResp && !hasResp) return false;
        if (f.onlyWithoutResp && hasResp) return false;
        return true;
    }
    const anyStrict = !!(f.type || f.libelle || f.search || f.onlyWithResp || f.onlyWithoutResp);
    let nodes = anyStrict ? org.filter(_matchesNode) : org.slice();
    if (f.selectedNode) {
        const childrenByParent = {};
        org.forEach(o => { if (o.parent_id) (childrenByParent[o.parent_id] = childrenByParent[o.parent_id] || []).push(o); });
        const keep = new Set();
        (function _walk(id) { keep.add(id); (childrenByParent[id] || []).forEach(c => _walk(c.id)); })(f.selectedNode);
        nodes = org.filter(o => keep.has(o.id));
    }
    function _pathOf(o) {
        const path = [];
        let cur = o;
        while (cur) { path.unshift((cur.sigle || '') + '|' + (cur.libelle || '')); cur = cur.parent_id ? orgIndex[cur.parent_id] : null; }
        return path.join(' / ');
    }
    nodes = nodes.slice().sort((a, b) => _pathOf(a).localeCompare(_pathOf(b)));

    function rowFor(n) {
        const myA = assignments.filter(a => a.org_id === n.id);
        const responsable = myA.find(a => a.role === 'responsable');
        const rattaches = myA.filter(a => a.role === 'rattache');
        const parent = n.parent_id ? orgIndex[n.parent_id] : null;
        return {
            niveau: n.type || '',
            sigle: n.sigle || '',
            libelle: n.libelle || '',
            parent: parent ? `${parent.sigle} (${parent.type})` : '',
            responsable: responsable ? personLabel(responsable.person_id, responsable.person_type) : '',
            rattachements: rattaches.map(r => '- ' + personLabel(r.person_id, r.person_type)).join('\n')
        };
    }
    const rows = nodes.map(rowFor);

    const today = new Date().toISOString().slice(0, 10);
    const fname = `organigramme_${today}`;

    if (format === 'excel') {
        // HTML-as-Excel: Excel opens HTML tables natively. File saved with .xls extension.
        const html = `<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel" xmlns="http://www.w3.org/TR/REC-html40">
        <head><meta charset="UTF-8"><style>
            table { border-collapse:collapse; }
            th { background:#1a365d; color:#fff; padding:6px 8px; border:1px solid #999; }
            td { padding:4px 8px; border:1px solid #ccc; vertical-align:top; mso-number-format:"\\@"; }
            td.wrap { white-space:pre-line; }
        </style></head><body>
        <table>
            <thead><tr><th>Niveau</th><th>Sigle</th><th>Libellé</th><th>Rattaché à</th><th>Responsable</th><th>Rattachements</th></tr></thead>
            <tbody>${rows.map(r => `<tr>
                <td>${_esc(r.niveau)}</td>
                <td>${_esc(r.sigle)}</td>
                <td>${_esc(r.libelle)}</td>
                <td>${_esc(r.parent)}</td>
                <td>${_esc(r.responsable)}</td>
                <td class="wrap">${_esc(r.rattachements)}</td>
            </tr>`).join('')}</tbody>
        </table></body></html>`;
        const blob = new Blob([html], { type: 'application/vnd.ms-excel' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url; a.download = fname + '.xls';
        document.body.appendChild(a); a.click(); document.body.removeChild(a);
        setTimeout(() => URL.revokeObjectURL(url), 1000);
        return;
    }

    if (format === 'pdf') {
        // Open a clean print window and trigger Save-as-PDF
        const w = window.open('', '_blank');
        if (!w) { shellShowToast('Veuillez autoriser les pop-ups pour exporter.', 'error'); return; }
        const title = 'Organigramme — ' + today;
        w.document.write(`<!doctype html><html><head><meta charset="UTF-8"><title>${_esc(title)}</title>
            <style>
                body { font-family: Arial, sans-serif; margin:1cm; color:#1f2937; }
                h1 { font-size:14pt; margin:0 0 0.4cm; color:#1a365d; }
                .meta { font-size:9pt; color:#6b7280; margin-bottom:0.4cm; }
                table { width:100%; border-collapse:collapse; font-size:9pt; }
                th { background:#1a365d; color:#fff; padding:5px 6px; text-align:left; border:1px solid #999; }
                td { padding:4px 6px; border:1px solid #ccc; vertical-align:top; white-space:pre-line; }
                tr:nth-child(even) td { background:#f9fafb; }
                @page { size: A4 landscape; margin: 1cm; }
            </style></head><body>
            <h1>${_esc(title)}</h1>
            <div class="meta">${rows.length} ligne${rows.length>1?'s':''}${f.selectedNode ? ' — Sélection : ' + _esc(orgIndex[f.selectedNode]?.sigle || '') : ''}</div>
            <table>
                <thead><tr><th>Niveau</th><th>Sigle</th><th>Libellé</th><th>Rattaché à</th><th>Responsable</th><th>Rattachements</th></tr></thead>
                <tbody>${rows.map(r => `<tr>
                    <td>${_esc(r.niveau)}</td>
                    <td><strong>${_esc(r.sigle)}</strong></td>
                    <td>${_esc(r.libelle)}</td>
                    <td>${_esc(r.parent)}</td>
                    <td>${_esc(r.responsable)}</td>
                    <td>${_esc(r.rattachements)}</td>
                </tr>`).join('')}</tbody>
            </table>
            <script>window.onload = function(){ setTimeout(function(){ window.print(); }, 200); };</script>
        </body></html>`);
        w.document.close();
        return;
    }
}

// Select / toggle a node in the chart : drives the table view below
function orgChartSelectNode(nodeId) {
    window._orgChartFilters = window._orgChartFilters || {};
    if (!nodeId) { window._orgChartFilters.selectedNode = ''; }
    else { window._orgChartFilters.selectedNode = (window._orgChartFilters.selectedNode === nodeId) ? '' : nodeId; }
    renderShell();
}

function orgChartZoom(delta, reset) {
    if (typeof window._orgChartZoom !== 'number') window._orgChartZoom = 1;
    if (reset) window._orgChartZoom = 1;
    else window._orgChartZoom = Math.max(0.4, Math.min(1.8, window._orgChartZoom + delta));
    const el = document.getElementById('orgChartZoomWrap');
    if (el) el.style.transform = `scale(${window._orgChartZoom})`;
}

// Debounced re-render preserving focus & caret of a given input id.
function _orgChartDebouncedRender(inputId) {
    clearTimeout(window._orgRenderTimer);
    window._orgRenderTimer = setTimeout(() => {
        renderShell();
        // After re-render the original input is gone — refocus the one we recreated.
        const el = document.getElementById(inputId);
        if (el) {
            el.focus();
            try { el.setSelectionRange(el.value.length, el.value.length); } catch (e) {}
        }
    }, 250);
}

// Search input handlers: update state immediately, debounce the re-render to keep the field usable.
function orgChartOnSearch(val) {
    window._orgChartFilters = window._orgChartFilters || {};
    window._orgChartFilters.search = val;
    _orgChartDebouncedRender('orgChartSearchInput');
}
function orgChartOnPeopleSearch(val) {
    window._orgChartFilters = window._orgChartFilters || {};
    window._orgChartFilters.peopleSearch = val;
    _orgChartDebouncedRender('orgChartPeopleSearch');
}

function orgChartDragStart(ev, personType, personId) {
    ev.dataTransfer.setData('text/plain', JSON.stringify({ personType, personId }));
    ev.dataTransfer.effectAllowed = 'copy';
}

async function orgChartDropPerson(ev, orgId) {
    let data;
    try { data = JSON.parse(ev.dataTransfer.getData('text/plain')); } catch (e) { return; }
    if (!data.personId) return;
    // Ask role
    const role = await orgChartAskRole();
    if (!role) return;
    // If 'responsable', enforce one responsable per poste : delete previous if any
    const assignments = PESSCO.sharedData.organisationAssignments || [];
    if (role === 'responsable') {
        const existing = assignments.find(a => a.org_id === orgId && a.role === 'responsable');
        if (existing) {
            try { await api(`/api/organisation-assignments/${existing.id}`, { method: 'DELETE' }); } catch (e) {}
        }
    }
    // Avoid the same person being added twice in the same role for the same poste
    const dup = assignments.find(a => a.org_id === orgId && a.person_id === data.personId && a.person_type === data.personType && a.role === role);
    if (dup) {
        shellShowToast('Cette personne est déjà affectée à ce poste avec ce rôle.', 'warning');
        return;
    }
    try {
        await api('/api/organisation-assignments', { method:'POST', body: JSON.stringify({
            id: 'oa_' + Date.now() + '_' + Math.random().toString(36).slice(2, 8),
            org_id: orgId, person_id: data.personId, person_type: data.personType, role
        })});
        await loadSharedData();
        renderShell();
    } catch (e) { shellShowToast(e.message || 'Erreur', 'error'); }
}

function orgChartAskRole() {
    return new Promise(resolve => {
        const html = `
            <div style="padding:0.5rem 0;">
                <p style="margin-bottom:0.6rem;">Quel rôle souhaitez-vous attribuer à cette personne pour ce poste ?</p>
                <div style="display:flex;gap:0.5rem;flex-direction:column;">
                    <button class="shell-btn shell-btn-primary" onclick="window._orgChartRoleResolve('responsable')">★ Responsable du poste</button>
                    <button class="shell-btn shell-btn-secondary" onclick="window._orgChartRoleResolve('rattache')">↳ Rattaché hiérarchiquement</button>
                    <button class="shell-btn" onclick="window._orgChartRoleResolve(null)">Annuler</button>
                </div>
            </div>`;
        window._orgChartRoleResolve = (val) => { shellCloseModal(); resolve(val); };
        shellShowModal('Affectation à un poste', html, null);
    });
}

async function orgChartUnassign(assignmentId) {
    if (!confirm('Retirer cette affectation ?')) return;
    try {
        await api(`/api/organisation-assignments/${assignmentId}`, { method:'DELETE' });
        await loadSharedData();
        renderShell();
    } catch (e) { shellShowToast(e.message || 'Erreur', 'error'); }
}

// ══════════ Prestataires ══════════
function renderParamPrestataires() {
    // Déduplication défensive par id pour éviter qu'un même prestataire apparaisse
    // deux fois si la liste partagée contient des doublons.
    const _rawPrest = PESSCO.sharedData.prestataires || [];
    const _seenP = new Set();
    const prestataires = _rawPrest.filter(p => {
        if (!p || !p.id) return true;
        if (_seenP.has(p.id)) return false;
        _seenP.add(p.id); return true;
    });
    const domaines = PESSCO.sharedData.domaines || [];
    const secteurs = PESSCO.sharedData.secteurs || [];
    const f = window._prestFilters;
    const isAdmin = PESSCO.user?.role === 'Administrateur';

    const filterBar = `<div class="cfg-filter-bar flex-filter">
        <span class="filter-label">${pt('filter')}:</span>
        <select onchange="window._prestFilters.domaine=this.value;window._prestFilters.secteur='';renderShell();">
            <option value="">-- ${pt('domain_label')} --</option>
            ${domaines.map(d => `<option value="${d.id}" ${f.domaine===d.id?'selected':''}>${d.code} - ${d.nom}</option>`).join('')}
        </select>
        <select onchange="window._prestFilters.secteur=this.value;renderShell();">
            <option value="">-- ${pt('sector')} --</option>
            ${(f.domaine ? secteurs.filter(s => s.domaine_id === f.domaine) : secteurs).map(s => `<option value="${s.id}" ${f.secteur===s.id?'selected':''}>${s.code} - ${s.nom}</option>`).join('')}
        </select>
        <input type="text" id="shell-prest-search" placeholder="${pt('search')}..." value="${f.search}" oninput="_pesSearchInput(this, () => { window._prestFilters.search=document.getElementById('shell-prest-search').value; renderShell(); })">
        <button class="shell-btn-icon btn-icon-reset" onclick="window._prestFilters={domaine:'',secteur:'',search:''};renderShell();" title="${pt('reset_filters')}">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="1 4 1 10 7 10"/><path d="M3.51 15a9 9 0 1 0 2.13-9.36L1 10"/></svg>
        </button>
    </div>`;

    const search = f.search.toLowerCase();
    const filtered = prestataires.filter(p => {
        if (f.domaine && p.domaine_id !== f.domaine) return false;
        if (f.secteur && p.secteur_id !== f.secteur) return false;
        if (search) {
            const txt = `${p.nom} ${p.trigramme} ${p.dirigeant || ''} ${p.point_focal || ''} ${p.email_prestataire || ''}`.toLowerCase();
            if (!txt.includes(search)) return false;
        }
        return true;
    });

    return `
    ${configToolbar('prestataires', pt('prestataires'), "openPrestataireModal()")}
    ${filterBar}
    <div class="shell-table-container"><table class="shell-table">
        <thead><tr>
            <th>${pt('trigramme')}</th>
            <th>${pt('designation')}</th>
            <th>Réf Agrément</th>
            <th>${pt('domains')}</th>
            <th>${pt('sector')}</th>
            <th>Fonction Resp.</th>
            <th>Dirigeant</th>
            <th>Point Focal</th>
            <th>Email Prest.</th>
            <th>Email PF</th>
            <th>N° PF</th>
            <th>${pt('status')}</th>
            <th>${pt('actions')}</th>
        </tr></thead>
        <tbody>${filtered.map(p => {
            const dom = domaines.find(d => d.id === p.domaine_id);
            const sec = secteurs.find(s => s.id === p.secteur_id);
            const statut = p.statut || 'actif';
            return `<tr class="${statut==='inactif'?'row-inactive':''}">
                <td><strong>${p.trigramme || '-'}</strong></td>
                <td>${p.nom || '-'}</td>
                <td>${p.ref_agrement || '-'}</td>
                <td>${dom ? dom.code : '-'}</td>
                <td>${sec ? sec.code : '-'}</td>
                <td>${p.fonction_responsable || '-'}</td>
                <td>${p.dirigeant || '-'}</td>
                <td>${p.point_focal || '-'}</td>
                <td>${p.email_prestataire || '-'}</td>
                <td>${p.email_point_focal || '-'}</td>
                <td>${p.numero_point_focal || '-'}</td>
                <td><span class="shell-badge ${statut==='actif'?'badge-active':'badge-inactive'}">${statut}</span></td>
                <td class="actions-cell">
                    <button class="shell-btn-icon" onclick="openPrestataireModal('${p.id}')" title="${pt('edit')}">${SHELL_ICONS.edit}</button>
                    <button class="shell-btn-icon" onclick="shellTogglePrestStatut('${p.id}','${statut}')" title="${statut==='actif'?pt('deactivate'):pt('activate')}">
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="${statut==='actif'?'#d97706':'#059669'}" stroke-width="2"><circle cx="12" cy="12" r="10"/><path d="${statut==='actif'?'M15 9l-6 6M9 9l6 6':'M9 12l2 2 4-4'}"/></svg>
                    </button>
                    ${isAdmin ? `<button class="shell-btn-icon" onclick="shellDeleteItem('/api/prestataires','${p.id}')" title="${pt('delete')}">${SHELL_ICONS.delete}</button>` : ''}
                </td>
            </tr>`;
        }).join('') || `<tr><td colspan="13" class="text-center">${pt('no_data')}</td></tr>`}</tbody>
    </table></div>`;
}

async function openPrestataireModal(itemId) {
    const prestataires = PESSCO.sharedData.prestataires || [];
    const domaines = PESSCO.sharedData.domaines || [];
    const secteurs = PESSCO.sharedData.secteurs || [];
    let item = itemId ? prestataires.find(p => p.id === itemId) : null;

    const fSecteurs = domaines.length > 0 ? secteurs : secteurs;

    shellShowModal(itemId ? pt('edit') + ' - ' + pt('prestataires') : pt('add') + ' - ' + pt('prestataires'), `
        <div class="shell-form-row">
            <div class="shell-form-group"><label>${pt('trigramme')} *</label><input id="prestTrigramme" class="shell-input" value="${item?.trigramme||''}" maxlength="5"></div>
            <div class="shell-form-group"><label>${pt('designation')} *</label><input id="prestNom" class="shell-input" value="${item?.nom||''}"></div>
        </div>
        <div class="shell-form-row">
            <div class="shell-form-group"><label>Réf Agrément</label><input id="prestRefAgrement" class="shell-input" value="${item?.ref_agrement||''}" placeholder="Ex: AGR-2025-001"></div>
        </div>
        <div class="shell-form-row">
            <div class="shell-form-group"><label>${pt('domain_label')}</label>
                <select id="prestDomaine" class="shell-input" onchange="document.getElementById('prestSecteur').innerHTML='<option value=\\'\\'>--</option>'+${JSON.stringify(secteurs)}.filter(s=>!this.value||s.domaine_id===this.value).map(s=>'<option value=\\''+s.id+'\\'>'+s.code+' - '+s.nom+'</option>').join('');">
                    <option value="">--</option>
                    ${domaines.map(d => `<option value="${d.id}" ${item?.domaine_id===d.id?'selected':''}>${d.code} - ${d.nom}</option>`).join('')}
                </select>
            </div>
            <div class="shell-form-group"><label>${pt('sector')}</label>
                <select id="prestSecteur" class="shell-input">
                    <option value="">--</option>
                    ${(item?.domaine_id ? secteurs.filter(s => s.domaine_id === item.domaine_id) : secteurs).map(s => `<option value="${s.id}" ${item?.secteur_id===s.id?'selected':''}>${s.code} - ${s.nom}</option>`).join('')}
                </select>
            </div>
        </div>
        <div class="shell-form-row">
            <div class="shell-form-group"><label>Fonction du Responsable</label><input id="prestFonctionResp" class="shell-input" value="${item?.fonction_responsable||''}"></div>
            <div class="shell-form-group"><label>Dirigeant</label><input id="prestDirigeant" class="shell-input" value="${item?.dirigeant||''}"></div>
        </div>
        <div class="shell-form-row">
            <div class="shell-form-group"><label>Point Focal</label><input id="prestPointFocal" class="shell-input" value="${item?.point_focal||''}"></div>
            <div class="shell-form-group"><label>Email Prestataire</label><input id="prestEmailPrest" class="shell-input" type="email" value="${item?.email_prestataire||''}"></div>
        </div>
        <div class="shell-form-row">
            <div class="shell-form-group"><label>Email Point Focal</label><input id="prestEmailPF" class="shell-input" type="email" value="${item?.email_point_focal||''}"></div>
            <div class="shell-form-group"><label>Numéro Point Focal</label><input id="prestNumeroPF" class="shell-input" value="${item?.numero_point_focal||''}"></div>
        </div>
        <div class="shell-form-group"><label>${pt('status')}</label>
            <select id="prestStatut" class="shell-input">
                <option value="actif" ${(!item||item.statut==='actif')?'selected':''}>${pt('active')}</option>
                <option value="inactif" ${item?.statut==='inactif'?'selected':''}>${pt('inactive')}</option>
            </select>
        </div>
    `, `<button class="shell-btn shell-btn-outline" onclick="shellCloseModal()">${pt('cancel')}</button>
        <button class="shell-btn shell-btn-primary" onclick="savePrestataireItem('${itemId||''}')">${pt('save')}</button>`);
}

async function savePrestataireItem(itemId) {
    const data = {
        nom: document.getElementById('prestNom').value,
        trigramme: document.getElementById('prestTrigramme').value,
        ref_agrement: document.getElementById('prestRefAgrement').value,
        domaine_id: document.getElementById('prestDomaine').value,
        secteur_id: document.getElementById('prestSecteur').value,
        fonction_responsable: document.getElementById('prestFonctionResp').value,
        dirigeant: document.getElementById('prestDirigeant').value,
        point_focal: document.getElementById('prestPointFocal').value,
        email_prestataire: document.getElementById('prestEmailPrest').value,
        email_point_focal: document.getElementById('prestEmailPF').value,
        numero_point_focal: document.getElementById('prestNumeroPF').value,
        statut: document.getElementById('prestStatut').value
    };
    if (!data.nom || !data.trigramme) { shellShowToast(pt('required_field'), 'error'); return; }
    try {
        if (itemId) await api(`/api/prestataires/${itemId}`, { method: 'PUT', body: JSON.stringify(data) });
        else await api('/api/prestataires', { method: 'POST', body: JSON.stringify(data) });
        shellCloseModal();
        await loadSharedData();
        renderShell();
    } catch (e) { shellShowToast(e.message, 'error'); }
}

async function shellTogglePrestStatut(itemId, currentStatut) {
    const newStatut = currentStatut === 'actif' ? 'inactif' : 'actif';
    const msg = newStatut === 'inactif' ? pt('confirm_deactivate') : pt('confirm_activate');
    if (!confirm(msg)) return;
    try {
        await api(`/api/prestataires/${itemId}`, { method: 'PUT', body: JSON.stringify({ statut: newStatut, actif: newStatut === 'actif' }) });
        await loadSharedData();
        renderShell();
    } catch (e) { shellShowToast(e.message, 'error'); }
}

// ══════════ Inspecteurs ══════════
function renderParamInspecteurs() {
    // Déduplication défensive par id : si l'API renvoie deux fois la même ligne
    // (rechargement / hydratation multiple), une seule occurrence est conservée.
    const _rawInsp = PESSCO.sharedData.inspecteurs || [];
    const _seen = new Set();
    const inspecteurs = _rawInsp.filter(i => {
        if (!i || !i.id) return true;
        if (_seen.has(i.id)) return false;
        _seen.add(i.id); return true;
    });
    const domaines = PESSCO.sharedData.domaines || [];
    const f = window._inspFilters;
    const niveauxData = (PESSCO.sharedData.niveauxQualifications || []).filter(n => n.statut === 'actif').sort((a, b) => (a.ordre || 0) - (b.ordre || 0));
    const niveaux = niveauxData.length > 0 ? niveauxData.map(n => n.libelle) : ['Junior','Intermédiaire','Senior','Expert'];

    const filterBar = `<div class="cfg-filter-bar flex-filter">
        <span class="filter-label">${pt('filter')}:</span>
        <select onchange="window._inspFilters.domaine=this.value;renderShell();">
            <option value="">-- ${pt('domain_label')} --</option>
            ${domaines.map(d => `<option value="${d.id}" ${f.domaine===d.id?'selected':''}>${d.code} - ${d.nom}</option>`).join('')}
        </select>
        <select onchange="window._inspFilters.niveau=this.value;renderShell();">
            <option value="">-- ${pt('niveau_qualification')} --</option>
            ${niveaux.map(n => `<option value="${n}" ${f.niveau===n?'selected':''}>${n}</option>`).join('')}
        </select>
        <input type="text" id="shell-insp-search" placeholder="${pt('search')}..." value="${f.search}" oninput="_pesSearchInput(this, () => { window._inspFilters.search=document.getElementById('shell-insp-search').value; renderShell(); })">
        <button class="shell-btn-icon btn-icon-reset" onclick="window._inspFilters={domaine:'',niveau:'',search:''};renderShell();" title="${pt('reset_filters')}">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="1 4 1 10 7 10"/><path d="M3.51 15a9 9 0 1 0 2.13-9.36L1 10"/></svg>
        </button>
    </div>`;

    const search = f.search.toLowerCase();
    const filtered = inspecteurs.filter(i => {
        if (f.domaine) {
            const iDoms = (() => { try { return JSON.parse(i.domaines || '[]'); } catch { return []; } })();
            if (!iDoms.includes(f.domaine)) return false;
        }
        if (f.niveau && i.niveau_qualification !== f.niveau) return false;
        if (search) {
            const txt = `${i.nom} ${i.prenom} ${i.email} ${i.numero_inspecteur}`.toLowerCase();
            if (!txt.includes(search)) return false;
        }
        return true;
    });

    return `
    ${configToolbar('inspecteurs', pt('inspectors_list'), "openInspecteurModal()")}
    ${filterBar}
    <div class="shell-table-container"><table class="shell-table">
        <thead><tr><th>ID</th><th>${pt('name')} &amp; ${pt('first_name')}</th><th>${pt('email')}</th><th>${pt('domains')}</th><th>${pt('niveau_qualification')}</th><th>${pt('status')}</th><th>${pt('actions')}</th></tr></thead>
        <tbody>${filtered.map(i => {
            const doms = (() => { try { return JSON.parse(i.domaines || '[]'); } catch { return []; } })()
                .map(d => { const dom = domaines.find(x => x.id === d); return dom ? dom.code : d; }).join(', ');
            const statut = i.statut || 'actif';
            const fullName = [i.nom || '', i.prenom || ''].filter(Boolean).join(' ') || '-';
            return `<tr class="${statut==='inactif'?'row-inactive':''}">
                <td><strong>${i.numero_inspecteur || '-'}</strong></td>
                <td>${fullName}</td>
                <td>${i.email || '-'}</td>
                <td>${doms || '-'}</td>
                <td>${i.niveau_qualification || '-'}</td>
                <td><span class="shell-badge ${statut==='actif'?'badge-active':'badge-inactive'}">${statut}</span></td>
                <td class="actions-cell">
                    <button class="shell-btn-icon" onclick="openInspecteurModal('${i.id}')" title="${pt('edit')}">${SHELL_ICONS.edit}</button>
                    <button class="shell-btn-icon" onclick="shellToggleStatut('/api/inspecteurs','${i.id}','${statut}')" title="${statut==='actif'?pt('deactivate'):pt('activate')}">
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="${statut==='actif'?'#d97706':'#059669'}" stroke-width="2"><circle cx="12" cy="12" r="10"/><path d="${statut==='actif'?'M15 9l-6 6M9 9l6 6':'M9 12l2 2 4-4'}"/></svg>
                    </button>
                    <button class="shell-btn-icon" onclick="shellDeleteItem('/api/inspecteurs','${i.id}')" title="${pt('delete')}">${SHELL_ICONS.delete}</button>
                </td>
            </tr>`;
        }).join('') || `<tr><td colspan="7" class="text-center">${pt('no_data')}</td></tr>`}</tbody>
    </table></div>`;
}

async function openInspecteurModal(itemId) {
    const inspecteurs = PESSCO.sharedData.inspecteurs || [];
    const domaines = PESSCO.sharedData.domaines || [];
    let item = itemId ? inspecteurs.find(i => i.id === itemId) : null;

    shellShowModal(itemId ? pt('edit') + ' - ' + pt('inspectors_list') : pt('add') + ' - ' + pt('inspectors_list'), `
        <div class="shell-form-row">
            <div class="shell-form-group"><label>${pt('name')} *</label><input id="inspNom" class="shell-input" value="${item?.nom||''}"></div>
            <div class="shell-form-group"><label>${pt('first_name')} *</label><input id="inspPrenom" class="shell-input" value="${item?.prenom||''}"></div>
        </div>
        <div class="shell-form-row">
            <div class="shell-form-group"><label>N° Inspecteur</label><input id="inspNumero" class="shell-input" value="${item?.numero_inspecteur||''}"></div>
            <div class="shell-form-group"><label>${pt('email')}</label><input id="inspEmail" class="shell-input" value="${item?.email||''}"></div>
        </div>
        <div class="shell-form-row">
            <div class="shell-form-group"><label>${pt('telephone')}</label><input id="inspTel" class="shell-input" value="${item?.telephone||''}"></div>
            <div class="shell-form-group"><label>${pt('specialite')}</label><input id="inspSpec" class="shell-input" value="${item?.specialite||''}"></div>
        </div>
        <div class="shell-form-row">
            <div class="shell-form-group"><label>${pt('niveau_qualification')}</label>
                <select id="inspNiveau" class="shell-input">
                    ${((PESSCO.sharedData.niveauxQualifications || []).filter(n => n.statut === 'actif').sort((a, b) => (a.ordre||0) - (b.ordre||0)).map(n => n.libelle).length > 0
                      ? (PESSCO.sharedData.niveauxQualifications || []).filter(n => n.statut === 'actif').sort((a, b) => (a.ordre||0) - (b.ordre||0)).map(n => n.libelle)
                      : ['Junior','Intermédiaire','Senior','Expert']
                    ).map(n => `<option value="${n}" ${item?.niveau_qualification===n?'selected':''}>${n}</option>`).join('')}
                </select>
            </div>
            <div class="shell-form-group"><label>${pt('status')}</label>
                <select id="inspStatut" class="shell-input">
                    <option value="actif" ${(!item||item.statut==='actif')?'selected':''}>${pt('active')}</option>
                    <option value="inactif" ${item?.statut==='inactif'?'selected':''}>${pt('inactive')}</option>
                </select>
            </div>
        </div>
        <div class="shell-form-group"><label>${pt('domains')}</label>
            <div style="display:flex;flex-wrap:wrap;gap:0.5rem;">
                ${domaines.map(d => {
                    const checked = (() => { try { return JSON.parse(item?.domaines||'[]').includes(d.id); } catch { return false; } })();
                    return `<label style="display:flex;align-items:center;gap:0.25rem;font-size:0.85rem;">
                        <input type="checkbox" class="inspDomCheck" value="${d.id}" ${checked?'checked':''}> ${d.code}
                    </label>`;
                }).join('')}
            </div>
        </div>
    `, `<button class="shell-btn shell-btn-outline" onclick="shellCloseModal()">${pt('cancel')}</button>
        <button class="shell-btn shell-btn-primary" onclick="saveInspecteur('${itemId||''}')">${pt('save')}</button>`);
}

async function saveInspecteur(itemId) {
    const data = {
        nom: document.getElementById('inspNom').value,
        prenom: document.getElementById('inspPrenom').value,
        numero_inspecteur: document.getElementById('inspNumero').value,
        email: document.getElementById('inspEmail').value,
        telephone: document.getElementById('inspTel').value,
        specialite: document.getElementById('inspSpec').value,
        niveau_qualification: document.getElementById('inspNiveau').value,
        statut: document.getElementById('inspStatut').value,
        domaines: JSON.stringify([...document.querySelectorAll('.inspDomCheck:checked')].map(c => c.value))
    };
    if (!data.nom || !data.prenom) { shellShowToast(pt('required_field'), 'error'); return; }
    try {
        if (itemId) await api(`/api/inspecteurs/${itemId}`, { method: 'PUT', body: JSON.stringify(data) });
        else await api('/api/inspecteurs', { method: 'POST', body: JSON.stringify(data) });
        shellCloseModal();
        await loadSharedData();
        renderShell();
    } catch (e) { shellShowToast(e.message, 'error'); }
}

// ══════════ Exigences ══════════
function renderParamExigences() {
    const exigences = PESSCO.sharedData.exigences || [];
    const domaines = PESSCO.sharedData.domaines || [];
    const secteurs = PESSCO.sharedData.secteurs || [];
    const sousActivites = PESSCO.sharedData.sousActivites || [];
    const themes = PESSCO.sharedData.themesSupervision || [];
    const f = window._exFilters;

    const fSecteurs = f.domaine ? secteurs.filter(s => s.domaine_id === f.domaine) : secteurs;
    const fSAs = f.secteur ? sousActivites.filter(sa => sa.secteur_id === f.secteur) : sousActivites;
    // Thèmes dynamiques : filtrés par sous-activité sélectionnée
    const fThemes = themes.filter(t =>
        t.statut === 'actif' && (!f.sa || t.sous_activite_id === f.sa)
    );

    const filterBar = `<div class="cfg-filter-bar flex-filter">
        <span class="filter-label">${pt('filter')}:</span>
        <select onchange="window._exFilters.domaine=this.value;window._exFilters.secteur='';window._exFilters.sa='';window._exFilters.theme='';renderShell();">
            <option value="">-- ${pt('domain_label')} --</option>
            ${domaines.map(d => `<option value="${d.id}" ${f.domaine===d.id?'selected':''}>${d.code} - ${d.nom}</option>`).join('')}
        </select>
        <select onchange="window._exFilters.secteur=this.value;window._exFilters.sa='';window._exFilters.theme='';renderShell();">
            <option value="">-- ${pt('sector')} --</option>
            ${fSecteurs.map(s => `<option value="${s.id}" ${f.secteur===s.id?'selected':''}>${s.code} - ${s.nom}</option>`).join('')}
        </select>
        <select onchange="window._exFilters.sa=this.value;window._exFilters.theme='';renderShell();">
            <option value="">-- ${pt('sous_activite')} --</option>
            ${fSAs.map(sa => `<option value="${sa.id}" ${f.sa===sa.id?'selected':''}>${sa.code} - ${sa.nom}</option>`).join('')}
        </select>
        <select onchange="window._exFilters.theme=this.value;renderShell();">
            <option value="">-- ${pt('theme')} --</option>
            ${fThemes.map(t => `<option value="${t.id}" ${f.theme===t.id?'selected':''}>${t.libelle}</option>`).join('')}
        </select>
        <input type="text" id="shell-ex-search" placeholder="${pt('search')}..." value="${f.search}" oninput="_pesSearchInput(this, () => { window._exFilters.search=document.getElementById('shell-ex-search').value; renderShell(); })">
        <button class="shell-btn-icon btn-icon-reset" onclick="window._exFilters={domaine:'',secteur:'',sa:'',theme:'',search:''};renderShell();" title="${pt('reset_filters')}">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="1 4 1 10 7 10"/><path d="M3.51 15a9 9 0 1 0 2.13-9.36L1 10"/></svg>
        </button>
    </div>`;

    const search = f.search.toLowerCase();
    const filtered = exigences.filter(e => {
        if (f.domaine && e.domaine_id !== f.domaine) return false;
        if (f.secteur && e.secteur_id !== f.secteur) return false;
        if (f.sa && e.sous_activite_id !== f.sa) return false;
        if (f.theme && e.theme !== f.theme) return false;
        if (search && !`${e.reference} ${e.libelle}`.toLowerCase().includes(search)) return false;
        return true;
    });

    // Group by Domaine → Secteur → Sous-activité → Thème
    const grouped = {};
    filtered.forEach(e => {
        const dk = e.domaine_id || '_none';
        const sk = e.secteur_id || '_none';
        const sak = e.sous_activite_id || '_none';
        const tk = e.theme || '_none';
        if (!grouped[dk]) grouped[dk] = {};
        if (!grouped[dk][sk]) grouped[dk][sk] = {};
        if (!grouped[dk][sk][sak]) grouped[dk][sk][sak] = {};
        if (!grouped[dk][sk][sak][tk]) grouped[dk][sk][sak][tk] = [];
        grouped[dk][sk][sak][tk].push(e);
    });

    const exActionBtns = (e) => {
        const statut = e.statut || 'actif';
        return `<span class="shell-badge ${statut==='actif'?'badge-active':'badge-inactive'}" style="margin-right:0.3rem;">${statut}</span>
            <button class="shell-btn-icon" onclick="openExigenceModal('${e.id}')" title="${pt('edit')}">${SHELL_ICONS.edit}</button>
            <button class="shell-btn-icon" onclick="shellToggleStatut('/api/exigences','${e.id}','${statut}')" title="${statut==='actif'?pt('deactivate'):pt('activate')}">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="${statut==='actif'?'#d97706':'#059669'}" stroke-width="2"><circle cx="12" cy="12" r="10"/><path d="${statut==='actif'?'M15 9l-6 6M9 9l6 6':'M9 12l2 2 4-4'}"/></svg>
            </button>
            <button class="shell-btn-icon" onclick="shellDeleteItem('/api/exigences','${e.id}')" title="${pt('delete')}">${SHELL_ICONS.delete}</button>`;
    };

    let accordionHtml = '';
    for (const dk of Object.keys(grouped)) {
        const dom = domaines.find(d => d.id === dk);
        const domLabel = dom ? `${dom.code} - ${dom.nom}` : 'Sans domaine';
        const domExCount = Object.values(grouped[dk]).reduce((t, sk) => t + Object.values(sk).reduce((t2, sak) => t2 + Object.values(sak).reduce((t3, arr) => t3 + arr.length, 0), 0), 0);

        accordionHtml += `<div class="cfg-acc-item expanded">
            <div class="cfg-acc-header" onclick="toggleAccordion(this)">
                <span class="cfg-acc-arrow">&#9654;</span>
                <span class="cfg-acc-title"><span class="acc-code">${dom?.code||'?'}</span><span class="acc-label">${dom?.nom||'Sans domaine'}</span></span>
                <span class="cfg-acc-count">${domExCount} exigence(s)</span>
            </div>
            <div class="cfg-acc-body">`;

        for (const sk of Object.keys(grouped[dk])) {
            const sec = secteurs.find(s => s.id === sk);
            const secExCount = Object.values(grouped[dk][sk]).reduce((t, sak) => t + Object.values(sak).reduce((t2, arr) => t2 + arr.length, 0), 0);

            accordionHtml += `<div class="cfg-acc-item expanded">
                <div class="cfg-acc-header" onclick="toggleAccordion(this)">
                    <span class="cfg-acc-arrow">&#9654;</span>
                    <span class="cfg-acc-title"><span class="acc-code">${sec?.code||'?'}</span><span class="acc-label">${sec?.nom||'Sans secteur'}</span></span>
                    <span class="cfg-acc-count">${secExCount} exigence(s)</span>
                </div>
                <div class="cfg-acc-body">`;

            for (const sak of Object.keys(grouped[dk][sk])) {
                const sa = sousActivites.find(a => a.id === sak);
                const saGroups = grouped[dk][sk][sak];
                const saExCount = Object.values(saGroups).reduce((t, arr) => t + arr.length, 0);

                accordionHtml += `<div class="cfg-acc-item expanded">
                    <div class="cfg-acc-header" onclick="toggleAccordion(this)">
                        <span class="cfg-acc-arrow">&#9654;</span>
                        <span class="cfg-acc-title"><span class="acc-code">${sa?.code||'-'}</span><span class="acc-label">${sa?.nom||'Sans sous-activité'}</span></span>
                        <span class="cfg-acc-count">${saExCount} exigence(s)</span>
                    </div>
                    <div class="cfg-acc-body">`;

                for (const tk of Object.keys(saGroups)) {
                    const th = themes.find(t => t.id === tk);
                    const thLabel = th ? th.libelle : 'Sans thème';
                    const exList = saGroups[tk];

                    accordionHtml += `<div class="cfg-acc-item">
                        <div class="cfg-acc-header" onclick="toggleAccordion(this)">
                            <span class="cfg-acc-arrow">&#9654;</span>
                            <span class="cfg-acc-title"><span class="acc-label" style="font-style:italic;">${thLabel}</span></span>
                            <span class="cfg-acc-count">${exList.length}</span>
                        </div>
                        <div class="cfg-acc-body">
                            ${exList.map(e => `<div class="cfg-acc-leaf">
                                <span class="acc-code">${e.reference}</span>
                                <span class="acc-label">${e.libelle}</span>
                                <span class="cfg-acc-actions">${exActionBtns(e)}</span>
                            </div>`).join('')}
                        </div>
                    </div>`;
                }
                accordionHtml += `</div></div>`;
            }
            accordionHtml += `</div></div>`;
        }
        accordionHtml += `</div></div>`;
    }

    return `
    ${configToolbar('exigences', pt('requirements_list'), "openExigenceModal()")}
    ${filterBar}
    <div class="cfg-accordion">
        ${accordionHtml}
        ${!filtered.length ? `<div class="text-center" style="padding:2rem;color:var(--text-muted);">${pt('no_data')}</div>` : ''}
    </div>`;
}

async function openExigenceModal(itemId) {
    const exigences = PESSCO.sharedData.exigences || [];
    const domaines = PESSCO.sharedData.domaines || [];
    const secteurs = PESSCO.sharedData.secteurs || [];
    const sousActivites = PESSCO.sharedData.sousActivites || [];
    const themes = PESSCO.sharedData.themesSupervision || [];
    let item = itemId ? exigences.find(e => e.id === itemId) : null;

    const filterSecteurs = item?.domaine_id ? secteurs.filter(s => s.domaine_id === item.domaine_id) : secteurs;
    const filterSAs = item?.secteur_id ? sousActivites.filter(sa => sa.secteur_id === item.secteur_id) : sousActivites;

    shellShowModal(itemId ? pt('edit') + ' - ' + pt('requirements_list') : pt('add') + ' - ' + pt('requirements_list'), `
        <div class="shell-form-row">
            <div class="shell-form-group"><label>${pt('reference')} *</label><input id="exRef" class="shell-input" value="${item?.reference||''}"></div>
            <div class="shell-form-group" style="flex:2;"><label>${pt('libelle')} *</label><textarea id="exLibelle" class="shell-input" rows="3" style="resize:vertical;min-height:60px;">${item?.libelle||''}</textarea></div>
        </div>
        <div class="shell-form-row">
            <div class="shell-form-group"><label>${pt('domain_label')}</label>
                <select id="exDomaine" class="shell-input" onchange="exFilterSecteurs()">
                    <option value="">--</option>
                    ${domaines.map(d => `<option value="${d.id}" ${item?.domaine_id===d.id?'selected':''}>${d.code} - ${d.nom}</option>`).join('')}
                </select>
            </div>
            <div class="shell-form-group"><label>${pt('sector')}</label>
                <select id="exSecteur" class="shell-input" onchange="exFilterSAs()">
                    <option value="">--</option>
                    ${filterSecteurs.map(s => `<option value="${s.id}" ${item?.secteur_id===s.id?'selected':''}>${s.code} - ${s.nom}</option>`).join('')}
                </select>
            </div>
        </div>
        <div class="shell-form-row">
            <div class="shell-form-group"><label>${pt('sous_activite')}</label>
                <select id="exSousActivite" class="shell-input">
                    <option value="">--</option>
                    ${filterSAs.map(sa => `<option value="${sa.id}" ${item?.sous_activite_id===sa.id?'selected':''}>${sa.code} - ${sa.nom}</option>`).join('')}
                </select>
            </div>
            <div class="shell-form-group"><label>${pt('theme')}</label>
                <select id="exTheme" class="shell-input">
                    <option value="">--</option>
                    ${themes.filter(t => t.statut==='actif').map(t => `<option value="${t.id}" ${item?.theme===t.id?'selected':''}>${t.libelle}</option>`).join('')}
                </select>
            </div>
        </div>
        <div class="shell-form-group"><label>${pt('status')}</label>
            <select id="exStatut" class="shell-input">
                <option value="actif" ${(!item||item.statut==='actif')?'selected':''}>${pt('active')}</option>
                <option value="inactif" ${item?.statut==='inactif'?'selected':''}>${pt('inactive')}</option>
            </select>
        </div>
    `, `<button class="shell-btn shell-btn-outline" onclick="shellCloseModal()">${pt('cancel')}</button>
        <button class="shell-btn shell-btn-primary" onclick="saveExigence('${itemId||''}')">${pt('save')}</button>`);
}

function exFilterSecteurs() {
    const domId = document.getElementById('exDomaine').value;
    const secSelect = document.getElementById('exSecteur');
    const secteurs = PESSCO.sharedData.secteurs || [];
    const filtered = domId ? secteurs.filter(s => s.domaine_id === domId) : secteurs;
    secSelect.innerHTML = '<option value="">--</option>' + filtered.map(s => `<option value="${s.id}">${s.code} - ${s.nom}</option>`).join('');
    exFilterSAs();
}

function exFilterSAs() {
    const secId = document.getElementById('exSecteur').value;
    const saSelect = document.getElementById('exSousActivite');
    const sousActivites = PESSCO.sharedData.sousActivites || [];
    const filtered = secId ? sousActivites.filter(sa => sa.secteur_id === secId) : sousActivites;
    saSelect.innerHTML = '<option value="">--</option>' + filtered.map(sa => `<option value="${sa.id}">${sa.code} - ${sa.nom}</option>`).join('');
}

async function saveExigence(itemId) {
    const data = {
        reference: document.getElementById('exRef').value,
        libelle: document.getElementById('exLibelle').value,
        theme: document.getElementById('exTheme').value,
        domaine_id: document.getElementById('exDomaine').value,
        secteur_id: document.getElementById('exSecteur').value,
        sous_activite_id: document.getElementById('exSousActivite').value,
        statut: document.getElementById('exStatut').value
    };
    if (!data.reference || !data.libelle) { shellShowToast(pt('required_field'), 'error'); return; }
    try {
        if (itemId) await api(`/api/exigences/${itemId}`, { method: 'PUT', body: JSON.stringify(data) });
        else await api('/api/exigences', { method: 'POST', body: JSON.stringify(data) });
        shellCloseModal();
        await loadSharedData();
        renderShell();
    } catch (e) { shellShowToast(e.message, 'error'); }
}

// ══════════ Types et Modes de Supervision ══════════
function renderParamTypesModes() {
    const types = PESSCO.sharedData.typesSupervision || [];
    const modes = PESSCO.sharedData.modesSupervision || [];
    const themes = PESSCO.sharedData.themesSupervision || [];
    const domaines = PESSCO.sharedData.domaines || [];
    const secteurs = PESSCO.sharedData.secteurs || [];
    const sousActivites = PESSCO.sharedData.sousActivites || [];
    const f = window._themeFilters;

    // Types accordion
    const typesAccordion = types.map(t => {
        const statut = t.statut || 'actif';
        return `<div class="cfg-acc-item">
            <div class="cfg-acc-header" onclick="toggleAccordion(this)">
                <span class="cfg-acc-arrow">&#9654;</span>
                <span class="cfg-acc-title"><span class="acc-label">${t.type_supervision}</span></span>
                <span class="shell-badge ${statut==='actif'?'badge-active':'badge-inactive'}">${statut}</span>
                <span class="cfg-acc-actions">
                    <button class="shell-btn-icon" onclick="event.stopPropagation();openTypeSupModal('${t.id}')" title="${pt('edit')}">${SHELL_ICONS.edit}</button>
                    <button class="shell-btn-icon" onclick="event.stopPropagation();shellToggleStatut('/api/types-supervision','${t.id}','${statut}')" title="${statut==='actif'?pt('deactivate'):pt('activate')}">
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="${statut==='actif'?'#d97706':'#059669'}" stroke-width="2"><circle cx="12" cy="12" r="10"/><path d="${statut==='actif'?'M15 9l-6 6M9 9l6 6':'M9 12l2 2 4-4'}"/></svg>
                    </button>
                    <button class="shell-btn-icon" onclick="event.stopPropagation();shellDeleteItem('/api/types-supervision','${t.id}')" title="${pt('delete')}">${SHELL_ICONS.delete}</button>
                </span>
            </div>
            <div class="cfg-acc-detail">
                <div class="cfg-acc-detail-row"><strong>${pt('description')}:</strong> ${t.description||'-'}</div>
                <div class="cfg-acc-detail-row"><strong>${pt('duree_standard')}:</strong> ${t.duree_standard||'-'} jour(s)</div>
            </div>
        </div>`;
    }).join('');

    // Modes accordion
    const modesAccordion = modes.map(m => {
        const statut = m.statut || 'actif';
        return `<div class="cfg-acc-item">
            <div class="cfg-acc-header" onclick="toggleAccordion(this)">
                <span class="cfg-acc-arrow">&#9654;</span>
                <span class="cfg-acc-title"><span class="acc-label">${m.mode}</span></span>
                <span class="shell-badge ${statut==='actif'?'badge-active':'badge-inactive'}">${statut}</span>
                <span class="cfg-acc-actions">
                    <button class="shell-btn-icon" onclick="event.stopPropagation();openModeSupModal('${m.id}')" title="${pt('edit')}">${SHELL_ICONS.edit}</button>
                    <button class="shell-btn-icon" onclick="event.stopPropagation();shellToggleStatut('/api/modes-supervision','${m.id}','${statut}')" title="${statut==='actif'?pt('deactivate'):pt('activate')}">
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="${statut==='actif'?'#d97706':'#059669'}" stroke-width="2"><circle cx="12" cy="12" r="10"/><path d="${statut==='actif'?'M15 9l-6 6M9 9l6 6':'M9 12l2 2 4-4'}"/></svg>
                    </button>
                    <button class="shell-btn-icon" onclick="event.stopPropagation();shellDeleteItem('/api/modes-supervision','${m.id}')" title="${pt('delete')}">${SHELL_ICONS.delete}</button>
                </span>
            </div>
            <div class="cfg-acc-detail">
                <div class="cfg-acc-detail-row"><strong>${pt('description')}:</strong> ${m.description||'-'}</div>
            </div>
        </div>`;
    }).join('');

    // Themes - filter bar + accordion by Domaine → Secteur → Sous-activité
    const fSecteurs = f.domaine ? secteurs.filter(s => s.domaine_id === f.domaine) : secteurs;
    const fSAs = f.secteur ? sousActivites.filter(sa => sa.secteur_id === f.secteur) : sousActivites;

    const themeFilterBar = `<div class="cfg-filter-bar flex-filter">
        <span class="filter-label">${pt('filter')}:</span>
        <select onchange="window._themeFilters.domaine=this.value;window._themeFilters.secteur='';window._themeFilters.sa='';renderShell();">
            <option value="">-- ${pt('domain_label')} --</option>
            ${domaines.map(d => `<option value="${d.id}" ${f.domaine===d.id?'selected':''}>${d.code} - ${d.nom}</option>`).join('')}
        </select>
        <select onchange="window._themeFilters.secteur=this.value;window._themeFilters.sa='';renderShell();">
            <option value="">-- ${pt('sector')} --</option>
            ${fSecteurs.map(s => `<option value="${s.id}" ${f.secteur===s.id?'selected':''}>${s.code} - ${s.nom}</option>`).join('')}
        </select>
        <select onchange="window._themeFilters.sa=this.value;renderShell();">
            <option value="">-- ${pt('sous_activite')} --</option>
            ${fSAs.map(sa => `<option value="${sa.id}" ${f.sa===sa.id?'selected':''}>${sa.code} - ${sa.nom}</option>`).join('')}
        </select>
        <input type="text" id="shell-theme-search" placeholder="${pt('search')}..." value="${f.search||''}" oninput="_pesSearchInput(this, () => { window._themeFilters.search=document.getElementById('shell-theme-search').value; renderShell(); })">
        <button class="shell-btn-icon btn-icon-reset" onclick="window._themeFilters={domaine:'',secteur:'',sa:'',search:''};renderShell();" title="${pt('reset_filters')}">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="1 4 1 10 7 10"/><path d="M3.51 15a9 9 0 1 0 2.13-9.36L1 10"/></svg>
        </button>
    </div>`;

    const search = (f.search || '').toLowerCase();
    const filteredThemes = themes.filter(th => {
        if (f.domaine && th.domaine_id !== f.domaine) return false;
        if (f.secteur && th.secteur_id !== f.secteur) return false;
        if (f.sa && th.sous_activite_id !== f.sa) return false;
        if (search && !th.libelle.toLowerCase().includes(search)) return false;
        return true;
    });

    // Group themes by domaine → secteur → sous-activité
    const thGrouped = {};
    filteredThemes.forEach(th => {
        const dk = th.domaine_id || '_none';
        const sk = th.secteur_id || '_none';
        const sak = th.sous_activite_id || '_none';
        if (!thGrouped[dk]) thGrouped[dk] = {};
        if (!thGrouped[dk][sk]) thGrouped[dk][sk] = {};
        if (!thGrouped[dk][sk][sak]) thGrouped[dk][sk][sak] = [];
        thGrouped[dk][sk][sak].push(th);
    });

    let themesAccordion = '';
    for (const dk of Object.keys(thGrouped)) {
        const dom = domaines.find(d => d.id === dk);
        themesAccordion += `<div class="cfg-acc-item expanded">
            <div class="cfg-acc-header" onclick="toggleAccordion(this)">
                <span class="cfg-acc-arrow">&#9654;</span>
                <span class="cfg-acc-title"><span class="acc-code">${dom?.code||'?'}</span><span class="acc-label">${dom?.nom||'Sans domaine'}</span></span>
            </div>
            <div class="cfg-acc-body">`;
        for (const sk of Object.keys(thGrouped[dk])) {
            const sec = secteurs.find(s => s.id === sk);
            themesAccordion += `<div class="cfg-acc-item expanded">
                <div class="cfg-acc-header" onclick="toggleAccordion(this)">
                    <span class="cfg-acc-arrow">&#9654;</span>
                    <span class="cfg-acc-title"><span class="acc-code">${sec?.code||'?'}</span><span class="acc-label">${sec?.nom||'Sans secteur'}</span></span>
                </div>
                <div class="cfg-acc-body">`;
            for (const sak of Object.keys(thGrouped[dk][sk])) {
                const sa = sousActivites.find(a => a.id === sak);
                const thList = thGrouped[dk][sk][sak];
                themesAccordion += `<div class="cfg-acc-item expanded">
                    <div class="cfg-acc-header" onclick="toggleAccordion(this)">
                        <span class="cfg-acc-arrow">&#9654;</span>
                        <span class="cfg-acc-title"><span class="acc-code">${sa?.code||'-'}</span><span class="acc-label">${sa?.nom||'Sans sous-activité'}</span></span>
                        <span class="cfg-acc-count">${thList.length} thème(s)</span>
                    </div>
                    <div class="cfg-acc-body">
                        ${thList.map(th => {
                            const statut = th.statut || 'actif';
                            return `<div class="cfg-acc-leaf">
                                <span class="acc-label">${th.libelle}</span>
                                <span class="shell-badge ${statut==='actif'?'badge-active':'badge-inactive'}">${statut}</span>
                                <span class="cfg-acc-actions">
                                    <button class="shell-btn-icon" onclick="openThemeSupModal('${th.id}')" title="${pt('edit')}">${SHELL_ICONS.edit}</button>
                                    <button class="shell-btn-icon" onclick="shellToggleStatut('/api/themes-supervision','${th.id}','${statut}')" title="${statut==='actif'?pt('deactivate'):pt('activate')}">
                                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="${statut==='actif'?'#d97706':'#059669'}" stroke-width="2"><circle cx="12" cy="12" r="10"/><path d="${statut==='actif'?'M15 9l-6 6M9 9l6 6':'M9 12l2 2 4-4'}"/></svg>
                                    </button>
                                    <button class="shell-btn-icon" onclick="shellDeleteItem('/api/themes-supervision','${th.id}')" title="${pt('delete')}">${SHELL_ICONS.delete}</button>
                                </span>
                            </div>`;
                        }).join('')}
                    </div>
                </div>`;
            }
            themesAccordion += `</div></div>`;
        }
        themesAccordion += `</div></div>`;
    }

    return `
    ${configToolbar('types_supervision', pt('types_supervision'), "openTypeSupModal()")}
    <div class="cfg-accordion">${typesAccordion || `<div class="text-center" style="padding:1rem;color:var(--text-muted);">${pt('no_data')}</div>`}</div>

    <div style="margin-top:2rem;">
    ${configToolbar('modes_supervision', pt('modes_supervision'), "openModeSupModal()")}
    <div class="cfg-accordion">${modesAccordion || `<div class="text-center" style="padding:1rem;color:var(--text-muted);">${pt('no_data')}</div>`}</div>
    </div>

    <div style="margin-top:2rem;">
    ${configToolbar('themes_supervision', pt('themes_supervision'), "openThemeSupModal()")}
    ${themeFilterBar}
    <div class="cfg-accordion">${themesAccordion || `<div class="text-center" style="padding:1rem;color:var(--text-muted);">${pt('no_data')}</div>`}</div>
    </div>`;
}

// ══════════ Themes Only (standalone tab) ══════════
function renderParamThemesOnly() {
    const themes = PESSCO.sharedData.themesSupervision || [];
    const domaines = PESSCO.sharedData.domaines || [];
    const secteurs = PESSCO.sharedData.secteurs || [];
    const sousActivites = PESSCO.sharedData.sousActivites || [];
    const f = window._themeFilters;

    const fSecteurs = f.domaine ? secteurs.filter(s => s.domaine_id === f.domaine) : secteurs;
    const fSAs = f.secteur ? sousActivites.filter(sa => sa.secteur_id === f.secteur) : sousActivites;

    const themeFilterBar = `<div class="cfg-filter-bar flex-filter">
        <span class="filter-label">${pt('filter')}:</span>
        <select onchange="window._themeFilters.domaine=this.value;window._themeFilters.secteur='';window._themeFilters.sa='';renderShell();">
            <option value="">-- ${pt('domain_label')} --</option>
            ${domaines.map(d => `<option value="${d.id}" ${f.domaine===d.id?'selected':''}>${d.code} - ${d.nom}</option>`).join('')}
        </select>
        <select onchange="window._themeFilters.secteur=this.value;window._themeFilters.sa='';renderShell();">
            <option value="">-- ${pt('sector')} --</option>
            ${fSecteurs.map(s => `<option value="${s.id}" ${f.secteur===s.id?'selected':''}>${s.code} - ${s.nom}</option>`).join('')}
        </select>
        <select onchange="window._themeFilters.sa=this.value;renderShell();">
            <option value="">-- ${pt('sous_activite')} --</option>
            ${fSAs.map(sa => `<option value="${sa.id}" ${f.sa===sa.id?'selected':''}>${sa.code} - ${sa.nom}</option>`).join('')}
        </select>
        <input type="text" id="shell-theme-search" placeholder="${pt('search')}..." value="${f.search||''}" oninput="_pesSearchInput(this, () => { window._themeFilters.search=document.getElementById('shell-theme-search').value; renderShell(); })">
        <button class="shell-btn-icon btn-icon-reset" onclick="window._themeFilters={domaine:'',secteur:'',sa:'',search:''};renderShell();" title="${pt('reset_filters')}">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="1 4 1 10 7 10"/><path d="M3.51 15a9 9 0 1 0 2.13-9.36L1 10"/></svg>
        </button>
    </div>`;

    const search = (f.search || '').toLowerCase();
    const filteredThemes = themes.filter(th => {
        if (f.domaine && th.domaine_id !== f.domaine) return false;
        if (f.secteur && th.secteur_id !== f.secteur) return false;
        if (f.sa && th.sous_activite_id !== f.sa) return false;
        if (search && !th.libelle.toLowerCase().includes(search)) return false;
        return true;
    });

    // Same grouped accordion as before (copy from renderParamTypesModes themes section)
    const thGrouped = {};
    filteredThemes.forEach(th => {
        const dk = th.domaine_id || '_none';
        const sk = th.secteur_id || '_none';
        const sak = th.sous_activite_id || '_none';
        if (!thGrouped[dk]) thGrouped[dk] = {};
        if (!thGrouped[dk][sk]) thGrouped[dk][sk] = {};
        if (!thGrouped[dk][sk][sak]) thGrouped[dk][sk][sak] = [];
        thGrouped[dk][sk][sak].push(th);
    });

    let themesAccordion = '';
    for (const dk of Object.keys(thGrouped)) {
        const dom = domaines.find(d => d.id === dk);
        themesAccordion += `<div class="cfg-acc-item expanded">
            <div class="cfg-acc-header" onclick="toggleAccordion(this)">
                <span class="cfg-acc-arrow">&#9654;</span>
                <span class="cfg-acc-title"><span class="acc-code">${dom?.code||'?'}</span><span class="acc-label">${dom?.nom||'Sans domaine'}</span></span>
            </div>
            <div class="cfg-acc-body">`;
        for (const sk of Object.keys(thGrouped[dk])) {
            const sec = secteurs.find(s => s.id === sk);
            themesAccordion += `<div class="cfg-acc-item expanded">
                <div class="cfg-acc-header" onclick="toggleAccordion(this)">
                    <span class="cfg-acc-arrow">&#9654;</span>
                    <span class="cfg-acc-title"><span class="acc-code">${sec?.code||'?'}</span><span class="acc-label">${sec?.nom||'Sans secteur'}</span></span>
                </div>
                <div class="cfg-acc-body">`;
            for (const sak of Object.keys(thGrouped[dk][sk])) {
                const sa = sousActivites.find(a => a.id === sak);
                const thList = thGrouped[dk][sk][sak];
                themesAccordion += `<div class="cfg-acc-item expanded">
                    <div class="cfg-acc-header" onclick="toggleAccordion(this)">
                        <span class="cfg-acc-arrow">&#9654;</span>
                        <span class="cfg-acc-title"><span class="acc-code">${sa?.code||'-'}</span><span class="acc-label">${sa?.nom||'Sans sous-activité'}</span></span>
                        <span class="cfg-acc-count">${thList.length} thème(s)</span>
                    </div>
                    <div class="cfg-acc-body">
                        ${thList.map(th => {
                            const statut = th.statut || 'actif';
                            return `<div class="cfg-acc-leaf">
                                <span class="acc-label">${th.libelle}</span>
                                <span class="shell-badge ${statut==='actif'?'badge-active':'badge-inactive'}">${statut}</span>
                                <span class="cfg-acc-actions">
                                    <button class="shell-btn-icon" onclick="openThemeSupModal('${th.id}')" title="${pt('edit')}">${SHELL_ICONS.edit}</button>
                                    <button class="shell-btn-icon" onclick="shellToggleStatut('/api/themes-supervision','${th.id}','${statut}')" title="${statut==='actif'?pt('deactivate'):pt('activate')}">
                                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="${statut==='actif'?'#d97706':'#059669'}" stroke-width="2"><circle cx="12" cy="12" r="10"/><path d="${statut==='actif'?'M15 9l-6 6M9 9l6 6':'M9 12l2 2 4-4'}"/></svg>
                                    </button>
                                    <button class="shell-btn-icon" onclick="shellDeleteItem('/api/themes-supervision','${th.id}')" title="${pt('delete')}">${SHELL_ICONS.delete}</button>
                                </span>
                            </div>`;
                        }).join('')}
                    </div>
                </div>`;
            }
            themesAccordion += `</div></div>`;
        }
        themesAccordion += `</div></div>`;
    }

    return `
    ${configToolbar('themes_supervision', pt('themes_supervision'), "openThemeSupModal()")}
    ${themeFilterBar}
    <div class="cfg-accordion">${themesAccordion || `<div class="text-center" style="padding:1rem;color:var(--text-muted);">${pt('no_data')}</div>`}</div>`;
}

// ══════════ Autres Configurations (Types + Modes) ══════════
function renderParamAutresConfig() {
    const types = PESSCO.sharedData.typesSupervision || [];
    const modes = PESSCO.sharedData.modesSupervision || [];

    const typesAccordion = types.map(t => {
        const statut = t.statut || 'actif';
        return `<div class="cfg-acc-item">
            <div class="cfg-acc-header" onclick="toggleAccordion(this)">
                <span class="cfg-acc-arrow">&#9654;</span>
                <span class="cfg-acc-title"><span class="acc-label">${t.type_supervision}</span></span>
                <span class="shell-badge ${statut==='actif'?'badge-active':'badge-inactive'}">${statut}</span>
                <span class="cfg-acc-actions">
                    <button class="shell-btn-icon" onclick="event.stopPropagation();openTypeSupModal('${t.id}')" title="${pt('edit')}">${SHELL_ICONS.edit}</button>
                    <button class="shell-btn-icon" onclick="event.stopPropagation();shellToggleStatut('/api/types-supervision','${t.id}','${statut}')" title="${statut==='actif'?pt('deactivate'):pt('activate')}">
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="${statut==='actif'?'#d97706':'#059669'}" stroke-width="2"><circle cx="12" cy="12" r="10"/><path d="${statut==='actif'?'M15 9l-6 6M9 9l6 6':'M9 12l2 2 4-4'}"/></svg>
                    </button>
                    <button class="shell-btn-icon" onclick="event.stopPropagation();shellDeleteItem('/api/types-supervision','${t.id}')" title="${pt('delete')}">${SHELL_ICONS.delete}</button>
                </span>
            </div>
            <div class="cfg-acc-detail">
                <div class="cfg-acc-detail-row"><strong>${pt('description')}:</strong> ${t.description||'-'}</div>
                <div class="cfg-acc-detail-row"><strong>${pt('duree_standard')}:</strong> ${t.duree_standard||'-'} jour(s)</div>
            </div>
        </div>`;
    }).join('');

    const modesAccordion = modes.map(m => {
        const statut = m.statut || 'actif';
        return `<div class="cfg-acc-item">
            <div class="cfg-acc-header" onclick="toggleAccordion(this)">
                <span class="cfg-acc-arrow">&#9654;</span>
                <span class="cfg-acc-title"><span class="acc-label">${m.mode}</span></span>
                <span class="shell-badge ${statut==='actif'?'badge-active':'badge-inactive'}">${statut}</span>
                <span class="cfg-acc-actions">
                    <button class="shell-btn-icon" onclick="event.stopPropagation();openModeSupModal('${m.id}')" title="${pt('edit')}">${SHELL_ICONS.edit}</button>
                    <button class="shell-btn-icon" onclick="event.stopPropagation();shellToggleStatut('/api/modes-supervision','${m.id}','${statut}')" title="${statut==='actif'?pt('deactivate'):pt('activate')}">
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="${statut==='actif'?'#d97706':'#059669'}" stroke-width="2"><circle cx="12" cy="12" r="10"/><path d="${statut==='actif'?'M15 9l-6 6M9 9l6 6':'M9 12l2 2 4-4'}"/></svg>
                    </button>
                    <button class="shell-btn-icon" onclick="event.stopPropagation();shellDeleteItem('/api/modes-supervision','${m.id}')" title="${pt('delete')}">${SHELL_ICONS.delete}</button>
                </span>
            </div>
            <div class="cfg-acc-detail">
                <div class="cfg-acc-detail-row"><strong>${pt('description')}:</strong> ${m.description||'-'}</div>
            </div>
        </div>`;
    }).join('');

    // Include Niveaux de qualifications
    const niveauxHtml = renderParamNiveauxQualif();

    return `
    ${configToolbar('types_supervision', pt('types_supervision'), "openTypeSupModal()")}
    <div class="cfg-accordion">${typesAccordion || `<div class="text-center" style="padding:1rem;color:var(--text-muted);">${pt('no_data')}</div>`}</div>

    <div style="margin-top:2rem;">
    ${configToolbar('modes_supervision', pt('modes_supervision'), "openModeSupModal()")}
    <div class="cfg-accordion">${modesAccordion || `<div class="text-center" style="padding:1rem;color:var(--text-muted);">${pt('no_data')}</div>`}</div>
    </div>

    <div style="margin-top:2rem;">
    ${niveauxHtml}
    </div>`;
}

// ══════════ Niveaux de Qualifications ══════════
function renderParamNiveauxQualif() {
    const niveaux = PESSCO.sharedData.niveauxQualifications || [];
    const filtered = niveaux.slice().sort((a, b) => (a.ordre || 0) - (b.ordre || 0));

    return `
    ${configToolbar('niveaux_qualifications', pt('niveaux_qualifications'), "openNiveauQualifModal()")}
    <div class="shell-table-container"><table class="shell-table">
        <thead><tr><th>${pt('libelle')}</th><th>${pt('ordre')}</th><th>${pt('status')}</th><th>${pt('actions')}</th></tr></thead>
        <tbody>${filtered.map(n => {
            const statut = n.statut || 'actif';
            return `<tr class="${statut==='inactif'?'row-inactive':''}">
                <td><strong>${n.libelle||'-'}</strong></td>
                <td>${n.ordre||0}</td>
                <td><span class="shell-badge ${statut==='actif'?'badge-active':'badge-inactive'}">${statut}</span></td>
                <td class="actions-cell">
                    <button class="shell-btn-icon" onclick="openNiveauQualifModal('${n.id}')" title="${pt('edit')}">${SHELL_ICONS.edit}</button>
                    <button class="shell-btn-icon" onclick="shellToggleStatut('/api/niveaux-qualifications','${n.id}','${statut}')" title="${statut==='actif'?pt('deactivate'):pt('activate')}">
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="${statut==='actif'?'#d97706':'#059669'}" stroke-width="2"><circle cx="12" cy="12" r="10"/><path d="${statut==='actif'?'M15 9l-6 6M9 9l6 6':'M9 12l2 2 4-4'}"/></svg>
                    </button>
                    <button class="shell-btn-icon" onclick="shellDeleteItem('/api/niveaux-qualifications','${n.id}')" title="${pt('delete')}">${SHELL_ICONS.delete}</button>
                </td>
            </tr>`;
        }).join('') || `<tr><td colspan="4" class="text-center">${pt('no_data')}</td></tr>`}</tbody>
    </table></div>`;
}

async function openNiveauQualifModal(itemId) {
    const niveaux = PESSCO.sharedData.niveauxQualifications || [];
    let item = itemId ? niveaux.find(n => n.id === itemId) : null;

    shellShowModal(itemId ? pt('edit') + ' - ' + pt('niveaux_qualifications') : pt('add') + ' - ' + pt('niveaux_qualifications'), `
        <div class="shell-form-group"><label>${pt('libelle')} *</label><input id="nqLibelle" class="shell-input" value="${item?.libelle||''}"></div>
        <div class="shell-form-row">
            <div class="shell-form-group"><label>${pt('ordre')}</label><input id="nqOrdre" class="shell-input" type="number" min="0" value="${item?.ordre||0}"></div>
            <div class="shell-form-group"><label>${pt('status')}</label>
                <select id="nqStatut" class="shell-input">
                    <option value="actif" ${(!item||item.statut==='actif')?'selected':''}>${pt('active')}</option>
                    <option value="inactif" ${item?.statut==='inactif'?'selected':''}>${pt('inactive')}</option>
                </select>
            </div>
        </div>
    `, `<button class="shell-btn shell-btn-outline" onclick="shellCloseModal()">${pt('cancel')}</button>
        <button class="shell-btn shell-btn-primary" onclick="saveNiveauQualif('${itemId||''}')">${pt('save')}</button>`);
}

async function saveNiveauQualif(itemId) {
    const data = {
        libelle: document.getElementById('nqLibelle').value,
        ordre: parseInt(document.getElementById('nqOrdre').value) || 0,
        statut: document.getElementById('nqStatut').value
    };
    if (!data.libelle) { shellShowToast(pt('required_field'), 'error'); return; }
    try {
        if (itemId) await api(`/api/niveaux-qualifications/${itemId}`, { method: 'PUT', body: JSON.stringify(data) });
        else await api('/api/niveaux-qualifications', { method: 'POST', body: JSON.stringify(data) });
        shellCloseModal();
        await loadSharedData();
        renderShell();
    } catch (e) { shellShowToast(e.message, 'error'); }
}

async function openTypeSupModal(itemId) {
    const types = PESSCO.sharedData.typesSupervision || [];
    let item = itemId ? types.find(t => t.id === itemId) : null;
    shellShowModal(itemId ? pt('edit') : pt('add') + ' - ' + pt('types_supervision'), `
        <div class="shell-form-group"><label>${pt('type')} *</label><input id="tsType" class="shell-input" value="${item?.type_supervision||''}"></div>
        <div class="shell-form-group"><label>${pt('description')}</label><input id="tsDesc" class="shell-input" value="${item?.description||''}"></div>
        <div class="shell-form-row">
            <div class="shell-form-group"><label>${pt('duree_standard')}</label><input id="tsDuree" class="shell-input" type="number" min="1" value="${item?.duree_standard||1}"></div>
            <div class="shell-form-group"><label>${pt('status')}</label>
                <select id="tsStatut" class="shell-input">
                    <option value="actif" ${(!item||item.statut==='actif')?'selected':''}>${pt('active')}</option>
                    <option value="inactif" ${item?.statut==='inactif'?'selected':''}>${pt('inactive')}</option>
                </select>
            </div>
        </div>
    `, `<button class="shell-btn shell-btn-outline" onclick="shellCloseModal()">${pt('cancel')}</button>
        <button class="shell-btn shell-btn-primary" onclick="saveTypeSup('${itemId||''}')">${pt('save')}</button>`);
}

async function saveTypeSup(itemId) {
    const data = {
        type_supervision: document.getElementById('tsType').value,
        description: document.getElementById('tsDesc').value,
        duree_standard: parseInt(document.getElementById('tsDuree').value) || 1,
        statut: document.getElementById('tsStatut').value
    };
    if (!data.type_supervision) { shellShowToast(pt('required_field'), 'error'); return; }
    try {
        if (itemId) await api(`/api/types-supervision/${itemId}`, { method: 'PUT', body: JSON.stringify(data) });
        else await api('/api/types-supervision', { method: 'POST', body: JSON.stringify(data) });
        shellCloseModal();
        await loadSharedData();
        renderShell();
    } catch (e) { shellShowToast(e.message, 'error'); }
}

async function openModeSupModal(itemId) {
    const modes = PESSCO.sharedData.modesSupervision || [];
    let item = itemId ? modes.find(m => m.id === itemId) : null;
    shellShowModal(itemId ? pt('edit') : pt('add') + ' - ' + pt('modes_supervision'), `
        <div class="shell-form-group"><label>${pt('mode')} *</label><input id="msMode" class="shell-input" value="${item?.mode||''}"></div>
        <div class="shell-form-group"><label>${pt('description')}</label><input id="msDesc" class="shell-input" value="${item?.description||''}"></div>
        <div class="shell-form-group"><label>${pt('status')}</label>
            <select id="msStatut" class="shell-input">
                <option value="actif" ${(!item||item.statut==='actif')?'selected':''}>${pt('active')}</option>
                <option value="inactif" ${item?.statut==='inactif'?'selected':''}>${pt('inactive')}</option>
            </select>
        </div>
    `, `<button class="shell-btn shell-btn-outline" onclick="shellCloseModal()">${pt('cancel')}</button>
        <button class="shell-btn shell-btn-primary" onclick="saveModeSup('${itemId||''}')">${pt('save')}</button>`);
}

async function saveModeSup(itemId) {
    const data = {
        mode: document.getElementById('msMode').value,
        description: document.getElementById('msDesc').value,
        statut: document.getElementById('msStatut').value
    };
    if (!data.mode) { shellShowToast(pt('required_field'), 'error'); return; }
    try {
        if (itemId) await api(`/api/modes-supervision/${itemId}`, { method: 'PUT', body: JSON.stringify(data) });
        else await api('/api/modes-supervision', { method: 'POST', body: JSON.stringify(data) });
        shellCloseModal();
        await loadSharedData();
        renderShell();
    } catch (e) { shellShowToast(e.message, 'error'); }
}

// ── Thèmes de Supervision ──
async function openThemeSupModal(itemId) {
    const themes = PESSCO.sharedData.themesSupervision || [];
    const domaines = PESSCO.sharedData.domaines || [];
    const secteurs = PESSCO.sharedData.secteurs || [];
    const sousActivites = PESSCO.sharedData.sousActivites || [];
    let item = itemId ? themes.find(t => t.id === itemId) : null;

    const filterSecteurs = item?.domaine_id ? secteurs.filter(s => s.domaine_id === item.domaine_id) : secteurs;
    const filterSAs = item?.secteur_id ? sousActivites.filter(sa => sa.secteur_id === item.secteur_id) : sousActivites;

    shellShowModal(itemId ? pt('edit') : pt('add') + ' - ' + pt('themes_supervision'), `
        <div class="shell-form-group"><label>${pt('libelle')} *</label><input id="thLibelle" class="shell-input" value="${item?.libelle||''}"></div>
        <div class="shell-form-group"><label>${pt('description')}</label><input id="thDesc" class="shell-input" value="${item?.description||''}"></div>
        <div class="shell-form-row">
            <div class="shell-form-group"><label>${pt('domain_label')}</label>
                <select id="thDomaine" class="shell-input" onchange="themeFilterSecteurs()">
                    <option value="">--</option>
                    ${domaines.map(d => `<option value="${d.id}" ${item?.domaine_id===d.id?'selected':''}>${d.code} - ${d.nom}</option>`).join('')}
                </select>
            </div>
            <div class="shell-form-group"><label>${pt('sector')}</label>
                <select id="thSecteur" class="shell-input" onchange="themeFilterSAs()">
                    <option value="">--</option>
                    ${filterSecteurs.map(s => `<option value="${s.id}" ${item?.secteur_id===s.id?'selected':''}>${s.code} - ${s.nom}</option>`).join('')}
                </select>
            </div>
        </div>
        <div class="shell-form-row">
            <div class="shell-form-group"><label>${pt('sous_activite')}</label>
                <select id="thSousActivite" class="shell-input">
                    <option value="">--</option>
                    ${filterSAs.map(sa => `<option value="${sa.id}" ${item?.sous_activite_id===sa.id?'selected':''}>${sa.code} - ${sa.nom}</option>`).join('')}
                </select>
            </div>
            <div class="shell-form-group"><label>${pt('status')}</label>
                <select id="thStatut" class="shell-input">
                    <option value="actif" ${(!item||item.statut==='actif')?'selected':''}>${pt('active')}</option>
                    <option value="inactif" ${item?.statut==='inactif'?'selected':''}>${pt('inactive')}</option>
                </select>
            </div>
        </div>
    `, `<button class="shell-btn shell-btn-outline" onclick="shellCloseModal()">${pt('cancel')}</button>
        <button class="shell-btn shell-btn-primary" onclick="saveThemeSup('${itemId||''}')">${pt('save')}</button>`);
}

function themeFilterSecteurs() {
    const domId = document.getElementById('thDomaine').value;
    const secSelect = document.getElementById('thSecteur');
    const secteurs = PESSCO.sharedData.secteurs || [];
    const filtered = domId ? secteurs.filter(s => s.domaine_id === domId) : secteurs;
    secSelect.innerHTML = '<option value="">--</option>' + filtered.map(s => `<option value="${s.id}">${s.code} - ${s.nom}</option>`).join('');
    themeFilterSAs();
}

function themeFilterSAs() {
    const secId = document.getElementById('thSecteur').value;
    const saSelect = document.getElementById('thSousActivite');
    const sousActivites = PESSCO.sharedData.sousActivites || [];
    const filtered = secId ? sousActivites.filter(sa => sa.secteur_id === secId) : sousActivites;
    saSelect.innerHTML = '<option value="">--</option>' + filtered.map(sa => `<option value="${sa.id}">${sa.code} - ${sa.nom}</option>`).join('');
}

async function saveThemeSup(itemId) {
    const data = {
        libelle: document.getElementById('thLibelle').value,
        description: document.getElementById('thDesc').value,
        domaine_id: document.getElementById('thDomaine').value,
        secteur_id: document.getElementById('thSecteur').value,
        sous_activite_id: document.getElementById('thSousActivite').value,
        statut: document.getElementById('thStatut').value
    };
    if (!data.libelle) { shellShowToast(pt('required_field'), 'error'); return; }
    try {
        if (itemId) await api(`/api/themes-supervision/${itemId}`, { method: 'PUT', body: JSON.stringify(data) });
        else await api('/api/themes-supervision', { method: 'POST', body: JSON.stringify(data) });
        shellCloseModal(); await loadSharedData(); renderShell();
    } catch (e) { shellShowToast(e.message, 'error'); }
}

// ══════════ Domaines & Secteurs ══════════
function renderParamDomainesShell() {
    const domaines = PESSCO.sharedData.domaines || [];
    const secteurs = PESSCO.sharedData.secteurs || [];
    const sousActivites = PESSCO.sharedData.sousActivites || [];
    const f = window._domFilters;

    const fSecteurs = f.domaine ? secteurs.filter(s => s.domaine_id === f.domaine) : secteurs;
    const fSAs = f.secteur ? sousActivites.filter(sa => sa.secteur_id === f.secteur) : sousActivites;

    const filterBar = `<div class="cfg-filter-bar flex-filter">
        <span class="filter-label">${pt('filter')}:</span>
        <select onchange="window._domFilters.domaine=this.value;window._domFilters.secteur='';window._domFilters.sa='';renderShell();">
            <option value="">-- ${pt('domain_label')} --</option>
            ${domaines.map(d => `<option value="${d.id}" ${f.domaine===d.id?'selected':''}>${d.code} - ${d.nom}</option>`).join('')}
        </select>
        <select onchange="window._domFilters.secteur=this.value;window._domFilters.sa='';renderShell();">
            <option value="">-- ${pt('sector')} --</option>
            ${fSecteurs.map(s => `<option value="${s.id}" ${f.secteur===s.id?'selected':''}>${s.code} - ${s.nom}</option>`).join('')}
        </select>
        <select onchange="window._domFilters.sa=this.value;renderShell();">
            <option value="">-- ${pt('sous_activite')} --</option>
            ${fSAs.map(sa => `<option value="${sa.id}" ${f.sa===sa.id?'selected':''}>${sa.code} - ${sa.nom}</option>`).join('')}
        </select>
        <input type="text" id="shell-dom-search" placeholder="${pt('search')}..." value="${f.search}" oninput="_pesSearchInput(this, () => { window._domFilters.search=document.getElementById('shell-dom-search').value; renderShell(); })">
        <button class="shell-btn-icon btn-icon-reset" onclick="window._domFilters={domaine:'',secteur:'',sa:'',search:''};renderShell();" title="${pt('reset_filters')}">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="1 4 1 10 7 10"/><path d="M3.51 15a9 9 0 1 0 2.13-9.36L1 10"/></svg>
        </button>
    </div>`;

    const search = f.search.toLowerCase();
    let filteredDomaines = domaines;
    if (f.domaine) filteredDomaines = filteredDomaines.filter(d => d.id === f.domaine);

    // Icônes par niveau
    const _domIcons = {
        dom: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><line x1="2" y1="12" x2="22" y2="12"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/></svg>',
        sec: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 21V7a2 2 0 0 1 2-2h6l2 3h6a2 2 0 0 1 2 2v11z"/></svg>'
    };
    const hasFilter = !!(search || f.secteur || f.sa);

    const accordionHtml = filteredDomaines.map(dom => {
        let domSecteurs = secteurs.filter(s => s.domaine_id === dom.id);
        if (f.secteur) domSecteurs = domSecteurs.filter(s => s.id === f.secteur);

        if (search) {
            domSecteurs = domSecteurs.filter(sec => {
                const secSAs = sousActivites.filter(sa => sa.secteur_id === sec.id);
                return sec.code.toLowerCase().includes(search) || sec.nom.toLowerCase().includes(search) ||
                       secSAs.some(sa => sa.code.toLowerCase().includes(search) || sa.nom.toLowerCase().includes(search));
            });
            const domMatch = dom.code.toLowerCase().includes(search) || dom.nom.toLowerCase().includes(search);
            if (!domMatch && !domSecteurs.length) return '';
        }

        return `<div class="cfg-acc-item expanded" data-level="1">
            <div class="cfg-acc-header" onclick="toggleAccordion(this)">
                <span class="cfg-acc-arrow">&#9654;</span>
                <span class="cfg-level-icon">${_domIcons.dom}</span>
                <span class="cfg-acc-title">
                    <span class="acc-code">${dom.code}</span>
                    <span class="acc-label">${dom.nom}</span>
                    ${dom.description ? `<span class="acc-sub">${dom.description}</span>` : ''}
                </span>
                <span class="cfg-acc-count">${domSecteurs.length} secteur(s)</span>
                <span class="cfg-acc-actions">
                    <button class="shell-btn-icon" onclick="event.stopPropagation();openDomaineModal('${dom.id}')" title="${pt('edit')}">${SHELL_ICONS.edit}</button>
                    <button class="shell-btn-icon" onclick="event.stopPropagation();shellDeleteItem('/api/domaines','${dom.id}')" title="${pt('delete')}">${SHELL_ICONS.delete}</button>
                </span>
            </div>
            <div class="cfg-acc-body">
                ${domSecteurs.map(sec => {
                    let secSAs = sousActivites.filter(sa => sa.secteur_id === sec.id);
                    if (f.sa) secSAs = secSAs.filter(sa => sa.id === f.sa);
                    if (search) secSAs = secSAs.filter(sa => sa.code.toLowerCase().includes(search) || sa.nom.toLowerCase().includes(search));
                    const secExp = hasFilter ? ' expanded' : '';
                    return `<div class="cfg-acc-item${secExp}" data-level="2">
                        <div class="cfg-acc-header" onclick="toggleAccordion(this)">
                            <span class="cfg-acc-arrow">&#9654;</span>
                            <span class="cfg-level-icon">${_domIcons.sec}</span>
                            <span class="cfg-acc-title">
                                <span class="acc-code">${sec.code}</span>
                                <span class="acc-label">${sec.nom}</span>
                                <span class="acc-sub">CSN: ${sec.csn||'-'} mois</span>
                            </span>
                            <span class="cfg-acc-count">${secSAs.length} sous-activité(s)</span>
                            <span class="cfg-acc-actions">
                                <button class="shell-btn-icon" onclick="event.stopPropagation();openSecteurModal('${sec.id}')" title="${pt('edit')}">${SHELL_ICONS.edit}</button>
                                <button class="shell-btn-icon" onclick="event.stopPropagation();openSousActiviteModal('','${sec.id}')" title="${pt('add')} ${pt('sous_activite')}">${SHELL_ICONS.plus}</button>
                                <button class="shell-btn-icon" onclick="event.stopPropagation();shellDeleteItem('/api/secteurs','${sec.id}')" title="${pt('delete')}">${SHELL_ICONS.delete}</button>
                            </span>
                        </div>
                        <div class="cfg-acc-body">
                            ${secSAs.map(sa => `
                                <div class="cfg-acc-leaf">
                                    <span class="acc-code">${sa.code}</span>
                                    <span class="acc-label">${sa.nom}</span>
                                    <span class="cfg-acc-actions">
                                        <button class="shell-btn-icon" onclick="openSousActiviteModal('${sa.id}','${sec.id}')" title="${pt('edit')}">${SHELL_ICONS.edit}</button>
                                        <button class="shell-btn-icon" onclick="shellDeleteItem('/api/sous-activites','${sa.id}')" title="${pt('delete')}">${SHELL_ICONS.delete}</button>
                                    </span>
                                </div>`).join('')}
                            ${!secSAs.length ? `<div class="cfg-empty">Aucune sous-activité</div>` : ''}
                        </div>
                    </div>`;
                }).join('')}
                ${!domSecteurs.length ? `<div class="cfg-empty">Aucun secteur</div>` : ''}
            </div>
        </div>`;
    }).join('');

    // Totaux globaux
    const totDom = domaines.length, totSec = secteurs.length, totSA = sousActivites.length;

    return `
    ${configToolbar('domaines', pt('domaines_secteurs'), "openDomaineModal()")}
    ${filterBar}
    <div class="cfg-acc-hier-toolbar">
        <span>Totaux :</span>
        <span class="shell-badge" style="background:rgba(37,99,235,.10);color:#1d4ed8;">${totDom} domaine(s)</span>
        <span class="shell-badge" style="background:rgba(8,145,178,.10);color:#0e7490;">${totSec} secteur(s)</span>
        <span class="shell-badge" style="background:rgba(16,185,129,.10);color:#047857;">${totSA} sous-activité(s)</span>
        <span style="flex:1"></span>
        <button onclick="_hierExpandAll(true,'cfg-acc-domaines')" title="Tout déplier">&#x25BC; Tout déplier</button>
        <button onclick="_hierExpandAll(false,'cfg-acc-domaines')" title="Tout replier">&#x25B2; Tout replier</button>
    </div>
    <div class="cfg-accordion cfg-acc-hier cfg-acc-domaines">
        ${accordionHtml}
        ${!filteredDomaines.length ? `<div class="text-center" style="padding:2rem;color:var(--text-muted);">${pt('no_data')}</div>` : ''}
    </div>
    <div style="margin-top:1rem;display:flex;gap:0.5rem;">
        <button class="shell-btn shell-btn-outline shell-btn-sm" onclick="openSecteurModal()">${SHELL_ICONS.plus} ${pt('add')} ${pt('sector')}</button>
    </div>`;
}

async function openDomaineModal(itemId) {
    const domaines = PESSCO.sharedData.domaines || [];
    let item = itemId ? domaines.find(d => d.id === itemId) : null;
    shellShowModal(itemId ? pt('edit') : pt('add') + ' - ' + pt('domain_label'), `
        <div class="shell-form-row">
            <div class="shell-form-group"><label>${pt('code')} *</label><input id="domCode" class="shell-input" value="${item?.code||''}"></div>
            <div class="shell-form-group"><label>${pt('name')} *</label><input id="domNom" class="shell-input" value="${item?.nom||''}"></div>
        </div>
        <div class="shell-form-group"><label>${pt('description')}</label><input id="domDesc" class="shell-input" value="${item?.description||''}"></div>
    `, `<button class="shell-btn shell-btn-outline" onclick="shellCloseModal()">${pt('cancel')}</button>
        <button class="shell-btn shell-btn-primary" onclick="saveDomaine('${itemId||''}')">${pt('save')}</button>`);
}

async function saveDomaine(itemId) {
    const data = { code: document.getElementById('domCode').value, nom: document.getElementById('domNom').value, description: document.getElementById('domDesc').value };
    if (!data.code || !data.nom) { shellShowToast(pt('required_field'), 'error'); return; }
    try {
        if (itemId) await api(`/api/domaines/${itemId}`, { method: 'PUT', body: JSON.stringify(data) });
        else await api('/api/domaines', { method: 'POST', body: JSON.stringify(data) });
        shellCloseModal(); await loadSharedData(); renderShell();
    } catch (e) { shellShowToast(e.message, 'error'); }
}

async function openSecteurModal(itemId) {
    const secteurs = PESSCO.sharedData.secteurs || [];
    const domaines = PESSCO.sharedData.domaines || [];
    let item = itemId ? secteurs.find(s => s.id === itemId) : null;
    shellShowModal(itemId ? pt('edit') : pt('add') + ' - ' + pt('sector'), `
        <div class="shell-form-row">
            <div class="shell-form-group"><label>${pt('code')} *</label><input id="secCode" class="shell-input" value="${item?.code||''}"></div>
            <div class="shell-form-group"><label>${pt('name')} *</label><input id="secNom" class="shell-input" value="${item?.nom||''}"></div>
        </div>
        <div class="shell-form-row">
            <div class="shell-form-group"><label>${pt('domain_label')}</label>
                <select id="secDomaine" class="shell-input">
                    <option value="">--</option>
                    ${domaines.map(d => `<option value="${d.id}" ${item?.domaine_id===d.id?'selected':''}>${d.code} - ${d.nom}</option>`).join('')}
                </select>
            </div>
            <div class="shell-form-group"><label>CSN (mois)</label><input id="secCsn" class="shell-input" type="number" min="0" value="${item?.csn||0}"></div>
        </div>
    `, `<button class="shell-btn shell-btn-outline" onclick="shellCloseModal()">${pt('cancel')}</button>
        <button class="shell-btn shell-btn-primary" onclick="saveSecteur('${itemId||''}')">${pt('save')}</button>`);
}

async function saveSecteur(itemId) {
    const data = { code: document.getElementById('secCode').value, nom: document.getElementById('secNom').value, domaine_id: document.getElementById('secDomaine').value, csn: parseInt(document.getElementById('secCsn').value)||0 };
    if (!data.code || !data.nom) { shellShowToast(pt('required_field'), 'error'); return; }
    try {
        if (itemId) await api(`/api/secteurs/${itemId}`, { method: 'PUT', body: JSON.stringify(data) });
        else await api('/api/secteurs', { method: 'POST', body: JSON.stringify(data) });
        shellCloseModal(); await loadSharedData(); renderShell();
    } catch (e) { shellShowToast(e.message, 'error'); }
}

// ── Sous-Activités ──
async function openSousActiviteModal(itemId, secteurId) {
    const sousActivites = PESSCO.sharedData.sousActivites || [];
    const secteurs = PESSCO.sharedData.secteurs || [];
    let item = itemId ? sousActivites.find(sa => sa.id === itemId) : null;
    const defaultSecteurId = item?.secteur_id || secteurId || '';
    const parentSec = secteurs.find(s => s.id === defaultSecteurId);

    shellShowModal(itemId ? pt('edit') + ' - ' + pt('sous_activite') : pt('add') + ' - ' + pt('sous_activite'), `
        <div class="shell-form-row">
            <div class="shell-form-group"><label>${pt('code')} *</label><input id="saCode" class="shell-input" value="${item?.code||''}"></div>
            <div class="shell-form-group"><label>${pt('name')} *</label><input id="saNom" class="shell-input" value="${item?.nom||''}"></div>
        </div>
        <div class="shell-form-group"><label>${pt('sector')}</label>
            <select id="saSecteur" class="shell-input">
                <option value="">--</option>
                ${secteurs.map(s => `<option value="${s.id}" ${s.id===defaultSecteurId?'selected':''}>${s.code} - ${s.nom}</option>`).join('')}
            </select>
        </div>
    `, `<button class="shell-btn shell-btn-outline" onclick="shellCloseModal()">${pt('cancel')}</button>
        <button class="shell-btn shell-btn-primary" onclick="saveSousActivite('${itemId||''}')">${pt('save')}</button>`);
}

async function saveSousActivite(itemId) {
    const data = { code: document.getElementById('saCode').value, nom: document.getElementById('saNom').value, secteur_id: document.getElementById('saSecteur').value };
    if (!data.code || !data.nom) { shellShowToast(pt('required_field'), 'error'); return; }
    try {
        if (itemId) await api(`/api/sous-activites/${itemId}`, { method: 'PUT', body: JSON.stringify(data) });
        else await api('/api/sous-activites', { method: 'POST', body: JSON.stringify(data) });
        shellCloseModal(); await loadSharedData(); renderShell();
    } catch (e) { shellShowToast(e.message, 'error'); }
}

// ══════════ AAC Admin (table form) ══════════
// Liste des pays : États membres de l'UEMOA + Mauritanie (ordre alphabétique).
const AAC_PAYS_UEMOA = [
    'Bénin', 'Burkina Faso', "Côte d'Ivoire", 'Guinée-Bissau',
    'Mali', 'Mauritanie', 'Niger', 'Sénégal', 'Togo'
];

function renderParamAACShell() {
    const aac = PESSCO.sharedData.aac || {};
    // 'bigramme' remplace l'ancien champ 'etat' (la migration serveur recopie etat -> bigramme).
    const bigramme = aac.bigramme || '';
    const rows = [
        { label: pt('nom_complet'), value: aac.nom, icon: SHELL_ICONS.userProfile },
        { label: pt('sigle'),        value: aac.sigle },
        { label: pt('bigramme'),     value: bigramme },
        { label: pt('pays'),         value: aac.pays },
        { label: pt('ville'),        value: aac.ville },
        { label: pt('adresse') + ' 1', value: aac.adresse1 },
        { label: pt('adresse') + ' 2', value: aac.adresse2 },
        { label: pt('email_admin'),  value: aac.email_admin },
    ];
    const rowsHtml = rows.map(r => `
        <tr>
            <th class="aac-info-key">${r.label}</th>
            <td class="aac-info-val">${r.value ? String(r.value) : `<span class="aac-info-empty">—</span>`}</td>
        </tr>`).join('');

    // ── Niveaux hiérarchiques de l'organisation ──
    const levels = (PESSCO.sharedData.organisationLevels || []).slice().sort((a, b) => (a.ordre || 0) - (b.ordre || 0));
    const levelsRowsHtml = levels.map((lvl, idx) => `
        <tr>
            <td style="text-align:center;font-weight:700;color:var(--primary);width:60px;">${lvl.ordre || idx + 1}</td>
            <td><strong>${(lvl.type || '').charAt(0).toUpperCase() + (lvl.type || '').slice(1)}</strong></td>
            <td class="actions-cell" style="width:130px;">
                <button class="shell-btn-icon" onclick="orgLevelMove('${lvl.id}', -1)" title="Monter" ${idx === 0 ? 'disabled' : ''}>▲</button>
                <button class="shell-btn-icon" onclick="orgLevelMove('${lvl.id}', 1)" title="Descendre" ${idx === levels.length - 1 ? 'disabled' : ''}>▼</button>
                <button class="shell-btn-icon" onclick="openOrgLevelModal('${lvl.id}')" title="Modifier">${SHELL_ICONS.edit}</button>
                <button class="shell-btn-icon" onclick="orgLevelDelete('${lvl.id}')" title="Supprimer">${SHELL_ICONS.delete}</button>
            </td>
        </tr>
    `).join('');

    return `
    <div class="portal-page-header">
        <h3>${pt('admin_aac')}</h3>
        <div class="portal-page-actions">
            <button class="shell-btn shell-btn-primary shell-btn-sm" onclick="openAACModal()">${SHELL_ICONS.edit} ${pt('edit')}</button>
        </div>
    </div>
    <div class="aac-info-card">
        <div class="aac-info-logo">
            <div class="aac-info-logo-frame">
                ${aac.logo_data
                    ? `<img src="${aac.logo_data}" alt="Logo">`
                    : `<span class="aac-info-logo-empty">${pt('logo')}</span>`}
            </div>
            <button class="shell-btn shell-btn-outline shell-btn-sm aac-info-logo-btn" onclick="openAACModal()">
                ${SHELL_ICONS.camera} Charger un logo
            </button>
        </div>
        <div class="aac-info-body">
            <div class="aac-info-header">
                <div class="aac-info-title">${aac.nom || pt('admin_aac')}</div>
                <div class="aac-info-subtitle">${aac.sigle ? `<span class="aac-info-badge">${aac.sigle}</span>` : ''}${bigramme ? `<span class="aac-info-badge aac-info-badge--muted">${bigramme}</span>` : ''}${aac.pays ? `<span class="aac-info-pays">${aac.pays}</span>` : ''}</div>
            </div>
            <div class="shell-table-container aac-info-table-wrap">
                <table class="shell-table aac-info-table">
                    <tbody>${rowsHtml}</tbody>
                </table>
            </div>
        </div>
    </div>

    <div class="portal-page-header" style="margin-top:1.5rem;">
        <h3 style="font-size:1rem;">Niveaux hiérarchiques de l'organisation</h3>
        <div class="portal-page-actions">
            <button class="shell-btn shell-btn-primary shell-btn-sm" onclick="openOrgLevelModal()">${SHELL_ICONS.plus} Ajouter un niveau</button>
        </div>
    </div>
    <p style="color:var(--text-muted);font-size:0.82rem;margin:0.3rem 0 0.6rem;">
        L'ordre hiérarchique est croissant à partir de 1 (niveau le plus haut) vers le niveau le plus bas.
    </p>
    <div class="shell-table-container">
        <table class="shell-table shell-table-compact">
            <thead><tr>
                <th>Ordre</th>
                <th>Type</th>
                <th>${pt('actions')}</th>
            </tr></thead>
            <tbody>${levelsRowsHtml || `<tr><td colspan="3" class="text-center" style="color:var(--text-muted);font-style:italic;padding:1rem;">Aucun niveau défini.</td></tr>`}</tbody>
        </table>
    </div>`;
}

// ── Niveaux hiérarchiques de l'organisation ──
async function openOrgLevelModal(levelId) {
    const levels = (PESSCO.sharedData.organisationLevels || []).slice().sort((a, b) => (a.ordre || 0) - (b.ordre || 0));
    const item = levelId ? levels.find(l => l.id === levelId) : null;
    const nextOrder = levels.length ? Math.max(...levels.map(l => l.ordre || 0)) + 1 : 1;
    shellShowModal(levelId ? 'Modifier le niveau' : 'Ajouter un niveau', `
        <div class="shell-form-row">
            <div class="shell-form-group">
                <label>Type *</label>
                <input id="orgLvlType" class="shell-input" value="${item?.type || ''}" placeholder="ex. administration, direction, service, division">
                <small style="color:var(--text-muted);font-size:0.72rem;">Identifiant en minuscules, sans accents, utilisé dans l'organigramme.</small>
            </div>
            <div class="shell-form-group" style="max-width:140px;">
                <label>Ordre hiérarchique *</label>
                <input id="orgLvlOrdre" type="number" min="1" class="shell-input" value="${item?.ordre || nextOrder}">
                <small style="color:var(--text-muted);font-size:0.72rem;">1 = niveau le plus haut.</small>
            </div>
        </div>
    `, `
        <button class="shell-btn shell-btn-outline" onclick="shellCloseModal()">${pt('cancel')}</button>
        <button class="shell-btn shell-btn-primary" onclick="saveOrgLevel('${levelId || ''}')">${pt('save')}</button>
    `);
}

async function saveOrgLevel(levelId) {
    const type = (document.getElementById('orgLvlType').value || '').trim().toLowerCase();
    const ordre = parseInt(document.getElementById('orgLvlOrdre').value, 10);
    if (!type || isNaN(ordre) || ordre < 1) {
        shellShowToast('Type et ordre (≥ 1) requis.', 'error');
        return;
    }
    // Récupère l'ancien type pour propager la modification dans l'organisation
    const _norm = s => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
    const oldLevel = levelId ? (PESSCO.sharedData.organisationLevels || []).find(l => l.id === levelId) : null;
    const oldType = oldLevel ? oldLevel.type : '';
    const data = { type, ordre };
    try {
        if (levelId) {
            await api(`/api/organisation-levels/${levelId}`, { method: 'PUT', body: JSON.stringify(data) });
            // Si le type a changé, propage le renommage à toutes les entités d'organisation
            // qui utilisaient l'ancien type (insensible à la casse et aux accents).
            if (oldType && _norm(oldType) !== _norm(type)) {
                const affected = (PESSCO.sharedData.organisation || []).filter(o => _norm(o.type) === _norm(oldType));
                if (affected.length) {
                    await Promise.all(affected.map(o =>
                        api(`/api/organisation/${o.id}`, { method: 'PUT', body: JSON.stringify({ type }) })
                            .catch(e => console.warn('Org rename failed for', o.id, e))
                    ));
                    shellShowToast(`Type renommé : ${affected.length} entité${affected.length>1?'s':''} mise${affected.length>1?'s':''} à jour.`, 'info');
                }
            }
        } else {
            data.id = 'lvl_' + Date.now() + '_' + Math.random().toString(36).slice(2, 8);
            await api('/api/organisation-levels', { method: 'POST', body: JSON.stringify(data) });
        }
        shellCloseModal();
        await loadSharedData();
        renderShell();
    } catch (e) {
        shellShowToast(e.message || 'Erreur', 'error');
    }
}

async function orgLevelDelete(levelId) {
    if (!confirm('Supprimer ce niveau ?')) return;
    try {
        await api(`/api/organisation-levels/${levelId}`, { method: 'DELETE' });
        await loadSharedData();
        renderShell();
    } catch (e) { shellShowToast(e.message || 'Erreur', 'error'); }
}

// Move a level up (delta=-1) or down (+1) by swapping its ordre with the neighbour.
async function orgLevelMove(levelId, delta) {
    const levels = (PESSCO.sharedData.organisationLevels || []).slice().sort((a, b) => (a.ordre || 0) - (b.ordre || 0));
    const idx = levels.findIndex(l => l.id === levelId);
    if (idx < 0) return;
    const target = idx + delta;
    if (target < 0 || target >= levels.length) return;
    const a = levels[idx], b = levels[target];
    try {
        await api(`/api/organisation-levels/${a.id}`, { method: 'PUT', body: JSON.stringify({ ordre: b.ordre }) });
        await api(`/api/organisation-levels/${b.id}`, { method: 'PUT', body: JSON.stringify({ ordre: a.ordre }) });
        await loadSharedData();
        renderShell();
    } catch (e) { shellShowToast(e.message || 'Erreur', 'error'); }
}

function openAACModal() {
    const aac = PESSCO.sharedData.aac || {};
    const bigramme = aac.bigramme || '';
    const paysOpts = ['<option value="">—</option>'].concat(
        AAC_PAYS_UEMOA.map(p => `<option value="${p}"${aac.pays === p ? ' selected' : ''}>${p}</option>`)
    ).join('');
    shellShowModal(pt('edit') + ' - ' + pt('admin_aac'), `
        <div class="shell-form-row">
            <div class="shell-form-group"><label>${pt('nom_complet')}</label><input id="sAacNom" class="shell-input" value="${aac.nom||''}"></div>
            <div class="shell-form-group"><label>${pt('sigle')}</label><input id="sAacSigle" class="shell-input" value="${aac.sigle||''}"></div>
        </div>
        <div class="shell-form-row">
            <div class="shell-form-group"><label>${pt('bigramme')}</label><input id="sAacBigramme" class="shell-input" maxlength="2" style="text-transform:uppercase;" value="${bigramme}"></div>
            <div class="shell-form-group"><label>${pt('pays')}</label><select id="sAacPays" class="shell-input">${paysOpts}</select></div>
        </div>
        <div class="shell-form-row">
            <div class="shell-form-group"><label>${pt('ville')}</label><input id="sAacVille" class="shell-input" value="${aac.ville||''}"></div>
            <div class="shell-form-group"><label>${pt('adresse')} 1</label><input id="sAacAdr1" class="shell-input" value="${aac.adresse1||''}"></div>
        </div>
        <div class="shell-form-row">
            <div class="shell-form-group"><label>${pt('adresse')} 2</label><input id="sAacAdr2" class="shell-input" value="${aac.adresse2||''}"></div>
            <div class="shell-form-group"></div>
        </div>
        <div class="shell-form-group"><label>${pt('email_admin')}</label><input id="sAacEmail" class="shell-input" value="${aac.email_admin||''}"></div>
        <div class="shell-form-group">
            <label>${pt('logo')}</label>
            <div style="display:flex;align-items:center;gap:1rem;">
                <div id="sLogoPreview" style="width:60px;height:60px;border:1px solid var(--border);border-radius:8px;display:flex;align-items:center;justify-content:center;overflow:hidden;">
                    ${aac.logo_data ? `<img src="${aac.logo_data}" style="max-width:100%;max-height:100%;">` : SHELL_ICONS.camera}
                </div>
                <button class="shell-btn shell-btn-outline" onclick="document.getElementById('sLogoFile').click();">Charger un logo</button>
                <input type="file" id="sLogoFile" accept="image/*" style="display:none" onchange="handleShellLogoUpload(event)">
                <input type="hidden" id="sAacLogo" value="${aac.logo_data||''}">
            </div>
        </div>
    `, `<button class="shell-btn shell-btn-outline" onclick="shellCloseModal()">${pt('cancel')}</button>
        <button class="shell-btn shell-btn-primary" onclick="shellSaveAAC()">${pt('save')}</button>`);
}

function handleShellLogoUpload(event) {
    const file = event.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (e) => {
        document.getElementById('sAacLogo').value = e.target.result;
        document.getElementById('sLogoPreview').innerHTML = `<img src="${e.target.result}" style="max-width:100%;max-height:100%;">`;
    };
    reader.readAsDataURL(file);
}

async function shellSaveAAC() {
    const data = {
        nom: document.getElementById('sAacNom').value,
        sigle: document.getElementById('sAacSigle').value,
        bigramme: (document.getElementById('sAacBigramme').value || '').toUpperCase().slice(0,2),
        pays: document.getElementById('sAacPays').value,
        ville: document.getElementById('sAacVille').value,
        adresse1: document.getElementById('sAacAdr1').value,
        adresse2: document.getElementById('sAacAdr2').value,
        email_admin: document.getElementById('sAacEmail').value,
        logo_data: document.getElementById('sAacLogo').value
    };
    try {
        await api('/api/aac', { method: 'PUT', body: JSON.stringify(data) });
        PESSCO.sharedData.aac = { ...PESSCO.sharedData.aac, ...data };
        shellCloseModal();
        shellShowToast('OK');
    } catch (e) { shellShowToast(e.message, 'error'); }
}


// ══════════════════════════════════════
//  PROFIL (Portal Level)
// ══════════════════════════════════════

function renderShellProfil() {
    return `
    <div class="portal-page-header"><h2>${pt('profile')}</h2></div>
    <div id="profileContent"><div class="loading-spinner"></div></div>`;
}

async function loadProfileData() {
    try {
        const profile = await api('/api/profile');
        window._profileData = profile;
        renderProfileForm(profile);
    } catch (e) {
        const el = document.getElementById('profileContent');
        if (el) el.innerHTML = `<div class="text-center" style="color:red;">${e.message}</div>`;
    }
}

function renderProfileForm(p) {
    const el = document.getElementById('profileContent');
    if (!el) return;
    const org = PESSCO.sharedData.organisation || [];
    // Listes alimentées dynamiquement depuis les Niveaux hiérarchiques (Administration AAC)
    // Mapping demandé : Administration → niveau 1, Direction → niveau 3,
    //                   Service → niveau 4, Division → niveau 5.
    const levels = (PESSCO.sharedData.organisationLevels || []).slice()
        .sort((a, b) => (a.ordre || 0) - (b.ordre || 0));
    const _norm = s => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
    function _levelType(ordre) {
        const lvl = levels.find(l => (l.ordre || 0) === ordre);
        return lvl ? _norm(lvl.type) : '';
    }
    function _byLevel(ordre, fallbackType) {
        const t = _levelType(ordre);
        if (t) return org.filter(o => _norm(o.type) === t);
        // Fallback : ancienne logique par type connu (insensible à la casse)
        return org.filter(o => _norm(o.type) === _norm(fallbackType));
    }
    const admins = _byLevel(1, 'administration');
    const dirs   = _byLevel(3, 'direction');
    const servs  = _byLevel(4, 'service');
    const divs   = _byLevel(5, 'division');
    // Libellé d'affichage du champ — basé sur le type du niveau (Administration AAC › Niveaux)
    function _levelLabel(ordre, fallback) {
        const lvl = levels.find(l => (l.ordre || 0) === ordre);
        const raw = lvl ? lvl.type : '';
        if (!raw) return fallback;
        return raw.charAt(0).toUpperCase() + raw.slice(1);
    }
    const lblAdmin    = _levelLabel(1, pt('administration'));
    const lblDirection= _levelLabel(3, pt('direction'));
    const lblService  = _levelLabel(4, pt('service_label'));
    const lblDivision = _levelLabel(5, pt('division'));
    // Niveaux de qualification : depuis Configuration / Autres configurations
    const niveauxQualifications = (PESSCO.sharedData.niveauxQualifications || [])
        .filter(n => n.statut !== 'inactif')
        .slice()
        .sort((a, b) => (a.ordre || 0) - (b.ordre || 0));
    const domaines = PESSCO.sharedData.domaines || [];
    const userDomaines = (p.domaines || []).map(d => { const dom = domaines.find(x => x.id === d); return dom ? dom.code : d; }).join(', ');

    el.innerHTML = `
    <div class="profile-layout">
        <div class="profile-photo-section">
            <div class="profile-photo" id="profPhotoPreview">
                ${p.photo ? `<img src="${p.photo}" alt="Photo">` : `<div class="profile-photo-placeholder">${SHELL_ICONS.user}</div>`}
            </div>
            <button class="shell-btn shell-btn-outline shell-btn-sm prof-editable" disabled onclick="document.getElementById('profPhotoFile').click();">${SHELL_ICONS.camera} ${pt('photo')}</button>
            <input type="file" id="profPhotoFile" accept="image/*" style="display:none" onchange="handleProfilePhotoUpload(event)">
            <input type="hidden" id="profPhoto" value="${p.photo||''}">

            ${p.qr_code ? `<div class="profile-qr-section">
                <div class="profile-qr-label">${pt('qr_code')}</div>
                <div class="profile-qr-code">${p.qr_code}</div>
            </div>` : ''}
        </div>

        <div class="profile-form-section">
            <div class="portal-page-header" style="margin-bottom:0.6rem;">
                <div id="profEditState" style="font-size:0.82rem;color:var(--text-muted);display:flex;align-items:center;gap:0.5rem;">
                    🔒 <span>Profil en lecture seule</span>
                </div>
                <div class="portal-page-actions">
                    <button id="profModifierBtn" class="shell-btn shell-btn-primary shell-btn-sm" onclick="unlockProfileForm()">${SHELL_ICONS.edit} Modifier</button>
                </div>
            </div>
            <div class="shell-form-row">
                <div class="shell-form-group"><label>${pt('name')}</label><input id="profNom" class="shell-input prof-editable" value="${p.nom||''}" disabled></div>
                <div class="shell-form-group"><label>${pt('first_name')}</label><input id="profPrenom" class="shell-input prof-editable" value="${p.prenom||''}" disabled></div>
            </div>
            <div class="shell-form-row">
                <div class="shell-form-group"><label>${pt('identifiant')} (Email)</label><input id="profEmail" class="shell-input" value="${p.email||''}" disabled></div>
                <div class="shell-form-group"><label>${pt('domaine')}</label><input class="shell-input" value="${userDomaines||'-'}" disabled></div>
            </div>
            <div class="shell-form-row">
                <div class="shell-form-group"><label>${lblAdmin}</label>
                    <select id="profAdmin" class="shell-input prof-editable" disabled>
                        <option value="">--</option>
                        ${admins.map(a => `<option value="${a.sigle}" ${p.administration===a.sigle?'selected':''}>${a.sigle} - ${a.libelle}</option>`).join('')}
                    </select>
                </div>
                <div class="shell-form-group"><label>${lblDirection}</label>
                    <select id="profDirection" class="shell-input prof-editable" disabled>
                        <option value="">--</option>
                        ${dirs.map(d => `<option value="${d.sigle}" ${p.direction===d.sigle?'selected':''}>${d.sigle} - ${d.libelle}</option>`).join('')}
                    </select>
                </div>
            </div>
            <div class="shell-form-row">
                <div class="shell-form-group"><label>${lblService}</label>
                    <select id="profService" class="shell-input prof-editable" disabled>
                        <option value="">--</option>
                        ${servs.map(s => `<option value="${s.sigle}" ${p.service===s.sigle?'selected':''}>${s.sigle} - ${s.libelle}</option>`).join('')}
                    </select>
                </div>
                <div class="shell-form-group"><label>${lblDivision}</label>
                    <select id="profDivision" class="shell-input prof-editable" disabled>
                        <option value="">--</option>
                        ${divs.map(d => `<option value="${d.sigle}" ${p.division===d.sigle?'selected':''}>${d.sigle} - ${d.libelle}</option>`).join('')}
                    </select>
                </div>
            </div>
            <div class="shell-form-row">
                <div class="shell-form-group"><label>${pt('fonction')}</label><input id="profFonction" class="shell-input prof-editable" value="${p.fonction||''}" disabled></div>
                <div class="shell-form-group"><label>${pt('niveau_qualification')}</label>
                    <select id="profNiveau" class="shell-input prof-editable" disabled>
                        <option value="">--</option>
                        ${(niveauxQualifications.length
                            ? niveauxQualifications.map(n => n.libelle || n.nom || '')
                            : ['Junior','Intermédiaire','Senior','Expert'])
                          .filter(Boolean)
                          .map(n => `<option value="${n}" ${p.niveau_qualification===n?'selected':''}>${n}</option>`).join('')}
                    </select>
                </div>
            </div>

            <hr style="margin:1.5rem 0;border-color:var(--border);">
            <h4 style="color:var(--primary);margin-bottom:1rem;">${pt('change_password')}</h4>
            <div class="shell-form-row">
                <div class="shell-form-group"><label>${pt('new_password')}</label><input type="password" id="profNewPassword" class="shell-input prof-editable" placeholder="${pt('new_password')}" disabled></div>
            </div>

            <hr style="margin:1.5rem 0;border-color:var(--border);">
            <div class="shell-form-group" id="profCurrentPasswordRow" style="display:none;">
                <label>${pt('current_password')} *</label>
                <input type="password" id="profCurrentPassword" class="shell-input" placeholder="${pt('password_required')}">
            </div>
            <input type="hidden" id="profUnlockedPassword" value="">
            <button id="profSaveBtn" class="shell-btn shell-btn-primary" onclick="saveProfile()" disabled>${SHELL_ICONS.check} ${pt('save_profile')}</button>
        </div>
    </div>`;
}

// Verrouille / déverrouille l'édition du profil après vérification du mot de passe.
async function unlockProfileForm() {
    const pw = prompt('Pour modifier votre profil, veuillez confirmer votre mot de passe :');
    if (!pw) return;
    try {
        await api('/api/profile/verify-password', { method: 'POST', body: JSON.stringify({ password: pw }) });
    } catch (e) {
        shellShowToast(e.message || 'Mot de passe incorrect', 'error');
        return;
    }
    // Déverrouille tous les champs marqués prof-editable
    document.querySelectorAll('.prof-editable').forEach(el => { el.disabled = false; });
    // Mémorise le mot de passe vérifié pour la sauvegarde (déjà validé côté serveur)
    const hidden = document.getElementById('profUnlockedPassword');
    if (hidden) hidden.value = pw;
    const cur = document.getElementById('profCurrentPassword');
    if (cur) cur.value = pw;
    const saveBtn = document.getElementById('profSaveBtn');
    if (saveBtn) saveBtn.disabled = false;
    const modBtn = document.getElementById('profModifierBtn');
    if (modBtn) modBtn.style.display = 'none';
    const state = document.getElementById('profEditState');
    if (state) state.innerHTML = '🔓 <span style="color:#22c55e;">Profil déverrouillé — vous pouvez modifier les champs.</span>';
    shellShowToast('Profil déverrouillé.', 'success');
}

function handleProfilePhotoUpload(event) {
    const file = event.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (e) => {
        document.getElementById('profPhoto').value = e.target.result;
        document.getElementById('profPhotoPreview').innerHTML = `<img src="${e.target.result}" alt="Photo">`;
    };
    reader.readAsDataURL(file);
}

function handleProfileSigUpload(event) {
    const file = event.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (e) => {
        document.getElementById('profSignature').value = e.target.result;
        document.getElementById('profSigPreview').innerHTML = `<img src="${e.target.result}" style="max-width:100%;max-height:100%;">`;
    };
    reader.readAsDataURL(file);
}

async function saveProfile() {
    // Mot de passe : déjà fourni lors du déverrouillage (champ caché) ; fallback sur le champ explicite si présent.
    const currentPw = document.getElementById('profUnlockedPassword')?.value
        || document.getElementById('profCurrentPassword')?.value;
    if (!currentPw) { shellShowToast('Veuillez d\'abord cliquer sur « Modifier » pour déverrouiller.', 'error'); return; }

    const data = {
        password: currentPw,
        nom: document.getElementById('profNom').value,
        prenom: document.getElementById('profPrenom').value,
        photo: document.getElementById('profPhoto').value,
        administration: document.getElementById('profAdmin').value,
        direction: document.getElementById('profDirection').value,
        service: document.getElementById('profService').value,
        division: document.getElementById('profDivision').value,
        fonction: document.getElementById('profFonction').value,
        niveau_qualification: document.getElementById('profNiveau').value
    };

    try {
        await api('/api/profile', { method: 'PUT', body: JSON.stringify(data) });

        // Change password if requested
        const newPw = document.getElementById('profNewPassword')?.value;
        if (newPw && newPw.length >= 4) {
            await api('/api/auth/change-password', { method: 'POST', body: JSON.stringify({ new_password: newPw }) });
        }

        // Update local user data
        PESSCO.user.nom = data.nom;
        PESSCO.user.prenom = data.prenom;
        localStorage.setItem('pr_user', JSON.stringify(PESSCO.user));

        shellShowToast(pt('profile_updated'));
        // Re-verrouille tous les champs après enregistrement réussi
        lockProfileForm();
    } catch (e) { shellShowToast(e.message, 'error'); }
}

// Re-verrouille le formulaire profil après enregistrement.
function lockProfileForm() {
    document.querySelectorAll('.prof-editable').forEach(el => { el.disabled = true; });
    const hidden = document.getElementById('profUnlockedPassword');
    if (hidden) hidden.value = '';
    const cur = document.getElementById('profCurrentPassword');
    if (cur) cur.value = '';
    const newPw = document.getElementById('profNewPassword');
    if (newPw) newPw.value = '';
    const saveBtn = document.getElementById('profSaveBtn');
    if (saveBtn) saveBtn.disabled = true;
    const modBtn = document.getElementById('profModifierBtn');
    if (modBtn) modBtn.style.display = '';
    const state = document.getElementById('profEditState');
    if (state) state.innerHTML = '🔒 <span>Profil en lecture seule</span>';
}


// ══════════════════════════════════════
//  SHELL MODAL / TOAST
// ══════════════════════════════════════

function shellShowModal(title, bodyHtml, footerHtml = '') {
    const existing = document.getElementById('shellModal');
    if (existing) existing.remove();
    const div = document.createElement('div');
    div.id = 'shellModal';
    div.className = 'shell-modal-overlay';
    div.innerHTML = `<div class="shell-modal">
        <div class="shell-modal-header"><h3>${title}</h3><button class="shell-btn-icon" onclick="shellCloseModal()">${SHELL_ICONS.close}</button></div>
        <div class="shell-modal-body">${bodyHtml}</div>
        ${footerHtml ? `<div class="shell-modal-footer">${footerHtml}</div>` : ''}
    </div>`;
    document.body.appendChild(div);
    div.addEventListener('click', (e) => { if (e.target === div) shellCloseModal(); });
}

function shellCloseModal() {
    const modal = document.getElementById('shellModal');
    if (modal) modal.remove();
}

function shellShowToast(message, type = 'success') {
    const toast = document.createElement('div');
    toast.className = `shell-toast shell-toast-${type}`;
    toast.textContent = message;
    document.body.appendChild(toast);
    setTimeout(() => toast.classList.add('show'), 10);
    setTimeout(() => { toast.classList.remove('show'); setTimeout(() => toast.remove(), 300); }, 4000);
}


// ══════════════════════════════════════
//  MODULE LOADER
// ══════════════════════════════════════

let _moduleLoaded = {};

async function openModule(moduleId) {
    const mod = MODULES.find(m => m.id === moduleId);
    if (!mod || !mod.available) return;

    // Check module role access
    const userModRole = PESSCO.user?.[mod.roleKey] || '';
    if (userModRole.includes('Non Autorisé')) {
        shellShowToast(pt('not_authorized'), 'error');
        return;
    }

    PESSCO.currentModule = moduleId;
    const app = document.getElementById('app');
    app.innerHTML = `<div style="display:flex;height:100vh;align-items:center;justify-content:center;flex-direction:column;">
        <div class="loading-spinner"></div>
        <p style="margin-top:1rem;color:var(--text-muted);">Chargement du module...</p>
    </div>`;

    // Cache-busting token: one per page load (ensures fresh assets on hard reload / new session)
    const _cb = (window.__PESSCO_ASSET_CB__ = window.__PESSCO_ASSET_CB__ || Date.now());
    const _bust = (url) => url + (url.includes('?') ? '&' : '?') + 'v=' + _cb;

    const cssFiles = Array.isArray(mod.css) ? mod.css : (mod.css ? [mod.css] : []);
    for (const cssHref of cssFiles) {
        if (!_moduleLoaded[cssHref]) {
            const link = document.createElement('link');
            link.rel = 'stylesheet';
            link.href = _bust(cssHref);
            document.head.appendChild(link);
            _moduleLoaded[cssHref] = true;
        }
    }

    if (mod.js) {
        for (const src of mod.js) {
            if (!_moduleLoaded[src]) {
                await loadScript(_bust(src));
                _moduleLoaded[src] = true;
            }
        }
    }

    if (moduleId === 'profil-risque' && typeof window.initProfilRisqueModule === 'function') {
        window.initProfilRisqueModule();
    } else if (moduleId === 'planification' && typeof window.initPlanificationModule === 'function') {
        window.initPlanificationModule();
    } else if (moduleId === 'execution' && typeof window.initExecutionModule === 'function') {
        window.initExecutionModule();
    }
}

function loadScript(src) {
    return new Promise((resolve, reject) => {
        const script = document.createElement('script');
        script.src = src;
        script.onload = resolve;
        script.onerror = reject;
        document.head.appendChild(script);
    });
}

// ── Back to Portal ──
function backToPortal() {
    PESSCO.currentModule = null;
    PESSCO.currentPortalPage = null;
    renderShell();
}

// ── Portal Sidebar Toggle ──
function togglePortalSidebar() {
    PESSCO.portalSidebarCollapsed = !PESSCO.portalSidebarCollapsed;
    const wrapper = document.querySelector('.portal-wrapper');
    const sidebar = document.querySelector('.portal-sidebar');
    if (wrapper) wrapper.classList.toggle('sidebar-collapsed', PESSCO.portalSidebarCollapsed);
    if (sidebar) sidebar.classList.toggle('collapsed', PESSCO.portalSidebarCollapsed);
}

function togglePortalMobileSidebar() {
    const wrapper = document.querySelector('.portal-wrapper');
    if (wrapper) wrapper.classList.toggle('mobile-sidebar-open');
}

// ── Portal Notification System ──
function togglePortalNotifPanel(e) {
    PESSCO.portalNotifOpen = !PESSCO.portalNotifOpen;
    const panel = document.getElementById('portalNotifPanel');
    if (panel) panel.style.display = PESSCO.portalNotifOpen ? 'block' : 'none';
}

function markAllPortalNotifsRead(e) {
    if (e) { e.stopPropagation(); e.preventDefault(); }
    PESSCO.notifications.forEach(n => {
        if (!n.read) {
            n.read = true;
            _persistDismissedNotifId(n.id);
        }
    });
    // Re-render header to update badge count
    const header = document.querySelector('.portal-header');
    if (header) {
        header.outerHTML = portalHeaderHtml();
    }
}

function handlePortalNotifClick(notifId, e) {
    if (e) e.stopPropagation();
    const notif = PESSCO.notifications.find(n => n.id === notifId);
    if (notif) {
        notif.read = true;
        _persistDismissedNotifId(notifId);
        // Navigate to the relevant module/page if needed
        if (notif.moduleId) {
            openModule(notif.moduleId);
            return;
        }
    }
    const header = document.querySelector('.portal-header');
    if (header) header.outerHTML = portalHeaderHtml();
}

// Mark a single notification as read without navigating. The item disappears from the list.
function dismissPortalNotif(notifId, e) {
    if (e) { e.stopPropagation(); e.preventDefault(); }
    const notif = PESSCO.notifications.find(n => n.id === notifId);
    if (notif) {
        notif.read = true;
        _persistDismissedNotifId(notifId);
    }
    // Keep the panel open while re-rendering the header so the list updates in place.
    const wasOpen = PESSCO.portalNotifOpen;
    const header = document.querySelector('.portal-header');
    if (header) header.outerHTML = portalHeaderHtml();
    if (wasOpen) {
        PESSCO.portalNotifOpen = true;
        const panel = document.getElementById('portalNotifPanel');
        if (panel) panel.style.display = 'block';
    }
}

// ── Dismissed notification persistence (localStorage) ──
function _loadDismissedNotifIds() {
    try {
        const raw = localStorage.getItem('pr_dismissed_notifs');
        return new Set(raw ? JSON.parse(raw) : []);
    } catch { return new Set(); }
}

function _persistDismissedNotifId(id) {
    try {
        const set = _loadDismissedNotifIds();
        set.add(id);
        localStorage.setItem('pr_dismissed_notifs', JSON.stringify([...set]));
    } catch {}
}

// Close notification panel when clicking outside
document.addEventListener('click', function(e) {
    if (PESSCO.portalNotifOpen && !e.target.closest('.portal-notif-bell')) {
        PESSCO.portalNotifOpen = false;
        const panel = document.getElementById('portalNotifPanel');
        if (panel) panel.style.display = 'none';
    }
});

// ── Generate Portal Notifications ──
async function _generatePortalNotifications() {
    PESSCO.notifications = [];
    const dismissed = _loadDismissedNotifIds();

    // Upcoming or overdue NON-TRIGGERED activities from validated plans.
    // Règles d'affichage :
    //   · date_debut passée, non déclenchée → rouge gras
    //   · date_debut dans <=15 jours, non déclenchée → rouge
    //   · date_debut dans <=30 jours, non déclenchée → orange
    try {
        const [acts, notifs] = await Promise.all([
            api('/api/m/planification/all-activites').catch(() => []),
            api('/api/m/execution/notifications').catch(() => [])
        ]);
        const triggeredActIds = new Set((notifs || []).map(n => n && n.activite_id).filter(Boolean));

        const today = new Date(); today.setHours(0, 0, 0, 0);
        const cutoff = new Date(today); cutoff.setDate(cutoff.getDate() + 30);

        const modLabel = (typeof pt === 'function' ? (pt('mod_planification') || 'Planification de la Surveillance') : 'Planification de la Surveillance');
        const overdueLabel = (typeof pt === 'function' ? (pt('notif_activity_overdue') || 'Activité en retard (non déclenchée)') : 'Activité en retard (non déclenchée)');
        const upcomingLabel = (typeof pt === 'function' ? (pt('notif_activity_upcoming') || 'Activité à venir') : 'Activité à venir');

        (acts || []).forEach(a => {
            if (!a || !a.date_debut) return;
            if (a.plan_statut !== 'valide') return;
            if (triggeredActIds.has(a.id)) return;            // déjà déclenchée → pas de notif

            const d = new Date((a.date_debut || '').substring(0, 10));
            if (isNaN(d.getTime())) return;
            // retain if overdue OR within next 30 days
            if (d > cutoff) return;

            const notifId = 'act_upcoming_' + a.id;
            if (dismissed.has(notifId)) return;

            const daysUntil = Math.ceil((d - today) / (24 * 60 * 60 * 1000));
            let severity = 'orange';
            if (daysUntil < 0) severity = 'overdue';         // rouge gras
            else if (daysUntil <= 15) severity = 'red';      // rouge
            // else orange

            const label = (daysUntil < 0) ? overdueLabel : upcomingLabel;
            const title = a.objet || a.titre || '';
            const startStr = (a.date_debut || '').substring(0, 10);
            PESSCO.notifications.push({
                id: notifId,
                type: 'activity_upcoming',
                severity: severity,
                message: `${label} : ${title} — ${startStr}`,
                date: startStr,
                read: false,
                module: modLabel,
                moduleId: 'planification',
                activityId: a.id,
                planId: a.plan_id
            });
        });

        // Overdue first, then soonest
        const sevRank = { overdue: 0, red: 1, orange: 2 };
        PESSCO.notifications.sort((a, b) => {
            const sa = sevRank[a.severity] ?? 9, sb = sevRank[b.severity] ?? 9;
            if (sa !== sb) return sa - sb;
            return (a.date || '').localeCompare(b.date || '');
        });
    } catch (e) {
        console.warn('Notification load failed:', e);
    }
}

// ── Theme / Lang ──
function setShellTheme(theme) {
    PESSCO.theme = theme;
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem('pr_theme', theme);
    document.querySelectorAll('.theme-dot').forEach(d => {
        d.classList.toggle('active', d.dataset.theme === theme);
    });
}

function setShellLang(lang) {
    PESSCO.lang = lang;
    localStorage.setItem('pr_lang', lang);
    renderShell();
}

// ── Logout ──
function shellLogout() {
    localStorage.removeItem('pr_token');
    localStorage.removeItem('pr_user');
    window.location.href = '/login';
}

// ── Init on load ──
document.addEventListener('DOMContentLoaded', initShell);

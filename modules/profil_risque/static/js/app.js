/* ═══════════════════════════════════════════════
   App.js - Main SPA Controller
   Sidebar Navigation, Accordion, Filters
   ═══════════════════════════════════════════════ */

// ── Global State ──
window.APP_STATE = {
    lang: localStorage.getItem('pr_lang') || 'fr',
    theme: localStorage.getItem('pr_theme') || 'blue-dark',
    user: JSON.parse(localStorage.getItem('pr_user') || 'null'),
    currentPage: 'dashboard',
    currentSub: '',
    sidebarCollapsed: localStorage.getItem('pr_sidebar') === 'true',
    data: {}
};

const NAV_CONFIG = {
    dashboard: { labelKey: 'dashboard', icon: 'dashboard', subs: [] },
    evaluations: { labelKey: 'evaluations', icon: 'evaluations', subs: [
        { id: 'eval_indicateurs', labelKey: 'evaluations_en_cours' },
        { id: 'evaluations_validees', labelKey: 'evaluations_validees' }
    ]},
    profils: { labelKey: 'risk_profiles', icon: 'profiles', subs: [
        { id: 'actifs', labelKey: 'current_profiles' },
        { id: 'individuel', labelKey: 'individual_profile' },
        { id: 'archives', labelKey: 'eval_archives' }
    ]},
    bibliotheque: { labelKey: 'library', icon: 'library', subs: [] },
    parametres: { labelKey: 'parameters', icon: 'params', subs: [
        { id: 'indicateurs', labelKey: 'indicators' },
        { id: 'indices', labelKey: 'indices_seuils' },
        { id: 'capacite', labelKey: 'capacity_inspecteurs' },
        { id: 'archives', labelKey: 'archives' }
    ]}
};

// ── Module API prefix ──
const MODULE_API = '/api/m/profil-risque';

// ── Module role helper ──
function getM1Role() {
    const rm1 = APP_STATE.user?.role_m1 || '';
    return rm1.replace('M1_', '') || APP_STATE.user?.role || 'Consultation';
}
function isM1Admin() {
    return getM1Role() === 'Administrateur' || APP_STATE.user?.role === 'Administrateur';
}

// ── Init (called by shell when module is opened) ──
window.initProfilRisqueModule = function() {
    APP_STATE.user = window.PESSCO?.user || JSON.parse(localStorage.getItem('pr_user') || 'null');
    APP_STATE.lang = window.PESSCO?.lang || localStorage.getItem('pr_lang') || 'fr';
    APP_STATE.theme = window.PESSCO?.theme || localStorage.getItem('pr_theme') || 'blue-dark';
    if (!APP_STATE.user) { window.location.href = '/login'; return; }
    document.documentElement.setAttribute('data-theme', APP_STATE.theme);
    loadAllData().then(() => {
        renderApp();
        navigateTo('dashboard');
        prUpdateNotifBadge();
    });
};

// Auto-init if loaded standalone (not via shell)
document.addEventListener('DOMContentLoaded', () => {
    // Only auto-init if shell is NOT present (standalone mode)
    if (!window.PESSCO) {
        APP_STATE.user = JSON.parse(localStorage.getItem('pr_user') || 'null');
        if (!APP_STATE.user) { window.location.href = '/login'; return; }
        document.documentElement.setAttribute('data-theme', APP_STATE.theme);
        loadAllData().then(() => {
            renderApp();
            navigateTo('dashboard');
        });
    }
});

// ── Data Loading ──
async function loadAllData() {
    try {
        // Shared data from shell (or fallback to direct API for standalone)
        const shared = window.PESSCO?.sharedData || {};
        const domaines = shared.domaines || await api('/api/domaines');
        const secteurs = shared.secteurs || await api('/api/secteurs');
        const sousActivites = shared.sousActivites || await api('/api/sous-activites');
        const prestataires = shared.prestataires || await api('/api/prestataires');
        const indices = shared.indices || await api('/api/indices');
        const aac = shared.aac || await api('/api/aac');

        // Module-specific data (always from module API)
        const [indConf, indPerf, indComplex, evaluations, plans, documents] = await Promise.all([
            api(`${MODULE_API}/indicateurs-conf`), api(`${MODULE_API}/indicateurs-perf`), api(`${MODULE_API}/indicateurs-complex`),
            api(`${MODULE_API}/evaluations`), api(`${MODULE_API}/plans`),
            api('/api/documents')
        ]);
        // Users list (for multi-evaluator designation) — only available to admins; ignore failures.
        let users = [];
        try { users = await api('/api/users') || []; } catch (e) { /* not admin */ }
        APP_STATE.data = { domaines, secteurs, sousActivites, indConf, indPerf, indComplex,
                           prestataires, evaluations, plans, documents, indices, aac, users };
        // Keep unfiltered copies so the eval detail view always has the full structure
        // (sub-activités / secteurs) even for designated evaluators outside the eval's domain.
        APP_STATE.data._rawSousActivites = sousActivites;
        APP_STATE.data._rawSecteurs = secteurs;
        APP_STATE.data._rawDomaines = domaines;
        // Domain-based access filtering (use role_m1 for this module)
        const roleM1 = APP_STATE.user?.role_m1 || APP_STATE.user?.role || '';
        const role = roleM1.replace('M1_', '') || APP_STATE.user?.role;
        const userDomaines = APP_STATE.user?.domaines || [];
        if ((role === 'Consultation' || role === 'Evaluateur' || role === 'Contributeur') && userDomaines.length > 0) {
            const D = APP_STATE.data;
            const allowedSecteurs = (D.secteurs || []).filter(s => userDomaines.includes(s.domaine_id)).map(s => s.id);
            D.evaluations = (D.evaluations || []).filter(e => allowedSecteurs.includes(e.secteur_id));
            D.prestataires = (D.prestataires || []).filter(p => allowedSecteurs.includes(p.secteur_id));
            // Filter domaines/secteurs in dropdowns
            D.domaines = (D.domaines || []).filter(d => userDomaines.includes(d.id));
            D.secteurs = (D.secteurs || []).filter(s => userDomaines.includes(s.domaine_id));
            D.sousActivites = (D.sousActivites || []).filter(sa => allowedSecteurs.includes(sa.secteur_id));
        }
        // Store allowed domaines/secteurs for edit permission checks (Validateur)
        if (role === 'Validateur' && userDomaines.length > 0) {
            const D = APP_STATE.data;
            APP_STATE.allowedSecteurs = (D.secteurs || []).filter(s => userDomaines.includes(s.domaine_id)).map(s => s.id);
        } else if (role === 'Administrateur') {
            APP_STATE.allowedSecteurs = null; // no restriction
        } else {
            APP_STATE.allowedSecteurs = (APP_STATE.data.secteurs || []).map(s => s.id);
        }
    } catch (e) {
        console.error('Data load error:', e);
    }
}

// ── Navigation ──
function navigateTo(page, sub = '') {
    APP_STATE.currentPage = page;
    APP_STATE.currentSub = sub || (NAV_CONFIG[page]?.subs?.[0]?.id || '');
    updateNavUI();
    renderPage();
    // Close mobile sidebar
    document.querySelector('.app-sidebar')?.classList.remove('mobile-open');
    document.querySelector('.sidebar-backdrop')?.classList.remove('show');
}

function updateNavUI() {
    document.querySelectorAll('.nav-btn').forEach(btn => {
        btn.classList.toggle('active', btn.dataset.page === APP_STATE.currentPage);
    });
}

// ── Theme & Language ──
function setTheme(theme) {
    APP_STATE.theme = theme;
    localStorage.setItem('pr_theme', theme);
    document.documentElement.setAttribute('data-theme', theme);
    document.querySelectorAll('.theme-dot').forEach(d => {
        d.classList.toggle('active', d.dataset.theme === theme);
    });
}

function setLang(lang) {
    APP_STATE.lang = lang;
    localStorage.setItem('pr_lang', lang);
    document.querySelectorAll('.lang-btn').forEach(b => {
        b.classList.toggle('active', b.textContent.trim().toLowerCase() === lang);
    });
    renderApp();
    navigateTo(APP_STATE.currentPage, APP_STATE.currentSub);
}

function handleLogout() {
    localStorage.removeItem('pr_token');
    localStorage.removeItem('pr_user');
    window.location.href = '/login';
}

// ── Sidebar Toggle ──
function toggleSidebar() {
    APP_STATE.sidebarCollapsed = !APP_STATE.sidebarCollapsed;
    localStorage.setItem('pr_sidebar', APP_STATE.sidebarCollapsed);
    const layout = document.querySelector('.app-layout');
    const sidebar = document.querySelector('.app-sidebar');
    if (sidebar) sidebar.classList.toggle('collapsed', APP_STATE.sidebarCollapsed);
    if (layout) layout.classList.toggle('sidebar-collapsed', APP_STATE.sidebarCollapsed);
    // Update chevron direction
    const toggleBtn = document.querySelector('.sidebar-toggle');
    if (toggleBtn) {
        toggleBtn.innerHTML = APP_STATE.sidebarCollapsed
            ? '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="9 6 15 12 9 18"/></svg>'
            : '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="15 18 9 12 15 6"/></svg>';
    }
}

function toggleMobileSidebar() {
    document.querySelector('.app-sidebar')?.classList.toggle('mobile-open');
    document.querySelector('.sidebar-backdrop')?.classList.toggle('show');
}

// ── Render App Shell (Sidebar + Top Header) ──
function renderApp() {
    const S = APP_STATE;
    const isAdmin = S.user?.role === 'Administrateur';
    const initials = (S.user?.nom || 'U').split(' ').map(w => w[0]).join('').substring(0, 2).toUpperCase();

    let navHtml = '';
    for (const [key, config] of Object.entries(NAV_CONFIG)) {
        if (config.adminOnly && !isAdmin) continue;
        navHtml += `<button class="nav-btn ${S.currentPage === key ? 'active' : ''}" data-page="${key}" onclick="navigateTo('${key}')" title="${t(config.labelKey)}">
            ${ICONS[config.icon] || ''} <span>${t(config.labelKey)}</span>
        </button>`;
    }

    document.getElementById('app').innerHTML = `
    <div class="app-layout ${S.sidebarCollapsed ? 'sidebar-collapsed' : ''}">
        <aside class="app-sidebar ${S.sidebarCollapsed ? 'collapsed' : ''}">
            <div class="sidebar-header">
                ${window.PESSCO ? `<button class="btn-back-portal" onclick="backToPortal()" title="${pt('back_portal')}">
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M19 12H5"/><polyline points="12 19 5 12 12 5"/></svg>
                    <span class="back-portal-label">${pt('back_portal')}</span>
                </button>` : ''}
            </div>
            <nav class="sidebar-nav">${navHtml}</nav>
            <div class="sidebar-footer">
                <div class="theme-selector sidebar-theme-selector">
                    ${['blue-dark','orange-dark','violet','green','grey'].map(th =>
                        `<div class="theme-dot ${S.theme===th?'active':''}" data-theme="${th}" onclick="setTheme('${th}')" title="${th}"></div>`
                    ).join('')}
                </div>
                <div class="lang-selector sidebar-lang-selector">
                    ${['FR','EN','PT'].map(l =>
                        `<button class="lang-btn ${S.lang===l.toLowerCase()?'active':''}" onclick="setLang('${l.toLowerCase()}')">${l}</button>`
                    ).join('')}
                </div>
            </div>
            <button class="sidebar-toggle" onclick="toggleSidebar()" title="${S.sidebarCollapsed ? t('expand_all') : t('collapse_all')}">
                ${S.sidebarCollapsed ? '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="9 6 15 12 9 18"/></svg>' : '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="15 18 9 12 15 6"/></svg>'}
            </button>
        </aside>
        <div class="sidebar-backdrop" onclick="toggleMobileSidebar()"></div>
        <div class="app-content">
            <header class="app-header">
                <div class="header-left">
                    <button class="btn-icon mobile-menu-btn" onclick="toggleMobileSidebar()">${ICONS.menu}</button>
                    <div class="header-module-title">
                        ${ICONS.shield}
                        <span>${t('login_title')}</span>
                    </div>
                </div>
                <div class="header-right">
                    <div class="pr-notif-bell" onclick="prToggleNotifPanel()" title="Notifications" style="position:relative;cursor:pointer;padding:0.35rem;">
                        ${ICONS.bell}
                        <span class="pr-notif-badge" id="prNotifBadge" style="display:none;"></span>
                    </div>
                    <div class="user-info">
                        <div class="user-avatar">${initials}</div>
                        <span>${S.user?.nom || ''}</span>
                        <span class="role-badge">${S.user?.role || ''}</span>
                    </div>
                    <button class="btn-logout" onclick="handleLogout()">${ICONS.logout} ${t('logout')}</button>
                </div>
            </header>
            <main class="main-content" id="pageContent"></main>
        </div>
    </div>`;
}

// ── Render Page Content ──
function renderPage() {
    const S = APP_STATE;
    const el = document.getElementById('pageContent');
    if (!el) return;
    // If a modal just closed, capture its pending scroll target now and re-apply it
    // after the DOM is rebuilt (so the user lands back on the same view).
    const pendingScrollY = (typeof window._pendingScrollY === 'number') ? window._pendingScrollY : null;

    const config = NAV_CONFIG[S.currentPage];
    let subNav = '';
    if (config?.subs?.length) {
        const isAdmin = S.user?.role === 'Administrateur';
        const visibleSubs = config.subs.filter(s => !s.adminOnly || isAdmin);
        subNav = `<div class="sub-nav">${visibleSubs.map(s =>
            `<button class="sub-nav-btn ${S.currentSub===s.id?'active':''}" onclick="APP_STATE.currentSub='${s.id}';renderPage();">${t(s.labelKey)}</button>`
        ).join('')}</div>`;
    }

    let content = '';
    switch (S.currentPage) {
        case 'dashboard': content = renderDashboard(); break;
        case 'profils': content = renderProfils(); break;
        case 'evaluations': content = renderEvaluations(); break;
        case 'plans': content = renderPlans(); break;
        case 'bibliotheque': content = renderBibliotheque(); break;
        case 'parametres': content = renderParametres(); break;
        default: content = `<div class="text-center">${t('no_data')}</div>`;
    }

    el.innerHTML = subNav + content;

    // Post-render hooks: restore previously expanded accordions and scroll position
    // if a modal-triggered restore is pending.
    const pendingAccs = Array.isArray(window._pendingExpandedAccs) ? window._pendingExpandedAccs : null;
    if (pendingAccs && pendingAccs.length) {
        pendingAccs.forEach(id => {
            const body = document.getElementById(`acc-body-${id}`);
            if (body) body.classList.add('expanded');
            const header = document.querySelector(`[data-acc-id="${id}"]`);
            if (header) header.classList.add('expanded');
            const btn = document.querySelector(`[onclick*="toggleAccordion('${id}')"]`);
            if (btn) btn.classList.add('expanded');
        });
        window._pendingExpandedAccs = undefined;
    }

    if (pendingScrollY !== null) {
        const apply = () => {
            window.scrollTo(0, pendingScrollY);
            document.documentElement.scrollTop = pendingScrollY;
            document.body.scrollTop = pendingScrollY;
        };
        apply();
        requestAnimationFrame(apply);
        setTimeout(apply, 0);
        setTimeout(apply, 50);
        // Clear the flag so subsequent renders (sub-nav clicks, etc.) are unaffected.
        window._pendingScrollY = undefined;
    }
}

// ── Modal helper ──
function showModal(title, bodyHtml, footerHtml = '', size = '') {
    const existing = document.getElementById('appModal');
    if (existing) existing.remove();
    // Preserve current scroll position so it can be restored when the modal closes.
    // (Stored as both a window property AND a pending-restore flag picked up by renderPage.)
    window._modalScrollY = window.scrollY || window.pageYOffset || document.documentElement.scrollTop || 0;
    const div = document.createElement('div');
    div.id = 'appModal';
    div.className = 'modal-overlay';
    const resizable = size === 'modal-xl' ? 'style="resize:horizontal;overflow:auto;min-width:400px;max-width:95vw;"' : '';
    div.innerHTML = `<div class="modal ${size}" ${resizable}>
        <div class="modal-header"><h3>${title}</h3><button class="btn-icon" onclick="closeModal()">${ICONS.close}</button></div>
        <div class="modal-body">${bodyHtml}</div>
        ${footerHtml ? `<div class="modal-footer">${footerHtml}</div>` : ''}
    </div>`;
    document.body.appendChild(div);
    div.addEventListener('click', (e) => { if (e.target === div) closeModal(); });
    // Auto-grow any textarea marked with the .auto-grow class as the user types.
    setTimeout(() => {
        div.querySelectorAll('textarea.auto-grow').forEach(ta => {
            const grow = () => { ta.style.height = 'auto'; ta.style.height = (ta.scrollHeight + 2) + 'px'; };
            ta.addEventListener('input', grow);
            grow();
        });
    }, 0);
}

function closeModal() {
    const m = document.getElementById('appModal');
    if (m) m.remove();
    // Capture which accordions are currently expanded so renderPage() can restore
    // them after rebuilding the DOM (preserves the user's view of the page).
    const expanded = [];
    document.querySelectorAll('.accordion-body.expanded').forEach(b => {
        const id = b.id || '';
        if (id.startsWith('acc-body-')) expanded.push(id.slice('acc-body-'.length));
    });
    if (expanded.length) window._pendingExpandedAccs = expanded;
    // Mark a pending scroll restore. renderPage() (called after the modal closes
    // by saveEntity / deleteEntity) will pick it up and restore the position.
    if (typeof window._modalScrollY === 'number') {
        const targetY = window._modalScrollY;
        window._pendingScrollY = targetY;
        const restore = () => {
            window.scrollTo(0, targetY);
            document.documentElement.scrollTop = targetY;
            document.body.scrollTop = targetY;
        };
        restore();
        requestAnimationFrame(restore);
        setTimeout(restore, 0);
        setTimeout(restore, 50);
    }
}

// ── Slicer (right drawer) helpers ──
function openSlicer(title, bodyHtml, footerHtml = '') {
    closeSlicer();
    const overlay = document.createElement('div');
    overlay.id = 'prSlicerOverlay';
    overlay.className = 'pr-slicer-overlay';
    overlay.addEventListener('click', closeSlicer);

    const slicer = document.createElement('div');
    slicer.id = 'prSlicer';
    slicer.className = 'pr-slicer';
    slicer.innerHTML = `
        <div class="pr-slicer-header">
            <h3>${title}</h3>
            <button class="pr-slicer-close" onclick="closeSlicer()">${ICONS.close}</button>
        </div>
        <div class="pr-slicer-body">${bodyHtml}</div>
        ${footerHtml ? `<div class="pr-slicer-footer">${footerHtml}</div>` : ''}`;

    document.body.appendChild(overlay);
    document.body.appendChild(slicer);
    // Trigger open animation
    requestAnimationFrame(() => {
        overlay.classList.add('open');
        slicer.classList.add('open');
    });
    // Activate auto-grow on any textarea marked .auto-grow inside the slicer.
    setTimeout(() => {
        slicer.querySelectorAll('textarea.auto-grow').forEach(ta => {
            const grow = () => { ta.style.height = 'auto'; ta.style.height = (ta.scrollHeight + 2) + 'px'; };
            ta.addEventListener('input', grow);
            grow();
        });
    }, 0);
}

function closeSlicer() {
    const overlay = document.getElementById('prSlicerOverlay');
    const slicer = document.getElementById('prSlicer');
    if (slicer) {
        slicer.classList.remove('open');
        if (overlay) overlay.classList.remove('open');
        setTimeout(() => { slicer.remove(); overlay?.remove(); }, 350);
    }
}

// ── Accordion helpers ──
function toggleAccordion(id) {
    const header = document.querySelector(`[data-acc-id="${id}"]`);
    const body = document.getElementById(`acc-body-${id}`);
    if (body) {
        body.classList.toggle('expanded');
        if (header) header.classList.toggle('expanded');
        // Also toggle the chevron button that triggered this
        const btn = document.querySelector(`[onclick*="toggleAccordion('${id}')"]`);
        if (btn) btn.classList.toggle('expanded');
    }
}

function expandCollapseAll(containerId, expand) {
    const container = containerId ? document.getElementById(containerId) : document.querySelector('.page-content, main');
    if (!container) return;
    container.querySelectorAll('.accordion-header').forEach(h => {
        if (expand) h.classList.add('expanded'); else h.classList.remove('expanded');
    });
    container.querySelectorAll('.accordion-body').forEach(b => {
        if (expand) b.classList.add('expanded'); else b.classList.remove('expanded');
    });
    // Also toggle chevron buttons
    container.querySelectorAll('[onclick*="toggleAccordion"]').forEach(btn => {
        if (expand) btn.classList.add('expanded'); else btn.classList.remove('expanded');
    });
}

// Generic PDF export for filtered page content
async function exportPagePDF(endpoint, filters, filename) {
    const params = new URLSearchParams();
    Object.entries(filters || {}).forEach(([k, v]) => { if (v) params.set(k, v); });
    try {
        const token = localStorage.getItem('pr_token');
        const res = await fetch(`${endpoint}?${params}`, { headers: { Authorization: `Bearer ${token}` } });
        if (!res.ok) throw new Error('Export failed');
        const blob = await res.blob();
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = filename || 'export.pdf';
        a.click();
        URL.revokeObjectURL(a.href);
    } catch (e) { showToast(e.message, 'error'); }
}

// ══════════════════════════════════════
//  DASHBOARD
// ══════════════════════════════════════
function renderDashboard() {
    const D = APP_STATE.data;
    const allValids = (D.evaluations || []).filter(e => e.statut === 'valide');
    // Get latest per prestataire
    const latestMap = {};
    allValids.forEach(ev => {
        const k = ev.prestataire_id;
        if (!latestMap[k] || new Date(ev.date_validation || ev.date) > new Date(latestMap[k].date_validation || latestMap[k].date)) latestMap[k] = ev;
    });
    const validEvals = Object.values(latestMap);
    const totalPrest = (D.prestataires || []).filter(p => p.actif !== false && p.actif !== 0).length;
    const totalDom = (D.domaines || []).filter(d => d.actif !== false && d.actif !== 0).length;

    let riskCounts = { very_high: 0, high: 0, moderate: 0, low: 0, very_low: 0 };
    // Performance Sécurité counts: A=Élevée, B=Moyen, C=Faible, D=Très Faible
    let perfSecCounts = { A: 0, B: 0, C: 0, D: 0 };
    // Matrix: complexité (1-3) vs sécurité (A-D) positions for each eval
    let matrixPositions = {};
    validEvals.forEach(ev => {
        const r = ev.resultats?.global?.globalRisk?.risk || '';
        if (r.includes('Très élevé') || r.includes('Very High')) riskCounts.very_high++;
        else if (r.includes('Élevé') || r.includes('High')) riskCounts.high++;
        else if (r.includes('Modéré') || r.includes('Moderate')) riskCounts.moderate++;
        else if (r.includes('Très Faible') || r.includes('Very Low')) riskCounts.very_low++;
        else if (r.includes('Faible') || r.includes('Low')) riskCounts.low++;

        const safety = String(ev.resultats?.global?.ids_g || ev.resultats?.global?.safetyIndex?.val || '').toUpperCase();
        if (safety === 'A') perfSecCounts.A++;
        else if (safety === 'B') perfSecCounts.B++;
        else if (safety === 'C') perfSecCounts.C++;
        else if (safety === 'D') perfSecCounts.D++;

        const ide = ev.resultats?.global?.ide_g || 1;
        const compLevel = ide >= 3 ? 3 : ide >= 2 ? 2 : 1;
        const safetyLetter = safety || 'D';
        const key = `${compLevel}${safetyLetter}`;
        const prest = (D.prestataires || []).find(p => p.id === ev.prestataire_id);
        if (!matrixPositions[key]) matrixPositions[key] = [];
        matrixPositions[key].push(prest?.trigramme || prest?.nom?.substring(0, 3) || '?');
    });

    // Matrix cell colors (risk gradient)
    const mColors = {
        '1A':'#2A852C',
        '2A':'#B9E884', '1B':'#B9E884',
        '3A':'#F1F50A', '2B':'#F1F50A', '1C':'#F1F50A',
        '3B':'#F5CE0A', '2C':'#F5CE0A', '1D':'#F5CE0A',
        '3C':'#F07562', '3D':'#F07562', '2D':'#F07562'
    };

    let matrixHtml = `<div style="display:grid;grid-template-columns:repeat(4,1fr);grid-template-rows:repeat(3,50px);gap:2px;font-size:0.75rem;">
        ${[3,2,1].map(comp => `
            ${['A','B','C','D'].map(sec => {
                const key = `${comp}${sec}`;
                const items = matrixPositions[key] || [];
                return `<div style="background:${mColors[key]};border-radius:6px;display:flex;align-items:center;justify-content:center;gap:2px;flex-wrap:wrap;padding:4px;position:relative;">
                    <span style="position:absolute;top:2px;right:4px;font-size:0.6rem;color:#888;">${key}</span>
                    ${items.map(i => `<span style="background:#fff;border-radius:4px;padding:1px 4px;font-size:0.65rem;font-weight:600;">${i}</span>`).join('')}
                </div>`;
            }).join('')}
        `).join('')}
    </div>`;

    // Dashboard filters
    if (!window._dashFilters) window._dashFilters = { domaine: '', secteur: '', prestataire: '' };
    const df = window._dashFilters;

    // Filter dropdown : only show prestataires that have at least one validated evaluation
    const evaluatedPrestIds = new Set(allValids.map(e => e.prestataire_id));
    const dashPrestList = (D.prestataires || []).filter(p => p.actif !== false && p.actif !== 0 && evaluatedPrestIds.has(p.id));

    // Set of validated evaluations that have been REPLACED by a later re-evaluation
    // (i.e. their id appears as parent_eval_id of any other evaluation, validated or not).
    const replacedIds = new Set(
        (D.evaluations || [])
            .map(e => e.parent_eval_id)
            .filter(pid => pid)
    );

    // Filter validEvals by dashboard filters
    let filteredEvals = validEvals;
    // Total validated evaluations EXCLUDING those that have been replaced — used for the "Validé" card
    let filteredValidAll = allValids.filter(e => !replacedIds.has(e.id));
    if (df.domaine || df.secteur || df.prestataire) {
        const _passes = (ev) => {
            const prest = (D.prestataires || []).find(p => p.id === ev.prestataire_id);
            const sect = (D.secteurs || []).find(s => s.id === ev.secteur_id);
            const dom = sect ? (D.domaines || []).find(d => d.id === sect.domaine_id) : null;
            if (df.domaine && dom?.id !== df.domaine) return false;
            if (df.secteur && sect?.id !== df.secteur) return false;
            if (df.prestataire && prest?.id !== df.prestataire) return false;
            return true;
        };
        filteredEvals = validEvals.filter(_passes);
        filteredValidAll = allValids.filter(e => !replacedIds.has(e.id) && _passes(e));
        // Recount risk and perf with filtered evals
        riskCounts = { very_high: 0, high: 0, moderate: 0, low: 0, very_low: 0 };
        perfSecCounts = { A: 0, B: 0, C: 0, D: 0 };
        matrixPositions = {};
        filteredEvals.forEach(ev => {
            const r = ev.resultats?.global?.globalRisk?.risk || '';
            if (r.includes('Très élevé') || r.includes('Very High')) riskCounts.very_high++;
            else if (r.includes('Élevé') || r.includes('High')) riskCounts.high++;
            else if (r.includes('Modéré') || r.includes('Moderate')) riskCounts.moderate++;
            else if (r.includes('Très Faible') || r.includes('Very Low')) riskCounts.very_low++;
            else if (r.includes('Faible') || r.includes('Low')) riskCounts.low++;
            const safety = String(ev.resultats?.global?.ids_g || ev.resultats?.global?.safetyIndex?.val || '').toUpperCase();
            if (safety === 'A') perfSecCounts.A++;
            else if (safety === 'B') perfSecCounts.B++;
            else if (safety === 'C') perfSecCounts.C++;
            else if (safety === 'D') perfSecCounts.D++;
            const ide = ev.resultats?.global?.ide_g || 1;
            const compLevel = ide >= 3 ? 3 : ide >= 2 ? 2 : 1;
            const safetyLetter = safety || 'D';
            const key = `${compLevel}${safetyLetter}`;
            const prest = (D.prestataires || []).find(p => p.id === ev.prestataire_id);
            if (!matrixPositions[key]) matrixPositions[key] = [];
            matrixPositions[key].push(prest?.trigramme || prest?.nom?.substring(0, 3) || '?');
        });
        // Rebuild matrix
        matrixHtml = `<div style="display:grid;grid-template-columns:repeat(4,1fr);grid-template-rows:repeat(3,50px);gap:2px;font-size:0.75rem;">
            ${[3,2,1].map(comp => `
                ${['A','B','C','D'].map(sec => {
                    const key = `${comp}${sec}`;
                    const items = matrixPositions[key] || [];
                    return `<div style="background:${mColors[key]};border-radius:6px;display:flex;align-items:center;justify-content:center;gap:2px;flex-wrap:wrap;padding:4px;position:relative;">
                        <span style="position:absolute;top:2px;right:4px;font-size:0.6rem;color:#888;">${key}</span>
                        ${items.map(i => `<span style="background:#fff;border-radius:4px;padding:1px 4px;font-size:0.65rem;font-weight:600;">${i}</span>`).join('')}
                    </div>`;
                }).join('')}
            `).join('')}
        </div>`;
    }

    const dashFiltersHtml = `<div class="filters-bar">
        <div class="filters-row">
            <div class="filter-group"><label>${t('domain')}</label>
                <select onchange="window._dashFilters.domaine=this.value;renderPage();">
                    <option value="">${t('all_domains')}</option>
                    ${(D.domaines||[]).map(d => `<option value="${d.id}" ${df.domaine===d.id?'selected':''}>${d.code}</option>`).join('')}
                </select></div>
            <div class="filter-group"><label>${t('sector')}</label>
                <select onchange="window._dashFilters.secteur=this.value;renderPage();">
                    <option value="">${t('all_sectors')}</option>
                    ${(D.secteurs||[]).map(s => `<option value="${s.id}" ${df.secteur===s.id?'selected':''}>${s.code}</option>`).join('')}
                </select></div>
            <div class="filter-group"><label>${t('provider')}</label>
                <select onchange="window._dashFilters.prestataire=this.value;renderPage();">
                    <option value="">${t('all_providers')}</option>
                    ${dashPrestList.map(p => `<option value="${p.id}" ${df.prestataire===p.id?'selected':''}>${p.nom}</option>`).join('')}
                </select></div>
            <button class="btn btn-outline btn-sm" title="${t('reset_filters')}" onclick="window._dashFilters={domaine:'',secteur:'',prestataire:''};renderPage();">${ICONS.refresh}</button>
        </div>
    </div>`;

    return `
    <div class="page-header" id="dashPrintStart" style="margin-bottom:1rem;">
        <div><h2 style="margin:0;">${t('dashboard')}</h2><p style="margin:0.2rem 0 0;color:var(--text-muted);font-size:0.88rem;">${t('dashboard_subtitle')}</p></div>
        <button class="btn btn-primary btn-sm" onclick="printPage('dashPrintStart')" style="display:inline-flex;align-items:center;gap:0.4rem;">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/></svg>
            Exporter PDF
        </button>
    </div>
    <div class="stats-grid" style="display:flex;flex-wrap:wrap;gap:0.6rem;margin-bottom:0.75rem;">
        <div class="stat-card" style="flex:1;min-width:110px;border-left-color:#f59e0b;"><div class="stat-number" style="color:#f59e0b;">${totalDom}</div><div class="stat-label">${t('domains_sectors')}</div></div>
        <div class="stat-card" style="flex:1;min-width:110px;border-left-color:#3b82f6;"><div class="stat-number" style="color:#3b82f6;">${totalPrest}</div><div class="stat-label">${t('providers')}</div></div>
        <div class="stat-card" style="flex:1;min-width:110px;border-left-color:#8b5cf6;"><div class="stat-number" style="color:#8b5cf6;">${filteredEvals.length}</div><div class="stat-label">${t('active_profiles')}</div></div>
        <div class="stat-card" style="flex:1;min-width:110px;border-left-color:#22c55e;"><div class="stat-number" style="color:#22c55e;">${filteredEvals.length}</div><div class="stat-label">${t('validated')}</div></div>
        <div class="stat-card" style="flex:1;min-width:110px;border-left-color:#ef4444;"><div class="stat-number" style="color:#ef4444;">${(D.evaluations || []).filter(e => e.statut === 'brouillon').length}</div><div class="stat-label">${t('draft')}</div></div>
    </div>
    ${(() => {
        // Phase 1 widget — prestataires arrivant à la date butoir (3 mois)
        const today = new Date(); const limit = new Date(); limit.setMonth(limit.getMonth() + 3);
        const upcoming = (D.prestataires || []).filter(p => {
            if (!p.date_butoir) return false;
            const d = new Date(p.date_butoir);
            return !isNaN(d) && d >= today && d <= limit;
        });
        if (!upcoming.length) return '';
        return `<div style="background:#fef3c7;border-left:4px solid #f59e0b;border-radius:6px;padding:0.6rem 0.85rem;margin-bottom:0.75rem;">
            <div style="font-weight:700;color:#92400e;font-size:0.88rem;margin-bottom:0.3rem;">⚠ ${upcoming.length} prestataire(s) à évaluer dans les 3 mois (Chap. 4 §4.2.2.b)</div>
            <div style="display:flex;flex-wrap:wrap;gap:0.4rem;font-size:0.8rem;">
                ${upcoming.map(p => `<span style="background:#fff;border:1px solid #fde68a;border-radius:4px;padding:0.15rem 0.5rem;">${p.nom} <span style="color:#92400e;">— ${p.date_butoir}</span></span>`).join('')}
            </div>
        </div>`;
    })()}
    ${dashFiltersHtml}
    <div class="charts-grid">
        <div class="chart-card" style="width:100%;max-width:100%;">
            <div class="chart-title">Matrice des profils de risque</div>
            <div style="padding:0.75rem;">${matrixHtml}</div>
        </div>
    </div>
    ${renderStatistiques()}`;
}

// ══════════════════════════════════════
//  PROFILS DE RISQUE (Change 8: filters + export)
// ══════════════════════════════════════
window._profilFilters = { domaine: '', secteur: '', prestataire: '', search: '' };

function renderProfils() {
    const D = APP_STATE.data;
    const sub = APP_STATE.currentSub;
    const allValids = (D.evaluations || []).filter(e => e.statut === 'valide');
    const f = window._profilFilters;

    // Shared filter bar
    const filtersHtml = `
    <div class="filters-bar">
        <div class="filters-row">
            <div class="filter-group"><label>${t('domain')}</label>
                <select onchange="window._profilFilters.domaine=this.value;renderPage();">
                    <option value="">${t('all_domains')}</option>
                    ${(D.domaines||[]).map(d => `<option value="${d.id}" ${f.domaine===d.id?'selected':''}>${d.code} - ${d.nom}</option>`).join('')}
                </select></div>
            <div class="filter-group"><label>${t('sector')}</label>
                <select onchange="window._profilFilters.secteur=this.value;renderPage();">
                    <option value="">${t('all_sectors')}</option>
                    ${(D.secteurs||[]).map(s => `<option value="${s.id}" ${f.secteur===s.id?'selected':''}>${s.code} - ${s.nom}</option>`).join('')}
                </select></div>
            <div class="filter-group"><label>${t('provider')}</label>
                <select onchange="window._profilFilters.prestataire=this.value;renderPage();">
                    <option value="">${t('all_providers')}</option>
                    ${(D.prestataires||[]).filter(p=>p.actif!==false&&p.actif!==0).map(p => `<option value="${p.id}" ${f.prestataire===p.id?'selected':''}>${p.nom}</option>`).join('')}
                </select></div>
            <div class="filter-group filter-search"><label>${t('search')}</label>
                <input type="text" id="pr-profil-search" placeholder="${t('search')}" value="${f.search}" oninput="_pesSearchInput(this, () => { window._profilFilters.search=document.getElementById('pr-profil-search').value; renderPage(); })"></div>
            <div class="filter-actions">
                <button class="btn btn-outline btn-sm" title="${t('reset_filters')}" onclick="window._profilFilters={domaine:'',secteur:'',prestataire:'',search:''};renderPage();">${ICONS.refresh}</button>
            </div>
        </div>
    </div>`;

    function applyFilters(evals) {
        return evals.filter(ev => {
            const prest = (D.prestataires || []).find(p => p.id === ev.prestataire_id);
            const sect = (D.secteurs || []).find(s => s.id === ev.secteur_id);
            const dom = sect ? (D.domaines || []).find(d => d.id === sect.domaine_id) : null;
            if (f.domaine && dom?.id !== f.domaine) return false;
            if (f.secteur && sect?.id !== f.secteur) return false;
            if (f.prestataire && prest?.id !== f.prestataire) return false;
            if (f.search && !(prest?.nom || '').toLowerCase().includes(f.search.toLowerCase())) return false;
            return true;
        });
    }

    if (sub === 'actifs' || !sub) {
        // Only latest validated per prestataire
        const latestMap = {};
        allValids.forEach(ev => {
            const k = ev.prestataire_id;
            if (!latestMap[k] || new Date(ev.date_validation || ev.date) > new Date(latestMap[k].date_validation || latestMap[k].date)) latestMap[k] = ev;
        });
        const filtered = applyFilters(Object.values(latestMap));

        const rows = filtered.map((ev, idx) => {
            const prest = (D.prestataires || []).find(p => p.id === ev.prestataire_id);
            const sect = (D.secteurs || []).find(s => s.id === ev.secteur_id);
            const g = ev.resultats?.global || {};
            const risk = g.globalRisk || {};
            const csrbo = g.csrbo || Math.round((parseInt(sect?.csn || 24)) * (risk.csnMod || 1));

            return `<div class="card" style="margin-bottom:0.75rem;">
                <div style="display:flex;align-items:center;gap:0.5rem;flex-wrap:wrap;">
                    <strong>${prest?.nom || '-'}</strong>
                    <span class="text-muted">- ${sect?.nom || '-'}</span>
                    <span class="badge ${getRiskBadgeClass(risk.risk)}" style="margin-left:auto;">${risk.label || '-'} (${risk.risk || '-'})</span>
                    <span style="font-weight:700;color:var(--primary);">${csrbo} ${t('months')}</span>
                    <span class="date-cell">${formatDate(ev.date_validation || ev.date)}</span>
                    <button class="btn btn-primary btn-sm" onclick="exportEvalReport('${ev.id}','word')" title="Exporter Word">${ICONS.word} Exporter Word</button>
                    <button class="btn btn-primary btn-sm" onclick="exportEvalReport('${ev.id}','pdf')" title="Exporter PDF">${ICONS.download} Exporter PDF</button>
                    ${isM1Admin() ? `<button class="btn-icon danger" onclick="deleteEval('${ev.id}')" title="${t('delete')}">${ICONS.trash}</button>` : ''}
                </div>
                ${buildSynthesisAccordion(ev, 'profil_' + idx)}
            </div>`;
        }).join('');

        return `<div class="page-header" id="printStart_profils"><h2>${t('current_profiles')}</h2>
            <div class="flex gap-1">
                <button class="btn btn-primary btn-sm" onclick="expandCollapseAll('profilsContainer',true)">${t('expand_all')}</button>
                <button class="btn btn-primary btn-sm" onclick="expandCollapseAll('profilsContainer',false)">${t('collapse_all')}</button>
                <button class="btn btn-primary btn-sm" onclick="printPage('printStart_profils')">${ICONS.print} ${t('print')}</button>
            </div>
        </div>
        ${filtersHtml}
        <div class="results-info">${t('results_count', filtered.length)}</div>
        <div id="profilsContainer">${rows || `<div class="text-center" style="padding:2rem;">${t('no_data')}</div>`}</div>`;
    }

    if (sub === 'archives') {
        // All old validated evals (not the latest per prestataire)
        const latestMap = {};
        allValids.forEach(ev => {
            const k = ev.prestataire_id;
            if (!latestMap[k] || new Date(ev.date_validation || ev.date) > new Date(latestMap[k].date_validation || latestMap[k].date)) latestMap[k] = ev;
        });
        const latestIds = new Set(Object.values(latestMap).map(e => e.id));
        const archives = allValids.filter(e => !latestIds.has(e.id));
        const filtered = applyFilters(archives);

        // Group archived evals by prestataire
        const grouped = {};
        filtered.forEach(ev => {
            const pid = ev.prestataire_id || '_';
            if (!grouped[pid]) grouped[pid] = [];
            grouped[pid].push(ev);
        });
        // Sort each group by date_validation desc
        Object.values(grouped).forEach(list => list.sort((a, b) =>
            new Date(b.date_validation || b.date) - new Date(a.date_validation || a.date)));
        // Sort groups by prestataire name
        const groupKeys = Object.keys(grouped).sort((a, b) => {
            const na = (D.prestataires || []).find(p => p.id === a)?.nom || '';
            const nb = (D.prestataires || []).find(p => p.id === b)?.nom || '';
            return na.localeCompare(nb);
        });

        const rows = groupKeys.map((pid, gIdx) => {
            const prest = (D.prestataires || []).find(p => p.id === pid);
            const list = grouped[pid];
            const grpAccId = `arch_grp_${gIdx}`;
            const cards = list.map((ev, idx) => {
                const sect = (D.secteurs || []).find(s => s.id === ev.secteur_id);
                const risk = ev.resultats?.global?.globalRisk || {};
                return `<div class="card" style="margin:0.5rem 0 0.5rem 1rem;">
                    <div style="display:flex;align-items:center;gap:0.5rem;flex-wrap:wrap;">
                        <span class="text-muted">${sect?.nom || '-'}</span>
                        <span class="badge ${getRiskBadgeClass(risk.risk)}" style="margin-left:auto;">${risk.label || '-'}</span>
                        <span class="date-cell">${formatDate(ev.date_validation || ev.date)}</span>
                        <button class="btn btn-primary btn-sm" onclick="exportEvalReport('${ev.id}','pdf')" title="Exporter PDF">${ICONS.download} Exporter PDF</button>
                    </div>
                    ${buildSynthesisAccordion(ev, 'arch_' + gIdx + '_' + idx)}
                </div>`;
            }).join('');
            return `<div class="accordion-item" style="margin-bottom:0.6rem;border:1px solid var(--border);border-radius:8px;background:var(--bg-card);">
                <div class="accordion-header" data-acc-id="${grpAccId}" onclick="toggleAccordion('${grpAccId}')" style="padding:0.6rem 0.85rem;">
                    <span class="chevron">${ICONS.chevron}</span>
                    <strong style="font-size:0.95rem;">${prest?.nom || '-'}</strong>
                    <span style="margin-left:auto;font-size:0.8rem;color:var(--text-muted);">${list.length} évaluation${list.length > 1 ? 's' : ''} archivée${list.length > 1 ? 's' : ''}</span>
                </div>
                <div class="accordion-body" id="acc-body-${grpAccId}" style="padding:0.25rem 0.5rem 0.5rem;">
                    ${cards}
                </div>
            </div>`;
        }).join('');

        return `<div class="page-header" id="printStart_archives"><h2>${t('eval_archives')}</h2>
            <div class="flex gap-1">
                <button class="btn btn-primary btn-sm" onclick="expandCollapseAll('archivesContainer',true)">${t('expand_all')}</button>
                <button class="btn btn-primary btn-sm" onclick="expandCollapseAll('archivesContainer',false)">${t('collapse_all')}</button>
                <button class="btn btn-primary btn-sm" onclick="printPage('printStart_archives')">${ICONS.print} ${t('print')}</button>
            </div>
        </div>
        ${filtersHtml}
        <div class="results-info">${t('results_count', filtered.length)}</div>
        <div id="archivesContainer">${rows || `<div class="text-center" style="padding:2rem;">${t('no_data')}</div>`}</div>`;
    }

    if (sub === 'individuel') {
        return renderProfilIndividuel(D, allValids, applyFilters, filtersHtml);
    }

    if (sub === 'statistiques') {
        return renderStatistiques();
    }
    return '';
}

// ── Statistiques (Analyses & Tendances) ──
// Toggle the currently selected bar in the Taux chart. Used by SVG <rect> / <text>
// onclick handlers. Clicking the same bar again clears the selection.
function setTauxBarSelection(gid) {
    if (!window._dashBarChart) {
        window._dashBarChart = { mode:'secteur', metric:'conf', secteur:'', prestataire:'', selected:'', selectedSA:'' };
    }
    window._dashBarChart.selected = (window._dashBarChart.selected === gid) ? '' : gid;
    // Clear any sub-activity selection since the SA pool may change
    window._dashBarChart.selectedSA = '';
    renderPage();
}

// Toggle the currently selected bar in the per-sub-activity charts. Drives the
// dynamic filtering of the "Indicateurs - Analyses" section.
function setSABarSelection(saId) {
    if (!window._dashBarChart) {
        window._dashBarChart = { mode:'secteur', metric:'conf', secteur:'', prestataire:'', selected:'', selectedSA:'' };
    }
    window._dashBarChart.selectedSA = (window._dashBarChart.selectedSA === saId) ? '' : saId;
    renderPage();
}

// Open right-side slicer (1/4 viewport) with indicator details + peer benchmark
// for the "Profil individuel" view. Compares the prestataire to other prestataires
// of the same secteur (latest validated eval per peer).
function openIndividualIndicator(evalId, type, indId, saId) {
    const ev = APP_STATE.data.evaluations.find(e => e.id === evalId);
    if (!ev) return;
    const D = APP_STATE.data;
    let ind, scoreKey, noteField, color;
    if (type === 'conf') {
        ind = (D.indConf || []).find(i => i.id === indId);
        scoreKey = `${saId}_${indId}`;
        noteField = 'notes_conf'; color = '#1a365d';
    } else if (type === 'perf') {
        ind = (D.indPerf || []).find(i => i.id === indId);
        scoreKey = indId;
        noteField = 'notes_perf'; color = '#059669';
    } else {
        ind = (D.indComplex || []).find(i => i.id === indId);
        scoreKey = indId;
        noteField = 'notes_comp'; color = '#d97706';
    }
    if (!ind) return;

    const currentScore = ev[noteField]?.[scoreKey] || 0;
    // Previous eval of same prestataire
    const myPrev = (D.evaluations || [])
        .filter(e => e.statut === 'valide' && e.prestataire_id === ev.prestataire_id && e.id !== ev.id)
        .sort((a, b) => new Date(b.date_validation || b.date) - new Date(a.date_validation || a.date))[0];
    const prevScore = myPrev?.[noteField]?.[scoreKey] || 0;

    // Peers (same secteur, latest valid per prestataire, excluding self)
    const peersMap = {};
    (D.evaluations || [])
        .filter(e => e.statut === 'valide' && e.secteur_id === ev.secteur_id && e.prestataire_id !== ev.prestataire_id)
        .forEach(e => {
            const k = e.prestataire_id;
            if (!peersMap[k] || new Date(e.date_validation || e.date) > new Date(peersMap[k].date_validation || peersMap[k].date)) peersMap[k] = e;
        });
    const peers = Object.values(peersMap)
        .map(p => ({
            prest: (D.prestataires || []).find(x => x.id === p.prestataire_id),
            score: p[noteField]?.[scoreKey] || 0,
            date: p.date_validation || p.date
        }))
        .filter(x => x.score > 0)
        .sort((a, b) => a.score - b.score || (a.prest?.nom || '').localeCompare(b.prest?.nom || ''));

    // Distribution
    const dist = { 1: 0, 2: 0, 3: 0 };
    peers.forEach(p => { if (dist[p.score] !== undefined) dist[p.score]++; });
    const totalPeers = peers.length;
    const isComp = (type === 'comp');
    const segColors = isComp ? { 1:'#22c55e', 2:'#f59e0b', 3:'#ef4444' } : { 1:'#ef4444', 2:'#f59e0b', 3:'#22c55e' };

    // Average peer score
    const peerAvg = totalPeers ? (peers.reduce((s, p) => s + p.score, 0) / totalPeers) : 0;

    // Rank of current prestataire vs peers (1 = meilleur)
    // For conf/perf: higher = better. For comp: lower = better.
    let rank = null;
    if (currentScore && totalPeers) {
        const allScores = peers.map(p => p.score).concat([currentScore]).sort((a, b) => isComp ? (a - b) : (b - a));
        rank = allScores.indexOf(currentScore) + 1;
    }

    // Pill (same logic as the card pill)
    function _pill(score) {
        const cols = isComp ? ['#22c55e','#f59e0b','#ef4444'] : ['#ef4444','#f59e0b','#22c55e'];
        const fill = (score >= 1 && score <= 3) ? cols[score - 1] : '#e5e7eb';
        return `<div style="display:flex;width:100%;border:1px solid #d1d5db;border-radius:11px;overflow:hidden;background:#f9fafb;">
            ${[1,2,3].map(n => `<div style="flex:1;height:16px;background:${(score>=n&&score>=1)?fill:'#e5e7eb'};border-radius:${n===1?'10px 0 0 10px':(n===3?'0 10px 10px 0':'0')};"></div>`).join('')}
        </div>`;
    }

    // Trend arrow text
    let trendLine = '<div style="color:var(--text-muted);font-style:italic;font-size:0.78rem;">Pas d\'évaluation antérieure</div>';
    if (currentScore && prevScore) {
        const diff = currentScore - prevScore;
        let icon, col, lbl;
        if (diff === 0) { icon='→'; col='#6b7280'; lbl='Stable'; }
        else if (diff > 0) { icon='↑'; col = isComp ? '#ef4444':'#22c55e'; lbl = isComp ? 'Hausse (défavorable)' : 'Hausse (favorable)'; }
        else { icon='↓'; col = isComp ? '#22c55e':'#ef4444'; lbl = isComp ? 'Baisse (favorable)' : 'Baisse (défavorable)'; }
        trendLine = `<div style="display:flex;align-items:center;gap:0.4rem;font-size:0.85rem;color:${col};font-weight:700;">
            <span style="font-size:1.2rem;">${icon}</span>
            <span>${prevScore} → ${currentScore} ${diff !== 0 ? `(${diff>0?'+':''}${diff})` : ''}</span>
            <span style="font-weight:500;color:var(--text-muted);font-size:0.75rem;">— ${lbl}</span>
        </div>`;
    }

    // Criteria block
    const critRows = [];
    if (ind.c1) critRows.push(`<div style="padding:0.3rem 0.5rem;border-left:3px solid ${isComp ? '#22c55e':'#ef4444'};background:var(--bg);margin:0.2rem 0;font-size:0.78rem;"><strong>1 :</strong> ${ind.c1}</div>`);
    if (ind.c2) critRows.push(`<div style="padding:0.3rem 0.5rem;border-left:3px solid #f59e0b;background:var(--bg);margin:0.2rem 0;font-size:0.78rem;"><strong>2 :</strong> ${ind.c2}</div>`);
    if (ind.c3) critRows.push(`<div style="padding:0.3rem 0.5rem;border-left:3px solid ${isComp ? '#ef4444':'#22c55e'};background:var(--bg);margin:0.2rem 0;font-size:0.78rem;"><strong>3 :</strong> ${ind.c3}</div>`);
    const criteriaHtml = critRows.length ? `<div style="margin-top:0.5rem;">${critRows.join('')}</div>` : '';

    // Distribution bar
    const _esc = s => String(s||'').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
    const distHtml = totalPeers ? `<div style="margin-top:0.3rem;">
        ${[1,2,3].map(n => {
            const pct = totalPeers ? (dist[n]/totalPeers*100) : 0;
            return `<div style="display:flex;align-items:center;gap:0.5rem;margin:0.18rem 0;font-size:0.78rem;">
                <span style="width:18px;text-align:center;font-weight:700;color:${segColors[n]};">${n}</span>
                <div style="flex:1;background:#f3f4f6;border-radius:6px;height:14px;overflow:hidden;">
                    <div style="width:${pct}%;background:${segColors[n]};height:100%;"></div>
                </div>
                <span style="min-width:65px;text-align:right;font-size:0.72rem;color:#555;">${dist[n]} (${pct.toFixed(0)}%)</span>
            </div>`;
        }).join('')}
    </div>` : `<div class="text-center" style="padding:0.5rem;color:var(--text-muted);font-style:italic;font-size:0.78rem;">Aucun prestataire pair évalué sur cet indicateur.</div>`;

    // Peer list (sorted by score)
    const myPrest = (D.prestataires || []).find(p => p.id === ev.prestataire_id);
    const peerListHtml = totalPeers ? `<div style="margin-top:0.4rem;display:flex;flex-direction:column;gap:0.18rem;">
        <div style="display:flex;align-items:center;gap:0.5rem;padding:0.25rem 0.4rem;background:#dbeafe;border-radius:4px;font-size:0.78rem;font-weight:700;">
            <span style="width:24px;text-align:center;color:#1d4ed8;">●</span>
            <span style="flex:1;">${_esc(myPrest?.nom || '')}${myPrest?.trigramme?` (${_esc(myPrest.trigramme)})`:''}</span>
            <span style="font-weight:800;color:${segColors[currentScore] || '#6b7280'};">${currentScore || '-'}</span>
        </div>
        ${peers.map(p => `<div style="display:flex;align-items:center;gap:0.5rem;padding:0.2rem 0.4rem;border-bottom:1px solid var(--border);font-size:0.78rem;">
            <span style="width:24px;text-align:center;color:#9ca3af;">·</span>
            <span style="flex:1;">${_esc(p.prest?.nom || '')}${p.prest?.trigramme?` (${_esc(p.prest.trigramme)})`:''}</span>
            <span style="font-weight:700;color:${segColors[p.score] || '#6b7280'};">${p.score}</span>
        </div>`).join('')}
    </div>` : '';

    const bodyHtml = `<div style="display:flex;flex-direction:column;gap:0.6rem;">
        <div style="border-left:4px solid ${color};padding:0.35rem 0.6rem;background:var(--bg);border-radius:4px;">
            <div style="font-size:0.72rem;color:var(--text-muted);text-transform:uppercase;letter-spacing:0.05em;">${type === 'conf' ? 'Conformité' : (type === 'perf' ? 'Performance' : 'Complexité')}</div>
            <div style="font-weight:800;font-size:0.95rem;color:${color};">${ind.code}</div>
            <div style="font-size:0.82rem;color:#374151;margin-top:0.15rem;">${_esc(ind.label || '')}</div>
        </div>

        <div>
            <div style="font-size:0.72rem;font-weight:700;color:#374151;text-transform:uppercase;letter-spacing:0.05em;margin-bottom:0.2rem;">Note actuelle</div>
            ${_pill(currentScore)}
            <div style="text-align:center;font-size:0.85rem;margin-top:0.25rem;"><strong>${currentScore || '-'}</strong>/3</div>
        </div>

        <div>
            <div style="font-size:0.72rem;font-weight:700;color:#374151;text-transform:uppercase;letter-spacing:0.05em;margin-bottom:0.2rem;">Tendance vs évaluation précédente</div>
            ${trendLine}
        </div>

        ${criteriaHtml ? `<div>
            <div style="font-size:0.72rem;font-weight:700;color:#374151;text-transform:uppercase;letter-spacing:0.05em;">Critères d'évaluation</div>
            ${criteriaHtml}
        </div>` : ''}

        <div>
            <div style="font-size:0.72rem;font-weight:700;color:#374151;text-transform:uppercase;letter-spacing:0.05em;margin-bottom:0.2rem;">Situation par rapport aux autres prestataires du secteur</div>
            <div style="display:flex;flex-wrap:wrap;gap:0.4rem;font-size:0.78rem;margin-bottom:0.3rem;">
                <div style="flex:1;background:var(--bg);padding:0.3rem 0.5rem;border-radius:4px;border:1px solid var(--border);">
                    <div style="color:var(--text-muted);font-size:0.7rem;">Moyenne pairs</div>
                    <strong style="font-size:0.9rem;">${peerAvg ? peerAvg.toFixed(2) : '-'}</strong>
                </div>
                <div style="flex:1;background:var(--bg);padding:0.3rem 0.5rem;border-radius:4px;border:1px solid var(--border);">
                    <div style="color:var(--text-muted);font-size:0.7rem;">Rang</div>
                    <strong style="font-size:0.9rem;">${rank ? `${rank}/${totalPeers + 1}` : '-'}</strong>
                </div>
                <div style="flex:1;background:var(--bg);padding:0.3rem 0.5rem;border-radius:4px;border:1px solid var(--border);">
                    <div style="color:var(--text-muted);font-size:0.7rem;">Pairs évalués</div>
                    <strong style="font-size:0.9rem;">${totalPeers}</strong>
                </div>
            </div>
            <div style="font-size:0.72rem;color:var(--text-muted);margin-top:0.4rem;">Distribution des notes (pairs)</div>
            ${distHtml}
            ${peerListHtml ? `<div style="font-size:0.72rem;color:var(--text-muted);margin-top:0.5rem;">Détail par prestataire</div>${peerListHtml}` : ''}
        </div>
    </div>`;

    openSlicer(`${ind.code}`, bodyHtml);
    // Resize slicer to ~2/5 of viewport for the indicator details panel
    const slicer = document.getElementById('prSlicer');
    if (slicer) {
        slicer.style.width = '40vw';
        slicer.style.minWidth = '420px';
    }
}

// Open right-side slicer (2/5 viewport) with the synthesis of a group of indicators
// (a sub-activity for conf/comp, or the entire Performance set) and the prestataire's
// situation vs other prestataires of the same secteur.
function openIndividualGroup(evalId, type, saId) {
    const ev = APP_STATE.data.evaluations.find(e => e.id === evalId);
    if (!ev) return;
    const D = APP_STATE.data;
    const isComp = (type === 'comp');
    const noteField = type === 'conf' ? 'notes_conf' : (type === 'perf' ? 'notes_perf' : 'notes_comp');
    const color = type === 'conf' ? '#1a365d' : (type === 'perf' ? '#059669' : '#d97706');
    const typeLabel = type === 'conf' ? 'Conformité' : (type === 'perf' ? 'Performance' : 'Complexité');

    // Select indicators in this group
    let inds = [];
    let groupTitle = '';
    if (type === 'conf') {
        const sa = (D.sousActivites || D._rawSousActivites || []).find(x => x.id === saId);
        inds = (D.indConf || []).filter(i => i.secteur_id === ev.secteur_id && i.actif !== false);
        groupTitle = `${typeLabel} — ${sa?.code || ''} ${sa?.nom || ''}`;
    } else if (type === 'perf') {
        inds = (D.indPerf || []).filter(i => i.actif !== false);
        groupTitle = `${typeLabel}`;
    } else {
        const sa = (D.sousActivites || D._rawSousActivites || []).find(x => x.id === saId);
        inds = (D.indComplex || []).filter(i => i.actif !== false && i.sous_activite_id === saId);
        groupTitle = `${typeLabel} — ${sa?.code || ''} ${sa?.nom || ''}`;
    }

    // Compute taux for one evaluation on this group
    function _grpTaux(e) {
        if (!inds.length) return null;
        let sum = 0, cnt = 0;
        inds.forEach(ind => {
            const key = (type === 'conf') ? `${saId}_${ind.id}` : ind.id;
            const n = e[noteField]?.[key] || 0;
            if (n > 0) { sum += n; cnt += 1; }
        });
        const max = inds.length * 3;
        return { sum, max, cnt, total: inds.length, taux: max ? (sum / max) * 100 : 0 };
    }

    const my = _grpTaux(ev);

    // Peers (same secteur, latest valid per prestataire, excluding self)
    const peersMap = {};
    (D.evaluations || [])
        .filter(e => e.statut === 'valide' && e.secteur_id === ev.secteur_id && e.prestataire_id !== ev.prestataire_id)
        .forEach(e => {
            const k = e.prestataire_id;
            if (!peersMap[k] || new Date(e.date_validation || e.date) > new Date(peersMap[k].date_validation || peersMap[k].date)) peersMap[k] = e;
        });
    const peerRows = Object.values(peersMap)
        .map(p => ({ prest: (D.prestataires || []).find(x => x.id === p.prestataire_id), s: _grpTaux(p) }))
        .filter(x => x.s && x.s.cnt > 0)
        .sort((a, b) => isComp ? a.s.taux - b.s.taux : b.s.taux - a.s.taux);
    const totalPeers = peerRows.length;
    const peerAvg = totalPeers ? peerRows.reduce((acc, x) => acc + x.s.taux, 0) / totalPeers : 0;

    // Rank of current prestataire among (self + peers) on taux
    let rank = null;
    if (my && totalPeers) {
        const all = peerRows.map(p => p.s.taux).concat([my.taux]).sort((a, b) => isComp ? a - b : b - a);
        // first index where the value equals my.taux
        rank = all.indexOf(my.taux) + 1;
    }

    // Previous group taux for trend
    const myPrev = (D.evaluations || [])
        .filter(e => e.statut === 'valide' && e.prestataire_id === ev.prestataire_id && e.id !== ev.id)
        .sort((a, b) => new Date(b.date_validation || b.date) - new Date(a.date_validation || a.date))[0];
    const prev = myPrev ? _grpTaux(myPrev) : null;
    let trendHtml = '<div style="color:var(--text-muted);font-style:italic;font-size:0.78rem;">Pas d\'évaluation antérieure</div>';
    if (my && prev && prev.cnt > 0 && my.cnt > 0) {
        const diff = my.taux - prev.taux;
        let icon, col, lbl;
        if (Math.abs(diff) < 0.05) { icon='→'; col='#6b7280'; lbl='Stable'; }
        else if (diff > 0) { icon='↑'; col = isComp ? '#ef4444' : '#22c55e'; lbl = isComp ? 'Hausse (défavorable)' : 'Hausse (favorable)'; }
        else { icon='↓'; col = isComp ? '#22c55e' : '#ef4444'; lbl = isComp ? 'Baisse (favorable)' : 'Baisse (défavorable)'; }
        trendHtml = `<div style="display:flex;align-items:center;gap:0.4rem;font-size:0.85rem;color:${col};font-weight:700;">
            <span style="font-size:1.2rem;">${icon}</span>
            <span>${prev.taux.toFixed(1)}% → ${my.taux.toFixed(1)}% ${Math.abs(diff)>=0.05?`(${diff>0?'+':''}${diff.toFixed(1)} pts)`:''}</span>
            <span style="font-weight:500;color:var(--text-muted);font-size:0.75rem;">— ${lbl}</span>
        </div>`;
    }

    const _esc = s => String(s||'').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

    // List of indicators with their note (compact)
    function _pillCompact(score) {
        const cols = isComp ? ['#22c55e','#f59e0b','#ef4444'] : ['#ef4444','#f59e0b','#22c55e'];
        const fill = (score >= 1 && score <= 3) ? cols[score - 1] : '#e5e7eb';
        return `<div style="display:flex;width:60px;border:1px solid #d1d5db;border-radius:7px;overflow:hidden;background:#f9fafb;">
            ${[1,2,3].map(n => `<div style="flex:1;height:10px;background:${(score>=n&&score>=1)?fill:'#e5e7eb'};"></div>`).join('')}
        </div>`;
    }
    const indListHtml = inds.length ? inds.map(ind => {
        const key = (type === 'conf') ? `${saId}_${ind.id}` : ind.id;
        const sc = ev[noteField]?.[key] || 0;
        return `<div style="display:flex;align-items:center;gap:0.5rem;padding:0.25rem 0.4rem;border-bottom:1px solid var(--border);font-size:0.78rem;">
            <span style="font-weight:700;color:${color};min-width:40px;">${ind.code}</span>
            <span style="flex:1;color:#374151;">${_esc((ind.label || '').slice(0, 70))}${(ind.label || '').length > 70 ? '…' : ''}</span>
            ${_pillCompact(sc)}
            <span style="font-weight:700;min-width:18px;text-align:right;">${sc || '-'}</span>
        </div>`;
    }).join('') : '';

    // Distribution histogram of peers' taux
    let distHtml = '';
    if (totalPeers) {
        const buckets = [0,0,0,0,0]; // 0-20, 20-40, 40-60, 60-80, 80-100
        peerRows.forEach(p => {
            const t = p.s.taux;
            const idx = Math.min(4, Math.floor(t / 20));
            buckets[idx]++;
        });
        const maxB = Math.max(...buckets, 1);
        const labels = ['0-20%', '20-40%', '40-60%', '60-80%', '80-100%'];
        distHtml = `<div style="display:flex;gap:0.25rem;align-items:flex-end;height:60px;margin-top:0.25rem;">
            ${buckets.map((b, i) => {
                const h = (b / maxB) * 50;
                const myBucketIdx = my ? Math.min(4, Math.floor(my.taux / 20)) : -1;
                const bColor = (i === myBucketIdx) ? '#1d4ed8' : '#9ca3af';
                return `<div style="flex:1;display:flex;flex-direction:column;align-items:center;">
                    <div style="font-size:0.65rem;font-weight:700;color:#444;">${b}</div>
                    <div style="width:100%;height:${h}px;background:${bColor};border-radius:2px 2px 0 0;margin-top:0.1rem;"></div>
                    <div style="font-size:0.6rem;color:#666;margin-top:0.1rem;">${labels[i]}</div>
                </div>`;
            }).join('')}
        </div>
        <div style="font-size:0.7rem;color:var(--text-muted);margin-top:0.2rem;">La barre <span style="color:#1d4ed8;font-weight:700;">bleue</span> représente la tranche du prestataire courant.</div>`;
    } else {
        distHtml = `<div class="text-center" style="padding:0.5rem;color:var(--text-muted);font-style:italic;font-size:0.78rem;">Aucun prestataire pair évalué sur ce groupe.</div>`;
    }

    // Peer list
    const myPrest = (D.prestataires || []).find(p => p.id === ev.prestataire_id);
    const tauxColor = my ? (isComp
        ? (my.taux <= 50 ? '#22c55e' : my.taux <= 80 ? '#f59e0b' : '#ef4444')
        : (my.taux >= 80 ? '#22c55e' : my.taux >= 50 ? '#f59e0b' : '#ef4444')) : '#6b7280';
    function _pTauxCol(t) { return isComp
        ? (t <= 50 ? '#22c55e' : t <= 80 ? '#f59e0b' : '#ef4444')
        : (t >= 80 ? '#22c55e' : t >= 50 ? '#f59e0b' : '#ef4444'); }
    const peerListHtml = totalPeers ? `<div style="margin-top:0.4rem;display:flex;flex-direction:column;gap:0.18rem;">
        <div style="display:flex;align-items:center;gap:0.5rem;padding:0.25rem 0.4rem;background:#dbeafe;border-radius:4px;font-size:0.78rem;font-weight:700;">
            <span style="width:24px;text-align:center;color:#1d4ed8;">●</span>
            <span style="flex:1;">${_esc(myPrest?.nom || '')}${myPrest?.trigramme?` (${_esc(myPrest.trigramme)})`:''}</span>
            <span style="font-weight:800;color:${tauxColor};">${my ? my.taux.toFixed(1) + '%' : '-'}</span>
        </div>
        ${peerRows.map(p => `<div style="display:flex;align-items:center;gap:0.5rem;padding:0.2rem 0.4rem;border-bottom:1px solid var(--border);font-size:0.78rem;">
            <span style="width:24px;text-align:center;color:#9ca3af;">·</span>
            <span style="flex:1;">${_esc(p.prest?.nom || '')}${p.prest?.trigramme?` (${_esc(p.prest.trigramme)})`:''}</span>
            <span style="font-weight:700;color:${_pTauxCol(p.s.taux)};">${p.s.taux.toFixed(1)}%</span>
        </div>`).join('')}
    </div>` : '';

    const bodyHtml = `<div style="display:flex;flex-direction:column;gap:0.6rem;">
        <div style="border-left:4px solid ${color};padding:0.35rem 0.6rem;background:var(--bg);border-radius:4px;">
            <div style="font-size:0.72rem;color:var(--text-muted);text-transform:uppercase;letter-spacing:0.05em;">Synthèse de groupe</div>
            <div style="font-weight:800;font-size:0.95rem;color:${color};">${_esc(groupTitle)}</div>
            <div style="font-size:0.78rem;color:#374151;margin-top:0.15rem;">${inds.length} indicateur${inds.length>1?'s':''}</div>
        </div>

        <div style="display:flex;gap:0.5rem;flex-wrap:wrap;">
            <div style="flex:1;min-width:120px;background:var(--bg);padding:0.4rem 0.6rem;border-radius:6px;border:1px solid var(--border);">
                <div style="color:var(--text-muted);font-size:0.7rem;text-transform:uppercase;letter-spacing:0.05em;">Taux courant</div>
                <strong style="font-size:1.1rem;color:${tauxColor};">${my ? my.taux.toFixed(1) + '%' : '-'}</strong>
            </div>
            <div style="flex:1;min-width:120px;background:var(--bg);padding:0.4rem 0.6rem;border-radius:6px;border:1px solid var(--border);">
                <div style="color:var(--text-muted);font-size:0.7rem;text-transform:uppercase;letter-spacing:0.05em;">Notes</div>
                <strong style="font-size:0.95rem;">${my ? `${my.sum}/${my.max}` : '-'}</strong>
                <span style="font-size:0.7rem;color:var(--text-muted);">(${my ? my.cnt : 0}/${inds.length})</span>
            </div>
            <div style="flex:1;min-width:120px;background:var(--bg);padding:0.4rem 0.6rem;border-radius:6px;border:1px solid var(--border);">
                <div style="color:var(--text-muted);font-size:0.7rem;text-transform:uppercase;letter-spacing:0.05em;">Moyenne pairs</div>
                <strong style="font-size:0.95rem;color:${totalPeers ? _pTauxCol(peerAvg) : '#9ca3af'};">${totalPeers ? peerAvg.toFixed(1) + '%' : '-'}</strong>
            </div>
            <div style="flex:1;min-width:120px;background:var(--bg);padding:0.4rem 0.6rem;border-radius:6px;border:1px solid var(--border);">
                <div style="color:var(--text-muted);font-size:0.7rem;text-transform:uppercase;letter-spacing:0.05em;">Rang</div>
                <strong style="font-size:0.95rem;">${rank ? `${rank}/${totalPeers + 1}` : '-'}</strong>
            </div>
        </div>

        <div>
            <div style="font-size:0.72rem;font-weight:700;color:#374151;text-transform:uppercase;letter-spacing:0.05em;margin-bottom:0.2rem;">Tendance vs évaluation précédente</div>
            ${trendHtml}
        </div>

        ${indListHtml ? `<div>
            <div style="font-size:0.72rem;font-weight:700;color:#374151;text-transform:uppercase;letter-spacing:0.05em;margin-bottom:0.2rem;">Indicateurs du groupe</div>
            <div style="border:1px solid var(--border);border-radius:6px;overflow:hidden;">${indListHtml}</div>
        </div>` : ''}

        <div>
            <div style="font-size:0.72rem;font-weight:700;color:#374151;text-transform:uppercase;letter-spacing:0.05em;margin-bottom:0.2rem;">Situation par rapport aux autres prestataires du secteur</div>
            ${distHtml}
            ${peerListHtml ? `<div style="font-size:0.72rem;color:var(--text-muted);margin-top:0.5rem;">Détail par prestataire</div>${peerListHtml}` : ''}
        </div>
    </div>`;

    openSlicer(`Synthèse — ${_esc(groupTitle)}`, bodyHtml);
    const slicer = document.getElementById('prSlicer');
    if (slicer) {
        slicer.style.width = '40vw';
        slicer.style.minWidth = '420px';
    }
}

// ══════════════════════════════════════
//  Profil individuel — détail des indicateurs d'un prestataire
// ══════════════════════════════════════
function renderProfilIndividuel(D, allValids, applyFilters, filtersHtml) {
    const f = window._profilFilters;
    // Required selection: prestataire (and implicitly its secteur)
    const filteredEvals = applyFilters(allValids);

    // Latest per prestataire from the filtered set
    const latestMap = {};
    filteredEvals.forEach(ev => {
        const k = ev.prestataire_id;
        if (!latestMap[k] || new Date(ev.date_validation || ev.date) > new Date(latestMap[k].date_validation || latestMap[k].date)) latestMap[k] = ev;
    });

    let header = `<div class="page-header" id="printStart_indiv"><h2>${t('individual_profile')}</h2>
        <div class="flex gap-1">
            <button class="btn btn-primary btn-sm" onclick="printPage('printStart_indiv')">${ICONS.print} ${t('print')}</button>
        </div>
    </div>${filtersHtml}`;

    // Need a prestataire selection to render the profile
    if (!f.prestataire) {
        return `${header}
        <div class="text-center" style="padding:2rem;color:var(--text-muted);font-style:italic;">
            Sélectionnez un secteur et un prestataire dans les filtres ci-dessus pour visualiser son profil individuel.
        </div>`;
    }
    const ev = latestMap[f.prestataire];
    if (!ev) {
        return `${header}
        <div class="text-center" style="padding:2rem;color:var(--text-muted);">
            Aucune évaluation validée pour le prestataire sélectionné.
        </div>`;
    }

    const prest = (D.prestataires || []).find(p => p.id === ev.prestataire_id);
    const sect  = ((D._rawSecteurs || D.secteurs) || []).find(s => s.id === ev.secteur_id);
    const sas   = ((D._rawSousActivites || D.sousActivites) || []).filter(sa => sa.secteur_id === ev.secteur_id);
    const g     = ev.resultats?.global || {};
    const risk  = g.globalRisk || {};
    const indices = D.indices || {};

    // Pill widget: 3-segment indicator showing the score (1..3) with type-aware coloring.
    // type 'conf'/'perf' : 3 = bon (vert), 1 = mauvais (rouge). type 'comp' : inverse.
    function pill(score, type) {
        score = parseInt(score || 0);
        const isComp = (type === 'comp');
        const colors = isComp
            ? ['#22c55e', '#f59e0b', '#ef4444']   // 1=vert, 2=orange, 3=rouge
            : ['#ef4444', '#f59e0b', '#22c55e'];  // 1=rouge, 2=orange, 3=vert
        // Tous les segments ≤ score reçoivent la couleur du score effectif
        const fillColor = (score >= 1 && score <= 3) ? colors[score - 1] : '#e5e7eb';
        const segs = [1, 2, 3].map(n => {
            const bg = (score >= n && score >= 1) ? fillColor : '#e5e7eb';
            return `<div style="flex:1;height:14px;background:${bg};border-radius:${n===1?'10px 0 0 10px':(n===3?'0 10px 10px 0':'0')};"></div>`;
        }).join('');
        const lbl = score >= 1 && score <= 3 ? `<div style="font-size:0.68rem;color:#555;text-align:center;margin-top:0.15rem;">Score : <strong>${score}</strong>/3</div>` : `<div style="font-size:0.68rem;color:var(--text-muted);text-align:center;margin-top:0.15rem;font-style:italic;">non noté</div>`;
        return `<div style="display:flex;flex-direction:column;width:100%;">
            <div style="display:flex;width:100%;border:1px solid #d1d5db;border-radius:11px;overflow:hidden;background:#f9fafb;">${segs}</div>
            ${lbl}
        </div>`;
    }

    // Mini bar chart: distribution of scores (1/2/3) for an indicator across all latest evals of the secteur
    function distChart(allScores, type) {
        const counts = { 1: 0, 2: 0, 3: 0 };
        allScores.forEach(s => { if (counts[s] !== undefined) counts[s]++; });
        const total = counts[1] + counts[2] + counts[3];
        if (!total) return `<div style="font-size:0.65rem;color:var(--text-muted);text-align:center;padding:0.4rem;font-style:italic;">Pas de données comparatives</div>`;
        const isComp = (type === 'comp');
        const colors = isComp ? { 1:'#22c55e', 2:'#f59e0b', 3:'#ef4444' } : { 1:'#ef4444', 2:'#f59e0b', 3:'#22c55e' };
        const maxPct = Math.max(counts[1], counts[2], counts[3]) / total * 100;
        return `<div style="display:flex;gap:0.18rem;align-items:flex-end;height:34px;margin-top:0.25rem;">
            ${[1,2,3].map(n => {
                const pct = counts[n] / total * 100;
                const h = (pct / Math.max(1, maxPct)) * 30;
                return `<div style="flex:1;display:flex;flex-direction:column;align-items:center;">
                    <div style="font-size:0.6rem;font-weight:700;color:#444;line-height:1;">${pct.toFixed(0)}%</div>
                    <div style="width:100%;height:${h}px;background:${colors[n]};border-radius:2px 2px 0 0;margin-top:0.1rem;"></div>
                    <div style="font-size:0.6rem;color:#666;margin-top:0.1rem;">${n}</div>
                </div>`;
            }).join('')}
        </div>`;
    }

    // Previous validated evaluation of the SAME prestataire, used for trend arrows
    const myEvalsSorted = allValids
        .filter(e => e.prestataire_id === ev.prestataire_id)
        .sort((a, b) => new Date(b.date_validation || b.date) - new Date(a.date_validation || a.date));
    const prevEv = myEvalsSorted.length >= 2 ? myEvalsSorted[1] : null;

    // Indicator trend arrow: compares current note with the prestataire's previous evaluation note.
    // type: 'conf' / 'perf' / 'comp'. For 'comp' an increase is unfavourable (red), a decrease is favourable (green).
    function trendArrow(currentScore, prevScore, type) {
        const c = parseInt(currentScore || 0);
        const p = parseInt(prevScore || 0);
        if (!c || !p) {
            return `<div style="font-size:0.65rem;color:var(--text-muted);text-align:center;margin-top:0.25rem;font-style:italic;">Pas d'évaluation antérieure</div>`;
        }
        const diff = c - p;
        const isComp = (type === 'comp');
        let icon, color, label;
        if (diff === 0) {
            icon = '→'; color = '#6b7280'; label = 'Stable';
        } else if (diff > 0) {
            // hausse : conf/perf = favorable (vert), comp = défavorable (rouge)
            icon = '↑'; color = isComp ? '#ef4444' : '#22c55e'; label = isComp ? 'Hausse (défavorable)' : 'Hausse (favorable)';
        } else {
            icon = '↓'; color = isComp ? '#22c55e' : '#ef4444'; label = isComp ? 'Baisse (favorable)' : 'Baisse (défavorable)';
        }
        return `<div style="display:flex;align-items:center;justify-content:center;gap:0.3rem;margin-top:0.3rem;font-size:0.72rem;color:${color};font-weight:700;" title="${label}">
            <span style="font-size:1rem;line-height:1;">${icon}</span>
            <span>${p} → ${c}</span>
            ${diff !== 0 ? `<span style="font-weight:600;">(${diff > 0 ? '+' : ''}${diff})</span>` : ''}
        </div>`;
    }

    // ── Header card with global gauges ──
    function makeMiniGauge(label, pct, type) {
        const isReverse = (type === 'comp');
        const valColor = isReverse
            ? (pct <= 50 ? '#22c55e' : pct <= 80 ? '#f59e0b' : '#ef4444')
            : (pct >= 80 ? '#22c55e' : pct >= 50 ? '#f59e0b' : '#ef4444');
        // Demi-anneau (arc) bien centré : viewBox 200×120 pour laisser de la place sous l'arc
        const ang = Math.max(0, Math.min(100, pct)) / 100 * 180;
        const rad = (-180 + ang) * Math.PI / 180;
        const ex = 100 + 70 * Math.cos(rad), ey = 100 + 70 * Math.sin(rad);
        return `<div style="flex:1 1 0;min-width:140px;background:var(--bg);border:1px solid var(--border);border-radius:8px;padding:0.5rem 0.6rem;display:flex;flex-direction:column;align-items:center;justify-content:center;">
            <div style="font-weight:700;font-size:0.78rem;margin-bottom:0.1rem;color:#374151;">${label}</div>
            <svg viewBox="0 0 200 120" width="100%" style="max-width:160px;display:block;">
                <path d="M 30 100 A 70 70 0 0 1 170 100" fill="none" stroke="#e5e7eb" stroke-width="14" stroke-linecap="round"/>
                <path d="M 30 100 A 70 70 0 0 1 ${ex} ${ey}" fill="none" stroke="${valColor}" stroke-width="14" stroke-linecap="round"/>
                <circle cx="100" cy="100" r="4" fill="#1a365d"/>
                <text x="100" y="92" text-anchor="middle" font-size="22" font-weight="800" fill="${valColor}">${(pct || 0).toFixed(1)}%</text>
            </svg>
        </div>`;
    }

    const headerCard = `<div class="card" style="margin-bottom:0.75rem;padding:0.75rem 1rem;">
        <div style="display:flex;flex-wrap:wrap;gap:0.75rem;align-items:center;">
            <div style="display:flex;flex-direction:column;gap:0.15rem;">
                <div style="font-weight:800;font-size:1.05rem;line-height:1.15;">${prest?.nom || '-'} ${prest?.trigramme ? `<span style="color:var(--text-muted);font-size:0.8rem;">(${prest.trigramme})</span>` : ''}</div>
                <div style="font-size:0.78rem;color:var(--text-muted);">${sect?.code || ''} — ${sect?.nom || ''}</div>
            </div>
            <div style="display:flex;align-items:center;gap:0.5rem;margin-left:auto;flex-wrap:wrap;">
                <span class="badge ${getRiskBadgeClass(risk.risk)}">${risk.label || '-'}</span>
                ${g.csrbo ? `<span style="font-weight:700;color:var(--primary);font-size:0.85rem;">${g.csrbo} ${t('months')}</span>` : ''}
                <span class="date-cell">${formatDate(ev.date_validation || ev.date)}</span>
            </div>
        </div>
        <div style="display:flex;gap:0.5rem;flex-wrap:wrap;margin-top:0.6rem;align-items:stretch;">
            ${makeMiniGauge('Conformité',  (g.tauxConf || 0) * 100, 'conf')}
            ${makeMiniGauge('Performance', (g.tauxPerf || 0) * 100, 'perf')}
            ${makeMiniGauge('Complexité',  (g.tauxComp || 0) * 100, 'comp')}
        </div>
    </div>`;

    // Label clamp 2 lignes max via CSS line-clamp
    const _lblStyle = 'font-size:0.7rem;color:var(--text-muted);line-height:1.2;min-height:1.7em;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;text-overflow:ellipsis;';
    const _gridStyle = 'display:grid;grid-template-columns:repeat(auto-fill, minmax(max(160px, calc(20% - 0.4rem)), 1fr));gap:0.5rem;';
    function _escAttr(s) { return String(s||'').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])); }
    function makeIndCard(ind, score, prevScore, type, color, saId) {
        const _saAttr = saId ? `,'${saId}'` : ",''";
        return `<div class="card" style="padding:0.55rem 0.7rem;display:flex;flex-direction:column;height:100%;cursor:pointer;" onclick="openIndividualIndicator('${ev.id}','${type}','${ind.id}'${_saAttr})" title="Cliquer pour afficher les détails et la situation par rapport aux autres prestataires du secteur">
            <div style="font-weight:700;font-size:0.78rem;color:${color};">${ind.code}</div>
            <div style="${_lblStyle}" title="${_escAttr(ind.label || '')}">${ind.label || ''}</div>
            <div style="margin-top:0.35rem;">${pill(score, type)}</div>
            ${trendArrow(score, prevScore, type)}
        </div>`;
    }

    // Helpers d'accordéons : niveau secteur (extérieur) + niveau sous-activité (intérieur)
    function _saAcc(idPrefix, sa, cardsHtml, color, count, type) {
        if (!cardsHtml) return '';
        const aId = `${idPrefix}_${sa.id}`;
        return `<div class="accordion-item" style="margin:0.35rem 0 0.35rem 0.75rem;border-left:3px solid ${color};">
            <div class="accordion-header expanded" data-acc-id="${aId}" onclick="toggleAccordion('${aId}')" style="padding:0.4rem 0.6rem;">
                <span class="chevron expanded">${ICONS.chevron}</span>
                <span class="acc-title" style="font-weight:700;font-size:0.78rem;color:${color};">${sa.code} — ${sa.nom}</span>
                <span style="margin-left:auto;font-size:0.7rem;color:var(--text-muted);">${count} indicateur${count>1?'s':''}</span>
                <button class="btn btn-outline btn-sm" style="padding:0.15rem 0.45rem;font-size:0.7rem;margin-left:0.4rem;" onclick="event.stopPropagation();openIndividualGroup('${ev.id}','${type}','${sa.id}')" title="Synthèse du groupe et comparaison aux pairs">📊 Synthèse</button>
            </div>
            <div class="accordion-body expanded" id="acc-body-${aId}" style="padding:0.4rem;">
                <div style="${_gridStyle}">${cardsHtml}</div>
            </div>
        </div>`;
    }
    function _sectorAcc(idPrefix, sectorTitle, color, bodyHtml, totalCount) {
        const aId = `${idPrefix}_sect`;
        const inner = bodyHtml || `<div class="text-center" style="padding:0.5rem;color:var(--text-muted);font-style:italic;font-size:0.78rem;">Aucun indicateur.</div>`;
        return `<div class="accordion-item" style="margin-bottom:0.5rem;border:1px solid var(--border);border-radius:8px;background:var(--bg-card);">
            <div class="accordion-header expanded" data-acc-id="${aId}" onclick="toggleAccordion('${aId}')" style="padding:0.55rem 0.85rem;border-left:4px solid ${color};">
                <span class="chevron expanded">${ICONS.chevron}</span>
                <span class="acc-title" style="font-weight:700;font-size:0.85rem;color:${color};">${sectorTitle}</span>
                <span style="margin-left:auto;font-size:0.72rem;color:var(--text-muted);">${totalCount} indicateur${totalCount>1?'s':''}</span>
            </div>
            <div class="accordion-body expanded" id="acc-body-${aId}" style="padding:0.35rem 0.5rem 0.5rem;">${inner}</div>
        </div>`;
    }

    // Conformité — par SA
    const confInds   = (D.indConf || []).filter(i => i.secteur_id === ev.secteur_id && i.actif !== false);
    const perfInds   = (D.indPerf || []).filter(i => i.actif !== false);
    const compIndsAll= (D.indComplex || []).filter(i => i.actif !== false);

    let confBody = '', confCount = 0;
    sas.forEach(sa => {
        if (!confInds.length) return;
        const cards = confInds.map(ind => {
            const key = `${sa.id}_${ind.id}`;
            return makeIndCard(ind, ev.notes_conf?.[key] || 0, prevEv?.notes_conf?.[key] || 0, 'conf', '#1a365d', sa.id);
        }).join('');
        confCount += confInds.length;
        confBody  += _saAcc('indiv_conf', sa, cards, '#1a365d', confInds.length, 'conf');
    });

    // Performance — pas de SA : grille unique avec un bouton « Synthèse » dédié
    let perfBody = '';
    if (perfInds.length) {
        const cards = perfInds.map(ind => makeIndCard(ind, ev.notes_perf?.[ind.id] || 0, prevEv?.notes_perf?.[ind.id] || 0, 'perf', '#059669')).join('');
        perfBody = `<div style="display:flex;justify-content:flex-end;padding:0.2rem 0.5rem 0;">
            <button class="btn btn-outline btn-sm" style="padding:0.15rem 0.45rem;font-size:0.7rem;" onclick="openIndividualGroup('${ev.id}','perf','')" title="Synthèse Performance et comparaison aux pairs">📊 Synthèse</button>
        </div>
        <div style="${_gridStyle};padding:0.35rem 0.5rem;">${cards}</div>`;
    }

    // Complexité — par SA
    let compBody = '', compCount = 0;
    sas.forEach(sa => {
        const compInds = compIndsAll.filter(i => i.sous_activite_id === sa.id);
        if (!compInds.length) return;
        const cards = compInds.map(ind => makeIndCard(ind, ev.notes_comp?.[ind.id] || 0, prevEv?.notes_comp?.[ind.id] || 0, 'comp', '#d97706', sa.id)).join('');
        compCount += compInds.length;
        compBody  += _saAcc('indiv_comp', sa, cards, '#d97706', compInds.length, 'comp');
    });

    const sectorTitle = `${sect?.code || ''} — ${sect?.nom || ''}`;
    const confSection = _sectorAcc('indiv_conf', sectorTitle, '#1a365d', confBody, confCount);
    const perfSection = _sectorAcc('indiv_perf', sectorTitle, '#059669', perfBody, perfInds.length);
    const compSection = _sectorAcc('indiv_comp', sectorTitle, '#d97706', compBody, compCount);

    return `${header}
        ${headerCard}
        <div style="display:flex;gap:0.4rem;margin:0.5rem 0;">
            <button class="btn btn-outline btn-sm" onclick="expandCollapseAll('indivContainer',true)">${t('expand_all')}</button>
            <button class="btn btn-outline btn-sm" onclick="expandCollapseAll('indivContainer',false)">${t('collapse_all')}</button>
        </div>
        <div id="indivContainer">
            <h3 style="margin:0.75rem 0 0.3rem;font-size:0.82rem;font-weight:700;color:#1a365d;">Conformité — Détail des indicateurs</h3>
            ${confSection}
            <h3 style="margin:0.75rem 0 0.3rem;font-size:0.82rem;font-weight:700;color:#059669;">Performance — Détail des indicateurs</h3>
            ${perfSection}
            <h3 style="margin:0.75rem 0 0.3rem;font-size:0.82rem;font-weight:700;color:#d97706;">Complexité — Détail des indicateurs</h3>
            ${compSection}
        </div>`;
}

function renderStatistiques() {
    const D = APP_STATE.data;
    // Utilise les mêmes filtres que le tableau de bord
    const f = window._dashFilters || {};
    const allValids = (D.evaluations || []).filter(e => e.statut === 'valide');

    // Get latest validated per prestataire
    const latestMap = {};
    allValids.forEach(ev => {
        const k = ev.prestataire_id;
        if (!latestMap[k] || new Date(ev.date_validation || ev.date) > new Date(latestMap[k].date_validation || latestMap[k].date)) latestMap[k] = ev;
    });
    let latestEvals = Object.values(latestMap);

    // Apply same dashboard filters
    latestEvals = latestEvals.filter(ev => {
        const prest = (D.prestataires || []).find(p => p.id === ev.prestataire_id);
        const sect = (D.secteurs || []).find(s => s.id === ev.secteur_id);
        const dom = sect ? (D.domaines || []).find(d => d.id === sect.domaine_id) : null;
        if (f.domaine && dom?.id !== f.domaine) return false;
        if (f.secteur && sect?.id !== f.secteur) return false;
        if (f.prestataire && prest?.id !== f.prestataire) return false;
        return true;
    });

    // Risk distribution
    let riskCounts = { very_high: 0, high: 0, moderate: 0, low: 0, very_low: 0 };
    latestEvals.forEach(ev => {
        const r = ev.resultats?.global?.globalRisk?.risk || '';
        if (r.includes('Très élevé') || r.includes('Very High')) riskCounts.very_high++;
        else if (r.includes('Élevé') || r.includes('High')) riskCounts.high++;
        else if (r.includes('Modéré') || r.includes('Moderate')) riskCounts.moderate++;
        else if (r.includes('Très Faible') || r.includes('Very Low')) riskCounts.very_low++;
        else if (r.includes('Faible') || r.includes('Low')) riskCounts.low++;
    });

    const filtersHtml = `
    <div class="filters-bar">
        <div class="filters-row">
            <div class="filter-group"><label>${t('domain')}</label>
                <select onchange="window._profilFilters.domaine=this.value;renderPage();">
                    <option value="">${t('all_domains')}</option>
                    ${(D.domaines||[]).map(d => `<option value="${d.id}" ${f.domaine===d.id?'selected':''}>${d.code}</option>`).join('')}
                </select></div>
            <div class="filter-group"><label>${t('sector')}</label>
                <select onchange="window._profilFilters.secteur=this.value;renderPage();">
                    <option value="">${t('all_sectors')}</option>
                    ${(D.secteurs||[]).map(s => `<option value="${s.id}" ${f.secteur===s.id?'selected':''}>${s.code}</option>`).join('')}
                </select></div>
            <div class="filter-group"><label>${t('provider')}</label>
                <select onchange="window._profilFilters.prestataire=this.value;renderPage();">
                    <option value="">${t('all_providers')}</option>
                    ${(D.prestataires||[]).filter(p=>p.actif!==false).map(p => `<option value="${p.id}" ${f.prestataire===p.id?'selected':''}>${p.nom}</option>`).join('')}
                </select></div>
            <div class="filter-actions">
                <button class="btn btn-outline btn-sm" title="${t('reset_filters')}" onclick="window._profilFilters={domaine:'',secteur:'',prestataire:'',search:''};renderPage();">${ICONS.refresh}</button>
            </div>
        </div>
    </div>`;

    // Compute global averages for gauges
    const avgConf = latestEvals.length ? latestEvals.reduce((s, e) => s + ((e.resultats?.global?.tauxConf || 0) * 100), 0) / latestEvals.length : 0;
    const avgPerf = latestEvals.length ? latestEvals.reduce((s, e) => s + ((e.resultats?.global?.tauxPerf || 0) * 100), 0) / latestEvals.length : 0;
    const avgComp = latestEvals.length ? latestEvals.reduce((s, e) => s + ((e.resultats?.global?.tauxComp || 0) * 100), 0) / latestEvals.length : 0;

    // Thresholds per indicator type
    const idxCfg = APP_STATE.data.indices || {};
    const thresholds = {
        conf: { high: (idxCfg.conf1 ?? 0.80) * 100, low: (idxCfg.conf2 ?? 0.50) * 100 },
        perf: { high: (idxCfg.perf1 ?? 0.80) * 100, low: (idxCfg.perf2 ?? 0.50) * 100 },
        comp: { high: (idxCfg.expo1 ?? 0.80) * 100, low: (idxCfg.expo2 ?? 0.50) * 100 }
    };

    // type: 'conf'|'perf' = Red→Yellow→Green; 'comp' = Green→Yellow→Red
    function makeGauge(label, pct, id, type) {
        const th = thresholds[type];
        const isReverse = (type === 'comp');
        // Color for the number: based on zone
        let valColor;
        if (isReverse) {
            valColor = pct <= th.low ? '#22c55e' : pct <= th.high ? '#f59e0b' : '#ef4444';
        } else {
            valColor = pct >= th.high ? '#22c55e' : pct >= th.low ? '#f59e0b' : '#ef4444';
        }
        // Arc zone angles: 0%=left (180deg), 100%=right (0deg) in SVG semicircle above center
        const lowAngle = (th.low / 100) * 180;   // arc degrees from start (0→180)
        const highAngle = (th.high / 100) * 180;
        // Needle angle: same coordinate system as arc
        const needleDeg = (pct / 100) * 180; // 0→180 matching arc
        // SVG arc helper: deg 0=left, 180=right, maps to standard angle -180°→0°
        function arcPoint(deg) {
            const rad = (-180 + deg) * Math.PI / 180;
            return { x: 100 + 80 * Math.cos(rad), y: 100 + 80 * Math.sin(rad) };
        }
        function needlePoint(deg) {
            const rad = (-180 + deg) * Math.PI / 180;
            return { x: 100 + 60 * Math.cos(rad), y: 100 + 60 * Math.sin(rad) };
        }
        // Three arc segments: 0→low, low→high, high→100
        function arcPath(startDeg, endDeg) {
            const s = arcPoint(startDeg), e = arcPoint(endDeg);
            const largeArc = (endDeg - startDeg) > 180 ? 1 : 0;
            return `M ${s.x} ${s.y} A 80 80 0 ${largeArc} 1 ${e.x} ${e.y}`;
        }
        const c1 = isReverse ? '#22c55e' : '#ef4444';
        const c2 = '#f59e0b';
        const c3 = isReverse ? '#ef4444' : '#22c55e';
        const np = needlePoint(needleDeg);

        return `<div class="chart-card" style="padding:0.5rem 0.75rem;text-align:center;min-width:150px;flex:1;">
            <div style="font-weight:700;font-size:0.8rem;margin-bottom:0.2rem;">${label}</div>
            <svg viewBox="0 0 200 105" width="150" height="80">
                <path d="${arcPath(0, lowAngle)}" fill="none" stroke="${c1}" stroke-width="14" stroke-linecap="butt"/>
                <path d="${arcPath(lowAngle, highAngle)}" fill="none" stroke="${c2}" stroke-width="14" stroke-linecap="butt"/>
                <path d="${arcPath(highAngle, 180)}" fill="none" stroke="${c3}" stroke-width="14" stroke-linecap="butt"/>
                <line x1="100" y1="100" x2="${np.x}" y2="${np.y}" stroke="#1a365d" stroke-width="3" stroke-linecap="round"/>
                <circle cx="100" cy="100" r="5" fill="#1a365d"/>
                <text x="20" y="102" font-size="9" fill="#888">0%</text>
                <text x="168" y="102" font-size="9" fill="#888">100%</text>
            </svg>
            <div style="font-size:1.4rem;font-weight:800;color:${valColor};margin-top:0;">${pct.toFixed(1)}%</div>
        </div>`;
    }

    // ── Tendances — variation entre évaluations successives ──
    // Default: delta entre les 2 dernières évaluations validées d'un même prestataire.
    // Period: si l'utilisateur fournit une période, delta = dernière - première dans la plage.
    if (!window._dashTrend) window._dashTrend = { mode: 'prestataire', metric: 'conf', start: '', end: '' };
    const dt = window._dashTrend;
    const trendMetricMap = {
        conf: { key: 'tauxConf', label: 'Conformité' },
        perf: { key: 'tauxPerf', label: 'Performance' },
        comp: { key: 'tauxComp', label: 'Complexité' }
    };
    const tmInfo = trendMetricMap[dt.metric] || trendMetricMap.conf;

    const byPrestAllValid = {};
    allValids.forEach(ev => {
        const pid = ev.prestataire_id; if (!pid) return;
        if (!byPrestAllValid[pid]) byPrestAllValid[pid] = [];
        byPrestAllValid[pid].push(ev);
    });
    Object.values(byPrestAllValid).forEach(list => list.sort(
        (a, b) => new Date(a.date_validation || a.date) - new Date(b.date_validation || b.date)));

    const usePeriod = !!(dt.start || dt.end);
    const _startD = dt.start ? new Date(dt.start + 'T00:00:00') : null;
    const _endD   = dt.end   ? new Date(dt.end   + 'T23:59:59') : null;

    const deltas = [];
    Object.entries(byPrestAllValid).forEach(([pid, list]) => {
        let pair;
        if (usePeriod) {
            const inRange = list.filter(ev => {
                const d = new Date(ev.date_validation || ev.date);
                if (_startD && d < _startD) return false;
                if (_endD   && d > _endD)   return false;
                return true;
            });
            if (inRange.length < 2) return;
            pair = [inRange[0], inRange[inRange.length - 1]];
        } else {
            if (list.length < 2) return;
            pair = [list[list.length - 2], list[list.length - 1]];
        }
        const v1 = (pair[0].resultats?.global?.[tmInfo.key] || 0) * 100;
        const v2 = (pair[1].resultats?.global?.[tmInfo.key] || 0) * 100;
        deltas.push({ pid, secteur_id: pair[1].secteur_id, val: v2 - v1 });
    });

    // Apply dashboard filters
    const _dashF = window._dashFilters || {};
    const deltasFiltered = deltas.filter(d => {
        const se = (D.secteurs || []).find(s => s.id === d.secteur_id);
        if (_dashF.prestataire && d.pid !== _dashF.prestataire) return false;
        if (_dashF.secteur && d.secteur_id !== _dashF.secteur) return false;
        if (_dashF.domaine && se?.domaine_id !== _dashF.domaine) return false;
        return true;
    });

    // Aggregate by mode
    const trendGroups = {};
    deltasFiltered.forEach(d => {
        let gid, glbl;
        if (dt.mode === 'secteur') {
            const se = (D.secteurs || []).find(s => s.id === d.secteur_id);
            gid = d.secteur_id || '_'; glbl = se?.code || '?';
        } else {
            const pr = (D.prestataires || []).find(p => p.id === d.pid);
            gid = d.pid; glbl = pr?.trigramme || (pr?.nom ? pr.nom.slice(0, 3).toUpperCase() : '?');
        }
        if (!trendGroups[gid]) trendGroups[gid] = { label: glbl, sum: 0, n: 0 };
        trendGroups[gid].sum += d.val; trendGroups[gid].n += 1;
    });
    const trendItems = Object.values(trendGroups)
        .map(g => ({ label: g.label, val: g.n ? g.sum / g.n : 0 }))
        .sort((a, b) => b.val - a.val);

    // Waterfall-style vertical bar chart around a zero baseline
    let trendSvg = '';
    if (trendItems.length) {
        const W = 720, H = 175, padL = 30, padR = 10, padT = 14, padB = 40;
        const innerW = W - padL - padR, innerH = H - padT - padB;
        const maxAbs = Math.max(5, ...trendItems.map(t => Math.abs(t.val)));
        const zeroY = padT + innerH / 2;
        const yFor = v => zeroY - (v / maxAbs) * (innerH / 2);
        const slot = innerW / trendItems.length;
        const bw = Math.min(45, slot * 0.65);
        let grid = `<line x1="${padL}" y1="${zeroY}" x2="${padL+innerW}" y2="${zeroY}" stroke="#9ca3af" stroke-width="1"/>`;
        grid += `<text x="${padL-3}" y="${zeroY+2.5}" text-anchor="end" font-size="7" fill="#888">0</text>`;
        grid += `<text x="${padL-3}" y="${padT+4}" text-anchor="end" font-size="7" fill="#22c55e">+${maxAbs.toFixed(0)}</text>`;
        grid += `<text x="${padL-3}" y="${padT+innerH-1}" text-anchor="end" font-size="7" fill="#ef4444">-${maxAbs.toFixed(0)}</text>`;
        let bars = '', labels = '';
        trendItems.forEach((it, i) => {
            const cx = padL + slot * i + slot / 2;
            const bx = cx - bw / 2;
            const yT = Math.min(zeroY, yFor(it.val));
            const bh = Math.abs(yFor(it.val) - zeroY);
            const color = it.val >= 0 ? '#22c55e' : '#ef4444';
            bars += `<rect x="${bx}" y="${yT}" width="${bw}" height="${bh}" fill="${color}" rx="1.5"><title>${it.label} : ${it.val>=0?'+':''}${it.val.toFixed(1)} pts</title></rect>`;
            const valY = it.val >= 0 ? (yT - 3) : (yT + bh + 8);
            bars += `<text x="${cx}" y="${valY}" text-anchor="middle" font-size="7.5" font-weight="700" fill="#333">${it.val>=0?'+':''}${it.val.toFixed(1)}</text>`;
            labels += `<text x="${cx}" y="${padT+innerH+12}" text-anchor="end" font-size="7.5" fill="#444" transform="rotate(-35 ${cx} ${padT+innerH+12})">${it.label}</text>`;
        });
        trendSvg = `<svg viewBox="0 0 ${W} ${H}" width="100%" preserveAspectRatio="xMidYMid meet">${grid}${bars}${labels}</svg>`;
    } else {
        trendSvg = `<div class="text-center" style="padding:1.5rem;color:var(--text-muted);font-style:italic;font-size:0.78rem;">Pas de données suffisantes pour calculer les tendances ${usePeriod ? 'sur la période sélectionnée' : '(≥ 2 évaluations validées par prestataire requises)'}.</div>`;
    }

    const _trSel = 'padding:0.14rem 0.3rem;border:1px solid var(--border);border-radius:4px;background:var(--bg-card);font-size:0.72rem;width:100%;';
    const trendChartHtml = `<div class="chart-card" style="padding:0.6rem 0.75rem;margin-bottom:1rem;">
        <div style="display:flex;align-items:center;gap:0.5rem;margin-bottom:0.3rem;">
            <div style="font-weight:700;font-size:0.82rem;">Tendances — ${tmInfo.label} <span style="color:var(--text-muted);font-weight:400;font-size:0.72rem;">(Δ ${usePeriod ? 'sur période sélectionnée' : 'entre les 2 dernières évaluations'})</span></div>
            <button class="btn btn-outline btn-sm" style="margin-left:auto;font-size:0.72rem;padding:0.2rem 0.4rem;" onclick="window._dashTrend={mode:'prestataire',metric:'conf',start:'',end:''};renderPage();" title="Réinitialiser">${ICONS.refresh}</button>
        </div>
        <div style="display:flex;gap:0.75rem;align-items:flex-start;flex-wrap:wrap;">
            <div style="flex:1;min-width:280px;">${trendSvg}</div>
            <div style="width:200px;display:flex;flex-direction:column;gap:0.3rem;font-size:0.72rem;">
                <label style="display:flex;flex-direction:column;gap:0.1rem;">Regroupement
                    <select onchange="window._dashTrend.mode=this.value;renderPage();" style="${_trSel}">
                        <option value="secteur" ${dt.mode==='secteur'?'selected':''}>Secteur</option>
                        <option value="prestataire" ${dt.mode==='prestataire'?'selected':''}>Prestataire</option>
                    </select>
                </label>
                <label style="display:flex;flex-direction:column;gap:0.1rem;">Indicateur
                    <select onchange="window._dashTrend.metric=this.value;renderPage();" style="${_trSel}">
                        <option value="conf" ${dt.metric==='conf'?'selected':''}>Conformité</option>
                        <option value="perf" ${dt.metric==='perf'?'selected':''}>Performance</option>
                        <option value="comp" ${dt.metric==='comp'?'selected':''}>Complexité</option>
                    </select>
                </label>
                <label style="display:flex;flex-direction:column;gap:0.1rem;">Période — Début
                    <input type="date" value="${dt.start || ''}" onchange="window._dashTrend.start=this.value;renderPage();" style="${_trSel}">
                </label>
                <label style="display:flex;flex-direction:column;gap:0.1rem;">Période — Fin
                    <input type="date" value="${dt.end || ''}" onchange="window._dashTrend.end=this.value;renderPage();" style="${_trSel}">
                </label>
            </div>
        </div>
    </div>`;

    // Répartition des risques - horizontal bar chart with color coding
    const riskBars = [
        { label: t('very_low'), value: riskCounts.very_low, color: '#22c55e' },
        { label: t('low'), value: riskCounts.low, color: '#84cc16' },
        { label: t('moderate'), value: riskCounts.moderate, color: '#f59e0b' },
        { label: t('high'), value: riskCounts.high, color: '#f97316' },
        { label: t('very_high'), value: riskCounts.very_high, color: '#ef4444' }
    ];
    const maxRisk = Math.max(1, ...riskBars.map(b => b.value));
    let riskBarChart = `<div class="chart-card" style="padding:0.75rem;flex:1;min-width:260px;display:flex;flex-direction:column;">
        <div style="font-weight:700;font-size:0.85rem;margin-bottom:0.5rem;">${t('risk_distribution')}</div>
        <div style="display:flex;flex-direction:column;gap:0.3rem;">
            ${riskBars.map(b => {
                const wPct = Math.max(2, (b.value / maxRisk) * 100);
                return `<div style="display:flex;align-items:center;gap:0.5rem;">
                    <span style="min-width:75px;font-size:0.75rem;text-align:right;color:#555;font-weight:600;">${b.label}</span>
                    <div style="flex:1;background:#f3f4f6;border-radius:4px;height:22px;overflow:hidden;">
                        <div style="width:${wPct}%;background:${b.color};height:100%;border-radius:4px;display:flex;align-items:center;justify-content:flex-end;padding-right:6px;">
                            <span style="font-size:0.75rem;color:#fff;font-weight:700;">${b.value}</span>
                        </div>
                    </div>
                </div>`;
            }).join('')}
        </div>
    </div>`;

    // Tendances par Sous-activité — filtré par la sélection de barre du graphique « Taux »
    // dbc.mode = 'secteur' → filtre par ev.secteur_id ; 'prestataire' → filtre par ev.prestataire_id
    // Aucune sélection => aucun graphique de sous-activité affiché.
    let saEvalsScope = [];
    if (window._dashBarChart && window._dashBarChart.selected) {
        const _sel = window._dashBarChart.selected;
        if (window._dashBarChart.mode === 'prestataire') {
            saEvalsScope = latestEvals.filter(e => e.prestataire_id === _sel);
        } else {
            saEvalsScope = latestEvals.filter(e => e.secteur_id === _sel);
        }
    }
    const saMap = {};
    saEvalsScope.forEach(ev => {
        const sas = (D.sousActivites || []).filter(sa => sa.secteur_id === ev.secteur_id);
        sas.forEach(sa => {
            if (!saMap[sa.id]) saMap[sa.id] = { sa, confVals: [], compVals: [] };
            const saRes = ev.resultats?.sousActivites?.[sa.id] || {};
            if (saRes.tauxConf !== undefined) saMap[sa.id].confVals.push(saRes.tauxConf * 100);
            if (saRes.tauxComp !== undefined) saMap[sa.id].compVals.push(saRes.tauxComp * 100);
        });
    });

    const confHigh = thresholds.conf.high;
    const confLow = thresholds.conf.low;

    let saCardsHtml = '';
    // Reset SA bar charts each render so a previous selection's chart doesn't persist
    window._saBarChartsHtml = '';
    const saEntries = Object.values(saMap);
    if (saEntries.length) {
        function makeProgressBarSA(label, pct, color, delta) {
            const deltaHtml = delta !== undefined ? `<span style="font-size:0.7rem;color:${delta >= 0 ? '#22c55e' : '#ef4444'};margin-left:0.5rem;">${delta >= 0 ? '↑' : '↓'} ${Math.abs(delta).toFixed(2)}</span>` : '';
            return `<div style="display:flex;align-items:center;gap:0.5rem;margin:0.25rem 0;">
                <span style="min-width:90px;font-size:0.7rem;font-weight:700;color:${color};">${label}</span>
                <div style="flex:1;background:#f3f4f6;border-radius:10px;height:10px;overflow:hidden;">
                    <div style="width:${Math.min(100, pct)}%;background:${color};height:100%;border-radius:10px;"></div>
                </div>
                <span style="font-size:0.7rem;font-weight:600;min-width:35px;">${pct.toFixed(0)}%</span>
                ${deltaHtml}
            </div>`;
        }

        saCardsHtml = saEntries.map(({ sa, confVals, compVals }) => {
            const avgConf = confVals.length ? confVals.reduce((a, b) => a + b, 0) / confVals.length : 0;
            const avgComp = compVals.length ? compVals.reduce((a, b) => a + b, 0) / compVals.length : 0;
            return `<div class="card" style="padding:0.75rem;border-left:3px solid var(--primary);">
                <strong style="font-size:0.85rem;">${sa.code}</strong> <span class="text-muted" style="font-size:0.75rem;">(${sa.nom})</span>
                ${makeProgressBarSA('CONFORMITÉ', avgConf, avgConf >= confHigh ? '#22c55e' : avgConf >= confLow ? '#f59e0b' : '#ef4444')}
                ${makeProgressBarSA('COMPLEXITÉ', avgComp, '#22c55e')}
            </div>`;
        }).join('');

        // Bar charts per SA
        function makeSABarChart(title, dataMap, highThreshold, lowThreshold, colorMode) {
            // colorMode: 'conf' → rouge<low, orange entre, vert>high
            //            'comp' → vert<low, orange entre, rouge>high
            const entries = Object.values(dataMap).filter(e => e.vals.length > 0);
            if (!entries.length) return '';
            const maxVal = 100;
            const chartW = 500, chartH = 200, padL = 40, padR = 10, padT = 15, padB = 40;
            const w = chartW - padL - padR, h = chartH - padT - padB;
            const barW = Math.min(50, w / (entries.length * 1.5));
            function yPos(v) { return padT + h - (v / maxVal) * h; }
            const selSA = window._dashBarChart?.selectedSA || '';
            let bars = '', labels = '';
            entries.forEach((e, i) => {
                const x = padL + (i + 0.5) * (w / entries.length);
                const avg = e.vals.reduce((a, b) => a + b, 0) / e.vals.length;
                let bColor;
                if (colorMode === 'conf') {
                    bColor = avg >= highThreshold ? '#22c55e' : avg >= lowThreshold ? '#f59e0b' : '#ef4444';
                } else {
                    bColor = avg <= lowThreshold ? '#22c55e' : avg <= highThreshold ? '#f59e0b' : '#ef4444';
                }
                const bh = (avg / maxVal) * h;
                const isSel = selSA === e.id;
                const strokeAttr = isSel ? `stroke="#1f2937" stroke-width="2"` : '';
                const safeSaId = String(e.id || '').replace(/'/g, "\\'");
                bars += `<rect x="${x - barW / 2}" y="${yPos(avg)}" width="${barW}" height="${bh}" fill="${bColor}" rx="3" ${strokeAttr} style="cursor:pointer;" onclick="setSABarSelection('${safeSaId}')"><title>${e.code} : ${avg.toFixed(1)}%</title></rect>`;
                labels += `<text x="${x}" y="${chartH - 5}" text-anchor="middle" font-size="9" fill="${isSel ? '#1d4ed8' : '#666'}" font-weight="${isSel ? '700' : '400'}" style="cursor:pointer;" onclick="setSABarSelection('${safeSaId}')">${e.code}</text>`;
            });
            let yLabels = '';
            for (let v = 0; v <= 100; v += 25) {
                yLabels += `<text x="${padL - 5}" y="${yPos(v) + 3}" text-anchor="end" font-size="8" fill="#888">${v}%</text>`;
                yLabels += `<line x1="${padL}" y1="${yPos(v)}" x2="${padL + w}" y2="${yPos(v)}" stroke="#e5e7eb" stroke-width="0.5"/>`;
            }
            // Threshold lines
            const thLines = `
                <line x1="${padL}" y1="${yPos(highThreshold)}" x2="${padL + w}" y2="${yPos(highThreshold)}" stroke="#22c55e" stroke-width="1.5" stroke-dasharray="6 3"/>
                <text x="${padL + w + 2}" y="${yPos(highThreshold) + 3}" font-size="8" fill="#22c55e">${highThreshold}%</text>
                <line x1="${padL}" y1="${yPos(lowThreshold)}" x2="${padL + w}" y2="${yPos(lowThreshold)}" stroke="#ef4444" stroke-width="1.5" stroke-dasharray="6 3"/>
                <text x="${padL + w + 2}" y="${yPos(lowThreshold) + 3}" font-size="8" fill="#ef4444">${lowThreshold}%</text>`;
            return `<div class="chart-card" style="padding:1rem;flex:1;min-width:300px;">
                <div style="font-weight:700;font-size:0.85rem;text-align:center;margin-bottom:0.5rem;">${title}</div>
                <svg viewBox="0 0 ${chartW + 30} ${chartH}" width="100%" preserveAspectRatio="xMidYMid meet">
                    ${yLabels}${bars}${labels}${thLines}
                </svg>
            </div>`;
        }

        const confSAData = {};
        const compSAData = {};
        saEntries.forEach(({ sa, confVals, compVals }) => {
            confSAData[sa.id] = { id: sa.id, code: sa.code, vals: confVals };
            compSAData[sa.id] = { id: sa.id, code: sa.code, vals: compVals };
        });

        // Bar charts stored separately for "Graphiques par Sous-activité" section
        window._saBarChartsHtml = `<div style="display:flex;gap:1rem;flex-wrap:wrap;">
            ${makeSABarChart('CONFORMITÉ', confSAData, thresholds.conf.high, thresholds.conf.low, 'conf')}
            ${makeSABarChart('COMPLEXITÉ', compSAData, thresholds.comp.high, thresholds.comp.low, 'comp')}
        </div>`;
    }

    // Indicateurs Analyses: Points à améliorer / Points forts
    let indAnalysis = '';
    // Dynamique : par défaut tous les `latestEvals` ; sinon réduit à la sélection
    // de barre du graphique « Taux » (secteur ou prestataire), puis encore réduit
    // à la sélection d'une sous-activité dans « Graphiques par Sous-activité ».
    const _dbcEarly = window._dashBarChart || {};
    let indEvalsScope = latestEvals.slice();
    if (_dbcEarly.selected) {
        if (_dbcEarly.mode === 'prestataire') indEvalsScope = indEvalsScope.filter(e => e.prestataire_id === _dbcEarly.selected);
        else indEvalsScope = indEvalsScope.filter(e => e.secteur_id === _dbcEarly.selected);
    }
    const selSAId = _dbcEarly.selectedSA || '';
    let indScopeLabel = '';
    if (_dbcEarly.selected) {
        let _selLbl = '—';
        if (_dbcEarly.mode === 'prestataire') {
            const _pr = (D.prestataires || []).find(p => p.id === _dbcEarly.selected);
            _selLbl = _pr?.trigramme || _pr?.nom || '—';
        } else {
            const _se = (D.secteurs || []).find(s => s.id === _dbcEarly.selected);
            _selLbl = _se?.code || _se?.nom || '—';
        }
        indScopeLabel = ` — ${_dbcEarly.mode === 'prestataire' ? 'Prestataire' : 'Secteur'} : ${_selLbl}`;
    }
    if (selSAId) {
        const _sa = (D.sousActivites || []).find(x => x.id === selSAId);
        if (_sa) indScopeLabel += ` — SA : ${_sa.code}`;
    }

    if (indEvalsScope.length) {
        const confScores = {};
        const perfScores = {};
        const compScores = {};
        indEvalsScope.forEach(ev => {
            const sas = (D.sousActivites || []).filter(sa => sa.secteur_id === ev.secteur_id
                && (!selSAId || sa.id === selSAId));
            const confInds = (D.indConf || []).filter(i => i.secteur_id === ev.secteur_id);
            sas.forEach(sa => confInds.forEach(ind => {
                const key = `${sa.id}_${ind.id}`;
                const n = ev.notes_conf?.[key];
                if (n) { if (!confScores[ind.id]) confScores[ind.id] = { ind, scores: [] }; confScores[ind.id].scores.push(n); }
            }));
            // Performance : pas de notion de sous-activité — n'inclure que si aucune SA sélectionnée
            if (!selSAId) {
                (D.indPerf || []).forEach(ind => {
                    const n = ev.notes_perf?.[ind.id];
                    if (n) { if (!perfScores[ind.id]) perfScores[ind.id] = { ind, scores: [] }; perfScores[ind.id].scores.push(n); }
                });
            }
            (D.indComplex || []).forEach(ind => {
                if (selSAId && ind.sous_activite_id !== selSAId) return;
                const n = ev.notes_comp?.[ind.id];
                if (n) { if (!compScores[ind.id]) compScores[ind.id] = { ind, scores: [] }; compScores[ind.id].scores.push(n); }
            });
        });

        function buildIndCards(scores, title, color) {
            const items = Object.values(scores).map(s => ({ code: s.ind.code, label: s.ind.label, avg: s.scores.reduce((a, b) => a + b, 0) / s.scores.length }));
            items.sort((a, b) => a.avg - b.avg);
            const weak = items.slice(0, 3);
            const strong = items.slice(-3).reverse();
            return `<div class="card" style="padding:1rem;border-top:3px solid ${color};">
                <h4 style="color:${color};">${title}</h4>
                <div style="margin-top:0.5rem;">
                    <div style="font-size:0.75rem;font-weight:700;color:#ef4444;margin-bottom:0.3rem;">POINTS À AMÉLIORER</div>
                    ${weak.map(i => `<div style="display:flex;justify-content:space-between;padding:0.3rem 0.5rem;border-bottom:1px solid var(--border);font-size:0.82rem;">
                        <span>${i.code} - ${(i.label || '').substring(0, 40)}${(i.label || '').length > 40 ? '...' : ''}</span>
                        <strong>${i.avg.toFixed(2)}</strong>
                    </div>`).join('')}
                    <div style="font-size:0.75rem;font-weight:700;color:#22c55e;margin:0.5rem 0 0.3rem;">POINTS FORTS</div>
                    ${strong.map(i => `<div style="display:flex;justify-content:space-between;padding:0.3rem 0.5rem;border-bottom:1px solid var(--border);font-size:0.82rem;">
                        <span>${i.code} - ${(i.label || '').substring(0, 40)}${(i.label || '').length > 40 ? '...' : ''}</span>
                        <strong>${i.avg.toFixed(2)}</strong>
                    </div>`).join('')}
                </div>
            </div>`;
        }

        indAnalysis = `<h3 style="margin:1.5rem 0 0.5rem;font-size:0.82rem;font-weight:700;">Indicateurs - Analyses${indScopeLabel ? `<span style="font-size:0.72rem;font-weight:400;color:var(--text-muted);">${indScopeLabel}</span>` : ''}</h3>
        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(300px,1fr));gap:1rem;">
            ${buildIndCards(confScores, 'Conformité', '#1a365d')}
            ${selSAId ? '' : buildIndCards(perfScores, 'Performance', '#22c55e')}
            ${buildIndCards(compScores, 'Complexité', '#ef4444')}
        </div>`;
    }

    const saBarChartsSection = window._saBarChartsHtml || '';

    // ── Bar chart: Taux par Secteur / Prestataire (filtrable) ──
    if (!window._dashBarChart) {
        window._dashBarChart = { mode: 'secteur', metric: 'conf', secteur: '', prestataire: '', selected: '' };
    }
    const dbc = window._dashBarChart;
    if (typeof dbc.selected === 'undefined') dbc.selected = '';
    const metricMap = {
        conf: { key: 'tauxConf', label: 'Conformité',  color: '#3b82f6' },
        perf: { key: 'tauxPerf', label: 'Performance', color: '#22c55e' },
        comp: { key: 'tauxComp', label: 'Complexité',  color: '#ef4444' }
    };
    const mInfo = metricMap[dbc.metric] || metricMap.conf;
    // Apply chart-local filters on top of dashboard filters
    let barEvals = latestEvals.slice();
    if (dbc.secteur) barEvals = barEvals.filter(e => e.secteur_id === dbc.secteur);
    if (dbc.prestataire) barEvals = barEvals.filter(e => e.prestataire_id === dbc.prestataire);
    // Group by mode
    const grpAgg = {};
    barEvals.forEach(ev => {
        let gid, glbl;
        if (dbc.mode === 'prestataire') {
            const pr = (D.prestataires || []).find(p => p.id === ev.prestataire_id);
            gid = ev.prestataire_id || '_';
            // Identifier par sigle (trigramme) plutôt que par nom complet
            glbl = pr?.trigramme || (pr?.nom ? pr.nom.substring(0, 3).toUpperCase() : '(?)');
        } else {
            const se = (D.secteurs || []).find(s => s.id === ev.secteur_id);
            gid = ev.secteur_id || '_';
            glbl = se?.code || se?.nom || '(?)';
        }
        const val = (ev.resultats?.global?.[mInfo.key] || 0) * 100;
        if (!grpAgg[gid]) grpAgg[gid] = { gid, label: glbl, sum: 0, n: 0 };
        grpAgg[gid].sum += val; grpAgg[gid].n += 1;
    });
    const barItems = Object.values(grpAgg)
        .map(g => ({ gid: g.gid, label: g.label, val: g.n ? g.sum / g.n : 0 }))
        .sort((a, b) => b.val - a.val);
    // Build SVG vertical bar chart
    let tauxBarSvg = '';
    if (barItems.length) {
        // Hauteur réduite d'environ 1/3 (260 → 175) et polices plus petites
        const W = 720, H = 175, padL = 30, padR = 10, padT = 14, padB = 38;
        const innerW = W - padL - padR, innerH = H - padT - padB;
        const n = barItems.length;
        const slot = innerW / n;
        const bw = Math.min(50, slot * 0.65);
        const yPos = v => padT + innerH - (v / 100) * innerH;
        let grid = '';
        for (let v = 0; v <= 100; v += 25) {
            grid += `<line x1="${padL}" y1="${yPos(v)}" x2="${padL+innerW}" y2="${yPos(v)}" stroke="#e5e7eb" stroke-width="0.5"/>`;
            grid += `<text x="${padL-3}" y="${yPos(v)+2.5}" text-anchor="end" font-size="7" fill="#888">${v}%</text>`;
        }
        let bars = '', labels = '';
        barItems.forEach((it, i) => {
            const cx = padL + slot * i + slot / 2;
            const bx = cx - bw / 2;
            const by = yPos(it.val);
            const bh = (padT + innerH) - by;
            const isSel = dbc.selected === it.gid;
            const strokeAttr = isSel ? `stroke="#1f2937" stroke-width="2"` : '';
            const fillAttr = isSel ? '#1d4ed8' : mInfo.color;
            const safeGid = String(it.gid).replace(/'/g, "\\'");
            bars += `<rect x="${bx}" y="${by}" width="${bw}" height="${bh}" rx="2" fill="${fillAttr}" ${strokeAttr} style="cursor:pointer;" onclick="setTauxBarSelection('${safeGid}')"><title>${it.label} : ${it.val.toFixed(1)}%</title></rect>`;
            bars += `<text x="${cx}" y="${by - 3}" text-anchor="middle" font-size="7.5" font-weight="700" fill="#333" style="pointer-events:none;">${it.val.toFixed(1)}%</text>`;
            const lbl = (it.label || '').length > 14 ? it.label.slice(0, 13) + '…' : it.label;
            labels += `<text x="${cx}" y="${padT + innerH + 10}" text-anchor="end" font-size="7.5" fill="${isSel ? '#1d4ed8' : '#444'}" font-weight="${isSel ? '700' : '400'}" transform="rotate(-35 ${cx} ${padT + innerH + 10})" style="cursor:pointer;" onclick="setTauxBarSelection('${safeGid}')">${lbl}</text>`;
        });
        tauxBarSvg = `<svg viewBox="0 0 ${W} ${H}" width="100%" preserveAspectRatio="xMidYMid meet">
            ${grid}${bars}${labels}
        </svg>`;
    } else {
        tauxBarSvg = `<div class="text-center" style="padding:1.5rem;color:var(--text-muted);">${t('no_data')}</div>`;
    }

    const tauxBarSecteurOptions = (D.secteurs || []).map(s => `<option value="${s.id}" ${dbc.secteur===s.id?'selected':''}>${s.code || s.nom}</option>`).join('');
    const _evaluatedPrestIds = new Set(allValids.map(e => e.prestataire_id));
    const _dashPrestList = (D.prestataires || []).filter(p => p.actif !== false && p.actif !== 0 && _evaluatedPrestIds.has(p.id));
    const tauxBarPrestOptions = _dashPrestList.map(p => `<option value="${p.id}" ${dbc.prestataire===p.id?'selected':''}>${p.nom}</option>`).join('');
    const _selStyle = 'padding:0.14rem 0.3rem;border:1px solid var(--border);border-radius:4px;background:var(--bg-card);font-size:0.72rem;width:100%;';
    const tauxBarChart = `<div class="chart-card" style="padding:0.6rem 0.75rem;margin-bottom:1rem;">
        <div style="display:flex;align-items:center;gap:0.5rem;margin-bottom:0.3rem;">
            <div style="font-weight:700;font-size:0.82rem;">Taux par ${dbc.mode === 'prestataire' ? 'prestataire' : 'secteur'} — ${mInfo.label}</div>
            <button class="btn btn-outline btn-sm" style="margin-left:auto;font-size:0.72rem;padding:0.2rem 0.4rem;" onclick="window._dashBarChart={mode:'secteur',metric:'conf',secteur:'',prestataire:'',selected:''};renderPage();" title="Réinitialiser">${ICONS.refresh}</button>
        </div>
        <div style="display:flex;gap:0.75rem;align-items:flex-start;flex-wrap:wrap;">
            <div style="flex:1;min-width:280px;">${tauxBarSvg}</div>
            <div style="width:180px;display:flex;flex-direction:column;gap:0.3rem;font-size:0.72rem;">
                <label style="display:flex;flex-direction:column;gap:0.1rem;">Regroupement
                    <select onchange="window._dashBarChart.mode=this.value;window._dashBarChart.selected='';renderPage();" style="${_selStyle}">
                        <option value="secteur" ${dbc.mode==='secteur'?'selected':''}>Secteur</option>
                        <option value="prestataire" ${dbc.mode==='prestataire'?'selected':''}>Prestataire</option>
                    </select>
                </label>
                <label style="display:flex;flex-direction:column;gap:0.1rem;">Indicateur
                    <select onchange="window._dashBarChart.metric=this.value;renderPage();" style="${_selStyle}">
                        <option value="conf" ${dbc.metric==='conf'?'selected':''}>Conformité</option>
                        <option value="perf" ${dbc.metric==='perf'?'selected':''}>Performance</option>
                        <option value="comp" ${dbc.metric==='comp'?'selected':''}>Complexité</option>
                    </select>
                </label>
                ${dbc.selected ? `<div style="font-size:0.7rem;color:var(--text-muted);">Sélection : <strong style="color:#1d4ed8;">${(grpAgg[dbc.selected]?.label || '—')}</strong></div>` : `<div style="font-size:0.7rem;color:var(--text-muted);font-style:italic;">Cliquez une barre pour filtrer les graphiques par sous-activité</div>`}
            </div>
        </div>
    </div>`;

    return `<div id="statsPrintStart"></div>
    <div style="display:flex;gap:0.75rem;flex-wrap:wrap;margin-bottom:1rem;align-items:stretch;">
        <div style="flex:1 1 calc(20% - 0.75rem);min-width:140px;display:flex;">${makeGauge('Conformité', avgConf, 'conf', 'conf')}</div>
        <div style="flex:1 1 calc(20% - 0.75rem);min-width:140px;display:flex;">${makeGauge('Performance', avgPerf, 'perf', 'perf')}</div>
        <div style="flex:1 1 calc(20% - 0.75rem);min-width:140px;display:flex;">${makeGauge('Complexité', avgComp, 'comp', 'comp')}</div>
        <div style="flex:2 1 calc(40% - 0.75rem);min-width:280px;display:flex;">${riskBarChart}</div>
    </div>
    ${trendChartHtml}
    ${tauxBarChart}
    <h3 style="margin-bottom:0.5rem;font-size:0.82rem;font-weight:700;">Graphiques par Sous-activité ${dbc.selected ? `<span style="font-size:0.72rem;font-weight:400;color:var(--text-muted);">— ${(dbc.mode === 'prestataire' ? 'Prestataire' : 'Secteur')} : <strong style="color:#1d4ed8;">${grpAgg[dbc.selected]?.label || '—'}</strong></span>` : ''}</h3>
    ${saBarChartsSection || `<div class="text-center" style="padding:1rem;color:var(--text-muted);font-style:italic;font-size:0.85rem;">Sélectionnez une barre dans le graphique « Taux » ci-dessus pour afficher les graphiques par sous-activité.</div>`}
    ${indAnalysis}`;
}

function printPage(startId) {
    const aac = APP_STATE.data.aac || {};
    const headerHtml = `<div class="print-header" style="display:flex;align-items:center;gap:1rem;border-bottom:2px solid #1a365d;padding-bottom:0.5rem;margin-bottom:1rem;">
        ${aac.logo_data ? `<img src="${aac.logo_data}" style="height:50px;">` : ''}
        <div style="flex:1;">
            <div style="font-weight:700;font-size:1rem;color:#1a365d;">${aac.nom || "Autorité de l'Aviation Civile"}</div>
            <div style="font-size:0.8rem;color:#555;">${aac.ville || ''} ${aac.etat || ''}</div>
        </div>
        <div style="text-align:right;font-size:0.75rem;color:#888;">
            <div>${new Date().toLocaleDateString()}</div>
            <div>${aac.sigle || 'AAC'} - Profil de Risque</div>
        </div>
    </div>`;
    const startEl = document.getElementById(startId);
    if (!startEl) return;
    // Expand all accordions before printing
    const container = startEl.parentElement;
    container.querySelectorAll('.accordion-header').forEach(h => h.classList.add('expanded'));
    container.querySelectorAll('.accordion-body').forEach(b => b.classList.add('expanded'));
    container.querySelectorAll('[onclick*="toggleAccordion"]').forEach(btn => btn.classList.add('expanded'));
    // Collect all content from startEl onwards (skip sub-nav)
    let printContent = '';
    let el = startEl;
    while (el) { printContent += el.outerHTML; el = el.nextElementSibling; }
    const printWin = window.open('', '_blank');
    const styles = Array.from(document.querySelectorAll('link[rel="stylesheet"], style')).map(s => s.outerHTML).join('');
    printWin.document.write(`<!DOCTYPE html><html><head><meta charset="utf-8"><title>${t('print')}</title>${styles}
        <style>
            * { -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; color-adjust: exact !important; }
            @media print { @page { margin: 15mm; } }
            body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; padding: 1rem; margin: 0; color: #1e293b; }
            .print-header { page-break-after: avoid; }
            .filters-bar, .page-header button, .filter-actions { display:none !important; }
            .stat-card, .chart-card, .card { break-inside: avoid; }
            .accordion-body { display:block !important; max-height:none !important; overflow:visible !important; }
            table { width:100% !important; }
        </style>
    </head><body>${headerHtml}${printContent}</body></html>`);
    printWin.document.close();
    printWin.onload = () => { printWin.print(); };
}

async function exportProfilsPDF() {
    const f = window._profilFilters;
    const params = new URLSearchParams();
    if (f.domaine) params.set('domaine', f.domaine);
    if (f.secteur) params.set('secteur', f.secteur);
    if (f.prestataire) params.set('prestataire', f.prestataire);
    if (f.search) params.set('search', f.search);
    try {
        const token = localStorage.getItem('pr_token');
        const res = await fetch(`${MODULE_API}/profils/export-pdf?${params}`, { headers: { Authorization: `Bearer ${token}` } });
        if (!res.ok) throw new Error('Export failed');
        const blob = await res.blob();
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = 'profils_risque.pdf';
        a.click();
        URL.revokeObjectURL(a.href);
    } catch (e) { showToast(e.message, 'error'); }
}

async function exportProfilsWord() {
    const f = window._profilFilters;
    const params = new URLSearchParams();
    if (f.domaine) params.set('domaine', f.domaine);
    if (f.secteur) params.set('secteur', f.secteur);
    if (f.prestataire) params.set('prestataire', f.prestataire);
    if (f.search) params.set('search', f.search);
    try {
        const token = localStorage.getItem('pr_token');
        const res = await fetch(`${MODULE_API}/profils/export-word?${params}`, { headers: { Authorization: `Bearer ${token}` } });
        if (!res.ok) throw new Error('Export failed');
        const blob = await res.blob();
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = 'profils_risque.docx';
        a.click();
        URL.revokeObjectURL(a.href);
    } catch (e) { showToast(e.message, 'error'); }
}

// ══════════════════════════════════════
//  EVALUATIONS (with filters, accordion details, latest+drafts only)
// ══════════════════════════════════════
window._evalFilters = { domaine: '', secteur: '', statut: '', search: '' };

// Helper: get only latest validated + all drafts per prestataire
function getLatestEvals(evals) {
    const latestValidated = {};
    const drafts = [];
    // In-progress statuses (workflow Phase 4 — Chap. 4 §4.2.2.f) treated like drafts.
    const IN_PROGRESS = new Set(['brouillon', 'soumis_directeur', 'renvoyee', 'acceptee', 'cloturee', 'rejetee']);
    evals.forEach(ev => {
        if (IN_PROGRESS.has(ev.statut)) { drafts.push(ev); return; }
        if (ev.statut === 'valide') {
            const key = ev.prestataire_id;
            if (!latestValidated[key] || new Date(ev.date_validation || ev.date) > new Date(latestValidated[key].date_validation || latestValidated[key].date)) {
                latestValidated[key] = ev;
            }
        }
    });
    return [...Object.values(latestValidated), ...drafts];
}

// Helper: build synthesis accordion HTML for an evaluation
function buildSynthesisAccordion(ev, accPrefix) {
    const D = APP_STATE.data;
    const sect = (D.secteurs || []).find(s => s.id === ev.secteur_id);
    const sas = (D.sousActivites || []).filter(sa => sa.secteur_id === ev.secteur_id);
    const g = ev.resultats?.global || {};
    // Cycle CSRBO = CSn * csnMod (from global risk)
    const csn = parseInt(sect?.csn || 24);
    const csnMod = g.globalRisk?.csnMod || 1;
    const csrbo = g.csrbo || Math.round(csn * csnMod);

    // Global IDS (uppercase)
    const idsG = g.ids_g || g.safetyIndex?.val || '-';
    const riskLabel = g.globalRisk?.label || '-';
    const riskDesc = g.globalRisk?.risk || '-';
    const intensity = g.globalRisk?.intensity || getIntensityLabel(csnMod);

    let globalHtml = `<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:0.5rem;padding:0.5rem 0;">
        <div class="detail-item"><label>IDC</label><span class="badge">${g.idc_g || '-'}</span></div>
        <div class="detail-item"><label>IDP</label><span class="badge">${g.idp_g || '-'}</span></div>
        <div class="detail-item"><label>IDS</label><span class="badge">${idsG}</span></div>
        <div class="detail-item"><label>IDE</label><span class="badge">${g.ide_g || '-'}</span></div>
        <div class="detail-item"><label>Index Risque</label><span class="badge ${getRiskBadgeClass(riskDesc)}">${riskLabel}</span></div>
        <div class="detail-item"><label>Intensité</label><span>${intensity}</span></div>
        <div class="detail-item"><label>Cycle (CSRBO)</label><span style="font-weight:700;color:var(--primary);">${csrbo} ${t('months')}</span></div>
    </div>`;
    if (idsG === 'Incohérant') {
        globalHtml += `<div style="background:#fff3cd;border:1px solid #ffc107;border-radius:6px;padding:0.5rem;margin-top:0.3rem;font-size:0.82rem;color:#856404;">⚠ ${t('incoherent_msg')}</div>`;
    }

    let saHtml = '';
    sas.forEach(sa => {
        const saRes = ev.resultats?.sousActivites?.[sa.id] || {};
        // New format: ids_s (lowercase), risk (e.g. "2b"), freq
        const idsS = saRes.ids_s || saRes.safetyIndex?.val || '-';
        const saRiskLabel = saRes.risk || saRes.globalRisk?.label || '-';
        const saRiskDesc = saRes.risk_desc || saRes.globalRisk?.risk || '-';
        const saFreq = saRes.freq || saRes.globalRisk?.freq || '-';

        saHtml += `<div style="display:flex;flex-wrap:wrap;gap:0.5rem;padding:0.4rem 0;border-bottom:1px solid var(--border);font-size:0.82rem;">
            <span style="min-width:200px;font-weight:600;">${sa.code} - ${sa.nom}</span>
            <span>idc: ${saRes.idc_s || '-'}</span>
            <span>idp: ${saRes.idp_s || '-'}</span>
            <span>ids: ${idsS}</span>
            <span>ide: ${saRes.ide_s || '-'}</span>
            <span class="badge ${getRiskBadgeClass(saRiskDesc)}" style="font-size:0.75rem;">${saRiskLabel}</span>
            <span style="margin-left:auto;font-weight:600;">${saFreq !== '-' ? saFreq + 'x / cycle' : '-'}</span>
        </div>`;
        if (idsS === 'Incohérant') {
            saHtml += `<div style="background:#fff3cd;border-radius:4px;padding:0.25rem 0.5rem;font-size:0.75rem;color:#856404;">⚠ ${t('incoherent_msg')}</div>`;
        }
    });

    const gId = `${accPrefix}_global`;
    const sId = `${accPrefix}_sa`;
    return `<div class="accordion-container" style="margin-top:0.5rem;">
        <div class="accordion-item acc-level-2">
            <div class="accordion-header" data-acc-id="${gId}" onclick="toggleAccordion('${gId}')">
                <span class="chevron">${ICONS.chevron}</span>
                <span class="acc-title">Synthèse Globale</span>
            </div>
            <div class="accordion-body" id="acc-body-${gId}">${globalHtml}</div>
        </div>
        <div class="accordion-item acc-level-2">
            <div class="accordion-header" data-acc-id="${sId}" onclick="toggleAccordion('${sId}')">
                <span class="chevron">${ICONS.chevron}</span>
                <span class="acc-title">Synthèse par Sous-activité</span>
                <span class="acc-count">${sas.length}</span>
            </div>
            <div class="accordion-body" id="acc-body-${sId}">${saHtml || t('no_data')}</div>
        </div>
    </div>`;
}

function renderEvaluations() {
    const D = APP_STATE.data;
    const sub = APP_STATE.currentSub;
    const userRole = APP_STATE.user?.role;

    if (sub === 'evaluations_validees' || sub === 'resultats') return renderEvalResults();

    // Default sub is eval_indicateurs — "Évaluations en cours" : drafts only
    const canCreate = userRole === 'Administrateur' || userRole === 'Evaluateur';
    const f = window._evalFilters;

    // Show all non-validated evaluations: drafts, submitted to director, returned
    const IN_PROGRESS_STATUTS = ['brouillon', 'soumis_directeur', 'renvoyee', 'acceptee', 'cloturee', 'rejetee'];
    let evals = getLatestEvals((D.evaluations || []).filter(e => IN_PROGRESS_STATUTS.includes(e.statut)));

    // Apply filters
    evals = evals.filter(ev => {
        const prest = (D.prestataires || []).find(p => p.id === ev.prestataire_id);
        const sect = (D.secteurs || []).find(s => s.id === ev.secteur_id);
        const dom = sect ? (D.domaines || []).find(d => d.id === sect.domaine_id) : null;
        if (f.domaine && dom?.id !== f.domaine) return false;
        if (f.secteur && sect?.id !== f.secteur) return false;
        if (f.search && !(prest?.nom || '').toLowerCase().includes(f.search.toLowerCase())) return false;
        return true;
    });

    const filtersHtml = `
    <div class="filters-bar">
        <div class="filters-row">
            <div class="filter-group">
                <label>${t('domain')}</label>
                <select onchange="window._evalFilters.domaine=this.value;renderPage();">
                    <option value="">${t('all_domains')}</option>
                    ${(D.domaines||[]).map(d => `<option value="${d.id}" ${f.domaine===d.id?'selected':''}>${d.code}</option>`).join('')}
                </select>
            </div>
            <div class="filter-group">
                <label>${t('sector')}</label>
                <select onchange="window._evalFilters.secteur=this.value;renderPage();">
                    <option value="">${t('all_sectors')}</option>
                    ${(D.secteurs||[]).map(s => `<option value="${s.id}" ${f.secteur===s.id?'selected':''}>${s.code}</option>`).join('')}
                </select>
            </div>
            <div class="filter-group filter-search">
                <label>${t('search')}</label>
                <input type="text" id="pr-eval-search" placeholder="${t('search')}" value="${f.search}" oninput="_pesSearchInput(this, () => { window._evalFilters.search=document.getElementById('pr-eval-search').value; renderPage(); })">
            </div>
            <div class="filter-actions">
                <button class="btn btn-outline btn-sm" title="${t('reset_filters')}" onclick="window._evalFilters={domaine:'',secteur:'',statut:'',search:''};renderPage();">${ICONS.refresh}</button>
            </div>
        </div>
    </div>`;

    const rows = evals.map((ev, idx) => {
        const prest = (D.prestataires || []).find(p => p.id === ev.prestataire_id);
        const sect = (D.secteurs || []).find(s => s.id === ev.secteur_id);
        const sas = (D.sousActivites || []).filter(sa => sa.secteur_id === ev.secteur_id);
        const statusMap = {
            brouillon:        { cls: 'badge-draft',     lbl: t('draft'),                 color: '#6b7280' },
            soumis_directeur: { cls: 'badge-warning',   lbl: 'Soumis à la Validation',   color: '#d97706' },
            renvoyee:         { cls: 'badge-danger',    lbl: 'Renvoyée',                 color: '#dc2626' },
            acceptee:         { cls: 'badge-info',      lbl: 'Acceptée',                 color: '#0ea5e9' },
            cloturee:         { cls: 'badge-info',      lbl: 'Clôturée',                 color: '#2563eb' },
            rejetee:          { cls: 'badge-danger',    lbl: 'Rejetée',                  color: '#b91c1c' }
        };
        const sm = statusMap[ev.statut] || statusMap.brouillon;
        const statusClass = sm.cls;
        const statusLabel = sm.lbl;
        const statusColor = sm.color;
        const g = ev.resultats?.global || {};

        // Completeness indicators for each type
        const confInds = (D.indConf || []).filter(i => i.secteur_id === ev.secteur_id && i.actif !== false);
        const perfInds = (D.indPerf || []).filter(i => i.actif !== false);
        const compInds = (D.indComplex || []).filter(i => i.actif !== false && sas.some(sa => sa.id === i.sous_activite_id));
        const confCount = Object.keys(ev.notes_conf || {}).filter(k => ev.notes_conf[k] > 0).length;
        const perfCount = Object.keys(ev.notes_perf || {}).filter(k => ev.notes_perf[k] > 0).length;
        const compCount = Object.keys(ev.notes_comp || {}).filter(k => ev.notes_comp[k] > 0).length;
        const confTotal = confInds.length * sas.length;
        const perfTotal = perfInds.length;
        const compTotal = compInds.length;

        // Summary row with 3 indicator badges
        const confPct = confTotal > 0 ? Math.round(confCount / confTotal * 100) : 0;
        const perfPct = perfTotal > 0 ? Math.round(perfCount / perfTotal * 100) : 0;
        const compPct = compTotal > 0 ? Math.round(compCount / compTotal * 100) : 0;

        const renvoiBlock = (ev.statut === 'renvoyee' && (ev.commentaire_directeur || '').trim())
            ? `<div style="background:#fee2e2;border-left:4px solid #dc2626;border-radius:6px;padding:0.5rem 0.75rem;margin-bottom:0.75rem;">
                <div style="font-weight:700;color:#991b1b;font-size:0.82rem;">↩ Renvoyée pour prise en compte des observations</div>
                <div style="font-size:0.78rem;color:#7f1d1d;margin-top:0.15rem;">${ev.date_revue_directeur ? 'Le ' + formatDate(ev.date_revue_directeur) : ''}</div>
                <div style="font-size:0.85rem;margin-top:0.4rem;white-space:pre-wrap;color:#7f1d1d;">${_genEsc(ev.commentaire_directeur)}</div>
            </div>` : '';
        const detailHtml = `<div style="padding:0.75rem;font-size:0.85rem;">
            ${renvoiBlock}
            <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:0.75rem;margin-bottom:0.75rem;">
                <div class="eval-summary-box" style="padding:0.5rem;background:var(--bg);border-radius:6px;border-left:3px solid #3182ce;">
                    <div style="font-weight:600;color:#3182ce;margin-bottom:0.25rem;">${t('conformity')}</div>
                    <div>Taux: ${g.tauxConf !== undefined ? (g.tauxConf*100).toFixed(1)+'%' : '-'} | IDC: ${g.idc_g || '-'}</div>
                    <div style="font-size:0.75rem;color:var(--text-muted);">${confCount}/${confTotal} (${confPct}%)</div>
                </div>
                <div class="eval-summary-box" style="padding:0.5rem;background:var(--bg);border-radius:6px;border-left:3px solid #059669;">
                    <div style="font-weight:600;color:#059669;margin-bottom:0.25rem;">${t('performance')}</div>
                    <div>Taux: ${g.tauxPerf !== undefined ? (g.tauxPerf*100).toFixed(1)+'%' : '-'} | IDP: ${g.idp_g || '-'}</div>
                    <div style="font-size:0.75rem;color:var(--text-muted);">${perfCount}/${perfTotal} (${perfPct}%)</div>
                </div>
                <div class="eval-summary-box" style="padding:0.5rem;background:var(--bg);border-radius:6px;border-left:3px solid #d97706;">
                    <div style="font-weight:600;color:#d97706;margin-bottom:0.25rem;">${t('complexity')}</div>
                    <div>Taux: ${g.tauxComp !== undefined ? (g.tauxComp*100).toFixed(1)+'%' : '-'} | IDE: ${g.ide_g || '-'}</div>
                    <div style="font-size:0.75rem;color:var(--text-muted);">${compCount}/${compTotal} (${compPct}%)</div>
                </div>
            </div>
        </div>`;

        const accId = `eval_all_${idx}`;
        return `<div class="card" style="margin-bottom:0.5rem;padding:0.5rem 1rem;border-left:4px solid ${statusColor};background:linear-gradient(90deg, ${statusColor}14 0%, var(--bg-card) 35%);">
            <div style="display:flex;align-items:center;gap:0.5rem;flex-wrap:wrap;">
                <strong>${prest?.nom || '-'}</strong>
                <span class="text-muted">- ${sect?.nom || '-'}</span>
                <span class="badge ${statusClass}" style="margin-left:auto;background:${statusColor}22;color:${statusColor};border:1px solid ${statusColor}55;">${statusLabel}</span>
                <span class="date-cell">${formatDate(ev.date_validation || ev.date)}</span>
                <button class="btn-icon" onclick="openEvalDetail('${ev.id}')" title="${t('edit')}">${ICONS.edit}</button>
                ${ev.statut === 'brouillon' && canCreate ?
                    `<button class="btn-icon danger" onclick="deleteEval('${ev.id}')" title="${t('delete')}">${ICONS.trash}</button>` : ''}
                <button class="btn-icon" onclick="toggleAccordion('${accId}')" title="Détails">${ICONS.chevron}</button>
            </div>
            <div class="accordion-body" id="acc-body-${accId}">${detailHtml}</div>
        </div>`;
    }).join('');

    return `
    <div class="page-header" id="printStart_eval">
        <h2>${t('evaluations_en_cours')}</h2>
        <div class="flex gap-1">
            <button class="btn btn-primary btn-sm" onclick="expandCollapseAll('evalContainer',true)">${t('expand_all')}</button>
            <button class="btn btn-primary btn-sm" onclick="expandCollapseAll('evalContainer',false)">${t('collapse_all')}</button>
            <button class="btn btn-primary btn-sm" onclick="printPage('printStart_eval')">${ICONS.print} ${t('print')}</button>
            ${canCreate ? `<button class="btn btn-primary" onclick="openNewEvalModal()">${ICONS.plus} ${t('new_eval')}</button>` : ''}
        </div>
    </div>
    ${filtersHtml}
    <div class="results-info">${t('results_count', evals.length)}</div>
    <div id="evalContainer">${rows || `<div class="text-center" style="padding:2rem;">${t('no_data')}</div>`}</div>`;
}

function renderEvalResults() {
    const D = APP_STATE.data;
    const f = window._evalFilters;
    let validEvals = getLatestEvals((D.evaluations || []).filter(e => e.statut === 'valide'));

    // Apply filters
    validEvals = validEvals.filter(ev => {
        const prest = (D.prestataires || []).find(p => p.id === ev.prestataire_id);
        const sect = (D.secteurs || []).find(s => s.id === ev.secteur_id);
        const dom = sect ? (D.domaines || []).find(d => d.id === sect.domaine_id) : null;
        if (f.domaine && dom?.id !== f.domaine) return false;
        if (f.secteur && sect?.id !== f.secteur) return false;
        if (f.search && !(prest?.nom || '').toLowerCase().includes(f.search.toLowerCase())) return false;
        return true;
    });

    const filtersHtml = `
    <div class="filters-bar">
        <div class="filters-row">
            <div class="filter-group">
                <label>${t('domain')}</label>
                <select onchange="window._evalFilters.domaine=this.value;renderPage();">
                    <option value="">${t('all_domains')}</option>
                    ${(D.domaines||[]).map(d => `<option value="${d.id}" ${f.domaine===d.id?'selected':''}>${d.code}</option>`).join('')}
                </select>
            </div>
            <div class="filter-group">
                <label>${t('sector')}</label>
                <select onchange="window._evalFilters.secteur=this.value;renderPage();">
                    <option value="">${t('all_sectors')}</option>
                    ${(D.secteurs||[]).map(s => `<option value="${s.id}" ${f.secteur===s.id?'selected':''}>${s.code}</option>`).join('')}
                </select>
            </div>
            <div class="filter-group filter-search">
                <label>${t('search')}</label>
                <input type="text" id="pr-eval-search" placeholder="${t('search')}" value="${f.search}" oninput="_pesSearchInput(this, () => { window._evalFilters.search=document.getElementById('pr-eval-search').value; renderPage(); })">
            </div>
            <div class="filter-actions">
                <button class="btn btn-outline btn-sm" title="${t('reset_filters')}" onclick="window._evalFilters={domaine:'',secteur:'',statut:'',search:''};renderPage();">${ICONS.refresh}</button>
            </div>
        </div>
    </div>`;

    const rows = validEvals.map((ev, idx) => {
        const prest = (D.prestataires || []).find(p => p.id === ev.prestataire_id);
        const sect = (D.secteurs || []).find(s => s.id === ev.secteur_id);
        const g = ev.resultats?.global || {};
        const risk = g.globalRisk || {};
        const csrbo = g.csrbo || Math.round((parseInt(sect?.csn || 24)) * (risk.csnMod || 1));
        const accId = 'res_' + idx;

        // ── Cycle dates (Début / Fin) ──
        const _m1Role = getM1Role();
        const _canEditCycle = (_m1Role === 'Validateur' || _m1Role === 'Administrateur');
        const debut = (ev.date_debut_cycle || '').slice(0, 10);
        let fin = (ev.date_fin_cycle || '').slice(0, 10);
        // Auto-derive Fin = Début + csrbo months when not yet set
        if (debut && !fin && csrbo) {
            const dt = new Date(debut + 'T00:00:00');
            if (!isNaN(dt.getTime())) {
                dt.setMonth(dt.getMonth() + parseInt(csrbo || 0));
                fin = dt.toISOString().slice(0, 10);
            }
        }
        // Reminder level: red if fin < +1 month, orange if fin < +2 months
        let reminderLevel = null;
        if (fin) {
            const today = new Date(); today.setHours(0,0,0,0);
            const dFin = new Date(fin + 'T00:00:00');
            const m1 = new Date(today); m1.setMonth(m1.getMonth() + 1);
            const m2 = new Date(today); m2.setMonth(m2.getMonth() + 2);
            if (dFin <= m1) reminderLevel = 'red';
            else if (dFin <= m2) reminderLevel = 'orange';
        }
        const reminderColor = reminderLevel === 'red' ? '#dc2626' : (reminderLevel === 'orange' ? '#d97706' : null);
        const reminderText = reminderLevel === 'red'
            ? '⚠ Réévaluation requise (moins d\'un mois avant fin de cycle)'
            : (reminderLevel === 'orange' ? '⏰ Réévaluation à prévoir (moins de 2 mois avant fin de cycle)' : '');
        const reminderBanner = reminderColor
            ? `<div style="background:${reminderColor}14;border-left:4px solid ${reminderColor};border-radius:6px;padding:0.4rem 0.7rem;margin:0.4rem 0;color:${reminderColor};font-size:0.82rem;font-weight:600;">${reminderText}</div>`
            : '';
        const reevalBtnStyle = reminderColor
            ? `background:${reminderColor};border-color:${reminderColor};color:#fff;`
            : '';
        const reevalBtnClass = reminderColor ? 'btn btn-sm' : 'btn btn-outline btn-sm';
        const dInputStyle = 'padding:0.18rem 0.4rem;font-size:0.78rem;border:1px solid var(--border);border-radius:4px;background:var(--bg-card);';
        const dInputAttrs = _canEditCycle ? '' : 'readonly';

        return `<div class="card" style="margin-bottom:0.5rem;padding:0.5rem 1rem;">
            <div style="display:flex;align-items:center;gap:0.5rem;flex-wrap:wrap;">
                <strong>${prest?.nom || '-'}</strong>
                <span class="text-muted">- ${sect?.nom || '-'}</span>
                <span class="badge ${getRiskBadgeClass(risk.risk)}" style="margin-left:auto;">${risk.label || '-'}</span>
                <span style="font-weight:700;color:var(--primary);">${csrbo} ${t('months')}</span>
                <span class="date-cell">${formatDate(ev.date_validation || ev.date)}</span>
                <button class="btn-icon" onclick="openEvalDetail('${ev.id}')" title="Consulter les indicateurs et notes">${ICONS.eye}</button>
                <button class="btn-icon" onclick="exportEvalReport('${ev.id}','word')" title="Exporter Word">${ICONS.word}</button>
                <button class="btn-icon" onclick="exportEvalReport('${ev.id}','pdf')" title="Exporter PDF">${ICONS.download}</button>
                ${isM1Admin() ? `<button class="btn-icon danger" onclick="deleteEval('${ev.id}')" title="${t('delete')}">${ICONS.trash}</button>` : ''}
                <button class="btn-icon" onclick="toggleAccordion('${accId}')" title="${t('synthesis') || 'Synthèse'}">${ICONS.chevron}</button>
            </div>
            ${reminderBanner}
            <div style="display:flex;flex-wrap:wrap;gap:0.5rem;margin-top:0.4rem;padding-top:0.4rem;border-top:1px dashed var(--border);font-size:0.78rem;align-items:center;">
                <label style="display:flex;align-items:center;gap:0.3rem;color:var(--text-muted);white-space:nowrap;">
                    <span style="white-space:nowrap;">Début Cycle :</span>
                    <input type="date" value="${debut}" ${dInputAttrs}
                        onchange="updateCycleDate('${ev.id}','debut',this.value,${csrbo || 0})"
                        style="${dInputStyle}">
                </label>
                <label style="display:flex;align-items:center;gap:0.3rem;color:var(--text-muted);white-space:nowrap;">
                    <span style="white-space:nowrap;">Fin Cycle :</span>
                    <input type="date" value="${fin}" ${dInputAttrs}
                        onchange="updateCycleDate('${ev.id}','fin',this.value,${csrbo || 0})"
                        style="${dInputStyle}">
                </label>
                <button class="${reevalBtnClass}" style="${reevalBtnStyle}margin-left:auto;" onclick="reevaluerEval('${ev.id}')">↻ Réévaluer</button>
            </div>
            <div class="accordion-body" id="acc-body-${accId}">${buildSynthesisAccordion(ev, accId)}</div>
        </div>`;
    }).join('');

    return `
    <div class="page-header" id="printStart_results"><h2>${t('evaluations_validees')}</h2>
        <div class="flex gap-1">
            <button class="btn btn-primary btn-sm" onclick="expandCollapseAll('resultsContainer',true)">${t('expand_all')}</button>
            <button class="btn btn-primary btn-sm" onclick="expandCollapseAll('resultsContainer',false)">${t('collapse_all')}</button>
            <button class="btn btn-primary btn-sm" onclick="printPage('printStart_results')">${ICONS.print} ${t('print')}</button>
        </div>
    </div>
    ${filtersHtml}
    <div class="results-info">${t('results_count', validEvals.length)}</div>
    <div id="resultsContainer">${rows || `<div class="text-center" style="padding:2rem;">${t('no_data')}</div>`}</div>`;
}

// Export evaluation report (Word/PDF following Modèle de Rapport)
async function exportEvalReport(evalId, format) {
    try {
        const token = localStorage.getItem('pr_token');
        const res = await fetch(`${MODULE_API}/evaluations/${evalId}/rapport-${format}`, { headers: { Authorization: `Bearer ${token}` } });
        if (!res.ok) throw new Error('Export failed');
        const blob = await res.blob();
        const a = document.createElement('a'); a.href = URL.createObjectURL(blob);
        a.download = `rapport_evaluation.${format === 'word' ? 'docx' : 'pdf'}`; a.click();
    } catch (e) { showToast(e.message, 'error'); }
}

// Helper to compute global taux
function calculateTauxGlobal(ev, type, inds, sas) {
    if (type === 'conf') {
        let total = 0, count = 0;
        sas.forEach(sa => {
            inds.forEach(ind => {
                const key = `${sa.id}_${ind.id}`;
                if (ev.notes_conf?.[key]) { total += ev.notes_conf[key]; count++; }
            });
        });
        return count > 0 ? (total / (count * 3)) : 0;
    }
    return 0;
}

async function openNewEvalModal() {
    const D = APP_STATE.data;
    const prestataires = (D.prestataires || []).filter(p => p.actif !== false && p.actif !== 0);
    const secteurs = D.secteurs || [];

    showModal(t('new_eval'), `
        <div class="form-group">
            <label>${t('provider')}</label>
            <select id="evalPrestId">
                <option value="">${t('select_option')}</option>
                ${prestataires.map(p => `<option value="${p.id}" data-secteur="${p.secteur_id}">${p.nom} (${p.trigramme || ''})</option>`).join('')}
            </select>
        </div>
        <div class="form-group">
            <label>${t('sector')}</label>
            <select id="evalSectId">
                <option value="">${t('select_option')}</option>
                ${secteurs.map(s => `<option value="${s.id}">${s.nom} (${s.code})</option>`).join('')}
            </select>
        </div>
    `, `<button class="btn btn-outline" onclick="closeModal()">${t('cancel')}</button>
        <button class="btn btn-primary" onclick="createEval()">${t('add')}</button>`);

    document.getElementById('evalPrestId').addEventListener('change', function() {
        const opt = this.selectedOptions[0];
        const sectId = opt?.dataset?.secteur;
        if (sectId) document.getElementById('evalSectId').value = sectId;
    });
}

async function createEval() {
    const prestId = document.getElementById('evalPrestId').value;
    const sectId = document.getElementById('evalSectId').value;
    if (!prestId || !sectId) { showToast('Selectionnez un prestataire et un secteur', 'error'); return; }
    const prest = APP_STATE.data.prestataires.find(p => p.id === prestId);
    try {
        await api(`${MODULE_API}/evaluations`, {
            method: 'POST',
            body: JSON.stringify({
                prestataire_id: prestId, secteur_id: sectId,
                domaine_id: prest?.domaine_id || '', statut: 'brouillon',
                notes_conf: {}, notes_perf: {}, notes_comp: {}, resultats: {}
            })
        });
        closeModal();
        await loadAllData();
        renderPage();
        showToast(t('draft_saved'));
    } catch (e) { showToast(e.message, 'error'); }
}

function openEvalDetail(evalId) {
    const D = APP_STATE.data;
    const ev = (D.evaluations || []).find(e => e.id === evalId);
    if (!ev) return;
    const prest = (D.prestataires || []).find(p => p.id === ev.prestataire_id);
    const sect = ((D._rawSecteurs || D.secteurs) || []).find(s => s.id === ev.secteur_id);
    // Use the raw (unfiltered) sub-activity list so designated evaluators outside
    // the eval's domain still see the full structure on Conformité / Complexité tabs.
    const sas = ((D._rawSousActivites || D.sousActivites) || []).filter(sa => sa.secteur_id === ev.secteur_id);
    const indices = D.indices || {};
    const canEditDomain = APP_STATE.allowedSecteurs === null || (APP_STATE.allowedSecteurs || []).includes(ev.secteur_id);
    // Consolidation override: when active, indicators stay editable even if soumis_directeur
    // After save, a "consolidation_locked" flag forces read-only regardless of statut.
    const _consolKey = 'pr_consol_' + evalId;
    const _consolLockKey = 'pr_consol_locked_' + evalId;
    const _consolActive = !!localStorage.getItem(_consolKey);
    const _consolLocked = !!localStorage.getItem(_consolLockKey);
    const isReadonly = ['valide', 'cloturee', 'rejetee'].includes(ev.statut)
        || (APP_STATE.user?.role === 'Consultation')
        || !canEditDomain
        || (['soumis_directeur', 'acceptee'].includes(ev.statut) && !_consolActive)
        || (_consolLocked && !_consolActive);

    // ── Multi-evaluator: validator vs designated evaluator ──
    const currentUserId = APP_STATE.user?.id || '';
    const m1Role = getM1Role();
    const isValidator = (m1Role === 'Validateur' || m1Role === 'Administrateur');
    if (!ev.evaluateurs_designes || !Array.isArray(ev.evaluateurs_designes)) ev.evaluateurs_designes = [];
    if (!ev.notes_per_evaluator || typeof ev.notes_per_evaluator !== 'object') ev.notes_per_evaluator = {};
    if (!ev.notes_per_evaluator.perf) ev.notes_per_evaluator.perf = {};
    if (!ev.notes_per_evaluator.comp) ev.notes_per_evaluator.comp = {};
    if (!ev.notes_per_evaluator_draft || typeof ev.notes_per_evaluator_draft !== 'object') ev.notes_per_evaluator_draft = {};
    if (!ev.notes_per_evaluator_draft.perf) ev.notes_per_evaluator_draft.perf = {};
    if (!ev.notes_per_evaluator_draft.comp) ev.notes_per_evaluator_draft.comp = {};
    const isDesignated = (ev.evaluateurs_designes || []).includes(currentUserId);
    const isDraftMode = isDesignated && !isValidator; // designated evaluator who is not validator → private brouillon

    // Store active tab for this modal — default to "Généralités"
    if (!window._evalDetailTab) window._evalDetailTab = 'generalites';

    // Helper to render criteria rows with color coding
    function renderEvalCriteria(ind, isComplexity) {
        const rows = [];
        if (ind.c1) {
            const cls = isComplexity ? 'criteria-score-1-good' : 'criteria-score-1-bad';
            rows.push(`<div class="eval-criteria-row ${cls}"><span class="cr-score">1</span><span class="cr-text">${ind.c1}</span></div>`);
        }
        if (ind.c2) {
            rows.push(`<div class="eval-criteria-row criteria-score-2-mid"><span class="cr-score">2</span><span class="cr-text">${ind.c2}</span></div>`);
        }
        if (ind.c3) {
            const cls = isComplexity ? 'criteria-score-3-bad' : 'criteria-score-3-good';
            rows.push(`<div class="eval-criteria-row ${cls}"><span class="cr-score">3</span><span class="cr-text">${ind.c3}</span></div>`);
        }
        return rows.length ? `<div class="eval-criteria-list">${rows.join('')}</div>` : '';
    }

    // Helper to render one indicator card with criteria + score buttons
    // For Perf/Comp the scoring rules differ per role:
    //   - Validator: clicks set the FINAL note (notes_perf/notes_comp) AND sees each evaluator's note
    //   - Designated evaluator (non-validator): clicks set ONLY their own slot in notes_per_evaluator
    //   - Other users: read-only view of the final note
    function renderEvalIndicator(ind, noteField, noteKey, isComplexity) {
        const isPerfOrComp = (noteField === 'notes_perf' || noteField === 'notes_comp');
        const slot = (noteField === 'notes_perf') ? 'perf' : (noteField === 'notes_comp' ? 'comp' : null);
        let note = 0;
        let writeMode = 'final'; // 'final' (notes_perf/notes_comp) | 'evaluator' (notes_per_evaluator)
        let canScore = !isReadonly;

        if (isPerfOrComp && slot) {
            if (isValidator) {
                note = ev[noteField]?.[noteKey] || 0;
                writeMode = 'final';
            } else if (isDesignated) {
                // Private draft: each evaluator sees only their own notes (not visible to validator/admin)
                // If already submitted (published), show the published value and lock editing.
                const publishedNote = ev.notes_per_evaluator[slot]?.[currentUserId]?.[noteKey] || 0;
                const draftNote = ev.notes_per_evaluator_draft[slot]?.[currentUserId]?.[noteKey] || 0;
                if (publishedNote > 0) {
                    note = publishedNote;
                    canScore = false; // already submitted — read-only for this evaluator
                } else {
                    note = draftNote;
                    writeMode = 'evaluator_draft';
                }
            } else {
                // Not validator, not designated → read-only of final note
                note = ev[noteField]?.[noteKey] || 0;
                canScore = false;
            }
        } else {
            // Conformity: only Validateur/Administrateur can score (§4.2.2.c — chef service)
            note = ev[noteField]?.[noteKey] || 0;
            if (!isValidator) canScore = false;
        }

        // For validator on Perf/Comp: status badge + line of evaluators' individual notes
        let evalsLine = '';
        if (isValidator && isPerfOrComp && slot && (ev.evaluateurs_designes || []).length) {
            const compiled = compileIndicatorStatus(slot, noteKey);
            const badgeMap = {
                consensus: { color:'#059669', txt:'Consensus' },
                discuss:   { color:'#d97706', txt:'À discuter (majorité)' },
                reevaluate:{ color:'#dc2626', txt:'À réévaluer' },
                pending:   { color:'#6b7280', txt:'En attente' }
            };
            const b = badgeMap[compiled.status] || badgeMap.pending;
            const badge = `<span style="background:${b.color}20;color:${b.color};border:1px solid ${b.color}55;border-radius:4px;padding:0.05rem 0.4rem;font-size:0.7rem;font-weight:700;margin-right:0.5rem;">${b.txt}</span>`;
            const items = ev.evaluateurs_designes.map(uid => {
                const u = (D.users || []).find(x => x.id === uid) || {};
                const name = (`${u.prenom || ''} ${u.nom || ''}`.trim()) || u.nom_utilisateur || u.email || uid;
                const n = ev.notes_per_evaluator[slot]?.[uid]?.[noteKey];
                return `<span style="margin-right:0.65rem;">${_escapeHtml(name)}: <strong>${n || '-'}</strong></span>`;
            }).join('');
            evalsLine = `<div style="font-size:0.72rem;color:var(--text-muted);padding:0.2rem 0 0 2.4rem;">${badge}${items}</div>`;
        }

        // Inline comment per indicator
        // - Editable when statut === 'soumis_directeur'
        // - Read-only and visible to ALL users from acceptance onwards (acceptee/cloturee/valide/rejetee)
        const cSlot = (noteField === 'notes_conf') ? 'conf' : (noteField === 'notes_perf' ? 'perf' : (noteField === 'notes_comp' ? 'comp' : null));
        if (!ev.commentaires_indicateurs || typeof ev.commentaires_indicateurs !== 'object') ev.commentaires_indicateurs = {};
        if (cSlot && !ev.commentaires_indicateurs[cSlot]) ev.commentaires_indicateurs[cSlot] = {};
        const commentVal = (cSlot ? (ev.commentaires_indicateurs[cSlot][noteKey] || '') : '');
        const isSoumis = (ev.statut === 'soumis_directeur');
        const commentEditable = isSoumis;
        const commentHasValue = !!commentVal.trim();
        const commentRowId = 'cmt_row_' + (evalId.slice(-6)) + '_' + (cSlot || 'x') + '_' + noteKey.replace(/[^a-zA-Z0-9]/g, '_');
        const taStyle = 'width:100%;padding:0.4rem;border:1px solid var(--border);border-radius:4px;background:var(--bg-card);font-size:0.85rem;font-family:inherit;line-height:1.4;min-height:2.8rem;resize:vertical;';
        let commentBlock = '';
        if (cSlot && (commentHasValue || commentEditable)) {
            if (commentHasValue || !commentEditable) {
                commentBlock = `<div id="${commentRowId}" style="margin-top:0.35rem;">
                    <textarea class="eval-indicator-comment" data-slot="${cSlot}" data-key="${noteKey}" rows="2" placeholder="Commentaire..." ${commentEditable ? '' : 'readonly'}
                        style="${taStyle}">${_escapeHtml(commentVal)}</textarea>
                </div>`;
            } else {
                commentBlock = `<div id="${commentRowId}" style="margin-top:0.35rem;">
                    <button class="btn btn-outline" onclick="_inlineCommentReveal('${commentRowId}','${cSlot}','${noteKey}')" style="padding:0.22rem 0.7rem;font-size:0.78rem;">💬 Ajouter un commentaire</button>
                </div>`;
            }
        }

        return `<div class="eval-indicator">
            <div class="eval-indicator-header">
                <span class="ind-code">${ind.code}</span>
                <span class="ind-label">${ind.label}</span>
                <div class="score-selector">
                    ${[1,2,3].map(n => `<button class="score-btn ${note === n ? 'active-'+n : ''}" onclick="setScore('${evalId}','${noteField}','${noteKey}',${n},'${writeMode}')" ${canScore ? '' : 'disabled'}>${n}</button>`).join('')}
                </div>
            </div>
            ${evalsLine}
            ${renderEvalCriteria(ind, isComplexity)}
            ${commentBlock}
        </div>`;
    }
    function _escapeHtml(s) { return String(s||'').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])); }

    // Phase 2 — Compile per-evaluator scores for an indicator (4.2.2.d)
    function compileIndicatorStatus(slot, indKey) {
        const map = ev.notes_per_evaluator?.[slot] || {};
        const votes = (ev.evaluateurs_designes || [])
            .map(uid => map[uid]?.[indKey])
            .filter(n => n && n > 0);
        if (votes.length === 0) return { status: 'pending', votes: [] };
        const unique = [...new Set(votes)];
        if (unique.length === 1) return { status: 'consensus', votes };
        if (unique.length === 2) {
            const [a, b] = unique.sort((x, y) => x - y);
            // Adjacent (1&2 or 2&3) → majority + discuss
            if (b - a === 1) return { status: 'discuss', votes };
        }
        return { status: 'reevaluate', votes };
    }

    // Compute taux/indices for display (all 3 types)
    const g = ev.resultats?.global || {};

    // Check completeness per type (for Validé button logic)
    const confInds = (D.indConf || []).filter(i => i.secteur_id === ev.secteur_id && i.actif !== false);
    const perfInds = (D.indPerf || []).filter(i => i.actif !== false);
    const allCompInds = (D.indComplex || []).filter(i => i.actif !== false && sas.some(sa => sa.id === i.sous_activite_id));
    const confCount = Object.keys(ev.notes_conf || {}).filter(k => ev.notes_conf[k] > 0).length;
    const perfCount = Object.keys(ev.notes_perf || {}).filter(k => ev.notes_perf[k] > 0).length;
    const compCount = Object.keys(ev.notes_comp || {}).filter(k => ev.notes_comp[k] > 0).length;
    const confTotal = confInds.length * sas.length;
    const perfTotal = perfInds.length;
    const compTotal = allCompInds.length;
    const allThreeScored = confCount > 0 && perfCount > 0 && compCount > 0;

    // Sum of scores obtained per type (for the bandeaux)
    const sumConf = sas.reduce((s, sa) => s + confInds.reduce((s2, ind) => s2 + (ev.notes_conf?.[`${sa.id}_${ind.id}`] || 0), 0), 0);
    const sumPerf = perfInds.reduce((s, ind) => s + (ev.notes_perf?.[ind.id] || 0), 0);
    const sumComp = allCompInds.reduce((s, ind) => s + (ev.notes_comp?.[ind.id] || 0), 0);
    const maxConf = confTotal * 3;
    const maxPerf = perfTotal * 3;
    const maxComp = compTotal * 3;

    // Export/Import toolbar (réunions are now dedicated tabs after Complexité)
    let toolbarHtml = `<div style="display:flex;gap:0.5rem;flex-wrap:wrap;margin-bottom:1rem;align-items:center;">
        <button class="btn btn-primary btn-sm" onclick="exportEvalExcel('${evalId}')" title="Exporter Excel">${ICONS.file_excel} Exporter Excel</button>
        <button class="btn btn-primary btn-sm" onclick="exportEvalPDF('${evalId}')" title="Exporter PDF">${ICONS.download} Exporter PDF</button>
        <button class="btn btn-primary btn-sm" onclick="document.getElementById('evalImportFile').click();" title="Importer Excel">${ICONS.upload} Importer Excel</button>
        <input type="file" id="evalImportFile" accept=".xlsx,.xls" style="display:none" onchange="importEvalExcel(event,'${evalId}','conformite')">
        <span style="margin-left:auto;"></span>
        <button class="btn btn-primary btn-sm" onclick="expandCollapseAll('evalModalBody',true)">${t('expand_all')}</button>
        <button class="btn btn-primary btn-sm" onclick="expandCollapseAll('evalModalBody',false)">${t('collapse_all')}</button>
    </div>`;

    // Renvoi comment block (Chap. 4 §4.2.2.f) — visible when statut='renvoyee'
    const renvoiHeader = (ev.statut === 'renvoyee' && (ev.commentaire_directeur || '').trim())
        ? `<div style="background:#fee2e2;border-left:4px solid #dc2626;border-radius:6px;padding:0.6rem 0.85rem;margin-bottom:0.6rem;">
            <div style="font-weight:700;color:#991b1b;font-size:0.88rem;">↩ Évaluation renvoyée pour prise en compte des observations</div>
            <div style="font-size:0.78rem;color:#7f1d1d;margin-top:0.15rem;">${ev.date_revue_directeur ? 'Le ' + formatDate(ev.date_revue_directeur) : ''}</div>
            <div style="font-size:0.88rem;margin-top:0.4rem;white-space:pre-wrap;color:#7f1d1d;"><strong>Motif :</strong> ${_escapeHtml(ev.commentaire_directeur)}</div>
          </div>`
        : '';

    // Workflow status mapping (Chap. 4 §4.2.2.f) — multi-step validation
    const statusMapHdr = {
        brouillon: { cls: 'badge-draft', lbl: t('draft') },
        soumis_directeur: { cls: 'badge-warning', lbl: 'Soumis à la Validation' },
        renvoyee: { cls: 'badge-danger', lbl: 'Renvoyée' },
        acceptee: { cls: 'badge-info', lbl: 'Acceptée — réunion prestataire' },
        cloturee: { cls: 'badge-info', lbl: 'Clôturée — prête à valider' },
        rejetee: { cls: 'badge-danger', lbl: 'Rejetée' },
        valide: { cls: 'badge-validated', lbl: t('validated') }
    };
    const smHdr = statusMapHdr[ev.statut] || statusMapHdr.brouillon;

    // Toolbar at top, then compact metadata row, then KPI bandeaux
    let bodyHtml = `${toolbarHtml}
    ${renvoiHeader}
    <div class="eval-meta-row" style="display:flex;flex-wrap:wrap;gap:0.75rem 1.25rem;align-items:baseline;font-size:0.82rem;margin-bottom:0.5rem;">
        <div><span style="color:var(--text-muted);">${t('provider')}:</span> <strong>${prest?.nom || '-'}</strong></div>
        <div><span style="color:var(--text-muted);">${t('sector')}:</span> ${sect?.nom || '-'}</div>
        <div><span style="color:var(--text-muted);">${t('status')}:</span> <span class="badge ${smHdr.cls}" style="padding:1px 8px;">${smHdr.lbl}</span></div>
        <div><span style="color:var(--text-muted);">${t('date')}:</span> ${formatDate(ev.date_validation || ev.date)}</div>
    </div>
    <div style="display:${isValidator ? 'grid' : 'none'};grid-template-columns:repeat(3,1fr);gap:0.4rem;margin-bottom:0.4rem;">
        <div style="padding:0.3rem 0.55rem;background:var(--bg);border-radius:6px;border-left:3px solid #3182ce;font-size:0.78rem;line-height:1.35;">
            <strong style="color:#3182ce;">${t('conformity')}</strong>
            ${isValidator ? `&nbsp;·&nbsp; Taux: <strong id="evalTauxConf">${g.tauxConf !== undefined ? (g.tauxConf*100).toFixed(1)+'%' : '-'}</strong>
            &nbsp;·&nbsp; IDC: <span id="evalIdcG">${g.idc_g || '-'}</span>
            &nbsp;·&nbsp; Notes: <strong id="evalSumConf">${sumConf}</strong>/${maxConf}
            <span style="color:var(--text-muted);margin-left:0.35rem;">(<span id="evalCntConf">${confCount}</span>/${confTotal})</span>` : ''}
        </div>
        ${isValidator ? `<div style="padding:0.3rem 0.55rem;background:var(--bg);border-radius:6px;border-left:3px solid #059669;font-size:0.78rem;line-height:1.35;">
            <strong style="color:#059669;">${t('performance')}</strong>
            &nbsp;·&nbsp; Taux: <strong id="evalTauxPerf">${g.tauxPerf !== undefined ? (g.tauxPerf*100).toFixed(1)+'%' : '-'}</strong>
            &nbsp;·&nbsp; IDP: <span id="evalIdpG">${g.idp_g || '-'}</span>
            &nbsp;·&nbsp; Notes: <strong id="evalSumPerf">${sumPerf}</strong>/${maxPerf}
            <span style="color:var(--text-muted);margin-left:0.35rem;">(<span id="evalCntPerf">${perfCount}</span>/${perfTotal})</span>
        </div>
        <div style="padding:0.3rem 0.55rem;background:var(--bg);border-radius:6px;border-left:3px solid #d97706;font-size:0.78rem;line-height:1.35;">
            <strong style="color:#d97706;">${t('complexity')}</strong>
            &nbsp;·&nbsp; Taux: <strong id="evalTauxComp">${g.tauxComp !== undefined ? (g.tauxComp*100).toFixed(1)+'%' : '-'}</strong>
            &nbsp;·&nbsp; IDE: <span id="evalIdeG">${g.ide_g || '-'}</span>
            &nbsp;·&nbsp; Notes: <strong id="evalSumComp">${sumComp}</strong>/${maxComp}
            <span style="color:var(--text-muted);margin-left:0.35rem;">(<span id="evalCntComp">${compCount}</span>/${compTotal})</span>
        </div>` : ''}
    </div>
    <hr style="border:none;border-top:1px solid var(--border);margin:0.25rem 0 0.6rem;">`;

    // Inner tabs: Généralités + 3 indicator types
    const activeTab = window._evalDetailTab || 'generalites';
    bodyHtml += `<div class="eval-inner-tabs" style="display:flex;gap:0;margin-bottom:1rem;border-bottom:2px solid var(--border);">
        <button class="eval-tab-btn ${activeTab === 'generalites' ? 'active' : ''}" onclick="switchEvalTab('${evalId}','generalites')" style="padding:0.5rem 1.25rem;border:none;background:none;cursor:pointer;font-weight:${activeTab === 'generalites' ? '700' : '400'};color:${activeTab === 'generalites' ? 'var(--primary)' : 'var(--text-muted)'};border-bottom:2px solid ${activeTab === 'generalites' ? 'var(--primary)' : 'transparent'};margin-bottom:-2px;font-size:0.9rem;">
            ${t('tab_generalites')}
        </button>
        <button class="eval-tab-btn ${activeTab === 'conformite' ? 'active' : ''}" onclick="switchEvalTab('${evalId}','conformite')" style="padding:0.5rem 1.25rem;border:none;background:none;cursor:pointer;font-weight:${activeTab === 'conformite' ? '700' : '400'};color:${activeTab === 'conformite' ? 'var(--primary)' : 'var(--text-muted)'};border-bottom:2px solid ${activeTab === 'conformite' ? 'var(--primary)' : 'transparent'};margin-bottom:-2px;font-size:0.9rem;">
            ${t('eval_tab_conf')} ${isValidator ? `<span style="font-size:0.75rem;opacity:0.7;">(${confCount}/${confTotal})</span>` : ''}
        </button>
        <button class="eval-tab-btn ${activeTab === 'performance' ? 'active' : ''}" onclick="switchEvalTab('${evalId}','performance')" style="padding:0.5rem 1.25rem;border:none;background:none;cursor:pointer;font-weight:${activeTab === 'performance' ? '700' : '400'};color:${activeTab === 'performance' ? 'var(--primary)' : 'var(--text-muted)'};border-bottom:2px solid ${activeTab === 'performance' ? 'var(--primary)' : 'transparent'};margin-bottom:-2px;font-size:0.9rem;">
            ${t('eval_tab_perf')} ${isValidator ? `<span style="font-size:0.75rem;opacity:0.7;">(${perfCount}/${perfTotal})</span>` : ''}
        </button>
        <button class="eval-tab-btn ${activeTab === 'complexite' ? 'active' : ''}" onclick="switchEvalTab('${evalId}','complexite')" style="padding:0.5rem 1.25rem;border:none;background:none;cursor:pointer;font-weight:${activeTab === 'complexite' ? '700' : '400'};color:${activeTab === 'complexite' ? 'var(--primary)' : 'var(--text-muted)'};border-bottom:2px solid ${activeTab === 'complexite' ? 'var(--primary)' : 'transparent'};margin-bottom:-2px;font-size:0.9rem;">
            ${t('eval_tab_comp')} ${isValidator ? `<span style="font-size:0.75rem;opacity:0.7;">(${compCount}/${compTotal})</span>` : ''}
        </button>
        ${isValidator ? `<button class="eval-tab-btn ${activeTab === 'reunion_evaluateurs' ? 'active' : ''}" onclick="switchEvalTab('${evalId}','reunion_evaluateurs')" style="padding:0.5rem 1.25rem;border:none;background:none;cursor:pointer;font-weight:${activeTab === 'reunion_evaluateurs' ? '700' : '400'};color:${activeTab === 'reunion_evaluateurs' ? 'var(--primary)' : 'var(--text-muted)'};border-bottom:2px solid ${activeTab === 'reunion_evaluateurs' ? 'var(--primary)' : 'transparent'};margin-bottom:-2px;font-size:0.9rem;">
            🔄 Consolidation
        </button>` : ''}
        ${(isValidator && ['acceptee', 'cloturee', 'valide'].includes(ev.statut)) ? `<button class="eval-tab-btn ${activeTab === 'reunion_prestataire' ? 'active' : ''}" onclick="switchEvalTab('${evalId}','reunion_prestataire')" style="padding:0.5rem 1.25rem;border:none;background:none;cursor:pointer;font-weight:${activeTab === 'reunion_prestataire' ? '700' : '400'};color:${activeTab === 'reunion_prestataire' ? 'var(--primary)' : 'var(--text-muted)'};border-bottom:2px solid ${activeTab === 'reunion_prestataire' ? 'var(--primary)' : 'transparent'};margin-bottom:-2px;font-size:0.9rem;">
            📅 Réunion prestataire
        </button>` : ''}
    </div>`;

    bodyHtml += '<div id="evalModalBody">';

    // Render content based on active tab
    if (activeTab === 'generalites') {
        const gen = ev.generalites || {};
        const fld = (id, key, labelKey, defaultValue) =>
            `<div class="form-group" style="margin-bottom:0.85rem;">
                <label style="font-weight:600;display:block;margin-bottom:0.25rem;">${t(labelKey)}</label>
                <textarea id="${id}" class="auto-grow eval-gen-field" rows="4" data-key="${key}" ${isReadonly ? 'readonly' : ''}
                    style="width:100%;resize:vertical;min-height:4.5rem;padding:0.5rem;border:1px solid var(--border);border-radius:6px;background:var(--bg-card);color:var(--text);font-family:inherit;font-size:0.9rem;line-height:1.45;">${gen[key] || defaultValue || ''}</textarea>
            </div>`;

        // Designated evaluators selector — editable only by Validateur/Administrateur.
        // Eligible roles: M1_Contributeur, M1_Validateur, M1_Administrateur
        // Restricted to the eval's domain (or users with no domain restriction).
        const evalDom = ev.domaine_id || '';
        const ALLOWED_M1 = ['M1_Contributeur', 'M1_Validateur', 'M1_Administrateur'];
        const eligibleUsers = (D.users || []).filter(u => {
            if (!u || !u.id || u.id === currentUserId) return false;
            if (!ALLOWED_M1.includes(u.role_m1)) return false;
            const domains = Array.isArray(u.domaines) ? u.domaines : [];
            return domains.length === 0 || !evalDom || domains.includes(evalDom);
        });
        const designated = ev.evaluateurs_designes || [];
        const nbMin = (ev.nb_evaluateurs_min !== undefined && ev.nb_evaluateurs_min !== null) ? Number(ev.nb_evaluateurs_min) : 3;
        // Never expose raw user ids in the UI (§ requirement)
        const userName = u => {
            const full = `${u.prenom || ''} ${u.nom || ''}`.trim();
            if (full) return full;
            if (u.nom_utilisateur) return u.nom_utilisateur;
            if (u.email) return u.email.split('@')[0];
            return '(sans nom)';
        };
        const nbCount = designated.length;
        const countBadge = (() => {
            if (nbMin <= 0) return '';
            const ok = nbCount >= nbMin;
            const color = ok ? '#059669' : '#d97706';
            const txt = ok ? `${nbCount}/${nbMin} évaluateurs désignés ✓` : `${nbCount}/${nbMin} évaluateurs désignés (minimum non atteint)`;
            return `<span style="display:inline-block;background:${color}20;color:${color};border:1px solid ${color}55;border-radius:4px;padding:0.1rem 0.5rem;font-size:0.75rem;font-weight:600;margin-left:0.5rem;">${txt}</span>`;
        })();
        let evalSelector = '';
        if (isValidator && !isReadonly) {
            evalSelector = `<div class="form-group" style="margin-bottom:0.6rem;text-align:left;">
                <label style="font-weight:600;display:block;margin-bottom:0.35rem;text-align:left;">Nombre minimal d'évaluateurs requis</label>
                <input type="number" id="evalNbMin" min="0" max="20" value="${nbMin}" style="width:80px;padding:0.35rem 0.5rem;border:1px solid var(--border);border-radius:6px;background:var(--bg-card);color:var(--text);font-family:inherit;font-size:0.9rem;">
                <span style="color:var(--text-muted);font-size:0.78rem;margin-left:0.5rem;">(0 = pas de minimum imposé)</span>
            </div>
            <div class="form-group" style="margin-bottom:0.85rem;text-align:left;">
                <label style="font-weight:600;display:block;margin-bottom:0.35rem;text-align:left;">Évaluateurs désignés (Performance &amp; Complexité) ${countBadge}</label>
                <ul id="evalDesignesBox" style="list-style:none;margin:0;padding:0.5rem 0.75rem;border:1px solid var(--border);border-radius:6px;max-height:260px;overflow-y:auto;background:var(--bg-card);text-align:left;display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:0.3rem 0.75rem;">
                    ${eligibleUsers.length ? eligibleUsers.map(u => `
                        <li style="display:flex;flex-wrap:nowrap;justify-content:flex-start;align-items:center;gap:0.5rem;padding:0.15rem 0;margin:0;text-align:left;min-width:0;">
                            <input type="checkbox" class="eval-designe-cb" id="cb_eval_${u.id}" data-uid="${u.id}" ${designated.includes(u.id) ? 'checked' : ''} style="margin:0;flex-shrink:0;width:auto;">
                            <label for="cb_eval_${u.id}" style="display:inline;margin:0;font-size:0.85rem;font-weight:400;cursor:pointer;flex:1;text-align:left;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${_escapeHtml(userName(u))}</label>
                        </li>`).join('')
                        : '<li style="color:var(--text-muted);font-size:0.85rem;text-align:left;list-style:none;grid-column:1 / -1;">Aucun utilisateur éligible pour ce domaine.</li>'}
                </ul>
            </div>`;
        } else if (designated.length) {
            const items = designated.map(uid => {
                const u = (D.users || []).find(x => x.id === uid) || { id: uid };
                return `<span style="display:inline-block;background:var(--bg);border-radius:4px;padding:0.15rem 0.5rem;margin:0.15rem;font-size:0.8rem;">${_escapeHtml(userName(u))}</span>`;
            }).join('');
            evalSelector = `<div class="form-group" style="margin-bottom:0.85rem;">
                <label style="font-weight:600;display:block;margin-bottom:0.25rem;">Évaluateurs désignés ${countBadge}</label>
                <div>${items}</div>
            </div>`;
        }

        // Pre-fill "Liste des évaluateurs" with selected evaluator names (one per line, prefixed "- ")
        const designatedDefaultList = designated.map(uid => {
            const u = (D.users || []).find(x => x.id === uid);
            return u ? ' - ' + userName(u) : '';
        }).filter(Boolean).join('\n');

        bodyHtml += `<div style="padding:0.5rem 0.25rem;">
            ${evalSelector}
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:0.75rem;">
                ${fld('genIntroduction', 'introduction', 'gen_introduction')}
                ${fld('genSources', 'sources', 'gen_sources')}
            </div>
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:0.75rem;">
                ${fld('genEvaluateurs', 'evaluateurs', 'gen_evaluateurs', designatedDefaultList)}
                ${fld('genParties', 'parties', 'gen_parties')}
            </div>
            ${fld('genResume', 'resume', 'gen_resume')}
            ${fld('genActions', 'actions', 'gen_actions')}
            ${fld('genConclusion', 'conclusion', 'gen_conclusion')}
        </div>`;
    } else if (activeTab === 'conformite') {
        const indicators = confInds;
        if (sas.length && indicators.length) {
            sas.forEach((sa, saIdx) => {
                const saRes = ev.resultats?.sousActivites?.[sa.id] || {};
                const saTaux = saRes.tauxConf !== undefined ? (saRes.tauxConf * 100).toFixed(1) + '%' : '-';
                const saIdc = saRes.idc_s || '-';
                const saAccId = `evalSa_conf_${saIdx}`;
                const saConfSum = indicators.reduce((s, ind) => s + (ev.notes_conf?.[`${sa.id}_${ind.id}`] || 0), 0);
                const saConfMax = indicators.length * 3;
                // Conformité is scored by the validator only — hide aggregate stats for non-validators
                // so designated evaluators don't see partial validator data.
                const _confStats = isValidator
                    ? `Notes: <strong id="evalSaSum_conf_${sa.id}">${saConfSum}</strong>/${saConfMax} | Taux: <span id="evalSaTaux_conf_${sa.id}">${saTaux}</span> | idc: <span id="evalSaIdc_${sa.id}">${saIdc}</span>`
                    : '';
                bodyHtml += `<div class="accordion-item" style="margin-bottom:0.5rem;">
                    <div class="accordion-header" data-acc-id="${saAccId}" onclick="toggleAccordion('${saAccId}')" style="padding:0.5rem 0.75rem;">
                        <span class="chevron">${ICONS.chevron}</span>
                        <span class="acc-title" style="font-weight:700;">${sa.code} - ${sa.nom}</span>
                        <span style="margin-left:auto;font-size:0.8rem;color:var(--text-muted);">${_confStats}</span>
                    </div>
                    <div class="accordion-body" id="acc-body-${saAccId}">`;
                indicators.forEach(ind => {
                    const noteKey = `${sa.id}_${ind.id}`;
                    bodyHtml += renderEvalIndicator(ind, 'notes_conf', noteKey, false);
                });
                bodyHtml += `</div></div>`;
            });
        } else {
            bodyHtml += `<div class="text-center">${t('no_data')}</div>`;
        }
    } else if (activeTab === 'performance') {
        const indicators = perfInds;
        if (indicators.length && sect) {
            // Performance indicators are scoped at the secteur level (not per sous-activité).
            // Source des notes selon le rôle : brouillon de l'évaluateur ou notes publiées.
            const _src = isDraftMode
                ? (ev.notes_per_evaluator_draft?.perf?.[currentUserId] || {})
                : (ev.notes_perf || {});
            const saAccId = `evalSa_perf_${sect.id}`;
            const saPerfSum = indicators.reduce((s, ind) => s + (_src[ind.id] || 0), 0);
            const saPerfMax = indicators.length * 3;
            let saTauxPerf, saIdp;
            const _ind = D.indices || {};
            if (isDraftMode) {
                const _t = saPerfMax > 0 ? (saPerfSum / saPerfMax) : 0;
                saTauxPerf = saPerfSum > 0 ? (_t * 100).toFixed(1) + '%' : '-';
                saIdp = (typeof getIndice3Levels === 'function' && saPerfSum > 0)
                    ? getIndice3Levels(_t, _ind.perf1 || 0.8, _ind.perf2 || 0.5) : '-';
            } else {
                const gRes = ev.resultats?.global || {};
                saTauxPerf = gRes.tauxPerf !== undefined ? (gRes.tauxPerf * 100).toFixed(1) + '%' : '-';
                saIdp = gRes.idp_g || '-';
            }
            bodyHtml += `<div class="accordion-item" style="margin-bottom:0.5rem;">
                <div class="accordion-header expanded" data-acc-id="${saAccId}" onclick="toggleAccordion('${saAccId}')" style="padding:0.5rem 0.75rem;">
                    <span class="chevron expanded">${ICONS.chevron}</span>
                    <span class="acc-title" style="font-weight:700;">${sect.code || ''} - ${sect.nom || ''}</span>
                    <span style="margin-left:auto;font-size:0.8rem;color:var(--text-muted);">Notes: <strong id="evalSaSum_perf_${sect.id}">${saPerfSum}</strong>/${saPerfMax} | Taux: <span id="evalSaTaux_perf_${sect.id}">${saTauxPerf}</span> | idp: <span id="evalSaIdp_${sect.id}">${saIdp}</span></span>
                </div>
                <div class="accordion-body expanded" id="acc-body-${saAccId}">`;
            indicators.forEach(ind => {
                bodyHtml += renderEvalIndicator(ind, 'notes_perf', ind.id, false);
            });
            bodyHtml += `</div></div>`;
        } else {
            bodyHtml += `<div class="text-center">${t('no_data')}</div>`;
        }
    } else if (activeTab === 'complexite') {
        sas.forEach((sa, saIdx) => {
            const indicators = (D.indComplex || []).filter(i => i.sous_activite_id === sa.id && i.actif !== false);
            if (!indicators.length) return;
            const saRes = ev.resultats?.sousActivites?.[sa.id] || {};
            // In draft mode (designated non-validator), the bandeau reflects the current
            // evaluator's own draft notes, not the published final notes.
            const _src = isDraftMode
                ? (ev.notes_per_evaluator_draft?.comp?.[currentUserId] || {})
                : (ev.notes_comp || {});
            const saAccId = `evalSa_comp_${saIdx}`;
            const saCompSum = indicators.reduce((s, ind) => s + (_src[ind.id] || 0), 0);
            const saCompMax = indicators.length * 3;
            let saTaux, saIde;
            if (isDraftMode) {
                const _t = saCompMax > 0 ? (saCompSum / saCompMax) : 0;
                saTaux = saCompSum > 0 ? (_t * 100).toFixed(1) + '%' : '-';
                const _ind = D.indices || {};
                saIde = (typeof getIndice3Levels === 'function' && saCompSum > 0)
                    ? getIndice3Levels(_t, _ind.expo1 || 0.8, _ind.expo2 || 0.5) : '-';
            } else {
                saTaux = saRes.tauxComp !== undefined ? (saRes.tauxComp * 100).toFixed(1) + '%' : '-';
                saIde = saRes.ide_s || '-';
            }
            bodyHtml += `<div class="accordion-item" style="margin-bottom:0.5rem;">
                <div class="accordion-header" data-acc-id="${saAccId}" onclick="toggleAccordion('${saAccId}')" style="padding:0.5rem 0.75rem;">
                    <span class="chevron">${ICONS.chevron}</span>
                    <span class="acc-title" style="font-weight:700;">${sa.code} - ${sa.nom}</span>
                    <span style="margin-left:auto;font-size:0.8rem;color:var(--text-muted);">Notes: <strong id="evalSaSum_comp_${sa.id}">${saCompSum}</strong>/${saCompMax} | Taux: <span id="evalSaTaux_comp_${sa.id}">${saTaux}</span> | ide: <span id="evalSaIde_${sa.id}">${saIde}</span></span>
                </div>
                <div class="accordion-body" id="acc-body-${saAccId}">`;
            indicators.forEach(ind => {
                bodyHtml += renderEvalIndicator(ind, 'notes_comp', ind.id, true);
            });
            bodyHtml += `</div></div>`;
        });
    } else if (activeTab === 'reunion_evaluateurs') {
        // Phase 3 — §4.2.2.e : placeholder, loader called after slicer rendered
        bodyHtml += `<div id="reunionEvalContent" style="padding:0.5rem 0.25rem;">
            <div style="color:var(--text-muted);font-size:0.85rem;">Chargement des réunions...</div>
        </div>`;
        window._evalPendingLoader = { kind: 'reunion_evaluateurs', evalId };
    } else if (activeTab === 'reunion_prestataire') {
        // Phase 5 — §4.2.2.g : placeholder, loader called after slicer rendered
        bodyHtml += `<div id="reunionPrestContent" style="padding:0.5rem 0.25rem;">
            <div style="color:var(--text-muted);font-size:0.85rem;">Chargement...</div>
        </div>`;
        window._evalPendingLoader = { kind: 'reunion_prestataire', evalId, prestataireId: ev.prestataire_id };
    } else {
        window._evalPendingLoader = null;
    }

    bodyHtml += '</div>';

    // Smaller buttons in the footer (reduced ~1/4)
    const _bs = 'style="padding:0.28rem 0.85rem;font-size:0.82rem;"';
    let footerHtml = `<button class="btn btn-outline" ${_bs} onclick="closeSlicer()">${t('cancel')}</button>`;
    const canValidate = allThreeScored;
    const isWorkflowActor = (m1Role === 'Administrateur' || m1Role === 'Validateur');
    // Save button — when indicators are editable OR comments are editable (soumis_directeur)
    if (!isReadonly || ev.statut === 'soumis_directeur') {
        const _saveLabel = isDraftMode ? 'Brouillon' : t('save');
        footerHtml += `<button class="btn btn-primary" ${_bs} onclick="saveEvalScores('${evalId}')" title="${isDraftMode ? 'Enregistrer mes notes en brouillon (privées)' : ''}">${ICONS.check} ${_saveLabel}</button>`;
        // Designated non-validator: also offer "Soumettre mes notes" → promotes private draft to published (visible to validator)
        if (isDraftMode && !['valide','cloturee','rejetee','soumis_directeur','acceptee'].includes(ev.statut)) {
            const _myPerfPub = ev.notes_per_evaluator?.perf?.[currentUserId] || {};
            const _myCompPub = ev.notes_per_evaluator?.comp?.[currentUserId] || {};
            const _alreadySubmitted = Object.keys(_myPerfPub).length > 0 || Object.keys(_myCompPub).length > 0;
            if (!_alreadySubmitted) {
                footerHtml += `<button class="btn btn-success" ${_bs} onclick="soumettreMesNotes('${evalId}')" title="Soumettre mes notes au validateur (elles deviendront visibles)">📤 Soumettre mes notes</button>`;
            } else {
                footerHtml += `<span ${_bs} style="padding:0.28rem 0.6rem;color:var(--text-muted);font-size:0.78rem;">✓ Notes déjà soumises</span>`;
            }
        }
    }
    // Workflow buttons (Phase 4 — Chap. 4 §4.2.2.f) — multi-step validation
    if (isWorkflowActor) {
        if (ev.statut === 'brouillon' || ev.statut === 'renvoyee') {
            footerHtml += `<button class="btn btn-primary" ${_bs} onclick="soumettreDirecteur('${evalId}')" ${!canValidate ? 'disabled' : ''}>📤 Soumettre à la Validation</button>`;
        } else if (ev.statut === 'soumis_directeur') {
            footerHtml += `<button class="btn btn-success" ${_bs} onclick="decisionDirecteur('${evalId}','accepter')">${ICONS.check} Accepter</button>`;
            footerHtml += `<button class="btn btn-outline" ${_bs} onclick="decisionDirecteur('${evalId}','renvoyer')">↩ Renvoyer</button>`;
            footerHtml += `<button class="btn btn-danger" ${_bs} onclick="decisionDirecteur('${evalId}','rejeter')">✕ Rejeter</button>`;
        } else if (ev.statut === 'cloturee') {
            footerHtml += `<button class="btn btn-success" ${_bs} onclick="decisionDirecteur('${evalId}','valider')">${ICONS.check} Valider</button>`;
        } else if (ev.statut === 'valide') {
            footerHtml += `<button class="btn btn-outline" ${_bs} onclick="reevaluerEval('${evalId}')">↻ Réévaluer</button>`;
        }
    }

    openSlicer(`${t('eval_indicators')} - ${prest?.nom || ''}`, bodyHtml, footerHtml);

    // After the slicer is rendered, trigger any pending tab loader (Phase 3 / 5)
    const pending = window._evalPendingLoader;
    if (pending) {
        setTimeout(() => {
            if (pending.kind === 'reunion_evaluateurs') _loadReunionEvalTab(pending.evalId);
            else if (pending.kind === 'reunion_prestataire') _loadReunionPrestTab(pending.evalId, pending.prestataireId);
            window._evalPendingLoader = null;
        }, 0);
    }
}

async function _loadReunionEvalTab(evalId) {
    const target = document.getElementById('reunionEvalContent');
    if (!target) return;
    // Cancellation token: only the LATEST loader writes to the DOM
    const myGen = (window._reunionEvalGen = (window._reunionEvalGen || 0) + 1);
    try {
        const ev = APP_STATE.data.evaluations.find(e => e.id === evalId);
        // When eval is locked (cloturee / rejetee / valide), all editing is disabled in this tab
        const isLocked = !!ev && ['valide', 'cloturee', 'rejetee'].includes(ev.statut);
        const rows = await api(`${MODULE_API}/eval-reunions?eval_id=${evalId}`);
        const allMeetings = rows || [];
        const today = new Date().toISOString().slice(0, 10);
        const escVal = s => String(s || '').replace(/"/g, '&quot;');
        const escTxt = s => String(s || '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

        // 1 consolidation per meeting record (no cross-meeting aggregation)
        // Used by the consolidation section header to know if at least 1 meeting exists (for re-submit button)
        const cur = { id: allMeetings.length ? '_multi_' : '', __anyMeeting: allMeetings.length > 0 };

        // ── Active consolidation snapshot (in localStorage) ──
        const snapKey = 'pr_consol_' + evalId;
        let snap = null;
        try { snap = JSON.parse(localStorage.getItem(snapKey) || 'null'); } catch (e) {}
        const currentChanges = snap ? _computeConsolidationChanges(ev, snap) : [];

        // ── Section "Consolidation des évaluations" — round actif uniquement (attaché au prochain compte-rendu) ──
        const consolHtml = `<details open style="border:1px solid var(--border);border-radius:6px;margin-bottom:1rem;background:var(--bg-card);">
            <summary style="cursor:pointer;padding:0.6rem 0.75rem;display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:0.5rem;list-style:none;">
                <strong style="font-size:0.95rem;">Consolidation des évaluations${isLocked ? ' — lecture seule' : ''}</strong>
                ${isLocked
                    ? ''
                    : (snap
                        ? `<span class="badge badge-warning" style="padding:2px 10px;">⚙ Consolidation active — sera attachée au prochain compte-rendu enregistré</span>`
                        : `<button class="btn btn-primary btn-sm" onclick="event.stopPropagation();event.preventDefault();startConsolidation('${evalId}')">⚙ Actualiser Évaluation — Consolidation</button>`)}
            </summary>
            <div style="padding:0 0.75rem 0.75rem;">
                ${snap
                    ? (currentChanges.length
                        ? _renderConsolidationTable([], currentChanges, 0)
                        : '<div style="color:var(--text-muted);font-size:0.8rem;font-style:italic;">Aucun changement depuis le démarrage. Allez sur Conformité / Performance / Complexité pour modifier les notes.</div>')
                    : '<div style="color:var(--text-muted);font-size:0.8rem;">Cliquez pour permettre la modification des notes. Une consolidation indépendante est rattachée à chaque compte-rendu de réunion enregistré.</div>'}
            </div>
        </details>`;

        // ── Section "Comptes-rendus de la consolidation" — chaque carte = 1 réunion + sa consolidation + export PDF ──
        const meetingsListHtml = allMeetings.length ? allMeetings.map(m => {
            const nb = Array.isArray(m.participants) ? m.participants.length : 0;
            const mChanges = (m.consolidation_data && Array.isArray(m.consolidation_data.cumulative_changes))
                ? m.consolidation_data.cumulative_changes : [];
            const consolTableHtml = mChanges.length
                ? `<details style="margin-top:0.4rem;border-top:1px dashed var(--border);padding-top:0.4rem;">
                    <summary style="cursor:pointer;font-size:0.8rem;font-weight:600;color:var(--text-muted);">📊 Consolidation associée (${mChanges.length} changement${mChanges.length > 1 ? 's' : ''})</summary>
                    <div style="margin-top:0.3rem;">${_renderConsolidationTable(mChanges, [], 0)}</div>
                </details>`
                : '';
            return `<div style="border:1px solid var(--border);border-radius:6px;padding:0.5rem 0.75rem;margin-bottom:0.4rem;">
                <div style="display:flex;justify-content:space-between;align-items:center;font-weight:600;font-size:0.88rem;flex-wrap:wrap;gap:0.4rem;">
                    <span>📅 ${m.date || '(sans date)'}</span>
                    <div style="display:flex;gap:0.3rem;flex-wrap:wrap;">
                        ${isLocked ? '' : `<button class="btn btn-outline" onclick="reunionEvalEditInline('${evalId}','${m.id}')" style="padding:0.22rem 0.7rem;font-size:0.78rem;">Modifier</button>`}
                        <button class="btn btn-outline" onclick="exportReunionPdf('${m.id}')" style="padding:0.22rem 0.7rem;font-size:0.78rem;">📄 Exporter PDF</button>
                    </div>
                </div>
                <div style="font-size:0.78rem;color:var(--text-muted);margin-top:0.2rem;">
                    Participants : ${nb}${mChanges.length ? ` · ${mChanges.length} changement(s) consolidé(s)` : ''}
                </div>
                ${m.compte_rendu ? `<div style="font-size:0.82rem;margin-top:0.25rem;white-space:pre-wrap;">${escTxt(m.compte_rendu).slice(0, 200)}${m.compte_rendu.length > 200 ? '…' : ''}</div>` : ''}
                ${consolTableHtml}
            </div>`;
        }).join('') : '<div style="color:var(--text-muted);font-size:0.85rem;padding:0.5rem;">Aucune réunion enregistrée</div>';

        const showResubmit = (cur.__anyMeeting && ev && ev.statut !== 'valide' && ev.statut !== 'rejetee' && !isLocked);
        const formHtml = `<details open style="border:1px solid var(--border);border-radius:6px;margin-bottom:0.75rem;background:var(--bg-card);">
            <summary style="cursor:pointer;padding:0.6rem 0.75rem;font-weight:700;font-size:0.95rem;list-style:none;display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:0.5rem;">
                <span>Comptes-rendus de la consolidation${allMeetings.length ? ' (' + allMeetings.length + ')' : ''}${isLocked ? ' — lecture seule' : ''}</span>
                <div style="display:flex;gap:0.4rem;flex-wrap:wrap;">
                    ${isLocked ? '' : `<button class="btn btn-primary" onclick="event.stopPropagation();event.preventDefault();reunionEvalEditInline('${evalId}','')" style="padding:0.28rem 0.85rem;font-size:0.82rem;">+ Nouvelle réunion</button>`}
                    ${showResubmit ? `<button class="btn btn-primary" onclick="event.stopPropagation();event.preventDefault();soumettreDirecteur('${evalId}')" style="padding:0.28rem 0.85rem;font-size:0.82rem;">📤 Soumettre à la Validation</button>` : ''}
                </div>
            </summary>
            <div id="reunionEvalListInner" style="padding:0 1rem 0.75rem;">
                ${meetingsListHtml}
            </div>
        </details>`;

        // Stale loader guard: only the latest call writes
        if (myGen !== window._reunionEvalGen) return;
        const liveTarget = document.getElementById('reunionEvalContent');
        if (!liveTarget) return;
        // Order requested: Compte-rendu first, then Consolidation des évaluations
        liveTarget.innerHTML = formHtml + consolHtml;
    } catch (e) {
        if (myGen !== window._reunionEvalGen) return;
        const liveTarget = document.getElementById('reunionEvalContent');
        if (liveTarget) liveTarget.innerHTML = `<div style="color:#dc2626;">Erreur : ${e.message}</div>`;
    }
}

// Compute changes between snapshot and current notes (Phase 5 consolidation, §4.2.2.e)
function _computeConsolidationChanges(ev, snap) {
    const D = APP_STATE.data;
    const sas = (D.sousActivites || []).filter(sa => sa.secteur_id === ev.secteur_id);
    const confInds = (D.indConf || []).filter(i => i.secteur_id === ev.secteur_id && i.actif !== false);
    const perfInds = (D.indPerf || []).filter(i => i.actif !== false);
    const allCompInds = (D.indComplex || []).filter(i => i.actif !== false && sas.some(sa => sa.id === i.sous_activite_id));
    const changes = [];
    sas.forEach(sa => {
        confInds.forEach(ind => {
            const key = `${sa.id}_${ind.id}`;
            const oldN = snap.notes_conf?.[key] || 0;
            const newN = ev.notes_conf?.[key] || 0;
            if (oldN !== newN) changes.push({ sa_code: sa.code, sa_nom: sa.nom, type: 'Conformité', ind_code: ind.code, ind_label: ind.label, old: oldN, new: newN });
        });
    });
    perfInds.forEach(ind => {
        const oldN = snap.notes_perf?.[ind.id] || 0;
        const newN = ev.notes_perf?.[ind.id] || 0;
        if (oldN !== newN) changes.push({ sa_code: '—', sa_nom: '(global)', type: 'Performance', ind_code: ind.code, ind_label: ind.label, old: oldN, new: newN });
    });
    sas.forEach(sa => {
        const compInds = allCompInds.filter(i => i.sous_activite_id === sa.id);
        compInds.forEach(ind => {
            const oldN = snap.notes_comp?.[ind.id] || 0;
            const newN = ev.notes_comp?.[ind.id] || 0;
            if (oldN !== newN) changes.push({ sa_code: sa.code, sa_nom: sa.nom, type: 'Complexité', ind_code: ind.code, ind_label: ind.label, old: oldN, new: newN });
        });
    });
    return changes;
}

function _renderConsolidationTable(cumulative, currentChanges, roundsCount) {
    cumulative = Array.isArray(cumulative) ? cumulative : [];
    currentChanges = Array.isArray(currentChanges) ? currentChanges : [];
    if (!cumulative.length && !currentChanges.length) {
        return '<div style="color:var(--text-muted);font-size:0.8rem;font-style:italic;">Aucun changement de note enregistré. Cliquez sur le bouton pour démarrer une consolidation.</div>';
    }
    const esc = s => String(s || '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
    // Tag the current (in-progress) changes with the next round index
    const nextRound = (roundsCount || 0) + 1;
    const inProgress = currentChanges.map(c => ({ ...c, round: nextRound, in_progress: true }));
    const all = [...cumulative, ...inProgress];
    // Group by SA + type
    const groups = {};
    all.forEach(c => {
        const k = (c.sa_code || '—') + ' :: ' + c.type;
        if (!groups[k]) groups[k] = { sa_code: c.sa_code, sa_nom: c.sa_nom, type: c.type, items: [] };
        groups[k].items.push(c);
    });
    const rowsHtml = Object.values(groups).map(g => {
        const head = `<tr style="background:var(--bg);"><td colspan="5" style="font-weight:700;padding:4px 8px;font-size:0.82rem;">${esc(g.sa_code)} — ${esc(g.sa_nom)} · ${esc(g.type)}</td></tr>`;
        const rows = g.items.map(c => {
            const roundBadge = c.in_progress
                ? `<span style="background:#fef3c7;color:#92400e;border-radius:3px;padding:0 5px;font-size:0.7rem;">R${c.round || '?'} en cours</span>`
                : `<span style="background:var(--bg);color:var(--text-muted);border-radius:3px;padding:0 5px;font-size:0.7rem;">R${c.round || '?'}</span>`;
            return `<tr><td style="padding:4px 8px;">${roundBadge}</td>
                 <td style="padding:4px 8px;font-family:monospace;font-size:0.78rem;">${esc(c.ind_code)}</td>
                 <td style="padding:4px 8px;font-size:0.82rem;">${esc(c.ind_label)}</td>
                 <td style="padding:4px 8px;text-align:center;color:var(--text-muted);">${c.old || '-'}</td>
                 <td style="padding:4px 8px;text-align:center;font-weight:700;color:#059669;">${c.new || '-'}</td></tr>`;
        }).join('');
        return head + rows;
    }).join('');
    return `<div style="margin-top:0.5rem;">
        <table style="width:100%;border-collapse:collapse;font-size:0.85rem;border:1px solid var(--border);">
            <thead><tr style="background:var(--bg);">
                <th style="padding:5px 8px;text-align:left;font-size:0.78rem;">Round</th>
                <th style="padding:5px 8px;text-align:left;font-size:0.78rem;">Réf.</th>
                <th style="padding:5px 8px;text-align:left;font-size:0.78rem;">Libellé</th>
                <th style="padding:5px 8px;text-align:center;font-size:0.78rem;">Ancienne</th>
                <th style="padding:5px 8px;text-align:center;font-size:0.78rem;">Nouvelle</th>
            </tr></thead>
            <tbody>${rowsHtml}</tbody>
        </table>
        <div style="margin-top:0.4rem;font-size:0.75rem;color:var(--text-muted);">
            Total : ${cumulative.length} changement(s) consolidé(s)${inProgress.length ? ` + ${inProgress.length} en cours (round ${nextRound})` : ''}.
            Les changements précédents sont conservés à chaque round.
        </div>
    </div>`;
}

function startConsolidation(evalId) {
    const ev = APP_STATE.data.evaluations.find(e => e.id === evalId);
    if (!ev) return;
    if (!confirm("Démarrer la consolidation ?\nLes notes des indicateurs (Conformité, Performance, Complexité) deviendront éditables pour permettre les modifications. Le suivi s'arrête à l'enregistrement de la réunion.")) return;
    const snap = {
        notes_conf: { ...(ev.notes_conf || {}) },
        notes_perf: { ...(ev.notes_perf || {}) },
        notes_comp: { ...(ev.notes_comp || {}) },
        started_at: new Date().toISOString()
    };
    try {
        localStorage.setItem('pr_consol_' + evalId, JSON.stringify(snap));
        // Release any previous post-save lock so indicators can be edited during this round
        localStorage.removeItem('pr_consol_locked_' + evalId);
    } catch (e) {}
    // Re-render the slicer so isReadonly is recomputed (indicators become editable)
    openEvalDetail(evalId);
    showToast('Consolidation activée — vous pouvez modifier les notes');
}

// Phase 5 — réunion prestataire : single record, form intégré directement (§4.2.2.g)
async function _loadReunionPrestTab(evalId, prestId) {
    const target = document.getElementById('reunionPrestContent');
    if (!target) return;
    // Cancellation token: only the LATEST loader writes to the DOM
    const myGen = (window._reunionPrestGen = (window._reunionPrestGen || 0) + 1);
    try {
        const rows = await api(`${MODULE_API}/eval-reunions-prest?eval_id=${evalId}`);
        if (myGen !== window._reunionPrestGen) return;
        const cur = (rows && rows[0]) || { eval_id: evalId, prestataire_id: prestId };
        const today = new Date().toISOString().slice(0, 10);
        const escVal = s => String(s || '').replace(/"/g, '&quot;');
        const escTxt = s => String(s || '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
        const evNow = APP_STATE.data.evaluations.find(e => e.id === evalId);
        // Lock all form fields and hide write buttons when eval reached a terminal/locked state
        const isLocked = !!evNow && ['valide', 'cloturee', 'rejetee'].includes(evNow.statut);
        const ro = isLocked ? 'readonly' : '';
        const dis = isLocked ? 'disabled' : '';
        const liveTarget = document.getElementById('reunionPrestContent');
        if (!liveTarget) return;
        liveTarget.innerHTML = `
            <div style="border:1px solid var(--border);border-radius:6px;padding:0.6rem 1rem 0.75rem;background:var(--bg-card);">
                <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:0.5rem;margin-bottom:0.6rem;">
                    <span style="font-weight:700;font-size:0.95rem;">Compte-rendu de la réunion prestataire${cur.id ? ' (existant)' : ' (nouveau)'}${isLocked ? ' — lecture seule' : ''}</span>
                    <div style="display:flex;gap:0.4rem;flex-wrap:wrap;">
                        ${isLocked ? '' : `<button class="btn btn-primary" onclick="reunionPrestSaveFromTab('${evalId}','${prestId}')" style="padding:0.28rem 0.85rem;font-size:0.82rem;">${ICONS.check} ${cur.id ? 'Mettre à jour' : 'Enregistrer'}</button>`}
                        ${cur.id ? `<button class="btn btn-outline" onclick="exportReunionPrestPdf('${cur.id}')" style="padding:0.28rem 0.85rem;font-size:0.82rem;">📄 Exporter PDF</button>` : ''}
                        ${(evNow?.statut === 'acceptee') ? `<button class="btn btn-success" onclick="decisionDirecteur('${evalId}','cloturer')" style="padding:0.28rem 0.85rem;font-size:0.82rem;">🔒 Clôturer</button>` : ''}
                    </div>
                </div>
                <input type="hidden" id="rpId" value="${escVal(cur.id || '')}">
                <!-- Row 1: Date 1/5 width -->
                <div class="form-group" style="max-width:20%;min-width:160px;"><label>Date de réunion</label>
                    <input type="date" id="rpDate" value="${escVal(cur.date || today)}" style="width:100%;" ${ro}></div>
                <!-- Row 2: Participants AAC + Participants prestataire (2 columns) -->
                <div style="display:grid;grid-template-columns:1fr 1fr;gap:0.75rem;">
                    <div class="form-group"><label>Participants AAC (un par ligne)</label>
                        <textarea id="rpAac" rows="3" style="width:100%;" ${ro}>${escTxt((cur.participants_aac || []).join('\n'))}</textarea></div>
                    <div class="form-group"><label>Participants prestataire (un par ligne)</label>
                        <textarea id="rpPrest" rows="3" style="width:100%;" ${ro}>${escTxt((cur.participants_prestataire || []).join('\n'))}</textarea></div>
                </div>
                <!-- Row 3: Résumé des échanges (full width) -->
                <div class="form-group"><label>Résumé des échanges</label>
                    <textarea id="rpResume" rows="4" style="width:100%;" ${ro}>${escTxt(cur.resume_echanges || '')}</textarea></div>
                <!-- Row 4: Recommandations (full width) -->
                <div class="form-group"><label>Recommandations</label>
                    <textarea id="rpReco" rows="3" style="width:100%;" ${ro}>${escTxt(cur.recommandations || '')}</textarea></div>
                <!-- Row 5: Signature prestataire + Signature AAC -->
                <div style="display:grid;grid-template-columns:1fr 1fr;gap:0.75rem;">
                    <div class="form-group"><label>Signature prestataire (nom du représentant)</label>
                        <input id="rpSigPrest" value="${escVal(cur.signature_prestataire || '')}" ${ro}></div>
                    <div class="form-group"><label>Signature AAC (nom du représentant)</label>
                        <input id="rpSigAac" value="${escVal(cur.signature_aac || '')}" ${ro}></div>
                </div>
            </div>`;
    } catch (e) {
        if (myGen !== window._reunionPrestGen) return;
        const liveTarget = document.getElementById('reunionPrestContent');
        if (liveTarget) liveTarget.innerHTML = `<div style="color:#dc2626;">Erreur : ${e.message}</div>`;
    }
}

// Switch between inner tabs in eval detail slicer
function switchEvalTab(evalId, tab) {
    // Preserve any unsaved Généralités field values + designated evaluators into local state before re-render
    const ev = APP_STATE.data.evaluations.find(e => e.id === evalId);
    if (ev) {
        if (!ev.generalites || typeof ev.generalites !== 'object') ev.generalites = {};
        document.querySelectorAll('textarea.eval-gen-field').forEach(ta => {
            const key = ta.dataset.key;
            if (key) ev.generalites[key] = ta.value;
        });
        const cbs = document.querySelectorAll('input.eval-designe-cb');
        if (cbs.length) {
            ev.evaluateurs_designes = Array.from(cbs).filter(c => c.checked).map(c => c.dataset.uid);
        }
        const nbMinInput = document.getElementById('evalNbMin');
        if (nbMinInput) {
            const v = parseInt(nbMinInput.value, 10);
            ev.nb_evaluateurs_min = Number.isFinite(v) && v >= 0 ? v : 0;
        }
    }
    window._evalDetailTab = tab;
    openEvalDetail(evalId);
}

// Reveal an inline comment textarea below an indicator (replaces the "Ajouter un commentaire" button)
function _inlineCommentReveal(rowId, slot, key) {
    const el = document.getElementById(rowId);
    if (!el) return;
    el.innerHTML = `<textarea class="eval-indicator-comment" data-slot="${slot}" data-key="${key}" rows="2" placeholder="Commentaire..."
        style="width:100%;padding:0.4rem;border:1px solid var(--border);border-radius:4px;background:var(--bg-card);font-size:0.85rem;font-family:inherit;line-height:1.4;min-height:2.8rem;resize:vertical;"></textarea>`;
    const ta = el.querySelector('textarea');
    if (ta) ta.focus();
}

function setScore(evalId, field, key, value, writeMode) {
    const ev = APP_STATE.data.evaluations.find(e => e.id === evalId);
    if (!ev) return;
    const userId = APP_STATE.user?.id || '';
    let target;
    if (writeMode === 'evaluator_draft') {
        // Per-evaluator PRIVATE draft (Brouillon) — not visible to validator/admin
        if (!ev.notes_per_evaluator_draft || typeof ev.notes_per_evaluator_draft !== 'object') ev.notes_per_evaluator_draft = {};
        const slot = (field === 'notes_perf') ? 'perf' : (field === 'notes_comp' ? 'comp' : null);
        if (!slot) return;
        if (!ev.notes_per_evaluator_draft[slot]) ev.notes_per_evaluator_draft[slot] = {};
        if (!ev.notes_per_evaluator_draft[slot][userId]) ev.notes_per_evaluator_draft[slot][userId] = {};
        target = ev.notes_per_evaluator_draft[slot][userId];
    } else if (writeMode === 'evaluator') {
        // Per-evaluator published slot (Perf/Comp non-validator) — visible to validator
        if (!ev.notes_per_evaluator || typeof ev.notes_per_evaluator !== 'object') ev.notes_per_evaluator = {};
        const slot = (field === 'notes_perf') ? 'perf' : (field === 'notes_comp' ? 'comp' : null);
        if (!slot) return;
        if (!ev.notes_per_evaluator[slot]) ev.notes_per_evaluator[slot] = {};
        if (!ev.notes_per_evaluator[slot][userId]) ev.notes_per_evaluator[slot][userId] = {};
        target = ev.notes_per_evaluator[slot][userId];
    } else {
        // Final notes (validator picks, or Conformity single-track)
        if (!ev[field]) ev[field] = {};
        target = ev[field];
    }
    const current = target[key] || 0;
    const newValue = (current === value) ? 0 : value;
    if (newValue === 0) delete target[key]; else target[key] = newValue;
    // Update the score buttons visually
    const btnGroup = event.target.parentElement;
    btnGroup.querySelectorAll('.score-btn').forEach(b => { b.className = 'score-btn'; });
    if (newValue !== 0) event.target.className = `score-btn active-${newValue}`;
    // Live update of totals + taux + indices (only meaningful when final notes change)
    refreshEvalTotals(evalId);
}

function refreshEvalTotals(evalId) {
    const ev = APP_STATE.data.evaluations.find(e => e.id === evalId);
    if (!ev) return;
    const D = APP_STATE.data;
    const sas = ((D._rawSousActivites || D.sousActivites) || []).filter(sa => sa.secteur_id === ev.secteur_id);
    const confInds = (D.indConf || []).filter(i => i.secteur_id === ev.secteur_id && i.actif !== false);
    const perfInds = (D.indPerf || []).filter(i => i.actif !== false);
    const allCompInds = (D.indComplex || []).filter(i => i.actif !== false && sas.some(sa => sa.id === i.sous_activite_id));
    const indices = D.indices || {};

    // ── Sums ──
    const sumConf = sas.reduce((s, sa) => s + confInds.reduce((s2, ind) => s2 + (ev.notes_conf?.[`${sa.id}_${ind.id}`] || 0), 0), 0);
    const sumPerf = perfInds.reduce((s, ind) => s + (ev.notes_perf?.[ind.id] || 0), 0);
    const sumComp = allCompInds.reduce((s, ind) => s + (ev.notes_comp?.[ind.id] || 0), 0);
    const confCount = Object.keys(ev.notes_conf || {}).filter(k => ev.notes_conf[k] > 0).length;
    const perfCount = Object.keys(ev.notes_perf || {}).filter(k => ev.notes_perf[k] > 0).length;
    const compCount = Object.keys(ev.notes_comp || {}).filter(k => ev.notes_comp[k] > 0).length;

    // ── Taux & indices (live) ──
    const tauxConf = (typeof calculateTauxConfGlobal === 'function')
        ? calculateTauxConfGlobal(ev.notes_conf || {}, confInds, sas)
        : (sumConf / Math.max(1, confInds.length * sas.length * 3));
    const tauxPerf = (typeof calculateTaux === 'function')
        ? calculateTaux(ev.notes_perf || {}, perfInds)
        : (sumPerf / Math.max(1, perfInds.length * 3));
    const tauxComp = (typeof calculateTauxCompGlobal === 'function')
        ? calculateTauxCompGlobal(ev.notes_comp || {}, allCompInds)
        : (sumComp / Math.max(1, allCompInds.length * 3));
    const idcG = (typeof getIndice3Levels === 'function') ? getIndice3Levels(tauxConf, indices.conf1 || 0.8, indices.conf2 || 0.5) : '-';
    const idpG = (typeof getIndice3Levels === 'function') ? getIndice3Levels(tauxPerf, indices.perf1 || 0.8, indices.perf2 || 0.5) : '-';
    const ideG = (typeof getIndice3Levels === 'function') ? getIndice3Levels(tauxComp, indices.expo1 || 0.8, indices.expo2 || 0.5) : '-';
    const fmtPct = v => (v ? (v * 100).toFixed(1) + '%' : '-');

    const set = (id, val) => { const e = document.getElementById(id); if (e) e.textContent = val; };
    // Global bandeaux
    set('evalSumConf', sumConf); set('evalSumPerf', sumPerf); set('evalSumComp', sumComp);
    set('evalCntConf', confCount); set('evalCntPerf', perfCount); set('evalCntComp', compCount);
    set('evalTauxConf', fmtPct(tauxConf)); set('evalTauxPerf', fmtPct(tauxPerf)); set('evalTauxComp', fmtPct(tauxComp));
    set('evalIdcG', idcG || '-'); set('evalIdpG', idpG || '-'); set('evalIdeG', ideG || '-');

    // Per-secteur Performance bandeau (single accordion per eval)
    {
        const _uidP = APP_STATE.user?.id || '';
        const _m1P = getM1Role();
        const _isValP = (_m1P === 'Validateur' || _m1P === 'Administrateur');
        const _isDraftP = !_isValP && (ev.evaluateurs_designes || []).includes(_uidP)
            && !(ev.notes_per_evaluator?.perf?.[_uidP] && Object.keys(ev.notes_per_evaluator.perf[_uidP]).length);
        const _perfSrc = _isDraftP ? (ev.notes_per_evaluator_draft?.perf?.[_uidP] || {}) : (ev.notes_perf || {});
        const saPerfSum = perfInds.reduce((s, ind) => s + (_perfSrc[ind.id] || 0), 0);
        const saTauxPerf = (typeof calculateTaux === 'function') ? calculateTaux(_perfSrc, perfInds) : (saPerfSum / Math.max(1, perfInds.length * 3));
        const saIdp = (typeof getIndice3Levels === 'function' && saPerfSum > 0) ? getIndice3Levels(saTauxPerf, indices.perf1 || 0.8, indices.perf2 || 0.5) : '-';
        const sectId = ev.secteur_id;
        set(`evalSaSum_perf_${sectId}`, saPerfSum);
        set(`evalSaTaux_perf_${sectId}`, fmtPct(saTauxPerf));
        set(`evalSaIdp_${sectId}`, saIdp || '-');
    }
    // Per-SA bandeaux
    sas.forEach(sa => {
        // Conformity
        const saConfSum = confInds.reduce((s, ind) => s + (ev.notes_conf?.[`${sa.id}_${ind.id}`] || 0), 0);
        const saTauxConf = (typeof calculateTaux === 'function') ? calculateTaux(ev.notes_conf || {}, confInds, sa.id) : (saConfSum / Math.max(1, confInds.length * 3));
        const saIdc = (typeof getIndice3Levels === 'function') ? getIndice3Levels(saTauxConf, indices.conf1 || 0.8, indices.conf2 || 0.5) : '-';
        set(`evalSaSum_conf_${sa.id}`, saConfSum);
        set(`evalSaTaux_conf_${sa.id}`, fmtPct(saTauxConf));
        set(`evalSaIdc_${sa.id}`, saIdc || '-');
        // Complexity — in draft mode, use the current evaluator's draft notes
        const saCompInds = allCompInds.filter(i => i.sous_activite_id === sa.id);
        const _uid = APP_STATE.user?.id || '';
        const _m1r = getM1Role();
        const _isValR = (_m1r === 'Validateur' || _m1r === 'Administrateur');
        const _isDraftR = !_isValR && (ev.evaluateurs_designes || []).includes(_uid)
            && !(ev.notes_per_evaluator?.comp?.[_uid] && Object.keys(ev.notes_per_evaluator.comp[_uid]).length);
        const _compSrc = _isDraftR ? (ev.notes_per_evaluator_draft?.comp?.[_uid] || {}) : (ev.notes_comp || {});
        const saCompSum = saCompInds.reduce((s, ind) => s + (_compSrc[ind.id] || 0), 0);
        const saTauxComp = (typeof calculateTaux === 'function') ? calculateTaux(_compSrc, saCompInds) : (saCompSum / Math.max(1, saCompInds.length * 3));
        const saIde = (typeof getIndice3Levels === 'function' && saCompSum > 0) ? getIndice3Levels(saTauxComp, indices.expo1 || 0.8, indices.expo2 || 0.5) : '-';
        set(`evalSaSum_comp_${sa.id}`, saCompSum);
        set(`evalSaTaux_comp_${sa.id}`, fmtPct(saTauxComp));
        set(`evalSaIde_${sa.id}`, saIde || '-');
    });
}

async function saveEvalScores(evalId) {
    const ev = APP_STATE.data.evaluations.find(e => e.id === evalId);
    if (!ev) return;
    const D = APP_STATE.data;
    const sect = ((D._rawSecteurs || D.secteurs) || []).find(s => s.id === ev.secteur_id);
    const sas = ((D._rawSousActivites || D.sousActivites) || []).filter(sa => sa.secteur_id === ev.secteur_id);
    const indices = D.indices || {};
    const csn = parseInt(sect?.csn || 24);

    const resultats = { global: {}, sousActivites: {} };
    const confInds = (D.indConf || []).filter(i => i.secteur_id === ev.secteur_id && i.actif !== false);
    const perfInds = (D.indPerf || []).filter(i => i.actif !== false);

    // §4.2.2.d — for non-validator designated evaluators, all Perf+Comp indicators must be scored before save.
    // Skip this check during soumis_directeur (form is in comments-only mode at that stage).
    const _m1 = getM1Role();
    const _isVal = (_m1 === 'Validateur' || _m1 === 'Administrateur');
    // Brouillon mode: designated non-validator saves their private draft — no completeness requirement.
    // (Validator/Administrateur still goes through its own publication flow elsewhere.)

    // ── Per Sub-Activity calculations ──
    // Performance taux is global (same for all SA)
    const tauxPerf = calculateTaux(ev.notes_perf || {}, perfInds);
    const idp_g_temp = getIndice3Levels(tauxPerf, indices.perf1 || 0.8, indices.perf2 || 0.5);

    let hasIncoherent = false;

    sas.forEach(sa => {
        // 1. IDC_s: conformity index per SA
        const tauxConf = calculateTaux(ev.notes_conf || {}, confInds, sa.id);
        const idc_s = getIndice3Levels(tauxConf, indices.conf1 || 0.8, indices.conf2 || 0.5);

        // Note: IDP is global only, but we use it at SA level for security index
        const idp_s = idp_g_temp;

        // 4. IDE_s: complexity index per SA
        const compInds = (D.indComplex || []).filter(i => i.sous_activite_id === sa.id && i.actif !== false);
        const tauxComp = calculateTaux(ev.notes_comp || {}, compInds);
        const ide_s = getIndice3Levels(tauxComp, indices.expo1 || 0.8, indices.expo2 || 0.5);

        // 6a. IDS_s: security index per SA (lowercase a,b,c,d)
        const ids_s = getSecurityIndex(idc_s, idp_s, false);
        if (ids_s.isIncoherent) hasIncoherent = true;

        // 7a. SA risk index (lowercase): ide_s + ids_s → e.g. "2b"
        const saRisk = getRiskIndex(ide_s, ids_s.val, false);

        // 9. Frequency: based on SA risk index
        const freq = saRisk.freq || 1;

        resultats.sousActivites[sa.id] = {
            idc_s, idp_s: idp_s, ide_s,
            ids_s: ids_s.val,  // lowercase: a,b,c,d or Incohérant
            ids_desc: ids_s.desc,
            risk: saRisk.label,   // e.g. "2b"
            risk_desc: saRisk.risk,
            freq,
            tauxConf, tauxPerf, tauxComp
        };
    });

    // ── Global calculations ──

    // 2. IDC_g: global conformity = sum ALL conf notes / (nb_conf_inds * nb_SA * 3)
    const globalConfTaux = calculateTauxConfGlobal(ev.notes_conf || {}, confInds, sas);
    const idc_g = getIndice3Levels(globalConfTaux, indices.conf1 || 0.8, indices.conf2 || 0.5);

    // 3. IDP_g: global performance
    const idp_g = idp_g_temp;

    // 5. IDE_g: global complexity = sum ALL comp notes / (nb_total_comp_inds * 3)
    const allCompInds = (D.indComplex || []).filter(i => i.actif !== false &&
        sas.some(sa => sa.id === i.sous_activite_id));
    const globalCompTaux = calculateTauxCompGlobal(ev.notes_comp || {}, allCompInds);
    const ide_g = getIndice3Levels(globalCompTaux, indices.expo1 || 0.8, indices.expo2 || 0.5);

    // 6b. IDS_g: global security index (uppercase A,B,C,D)
    const ids_g = getSecurityIndex(idc_g, idp_g, true);
    if (ids_g.isIncoherent) hasIncoherent = true;

    // 7b. Global risk index (uppercase): ide_g + ids_g → e.g. "2B"
    const globalRisk = getRiskIndex(ide_g, ids_g.val, true);

    // 8. Surveillance cycle CSRBO = CSn * csnMod
    const csrbo = Math.round(csn * (globalRisk.csnMod || 1));

    resultats.global = {
        idc_g, idp_g, ide_g,
        ids_g: ids_g.val,     // uppercase: A,B,C,D or Incohérant
        ids_desc: ids_g.desc,
        tauxConf: globalConfTaux,
        tauxPerf,
        tauxComp: globalCompTaux,
        globalRisk: {
            risk: globalRisk.risk,
            label: globalRisk.label,    // e.g. "2B"
            csnMod: globalRisk.csnMod,
            freq: globalRisk.freq,
            intensity: globalRisk.intensity
        },
        csrbo,  // Cycle de surveillance en mois
        csn
    };

    // Capture Généralités fields if the tab is currently rendered
    const generalites = ev.generalites && typeof ev.generalites === 'object' ? { ...ev.generalites } : {};
    document.querySelectorAll('textarea.eval-gen-field').forEach(ta => {
        const key = ta.dataset.key;
        if (key) generalites[key] = ta.value;
    });
    ev.generalites = generalites;

    // Capture designated-evaluators selection if the validator UI is rendered
    const cbs = document.querySelectorAll('input.eval-designe-cb');
    if (cbs.length) {
        ev.evaluateurs_designes = Array.from(cbs).filter(c => c.checked).map(c => c.dataset.uid);
    }
    // Capture minimum-evaluators-required field if the validator UI is rendered
    const nbMinInput = document.getElementById('evalNbMin');
    if (nbMinInput) {
        const v = parseInt(nbMinInput.value, 10);
        ev.nb_evaluateurs_min = Number.isFinite(v) && v >= 0 ? v : 0;
    }

    // Capture per-indicator comments from any open Conformité/Performance/Complexité tab
    if (!ev.commentaires_indicateurs || typeof ev.commentaires_indicateurs !== 'object') ev.commentaires_indicateurs = {};
    document.querySelectorAll('textarea.eval-indicator-comment').forEach(ta => {
        const slot = ta.dataset.slot;
        const key = ta.dataset.key;
        const val = (ta.value || '').trim();
        if (!ev.commentaires_indicateurs[slot]) ev.commentaires_indicateurs[slot] = {};
        if (val) ev.commentaires_indicateurs[slot][key] = val;
        else delete ev.commentaires_indicateurs[slot][key];
    });

    try {
        await api(`${MODULE_API}/evaluations/${evalId}`, {
            method: 'PUT',
            body: JSON.stringify({
                notes_conf: ev.notes_conf, notes_perf: ev.notes_perf,
                notes_comp: ev.notes_comp, resultats, generalites,
                evaluateurs_designes: ev.evaluateurs_designes || [],
                notes_per_evaluator: ev.notes_per_evaluator || {},
                notes_per_evaluator_draft: ev.notes_per_evaluator_draft || {},
                nb_evaluateurs_min: ev.nb_evaluateurs_min !== undefined ? ev.nb_evaluateurs_min : 3,
                commentaires_indicateurs: ev.commentaires_indicateurs || {}
            })
        });
        // Reload data in the background but keep the slicer open. Preserve the
        // current scroll inside the slicer body across the re-render.
        const slicerBody = document.querySelector('.pr-slicer-body');
        const savedScroll = slicerBody ? slicerBody.scrollTop : 0;
        await loadAllData();
        renderPage();
        // Re-open the eval detail (refreshes synthesis/indices) without closing.
        openEvalDetail(evalId);
        const newSlicerBody = document.querySelector('.pr-slicer-body');
        if (newSlicerBody) newSlicerBody.scrollTop = savedScroll;
        showToast(t('draft_saved'));
        if (hasIncoherent) {
            showToast(t('incoherent_msg'), 'error');
        }
    } catch (e) { showToast(e.message, 'error'); }
}

async function validateEval(evalId) {
    if (!confirm(t('confirm_action'))) return;
    await saveEvalScores(evalId);
    try {
        await api(`${MODULE_API}/evaluations/${evalId}`, {
            method: 'PUT',
            body: JSON.stringify({ statut: 'valide', validateur_id: APP_STATE.user.id, date_validation: new Date().toISOString() })
        });
        closeSlicer();
        await loadAllData();
        renderPage();
        showToast(t('validated') + ' !', 'success');
    } catch (e) { showToast(e.message, 'error'); }
}

// ── Phase 5 — Réunion avec le prestataire (Chap. 4 §4.2.2.g) ──
async function openReunionPrestForm(evalId, prestId) {
    const D = APP_STATE.data;
    const prest = (D.prestataires || []).find(p => p.id === prestId) || {};
    let existing = [];
    try { existing = await api(`${MODULE_API}/eval-reunions-prest?eval_id=${evalId}`); } catch (e) {}
    const cur = existing[0] || { eval_id: evalId, prestataire_id: prestId };
    const today = new Date().toISOString().slice(0, 10);
    const body = `
        <div class="form-group"><label>Date de réunion</label>
            <input type="date" id="rpDate" value="${cur.date || today}"></div>
        <div class="form-group"><label>Participants AAC (un par ligne)</label>
            <textarea id="rpAac" rows="2" style="width:100%;">${(cur.participants_aac || []).join('\n')}</textarea></div>
        <div class="form-group"><label>Participants prestataire (un par ligne)</label>
            <textarea id="rpPrest" rows="2" style="width:100%;">${(cur.participants_prestataire || []).join('\n')}</textarea></div>
        <div class="form-group"><label>Résumé des échanges</label>
            <textarea id="rpResume" rows="4" style="width:100%;">${cur.resume_echanges || ''}</textarea></div>
        <div class="form-group"><label>Recommandations</label>
            <textarea id="rpReco" rows="3" style="width:100%;">${cur.recommandations || ''}</textarea></div>
        <div class="form-group"><label>Signature AAC (nom du représentant)</label>
            <input id="rpSigAac" value="${cur.signature_aac || ''}"></div>
        <div class="form-group"><label>Signature prestataire (nom du représentant)</label>
            <input id="rpSigPrest" value="${cur.signature_prestataire || ''}"></div>`;
    const footer = `
        <button class="btn btn-outline" onclick="closeModal()">${t('cancel')}</button>
        <button class="btn btn-primary" onclick="saveReunionPrest('${evalId}','${prestId}','${cur.id || ''}')">${ICONS.check} Enregistrer</button>`;
    showModal(`Réunion avec ${prest.nom || 'prestataire'} (§4.2.2.g)`, body, footer, 'modal-lg');
}

async function saveReunionPrest(evalId, prestId, rid) {
    const data = {
        eval_id: evalId, prestataire_id: prestId,
        date: document.getElementById('rpDate').value,
        participants_aac: document.getElementById('rpAac').value.split('\n').map(s => s.trim()).filter(Boolean),
        participants_prestataire: document.getElementById('rpPrest').value.split('\n').map(s => s.trim()).filter(Boolean),
        resume_echanges: document.getElementById('rpResume').value,
        recommandations: document.getElementById('rpReco').value,
        signature_aac: document.getElementById('rpSigAac').value,
        signature_prestataire: document.getElementById('rpSigPrest').value,
        statut: 'finalise'
    };
    try {
        if (rid) await api(`${MODULE_API}/eval-reunions-prest/${rid}`, { method: 'PUT', body: JSON.stringify(data) });
        else await api(`${MODULE_API}/eval-reunions-prest`, { method: 'POST', body: JSON.stringify(data) });
        closeModal();
        showToast('Réunion prestataire enregistrée');
    } catch (e) { showToast(e.message, 'error'); }
}

// ── Phase 3 — Réunions des évaluateurs (Chap. 4 §4.2.2.e) ──
async function openReunionEvaluateursList(evalId) {
    let rows = [];
    try { rows = await api(`${MODULE_API}/eval-reunions?eval_id=${evalId}`); } catch (e) {}
    const list = rows.length ? rows.map(r => `
        <div style="border:1px solid var(--border);border-radius:6px;padding:0.5rem 0.75rem;margin-bottom:0.4rem;">
            <div style="display:flex;justify-content:space-between;font-weight:600;font-size:0.88rem;">
                <span>📅 ${r.date || '(sans date)'}</span>
                <button class="btn btn-outline btn-sm" onclick="openReunionEvaluateursForm('${evalId}','${r.id}')">Modifier</button>
            </div>
            <div style="font-size:0.8rem;color:var(--text-muted);margin-top:0.25rem;">Participants : ${(r.participants || []).length}</div>
            ${r.compte_rendu ? `<div style="font-size:0.82rem;margin-top:0.3rem;white-space:pre-wrap;">${_genEsc(r.compte_rendu)}</div>` : ''}
        </div>`).join('') : '<div class="text-muted" style="padding:1rem;text-align:center;">Aucune réunion enregistrée</div>';
    const body = `${list}
        <hr style="margin:1rem 0;">
        <button class="btn btn-primary" onclick="openReunionEvaluateursForm('${evalId}','')">+ Nouvelle réunion</button>`;
    const footer = `<button class="btn btn-outline" onclick="closeModal()">Fermer</button>`;
    showModal(`Réunions des évaluateurs (§4.2.2.e)`, body, footer, 'modal-lg');
}

async function openReunionEvaluateursForm(evalId, rid) {
    let cur = { eval_id: evalId };
    if (rid) {
        try {
            const all = await api(`${MODULE_API}/eval-reunions?eval_id=${evalId}`);
            cur = all.find(r => r.id === rid) || cur;
        } catch (e) {}
    }
    const today = new Date().toISOString().slice(0, 10);
    const body = `
        <div class="form-group"><label>Date</label><input type="date" id="reDate" value="${cur.date || today}"></div>
        <div class="form-group"><label>Participants (un par ligne)</label>
            <textarea id="reParts" rows="3" style="width:100%;">${(cur.participants || []).join('\n')}</textarea></div>
        <div class="form-group"><label>Ordre du jour</label>
            <textarea id="reOdj" rows="2" style="width:100%;">${cur.ordre_du_jour || ''}</textarea></div>
        <div class="form-group"><label>Compte rendu</label>
            <textarea id="reCr" rows="5" style="width:100%;">${cur.compte_rendu || ''}</textarea></div>`;
    const footer = `
        <button class="btn btn-outline" onclick="openReunionEvaluateursList('${evalId}')">← Retour</button>
        <button class="btn btn-primary" onclick="saveReunionEval('${evalId}','${rid || ''}')">${ICONS.check} Enregistrer</button>`;
    showModal(`Réunion évaluateurs`, body, footer, 'modal-lg');
}

async function saveReunionEval(evalId, rid) {
    const data = {
        eval_id: evalId,
        date: document.getElementById('reDate').value,
        participants: document.getElementById('reParts').value.split('\n').map(s => s.trim()).filter(Boolean),
        ordre_du_jour: document.getElementById('reOdj').value,
        compte_rendu: document.getElementById('reCr').value
    };
    try {
        if (rid) await api(`${MODULE_API}/eval-reunions/${rid}`, { method: 'PUT', body: JSON.stringify(data) });
        else await api(`${MODULE_API}/eval-reunions`, { method: 'POST', body: JSON.stringify(data) });
        closeModal();
        showToast('Réunion enregistrée');
    } catch (e) { showToast(e.message, 'error'); }
}

// In-tab editing for réunion évaluateurs (renders form INLINE in the tab, not in a modal)
async function reunionEvalEditInTab(evalId, rid) {
    const target = document.getElementById('reunionEvalContent');
    if (!target) return;
    let cur = { eval_id: evalId };
    if (rid) {
        try {
            const all = await api(`${MODULE_API}/eval-reunions?eval_id=${evalId}`);
            cur = (all || []).find(r => r.id === rid) || cur;
        } catch (e) {}
    }
    const today = new Date().toISOString().slice(0, 10);
    const escVal = s => String(s || '').replace(/"/g, '&quot;');
    const escTxt = s => String(s || '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
    target.innerHTML = `
        <div style="border:1px solid var(--border);border-radius:6px;padding:0.75rem 1rem;background:var(--bg-card);">
            <div style="font-weight:700;font-size:0.95rem;margin-bottom:0.6rem;">${rid ? 'Modifier la réunion' : 'Nouvelle réunion évaluateurs'}</div>
            <div class="form-group"><label>Date</label><input type="date" id="reDate" value="${escVal(cur.date || today)}"></div>
            <div class="form-group"><label>Participants (un par ligne)</label>
                <textarea id="reParts" rows="3" style="width:100%;">${escTxt((cur.participants || []).join('\n'))}</textarea></div>
            <div class="form-group"><label>Ordre du jour</label>
                <textarea id="reOdj" rows="2" style="width:100%;">${escTxt(cur.ordre_du_jour || '')}</textarea></div>
            <div class="form-group"><label>Compte rendu</label>
                <textarea id="reCr" rows="5" style="width:100%;">${escTxt(cur.compte_rendu || '')}</textarea></div>
            <div style="display:flex;gap:0.5rem;margin-top:0.75rem;">
                <button class="btn btn-outline" onclick="_loadReunionEvalTab('${evalId}')">${t('cancel')}</button>
                <button class="btn btn-primary" onclick="reunionEvalSaveFromTab('${evalId}','${rid || ''}')">${ICONS.check} Enregistrer</button>
            </div>
        </div>`;
}

// Export a consolidation meeting as PDF with its consolidation annex
function exportReunionPdf(rid) {
    const token = localStorage.getItem('pr_token') || '';
    window.open(`${MODULE_API}/eval-reunions/${rid}/pdf?token=${encodeURIComponent(token)}`, '_blank');
}

// Export a prestataire meeting compte-rendu as PDF
function exportReunionPrestPdf(rid) {
    const token = localStorage.getItem('pr_token') || '';
    window.open(`${MODULE_API}/eval-reunions-prest/${rid}/pdf?token=${encodeURIComponent(token)}`, '_blank');
}

// Edit a meeting INLINE inside the Consolidation tab (replaces the list area)
async function reunionEvalEditInline(evalId, rid) {
    const inner = document.getElementById('reunionEvalListInner');
    if (!inner) return;
    let cur = { eval_id: evalId };
    if (rid) {
        try {
            const all = await api(`${MODULE_API}/eval-reunions?eval_id=${evalId}`);
            cur = (all || []).find(r => r.id === rid) || cur;
        } catch (e) {}
    }
    const today = new Date().toISOString().slice(0, 10);
    const escVal = s => String(s || '').replace(/"/g, '&quot;');
    const escTxt = s => String(s || '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
    inner.innerHTML = `
        <div style="border:1px solid var(--border);border-radius:6px;padding:0.6rem 0.85rem;background:var(--bg-card);">
            <div style="font-weight:700;font-size:0.9rem;margin-bottom:0.4rem;">${rid ? 'Modifier la réunion' : 'Nouvelle réunion'}</div>
            <input type="hidden" id="reId" value="${escVal(cur.id || '')}">
            <div class="form-group"><label>Date</label>
                <input type="date" id="reDate" value="${escVal(cur.date || today)}"></div>
            <div style="display:grid;grid-template-columns:1fr 4fr;gap:0.75rem;">
                <div class="form-group"><label>Participants (un par ligne)</label>
                    <textarea id="reParts" rows="5" style="width:100%;">${escTxt((cur.participants || []).join('\n'))}</textarea></div>
                <div class="form-group"><label>Compte rendu</label>
                    <textarea id="reCr" rows="5" style="width:100%;">${escTxt(cur.compte_rendu || '')}</textarea></div>
            </div>
            <div style="display:flex;gap:0.4rem;margin-top:0.5rem;">
                <button class="btn btn-outline" onclick="_loadReunionEvalTab('${evalId}')" style="padding:0.22rem 0.7rem;font-size:0.8rem;">${t('cancel')}</button>
                <button class="btn btn-primary" onclick="reunionEvalSaveFromTab('${evalId}')" style="padding:0.22rem 0.7rem;font-size:0.8rem;">${ICONS.check} Enregistrer</button>
            </div>
        </div>`;
}

async function reunionEvalSaveFromTab(evalId) {
    const rid = document.getElementById('reId')?.value || '';
    const data = {
        eval_id: evalId,
        date: document.getElementById('reDate').value,
        participants: document.getElementById('reParts').value.split('\n').map(s => s.trim()).filter(Boolean),
        compte_rendu: document.getElementById('reCr').value
    };

    // Cumulative consolidation: append in-progress round to existing rounds (no overwrite)
    let existingCumulative = [];
    let roundsCount = 0;
    try {
        const existing = await api(`${MODULE_API}/eval-reunions?eval_id=${evalId}`);
        const cur = (existing && existing[0]) || {};
        if (cur.consolidation_data) {
            existingCumulative = Array.isArray(cur.consolidation_data.cumulative_changes)
                ? cur.consolidation_data.cumulative_changes : [];
            roundsCount = cur.consolidation_data.rounds_count || 0;
        }
    } catch (e) {}

    const snapKey = 'pr_consol_' + evalId;
    const rawSnap = localStorage.getItem(snapKey);
    if (rawSnap) {
        try {
            const snap = JSON.parse(rawSnap);
            const ev = APP_STATE.data.evaluations.find(e => e.id === evalId);
            const newChanges = _computeConsolidationChanges(ev, snap);
            const finishedAt = new Date().toISOString();
            const newRound = roundsCount + 1;
            const enriched = newChanges.map(c => ({ ...c, round: newRound, finished_at: finishedAt }));
            data.consolidation_data = {
                cumulative_changes: [...existingCumulative, ...enriched],
                rounds_count: newRound,
                last_finished_at: finishedAt
            };
        } catch (e) { console.error(e); }
    } else if (existingCumulative.length || roundsCount) {
        // No active round but previous data exists → preserve as-is (don't overwrite)
        data.consolidation_data = {
            cumulative_changes: existingCumulative,
            rounds_count: roundsCount
        };
    }

    try {
        if (rid) await api(`${MODULE_API}/eval-reunions/${rid}`, { method: 'PUT', body: JSON.stringify(data) });
        else await api(`${MODULE_API}/eval-reunions`, { method: 'POST', body: JSON.stringify(data) });
        // End consolidation round: notes go back to read-only (any statut)
        localStorage.removeItem(snapKey);
        try { localStorage.setItem('pr_consol_locked_' + evalId, '1'); } catch (e) {}
        // Refresh APP_STATE then re-render the tab inline (no slicer rebuild → no "Chargement..." flash)
        await loadAllData();
        await _loadReunionEvalTab(evalId);
        showToast(rawSnap ? 'Réunion enregistrée — indicateurs verrouillés en lecture seule' : 'Réunion enregistrée');
    } catch (e) { showToast(e.message, 'error'); }
}

async function reunionPrestSaveFromTab(evalId, prestId) {
    const rid = document.getElementById('rpId')?.value || '';
    const data = {
        eval_id: evalId, prestataire_id: prestId,
        date: document.getElementById('rpDate').value,
        participants_aac: document.getElementById('rpAac').value.split('\n').map(s => s.trim()).filter(Boolean),
        participants_prestataire: document.getElementById('rpPrest').value.split('\n').map(s => s.trim()).filter(Boolean),
        resume_echanges: document.getElementById('rpResume').value,
        recommandations: document.getElementById('rpReco').value,
        signature_aac: document.getElementById('rpSigAac').value,
        signature_prestataire: document.getElementById('rpSigPrest').value,
        statut: 'finalise'
    };
    try {
        if (rid) await api(`${MODULE_API}/eval-reunions-prest/${rid}`, { method: 'PUT', body: JSON.stringify(data) });
        else await api(`${MODULE_API}/eval-reunions-prest`, { method: 'POST', body: JSON.stringify(data) });
        // Reload the list inline (no slicer re-render, no "Chargement..." stuck)
        await _loadReunionPrestTab(evalId, prestId);
        showToast('Réunion prestataire enregistrée');
    } catch (e) { showToast(e.message, 'error'); }
}

// Cross-module navigation: switch to Module Planification (M2) for a given prestataire
function navigateToPlanFromEval(prestId) {
    if (window.PESSCO && typeof window.PESSCO.openModule === 'function') {
        try { localStorage.setItem('pr_plan_target_prestataire', prestId); } catch(e){}
        window.PESSCO.openModule('planification');
    } else {
        showToast('Module Planification non disponible depuis cet écran. Allez à l\'accueil → Module Planification.', 'info');
    }
}

function _genEsc(s) { return String(s||'').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])); }

// Helper — capture any pending indicator comments from the DOM and persist them BEFORE a workflow
// transition (Soumettre / Accepter / Renvoyer / Rejeter / Cloturer / Valider). This prevents loss
// of comments typed by the user who clicks a workflow button without saving first.
async function _persistPendingComments(evalId) {
    const ev = APP_STATE.data.evaluations.find(e => e.id === evalId);
    if (!ev) return;
    const tas = document.querySelectorAll('textarea.eval-indicator-comment');
    if (!tas.length) return;
    if (!ev.commentaires_indicateurs || typeof ev.commentaires_indicateurs !== 'object') ev.commentaires_indicateurs = {};
    let dirty = false;
    tas.forEach(ta => {
        const slot = ta.dataset.slot;
        const key = ta.dataset.key;
        const val = (ta.value || '').trim();
        if (!ev.commentaires_indicateurs[slot]) ev.commentaires_indicateurs[slot] = {};
        const prev = ev.commentaires_indicateurs[slot][key] || '';
        if (val !== prev) {
            dirty = true;
            if (val) ev.commentaires_indicateurs[slot][key] = val;
            else delete ev.commentaires_indicateurs[slot][key];
        }
    });
    if (!dirty) return;
    try {
        await api(`${MODULE_API}/evaluations/${evalId}`, {
            method: 'PUT', body: JSON.stringify({ commentaires_indicateurs: ev.commentaires_indicateurs })
        });
    } catch (e) { console.warn('Pending comments save failed:', e); }
}

// Designated non-validator submits their private draft → promote to published
// notes_per_evaluator so the validator/administrator can see and continue the workflow.
async function soumettreMesNotes(evalId) {
    const ev = APP_STATE.data.evaluations.find(e => e.id === evalId);
    if (!ev) return;
    const uid = APP_STATE.user?.id;
    if (!uid) return;
    if (!(ev.evaluateurs_designes || []).includes(uid)) {
        showToast('Vous n\'êtes pas évaluateur désigné pour cette évaluation.', 'error');
        return;
    }
    // Verify completeness on the draft (Perf + Comp for this user)
    const D = APP_STATE.data;
    const sas = (D.sousActivites || []).filter(sa => sa.secteur_id === ev.secteur_id);
    const perfInds = (D.indPerf || []).filter(i => i.actif !== false);
    const compInds = (D.indComplex || []).filter(i => i.actif !== false && sas.some(sa => sa.id === i.sous_activite_id));
    const draftPerf = ev.notes_per_evaluator_draft?.perf?.[uid] || {};
    const draftComp = ev.notes_per_evaluator_draft?.comp?.[uid] || {};
    const perfMissing = perfInds.filter(ind => !(draftPerf[ind.id] > 0));
    const compMissing = compInds.filter(ind => !(draftComp[ind.id] > 0));
    if (perfMissing.length || compMissing.length) {
        showToast(`Impossible de soumettre : ${perfMissing.length} indicateur(s) Performance et ${compMissing.length} indicateur(s) Complexité non notés.`, 'error');
        return;
    }
    if (!confirm('Soumettre vos notes au validateur ? Elles deviendront visibles et ne pourront plus être modifiées.')) return;

    // Promote draft → published for this user, then clear the draft slot
    if (!ev.notes_per_evaluator || typeof ev.notes_per_evaluator !== 'object') ev.notes_per_evaluator = {};
    if (!ev.notes_per_evaluator.perf) ev.notes_per_evaluator.perf = {};
    if (!ev.notes_per_evaluator.comp) ev.notes_per_evaluator.comp = {};
    ev.notes_per_evaluator.perf[uid] = { ...draftPerf };
    ev.notes_per_evaluator.comp[uid] = { ...draftComp };
    if (ev.notes_per_evaluator_draft?.perf) delete ev.notes_per_evaluator_draft.perf[uid];
    if (ev.notes_per_evaluator_draft?.comp) delete ev.notes_per_evaluator_draft.comp[uid];

    try {
        await api(`${MODULE_API}/evaluations/${evalId}`, {
            method: 'PUT',
            body: JSON.stringify({
                notes_per_evaluator: ev.notes_per_evaluator || {},
                notes_per_evaluator_draft: ev.notes_per_evaluator_draft || {}
            })
        });
        showToast('Vos notes ont été soumises au validateur.', 'success');
        await loadAllData();
        renderPage();
        openEvalDetail(evalId);
    } catch (e) {
        showToast('Erreur lors de la soumission : ' + (e.message || e), 'error');
    }
}

// ── Phase 4 — Workflow validation directeur (4.2.2.f) ──
async function soumettreDirecteur(evalId) {
    if (!confirm('Soumettre cette évaluation à la validation ?')) return;
    try {
        await _persistPendingComments(evalId);
        await saveEvalScores(evalId);
        await api(`${MODULE_API}/evaluations/${evalId}/soumettre-directeur`, { method: 'POST' });
        await loadAllData(); renderPage();
        showToast('Soumis à la validation');
    } catch (e) { showToast(e.message, 'error'); }
}

async function decisionDirecteur(evalId, decision) {
    // Always capture any pending comments before transitioning workflow
    await _persistPendingComments(evalId);
    const promptByDecision = {
        valider:  'Commentaire de validation (facultatif) :',
        accepter: 'Commentaire d\'acceptation (facultatif) :',
        renvoyer: 'Motif du renvoi (obligatoire) :',
        rejeter:  'Motif du rejet (obligatoire) :',
        cloturer: 'Commentaire de clôture (facultatif) :'
    };
    const successMsg = {
        valider: 'Évaluation validée',
        accepter: 'Évaluation acceptée — onglet Réunion prestataire disponible',
        renvoyer: 'Évaluation renvoyée',
        rejeter: 'Évaluation rejetée',
        cloturer: 'Réunion prestataire clôturée — vous pouvez valider'
    };
    const requiresMotif = (decision === 'renvoyer' || decision === 'rejeter');
    if (requiresMotif && decision === 'rejeter' && !confirm('Rejeter cette évaluation arrête le processus. Confirmer ?')) return;
    if (requiresMotif && decision === 'renvoyer' && !confirm('Renvoyer pour prise en compte des observations ?')) return;
    if (decision === 'cloturer' && !confirm('Clôturer la réunion prestataire ? Cela verrouille tous les onglets en lecture seule jusqu\'à la validation finale.')) return;
    const commentaire = (requiresMotif || decision !== 'accepter') ? (prompt(promptByDecision[decision]) || '') : '';
    if (requiresMotif && !commentaire.trim()) {
        showToast('Motif requis pour ' + decision, 'error'); return;
    }
    try {
        await api(`${MODULE_API}/evaluations/${evalId}/decision-directeur`, {
            method: 'POST', body: JSON.stringify({ decision, commentaire })
        });
        // Keep the slicer open for intermediate states; close on terminal states
        const terminal = (decision === 'valider' || decision === 'rejeter');
        if (terminal) closeSlicer();
        await loadAllData();
        renderPage();
        if (!terminal) openEvalDetail(evalId);
        showToast(successMsg[decision] || 'OK');
    } catch (e) { showToast(e.message, 'error'); }
}

// Update Début/Fin Cycle on a validated evaluation. When Début changes, Fin is
// auto-recalculated as Début + csrbo months (admin/validateur may override Fin manually).
async function updateCycleDate(evalId, kind, value, csrbo) {
    const ev = APP_STATE.data.evaluations.find(e => e.id === evalId);
    if (!ev) return;
    const m1 = getM1Role();
    if (!(m1 === 'Validateur' || m1 === 'Administrateur')) {
        showToast('Seuls les validateurs/administrateurs peuvent modifier les dates de cycle.', 'error');
        renderPage();
        return;
    }
    const payload = {};
    if (kind === 'debut') {
        payload.date_debut_cycle = value || null;
        // Auto-recompute Fin = Début + csrbo months
        if (value && csrbo) {
            const dt = new Date(value + 'T00:00:00');
            if (!isNaN(dt.getTime())) {
                dt.setMonth(dt.getMonth() + parseInt(csrbo));
                payload.date_fin_cycle = dt.toISOString().slice(0, 10);
            }
        } else if (!value) {
            payload.date_fin_cycle = null;
        }
    } else if (kind === 'fin') {
        payload.date_fin_cycle = value || null;
    }
    try {
        await api(`${MODULE_API}/evaluations/${evalId}`, {
            method: 'PUT', body: JSON.stringify(payload)
        });
        // Reflect locally without full reload to avoid losing scroll
        Object.assign(ev, payload);
        renderPage();
    } catch (e) {
        showToast('Erreur lors de l\'enregistrement des dates : ' + (e.message || e), 'error');
    }
}

// ── Phase 8 — Réévaluation (4.3) ──
async function reevaluerEval(evalId) {
    const motif = prompt('Motif de la réévaluation :', 'Fin de cycle');
    if (!motif) return;
    try {
        const res = await api(`${MODULE_API}/evaluations/${evalId}/reevaluer`, {
            method: 'POST', body: JSON.stringify({ motif })
        });
        closeSlicer(); await loadAllData();
        APP_STATE.currentPage = 'evaluations';
        APP_STATE.currentSub = 'eval_indicateurs';
        renderPage();
        showToast('Nouvelle révision créée en brouillon');
    } catch (e) { showToast(e.message, 'error'); }
}

async function deleteEval(evalId) {
    if (!confirm(t('confirm_delete'))) return;
    try {
        await api(`${MODULE_API}/evaluations/${evalId}`, { method: 'DELETE' });
        await loadAllData();
        renderPage();
        showToast('OK');
    } catch (e) { showToast(e.message, 'error'); }
}

async function duplicateEval(evalId) {
    const src = (APP_STATE.data.evaluations || []).find(e => e.id === evalId);
    if (!src) { showToast('Évaluation introuvable', 'error'); return; }
    if (!confirm('Dupliquer cette évaluation comme brouillon ?')) return;
    try {
        // Build a new draft from the source — keep notes & generalites, clear validation/results
        const payload = {
            prestataire_id: src.prestataire_id,
            secteur_id: src.secteur_id,
            domaine_id: src.domaine_id || '',
            statut: 'brouillon',
            notes_conf: src.notes_conf || {},
            notes_perf: src.notes_perf || {},
            notes_comp: src.notes_comp || {},
            generalites: src.generalites || {},
            resultats: {},
            validateur_id: '',
            date_validation: ''
        };
        await api(`${MODULE_API}/evaluations`, { method: 'POST', body: JSON.stringify(payload) });
        await loadAllData();
        // Switch the user to "Évaluations en cours" so they see the new draft right away
        APP_STATE.currentPage = 'evaluations';
        APP_STATE.currentSub = 'eval_indicateurs';
        renderPage();
        showToast('Évaluation dupliquée en brouillon');
    } catch (e) { showToast(e.message, 'error'); }
}

// ── Evaluation Export/Import ──
async function exportEvalExcel(evalId) {
    try {
        const token = localStorage.getItem('pr_token');
        const res = await fetch(`${MODULE_API}/evaluations/${evalId}/export-excel`, { headers: { Authorization: `Bearer ${token}` } });
        if (!res.ok) throw new Error('Export failed');
        const blob = await res.blob();
        const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `evaluation_${evalId}.xlsx`; a.click();
    } catch (e) { showToast(e.message, 'error'); }
}

async function exportEvalPDF(evalId) {
    try {
        const token = localStorage.getItem('pr_token');
        const res = await fetch(`${MODULE_API}/evaluations/${evalId}/export-pdf`, { headers: { Authorization: `Bearer ${token}` } });
        if (!res.ok) throw new Error('Export failed');
        const blob = await res.blob();
        const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `evaluation_${evalId}.pdf`; a.click();
    } catch (e) { showToast(e.message, 'error'); }
}

async function importEvalExcel(event, evalId, type) {
    const file = event.target.files[0];
    if (!file) return;
    try {
        const formData = new FormData();
        formData.append('file', file);
        formData.append('type', type);
        const token = localStorage.getItem('pr_token');
        const res = await fetch(`${MODULE_API}/evaluations/${evalId}/import-excel`, {
            method: 'POST',
            headers: { Authorization: `Bearer ${token}` },
            body: formData
        });
        if (!res.ok) { const d = await res.json(); throw new Error(d.error || 'Import failed'); }
        event.target.value = '';
        closeModal();
        await loadAllData();
        renderPage();
        showToast('Import OK', 'success');
    } catch (e) { showToast(e.message, 'error'); }
}

// ══════════════════════════════════════
//  PLANS DE SURVEILLANCE (Change 9: filters + export PDF)
// ══════════════════════════════════════
window._planFilters = { domaine: '', secteur: '', prestataire: '', search: '' };

function renderPlans() {
    const D = APP_STATE.data;
    const allValids = (D.evaluations || []).filter(e => e.statut === 'valide');
    const f = window._planFilters;

    // Get only latest eval per prestataire
    const latestMap = {};
    allValids.forEach(ev => {
        const k = ev.prestataire_id;
        if (!latestMap[k] || new Date(ev.date_validation || ev.date) > new Date(latestMap[k].date_validation || latestMap[k].date)) latestMap[k] = ev;
    });
    let filtered = Object.values(latestMap);

    // Apply filters
    filtered = filtered.filter(ev => {
        const prest = (D.prestataires || []).find(p => p.id === ev.prestataire_id);
        const sect = (D.secteurs || []).find(s => s.id === ev.secteur_id);
        const dom = sect ? (D.domaines || []).find(d => d.id === sect.domaine_id) : null;
        if (f.domaine && dom?.id !== f.domaine) return false;
        if (f.secteur && sect?.id !== f.secteur) return false;
        if (f.prestataire && prest?.id !== f.prestataire) return false;
        if (f.search && !(prest?.nom || '').toLowerCase().includes(f.search.toLowerCase())) return false;
        return true;
    });

    const filtersHtml = `
    <div class="filters-bar">
        <div class="filters-row">
            <div class="filter-group"><label>${t('domain')}</label>
                <select onchange="window._planFilters.domaine=this.value;renderPage();">
                    <option value="">${t('all_domains')}</option>
                    ${(D.domaines||[]).map(d => `<option value="${d.id}" ${f.domaine===d.id?'selected':''}>${d.code} - ${d.nom}</option>`).join('')}
                </select></div>
            <div class="filter-group"><label>${t('sector')}</label>
                <select onchange="window._planFilters.secteur=this.value;renderPage();">
                    <option value="">${t('all_sectors')}</option>
                    ${(D.secteurs||[]).map(s => `<option value="${s.id}" ${f.secteur===s.id?'selected':''}>${s.code} - ${s.nom}</option>`).join('')}
                </select></div>
            <div class="filter-group"><label>${t('provider')}</label>
                <select onchange="window._planFilters.prestataire=this.value;renderPage();">
                    <option value="">${t('all_providers')}</option>
                    ${(D.prestataires||[]).filter(p=>p.actif!==false&&p.actif!==0).map(p => `<option value="${p.id}" ${f.prestataire===p.id?'selected':''}>${p.nom}</option>`).join('')}
                </select></div>
            <div class="filter-group filter-search"><label>${t('search')}</label>
                <input type="text" id="pr-plan-search" placeholder="${t('search')}" value="${f.search}" oninput="_pesSearchInput(this, () => { window._planFilters.search=document.getElementById('pr-plan-search').value; renderPage(); })"></div>
            <div class="filter-actions">
                <button class="btn btn-outline btn-sm" title="${t('reset_filters')}" onclick="window._planFilters={domaine:'',secteur:'',prestataire:'',search:''};renderPage();">${ICONS.refresh}</button>
            </div>
        </div>
    </div>`;

    const pageTitle = t('surveillance_freq') || 'Fréquences de surveillance';

    if (!filtered.length) {
        return `<div class="page-header" id="printStart_plans"><h2>${pageTitle}</h2>
            <div class="flex gap-1">
                <button class="btn btn-primary btn-sm" onclick="expandCollapseAll('plansContainer',true)">${t('expand_all')}</button>
                <button class="btn btn-primary btn-sm" onclick="expandCollapseAll('plansContainer',false)">${t('collapse_all')}</button>
                <button class="btn btn-primary btn-sm" onclick="printPage('printStart_plans')">${ICONS.print} ${t('print')}</button>
            </div>
        </div>${filtersHtml}
        <div class="card" style="padding:2rem;"><div class="text-center">${t('no_data')}</div></div>`;
    }

    const rows = filtered.map((ev, idx) => {
        const prest = (D.prestataires || []).find(p => p.id === ev.prestataire_id);
        const sect = (D.secteurs || []).find(s => s.id === ev.secteur_id);
        const g = ev.resultats?.global || {};
        const risk = g.globalRisk || {};
        const csrbo = g.csrbo || Math.round((parseInt(sect?.csn || 24)) * (risk.csnMod || 1));
        const sas = (D.sousActivites || []).filter(sa => sa.secteur_id === ev.secteur_id);
        const accId = `plan_${idx}`;

        let saPlans = sas.map(sa => {
            const saRes = ev.resultats?.sousActivites?.[sa.id] || {};
            // New format: risk is e.g. "2b", freq is number
            const saRiskLabel = saRes.risk || saRes.globalRisk?.label || '-';
            const saRiskDesc = saRes.risk_desc || saRes.globalRisk?.risk || '-';
            const freq = saRes.freq || saRes.globalRisk?.freq || '-';
            return `<div style="display:flex;justify-content:space-between;align-items:center;padding:0.4rem 0.5rem;border-bottom:1px solid var(--border);font-size:0.82rem;">
                <span style="flex:1;font-weight:500;">${sa.code} - ${sa.nom}</span>
                <span class="badge ${getRiskBadgeClass(saRiskDesc)}" style="margin:0 0.5rem;">${saRiskLabel}</span>
                <span style="font-weight:700;min-width:80px;text-align:right;">${freq !== '-' ? freq + 'x / cycle' : '-'}</span>
            </div>`;
        }).join('');

        return `<div class="card" style="margin-bottom:0.75rem;">
            <div style="display:flex;align-items:center;gap:0.5rem;flex-wrap:wrap;">
                <strong>${prest?.nom || '-'}</strong>
                <span class="text-muted">- ${sect?.nom || '-'}</span>
                <span class="badge ${getRiskBadgeClass(risk.risk)}" style="margin-left:auto;">${risk.label || '-'}</span>
                <span style="font-weight:700;color:var(--primary);">${csrbo} ${t('months')}</span>
                <button class="btn-icon" onclick="toggleAccordion('${accId}')">${ICONS.chevron}</button>
            </div>
            <div class="accordion-body" id="acc-body-${accId}">${saPlans}</div>
        </div>`;
    }).join('');

    return `<div class="page-header" id="printStart_plans"><h2>${pageTitle}</h2>
        <div class="flex gap-1">
            <button class="btn btn-primary btn-sm" onclick="expandCollapseAll('plansContainer',true)">${t('expand_all')}</button>
            <button class="btn btn-primary btn-sm" onclick="expandCollapseAll('plansContainer',false)">${t('collapse_all')}</button>
            <button class="btn btn-primary btn-sm" onclick="printPage('printStart_plans')">${ICONS.print} ${t('print')}</button>
        </div>
    </div>${filtersHtml}
    <div class="results-info">${t('results_count', filtered.length)}</div>
    <div id="plansContainer">${rows}</div>`;
}

async function exportPlansPDF() {
    const f = window._planFilters;
    const params = new URLSearchParams();
    if (f.domaine) params.set('domaine', f.domaine);
    if (f.secteur) params.set('secteur', f.secteur);
    if (f.prestataire) params.set('prestataire', f.prestataire);
    if (f.search) params.set('search', f.search);
    try {
        const token = localStorage.getItem('pr_token');
        const res = await fetch(`${MODULE_API}/plans/export-pdf?${params}`, { headers: { Authorization: `Bearer ${token}` } });
        if (!res.ok) throw new Error('Export failed');
        const blob = await res.blob();
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = 'plans_surveillance.pdf';
        a.click();
        URL.revokeObjectURL(a.href);
    } catch (e) { showToast(e.message, 'error'); }
}

// ══════════════════════════════════════
//  BIBLIOTHEQUE (Change 7: file picker workflow)
// ══════════════════════════════════════
function renderBibliotheque() {
    const D = APP_STATE.data;
    const docs = D.documents || [];
    const isAdmin = APP_STATE.user?.role === 'Administrateur';

    return `
    <div class="page-header">
        <h2>${t('library')}</h2>
        <button class="btn btn-primary" onclick="triggerFileUpload()">${ICONS.upload} ${t('upload')}</button>
        <input type="file" id="docFileInput" style="display:none" onchange="handleDocFileSelected(event)">
    </div>
    <div class="table-container">
        <table class="data-table">
            <thead><tr><th>${t('name')}</th><th>Type</th><th>${t('date')}</th><th>${t('actions')}</th></tr></thead>
            <tbody>${docs.map(d => `<tr>
                <td>${d.nom}</td><td>${d.type || '-'}</td>
                <td class="date-cell">${formatDate(d.date_upload)}</td>
                <td class="actions-cell">
                    <button class="btn-icon" onclick="downloadDoc('${d.id}','${d.nom}')" title="${t('download')}">${ICONS.download}</button>
                    ${isAdmin ? `<button class="btn-icon danger" onclick="deleteDoc('${d.id}')">${ICONS.trash}</button>` : ''}
                </td>
            </tr>`).join('') || `<tr><td colspan="4" class="text-center">${t('no_document')}</td></tr>`}</tbody>
        </table>
    </div>`;
}

function triggerFileUpload() {
    document.getElementById('docFileInput')?.click();
}

function handleDocFileSelected(event) {
    const file = event.target.files[0];
    if (!file) return;
    const ext = file.name.split('.').pop()?.toUpperCase() || '';
    const baseName = file.name.replace(/\.[^.]+$/, '');

    showModal(t('upload'), `
        <div class="form-group"><label>${t('file_name')}</label><input id="docName" type="text" value="${baseName}"></div>
        <div class="form-group"><label>Type</label><input id="docType" type="text" value="${ext}"></div>
        <div style="font-size:0.82rem;color:var(--text-muted);margin-top:0.5rem;">${file.name} (${(file.size / 1024).toFixed(1)} KB)</div>
    `, `<button class="btn btn-outline" onclick="closeModal()">${t('cancel')}</button>
        <button class="btn btn-primary" onclick="uploadDocWithFile()">${t('save')}</button>`);

    window._pendingDocFile = file;
}

async function uploadDocWithFile() {
    const nom = document.getElementById('docName').value;
    const type = document.getElementById('docType').value;
    if (!nom) { showToast('Nom requis', 'error'); return; }
    try {
        const formData = new FormData();
        formData.append('nom', nom);
        formData.append('type', type);
        if (window._pendingDocFile) formData.append('file', window._pendingDocFile);

        const token = localStorage.getItem('pr_token');
        const res = await fetch('/api/documents', {
            method: 'POST',
            headers: { Authorization: `Bearer ${token}` },
            body: formData
        });
        if (!res.ok) { const d = await res.json(); throw new Error(d.error || 'Error'); }

        window._pendingDocFile = null;
        document.getElementById('docFileInput').value = '';
        closeModal();
        await loadAllData();
        renderPage();
        showToast('OK');
    } catch (e) { showToast(e.message, 'error'); }
}

async function deleteDoc(id) {
    if (!confirm(t('confirm_delete'))) return;
    try { await api(`/api/documents/${id}`, { method: 'DELETE' }); await loadAllData(); renderPage(); } catch (e) { showToast(e.message, 'error'); }
}

async function downloadDoc(id, nom) {
    try {
        const token = localStorage.getItem('pr_token');
        const res = await fetch(`/api/documents/${id}/download`, { headers: { Authorization: `Bearer ${token}` } });
        if (!res.ok) throw new Error('Download failed');
        const blob = await res.blob();
        const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = nom || 'document'; a.click();
    } catch (e) { showToast(e.message, 'error'); }
}

// ══════════════════════════════════════
//  GESTION DES ACCES (Change 6: search + horizontal icons)
// ══════════════════════════════════════
window._usersCache = [];

function renderAcces() {
    if (APP_STATE.user?.role !== 'Administrateur') return `<div class="alert alert-error">${t('no_data')}</div>`;

    return `
    <div class="page-header">
        <h2>${t('access_mgmt')}</h2>
        <div class="flex gap-1">
            <input type="text" class="input-sm" id="userSearch" placeholder="${t('search')}" oninput="filterUsersTable()">
            <button class="btn btn-primary" onclick="openUserModal()">${ICONS.plus} ${t('new_user')}</button>
        </div>
    </div>
    <div class="table-container" id="usersTable"><div class="loading-spinner"></div></div>`;
}

async function loadUsersTable() {
    if (APP_STATE.currentPage !== 'acces') return;
    try {
        window._usersCache = await api('/api/users');
        renderUsersFiltered();
    } catch (e) { console.error(e); }
}

function filterUsersTable() {
    renderUsersFiltered();
}

function renderUsersFiltered() {
    const domaines = APP_STATE.data.domaines || [];
    const el = document.getElementById('usersTable');
    if (!el) return;
    const searchVal = (document.getElementById('userSearch')?.value || '').toLowerCase();
    const users = window._usersCache.filter(u => !searchVal || (u.nom || '').toLowerCase().includes(searchVal));

    el.innerHTML = `<table class="data-table">
        <thead><tr><th>${t('name')}</th><th>Email</th><th>${t('password')}</th><th>${t('role')}</th><th>${t('domains_sectors')}</th><th>${t('status')}</th><th>${t('actions')}</th></tr></thead>
        <tbody>${users.map(u => {
            const doms = (u.domaines || []).map(d => {
                const dom = domaines.find(x => x.id === d);
                return dom ? dom.code : d;
            }).join(', ');
            return `<tr class="${u.actif === false || u.actif === 0 ? 'row-inactive' : ''}">
                <td><strong>${u.nom}</strong></td><td>${u.email}</td>
                <td>
                    <span id="pw-mask-${u.id}" style="font-family:monospace;letter-spacing:2px;">••••••••</span>
                    <span id="pw-clear-${u.id}" style="display:none;font-family:monospace;font-weight:600;color:var(--primary);"></span>
                    ${u.has_temp_password ? `<button class="btn-icon" onclick="revealPassword('${u.id}')" title="${t('show_password')}">${ICONS.eye || '👁'}</button>` : ''}
                </td>
                <td><span class="badge badge-draft">${u.role}</span></td>
                <td>${doms || '-'}</td>
                <td><span class="badge ${u.actif !== false && u.actif !== 0 ? 'badge-active' : 'badge-inactive'}">${u.actif !== false && u.actif !== 0 ? t('active') : t('inactive')}</span></td>
                <td class="actions-cell">
                    <button class="btn-icon" onclick="openUserModal('${u.id}')" title="${t('edit')}">${ICONS.edit}</button>
                    <button class="btn-icon" onclick="resetUserPw('${u.id}')" title="${t('reset_password')}">${ICONS.refresh}</button>
                    <button class="btn-icon" onclick="showUserLogs('${u.id}')" title="${t('connection_logs')}">${ICONS.user}</button>
                </td>
            </tr>`;
        }).join('')}</tbody>
    </table>`;
}

async function openUserModal(userId) {
    const domaines = APP_STATE.data.domaines || [];
    let user = null;
    if (userId) {
        const users = await api('/api/users');
        user = users.find(u => u.id === userId);
    }

    showModal(userId ? t('edit') + ' ' + t('user') : t('new_user'), `
        <div class="form-row">
            <div class="form-group"><label>${t('name')}</label><input id="uNom" value="${user?.nom || ''}"></div>
            <div class="form-group"><label>Email</label><input id="uEmail" value="${user?.email || ''}"></div>
        </div>
        <div class="form-row">
            <div class="form-group"><label>${t('role')}</label>
                <select id="uRole">
                    ${['Consultation','Evaluateur','Validateur','Administrateur'].map(r =>
                        `<option value="${r}" ${user?.role===r?'selected':''}>${r}</option>`).join('')}
                </select>
            </div>
            <div class="form-group"><label>${t('status')}</label>
                <select id="uActif">
                    <option value="true" ${user?.actif !== false ? 'selected' : ''}>${t('active')}</option>
                    <option value="false" ${user?.actif === false ? 'selected' : ''}>${t('inactive')}</option>
                </select>
            </div>
        </div>
        <div class="form-group"><label>${t('domains_sectors')}</label>
            <div style="display:flex;flex-wrap:wrap;gap:0.5rem;">
                ${domaines.map(d => `<label style="display:flex;align-items:center;gap:0.25rem;font-size:0.85rem;">
                    <input type="checkbox" class="domCheck" value="${d.id}" ${(user?.domaines||[]).includes(d.id)?'checked':''}> ${d.code}
                </label>`).join('')}
            </div>
        </div>
    `, `<button class="btn btn-outline" onclick="closeModal()">${t('cancel')}</button>
        <button class="btn btn-primary" onclick="saveUser('${userId || ''}')">${t('save')}</button>`);
}

async function saveUser(userId) {
    const data = {
        nom: document.getElementById('uNom').value,
        email: document.getElementById('uEmail').value,
        role: document.getElementById('uRole').value,
        actif: document.getElementById('uActif').value === 'true',
        domaines: [...document.querySelectorAll('.domCheck:checked')].map(c => c.value)
    };
    try {
        if (userId) {
            await api(`/api/users/${userId}`, { method: 'PUT', body: JSON.stringify(data) });
        } else {
            const res = await api('/api/users', { method: 'POST', body: JSON.stringify(data) });
            if (res.temp_password) showToast(`${t('password_gen')}: ${res.temp_password}`, 'warning');
        }
        closeModal(); renderPage();
    } catch (e) { showToast(e.message, 'error'); }
}

async function resetUserPw(userId) {
    if (!confirm(t('confirm_action'))) return;
    try {
        const res = await api(`/api/users/${userId}/reset-password`, { method: 'POST' });
        showToast(`${t('password_gen')}: ${res.new_password}`, 'warning');
        // Open mailto to notify user
        const user = (window._usersCache || []).find(u => u.id === userId);
        if (user?.email) {
            const subject = encodeURIComponent('Réinitialisation de mot de passe - Profil de Risque');
            const body = encodeURIComponent(`Bonjour,\n\nVotre mot de passe a été réinitialisé.\n\nNom d'utilisateur : ${user.email}\nNouveau mot de passe : ${res.new_password}\n\nVeuillez changer votre mot de passe lors de votre prochaine connexion.\n\nCordialement`);
            window.location.href = `mailto:${user.email}?subject=${subject}&body=${body}`;
        }
    } catch (e) { showToast(e.message, 'error'); }
}

async function revealPassword(userId) {
    showModal(t('confirm_admin_password'), `
        <div class="form-group">
            <label>${t('admin_password')}</label>
            <input type="password" id="adminPwConfirm" placeholder="${t('password')}">
        </div>
    `, `<button class="btn btn-outline" onclick="closeModal()">${t('cancel')}</button>
        <button class="btn btn-primary" onclick="doRevealPassword('${userId}')">${t('confirm_password_label')}</button>`);
    setTimeout(() => document.getElementById('adminPwConfirm')?.focus(), 200);
}

async function doRevealPassword(userId) {
    const adminPw = document.getElementById('adminPwConfirm')?.value;
    if (!adminPw) { showToast(t('required_field'), 'error'); return; }
    try {
        const res = await api(`/api/users/${userId}/reveal-password`, {
            method: 'POST', body: JSON.stringify({ admin_password: adminPw })
        });
        closeModal();
        const maskEl = document.getElementById(`pw-mask-${userId}`);
        const clearEl = document.getElementById(`pw-clear-${userId}`);
        if (maskEl && clearEl && res.temp_password) {
            maskEl.style.display = 'none';
            clearEl.textContent = res.temp_password;
            clearEl.style.display = 'inline';
            // Auto-hide after 10 seconds
            setTimeout(() => {
                maskEl.style.display = 'inline';
                clearEl.style.display = 'none';
                clearEl.textContent = '';
            }, 10000);
        }
    } catch (e) { showToast(e.message, 'error'); }
}

async function showUserLogs(userId) {
    const users = await api('/api/users');
    const user = users.find(u => u.id === userId);
    if (!user) return;
    const logs = user.logs || [];
    showModal(`${t('connection_logs')} - ${user.nom}`, `
        <div class="log-list">
            ${logs.map(l => `<div class="log-item">
                <span class="log-action">${l.action}</span>
                <span class="log-date">${formatDate(l.date)}</span>
            </div>`).join('') || `<div class="text-center">${t('no_data')}</div>`}
        </div>
    `);
}

// ══════════════════════════════════════
//  PARAMETRES
// ══════════════════════════════════════
function renderParametres() {
    const sub = APP_STATE.currentSub;
    switch (sub) {
        case 'indicateurs': return renderParamIndicateurs();
        case 'indices': return renderParamIndices();
        case 'capacite': return renderParamCapacite();
        case 'archives': return renderParamArchives();
        default: return renderParamIndicateurs();
    }
}

// Phase 9 — Capacité inspecteurs (Chap. 4 §4.4)
function renderParamCapacite() {
    const D = APP_STATE.data;
    const inspecteurs = (D.users || []).filter(u => (u.role_m1 === 'M1_Contributeur' || u.role_m1 === 'M1_Validateur'));
    const evals = (D.evaluations || []).filter(e => e.statut !== 'archive');
    // Count per-inspector workload (designated as evaluator across active evals)
    const charge = {};
    evals.forEach(ev => {
        (ev.evaluateurs_designes || []).forEach(uid => {
            charge[uid] = (charge[uid] || 0) + 1;
        });
    });
    const rows = inspecteurs.map(u => {
        const name = (`${u.prenom || ''} ${u.nom || ''}`.trim()) || u.nom_utilisateur || u.email || u.id;
        const c = charge[u.id] || 0;
        const flag = c >= 5 ? '🔴' : c >= 3 ? '🟡' : '🟢';
        return `<tr><td>${flag}</td><td>${name}</td><td>${u.role_m1?.replace('M1_', '') || '-'}</td><td>${(u.domaines || []).join(', ') || '-'}</td><td style="text-align:right;font-weight:700;">${c}</td></tr>`;
    }).join('');
    return `<div class="page-header"><h2>Capacité des inspecteurs</h2></div>
    <p style="color:var(--text-muted);font-size:0.85rem;margin-bottom:1rem;">Charge de chaque inspecteur — nombre d'évaluations où il est désigné. 🟢 ≤2  🟡 3-4  🔴 ≥5</p>
    <table class="data-table"><thead><tr><th></th><th>Inspecteur</th><th>Rôle M1</th><th>Domaines</th><th style="text-align:right;">Évaluations actives</th></tr></thead>
    <tbody>${rows || '<tr><td colspan="5" class="text-center">Aucun inspecteur recensé</td></tr>'}</tbody></table>`;
}

// Phase 10 — Archives (Chap. 4 §4.5) : conservation 5 ans après fin de cycle
function renderParamArchives() {
    const D = APP_STATE.data;
    const evals = (D.evaluations || []).filter(e => e.statut === 'valide');
    // Compute date_fin_retention = date_validation + 5 years
    const rows = evals.map(ev => {
        const prest = (D.prestataires || []).find(p => p.id === ev.prestataire_id) || {};
        const sect = (D.secteurs || []).find(s => s.id === ev.secteur_id) || {};
        const dval = ev.date_validation || ev.date || '';
        let dret = '';
        try {
            const d = new Date(dval); d.setFullYear(d.getFullYear() + 5);
            dret = d.toISOString().slice(0, 10);
        } catch (e) {}
        const expired = dret && new Date(dret) < new Date();
        return `<tr><td>${prest.nom || '-'}</td><td>${sect.code || '-'}</td><td>${formatDate(dval)}</td><td>${dret}</td><td>${expired ? '<span style="color:#dc2626;font-weight:700;">Expiré</span>' : '<span style="color:#059669;">Conservé</span>'}</td></tr>`;
    }).join('');
    return `<div class="page-header"><h2>Archives — politique de rétention</h2></div>
    <p style="color:var(--text-muted);font-size:0.85rem;margin-bottom:1rem;">Les rapports d'évaluation, les plans et les comptes-rendus sont conservés au moins 5 ans après la fin du cycle de surveillance.</p>
    <table class="data-table"><thead><tr><th>Prestataire</th><th>Secteur</th><th>Date validation</th><th>Conservation jusqu'au</th><th>Statut</th></tr></thead>
    <tbody>${rows || '<tr><td colspan="5" class="text-center">Aucune évaluation validée</td></tr>'}</tbody></table>`;
}

// ── Indices & Seuils ──
function renderParamIndices() {
    const indices = window.PESSCO?.sharedData?.indices || {};
    const isAdmin = isM1Admin();
    return `
    <div class="page-header"><h2>${t('indices_seuils')}</h2></div>
    <div class="card" style="max-width:600px;">
        <h4 style="color:var(--primary);margin-bottom:1rem;">${t('conformity')}</h4>
        <div class="form-row">
            <div class="form-group"><label>Seuil Haut</label><input id="idxConf1" class="input" type="number" step="0.01" min="0" max="1" value="${indices.conf1||0.8}" ${!isAdmin?'disabled':''}></div>
            <div class="form-group"><label>Seuil Bas</label><input id="idxConf2" class="input" type="number" step="0.01" min="0" max="1" value="${indices.conf2||0.5}" ${!isAdmin?'disabled':''}></div>
        </div>
        <h4 style="color:var(--primary);margin-bottom:1rem;">${t('performance')}</h4>
        <div class="form-row">
            <div class="form-group"><label>Seuil Haut</label><input id="idxPerf1" class="input" type="number" step="0.01" min="0" max="1" value="${indices.perf1||0.8}" ${!isAdmin?'disabled':''}></div>
            <div class="form-group"><label>Seuil Bas</label><input id="idxPerf2" class="input" type="number" step="0.01" min="0" max="1" value="${indices.perf2||0.5}" ${!isAdmin?'disabled':''}></div>
        </div>
        <h4 style="color:var(--primary);margin-bottom:1rem;">${t('complexity')}</h4>
        <div class="form-row">
            <div class="form-group"><label>Seuil Haut</label><input id="idxExpo1" class="input" type="number" step="0.01" min="0" max="1" value="${indices.expo1||0.8}" ${!isAdmin?'disabled':''}></div>
            <div class="form-group"><label>Seuil Bas</label><input id="idxExpo2" class="input" type="number" step="0.01" min="0" max="1" value="${indices.expo2||0.5}" ${!isAdmin?'disabled':''}></div>
        </div>
        ${isAdmin ? `<button class="btn btn-primary" onclick="saveModuleIndices()">${ICONS.check || '✓'} ${t('save')}</button>` : ''}
    </div>`;
}

async function saveModuleIndices() {
    const data = {
        conf1: parseFloat(document.getElementById('idxConf1').value),
        conf2: parseFloat(document.getElementById('idxConf2').value),
        perf1: parseFloat(document.getElementById('idxPerf1').value),
        perf2: parseFloat(document.getElementById('idxPerf2').value),
        expo1: parseFloat(document.getElementById('idxExpo1').value),
        expo2: parseFloat(document.getElementById('idxExpo2').value)
    };
    try {
        await api('/api/indices', { method: 'PUT', body: JSON.stringify(data) });
        window.PESSCO.sharedData.indices = data;
        showToast(t('save') + ' OK');
    } catch (e) { showToast(e.message, 'error'); }
}

// ── Domaines (Change 3: accordion + filters) ──
window._domFilters = { domaine: '', secteur: '', sa: '', search: '' };

function renderParamDomaines() {
    const D = APP_STATE.data;
    const domaines = D.domaines || [];
    const secteurs = D.secteurs || [];
    const sousActivites = D.sousActivites || [];
    const isAdmin = APP_STATE.user?.role === 'Administrateur';
    const f = window._domFilters;

    // Apply filters
    let filteredDomaines = domaines;
    if (f.domaine) filteredDomaines = domaines.filter(d => d.id === f.domaine);
    const searchLower = (f.search || '').toLowerCase();

    const filtersHtml = `
    <div class="filters-bar">
        <div class="filters-row">
            <div class="filter-group">
                <label>${t('domain')}</label>
                <select onchange="window._domFilters.domaine=this.value;renderPage();">
                    <option value="">${t('all_domains')}</option>
                    ${domaines.map(d => `<option value="${d.id}" ${f.domaine===d.id?'selected':''}>${d.code} - ${d.nom}</option>`).join('')}
                </select>
            </div>
            <div class="filter-group">
                <label>${t('sector')}</label>
                <select onchange="window._domFilters.secteur=this.value;renderPage();">
                    <option value="">${t('all_sectors')}</option>
                    ${secteurs.map(s => `<option value="${s.id}" ${f.secteur===s.id?'selected':''}>${s.code} - ${s.nom}</option>`).join('')}
                </select>
            </div>
            <div class="filter-group">
                <label>S.A.</label>
                <select onchange="window._domFilters.sa=this.value;renderPage();">
                    <option value="">${t('all_sub_activities')}</option>
                    ${sousActivites.map(s => `<option value="${s.id}" ${f.sa===s.id?'selected':''}>${s.code} - ${s.nom}</option>`).join('')}
                </select>
            </div>
            <div class="filter-group filter-search">
                <label>${t('search')}</label>
                <input type="text" id="pr-dom-search" placeholder="${t('search')}" value="${f.search}" oninput="_pesSearchInput(this, () => { window._domFilters.search=document.getElementById('pr-dom-search').value; renderPage(); })">
            </div>
            <div class="filter-actions">
                <button class="btn btn-outline btn-sm" title="${t('reset_filters')}" onclick="window._domFilters={domaine:'',secteur:'',sa:'',search:''};renderPage();">${ICONS.refresh}</button>
            </div>
        </div>
    </div>`;

    let accordionHtml = '';
    filteredDomaines.forEach(dom => {
        let domSecteurs = secteurs.filter(s => s.domaine_id === dom.id);
        if (f.secteur) domSecteurs = domSecteurs.filter(s => s.id === f.secteur);

        // Filter by SA or search
        domSecteurs = domSecteurs.filter(sec => {
            let secSAs = sousActivites.filter(sa => sa.secteur_id === sec.id);
            if (f.sa) secSAs = secSAs.filter(sa => sa.id === f.sa);
            if (searchLower) {
                const matchDom = (dom.nom + dom.code).toLowerCase().includes(searchLower);
                const matchSec = (sec.nom + sec.code).toLowerCase().includes(searchLower);
                const matchSA = secSAs.some(sa => (sa.nom + sa.code).toLowerCase().includes(searchLower));
                return matchDom || matchSec || matchSA;
            }
            return f.sa ? secSAs.length > 0 : true;
        });

        if (!domSecteurs.length && (f.secteur || f.sa || searchLower)) return;

        const secCount = domSecteurs.length;
        const domId = `dom_${dom.id}`;

        accordionHtml += `
        <div class="accordion-item acc-level-1">
            <div class="accordion-header" data-acc-id="${domId}" onclick="toggleAccordion('${domId}')">
                <span class="chevron">${ICONS.chevron}</span>
                <span class="acc-title">${dom.code} - ${dom.nom}</span>
                <span class="acc-count">${secCount} ${t('sector')}(s)</span>
                ${isAdmin ? `<div class="acc-actions"><button class="btn-icon" onclick="event.stopPropagation();openEntityModal('domaines','${dom.id}')">${ICONS.edit}</button></div>` : ''}
            </div>
            <div class="accordion-body" id="acc-body-${domId}">
                ${domSecteurs.map(sec => {
                    let secSAs = sousActivites.filter(sa => sa.secteur_id === sec.id);
                    if (f.sa) secSAs = secSAs.filter(sa => sa.id === f.sa);
                    const secId = `sec_${sec.id}`;
                    return `
                    <div class="accordion-item acc-level-2">
                        <div class="accordion-header" data-acc-id="${secId}" onclick="toggleAccordion('${secId}')">
                            <span class="chevron">${ICONS.chevron}</span>
                            <span class="acc-title"><strong>${sec.code}</strong> - ${sec.nom} <span class="text-muted">(CSN: ${sec.csn} ${t('months')})</span></span>
                            <span class="acc-count">${secSAs.length} S.A.</span>
                            ${isAdmin ? `<div class="acc-actions"><button class="btn-icon" onclick="event.stopPropagation();openEntityModal('secteurs','${sec.id}')">${ICONS.edit}</button></div>` : ''}
                        </div>
                        <div class="accordion-body" id="acc-body-${secId}">
                            ${secSAs.map(sa => `
                            <div class="acc-level-4">
                                <span class="acc-code">${sa.code}</span>
                                <span class="acc-label">${sa.nom}</span>
                                ${isAdmin ? `<button class="btn-icon" onclick="openEntityModal('sous_activites','${sa.id}')">${ICONS.edit}</button>` : ''}
                            </div>`).join('')}
                            ${!secSAs.length ? `<div class="text-center">${t('no_data')}</div>` : ''}
                        </div>
                    </div>`;
                }).join('')}
            </div>
        </div>`;
    });

    return `
    <div class="page-header" id="printStart_domaines">
        <h2>${t('domains_sectors')}</h2>
        <div class="flex gap-1">
            <button class="btn btn-primary btn-sm" onclick="expandCollapseAll('domAccordion',true)">${t('expand_all')}</button>
            <button class="btn btn-primary btn-sm" onclick="expandCollapseAll('domAccordion',false)">${t('collapse_all')}</button>
            <button class="btn btn-primary btn-sm" onclick="printPage('printStart_domaines')">${ICONS.print} ${t('print')}</button>
            ${isAdmin ? `
            <button class="btn btn-primary btn-sm" onclick="openEntityModal('domaines')">${ICONS.plus} ${t('domain')}</button>
            <button class="btn btn-outline btn-sm" onclick="openEntityModal('secteurs')">${ICONS.plus} ${t('sector')}</button>
            <button class="btn btn-outline btn-sm" onclick="openEntityModal('sous_activites')">${ICONS.plus} S.A.</button>
            ` : ''}
        </div>
    </div>
    ${filtersHtml}
    <div class="accordion-container" id="domAccordion">
        ${accordionHtml || `<div class="text-center">${t('no_data')}</div>`}
    </div>`;
}

// ── Indicateurs (Change 2: accordion + filters + import/export) ──
window._indFilters = { type: '', domaine: '', secteur: '', sa: '', search: '' };

function renderParamIndicateurs() {
    const D = APP_STATE.data;
    const isAdmin = APP_STATE.user?.role === 'Administrateur';
    const f = window._indFilters;
    const secteurs = D.secteurs || [];
    const sousActivites = D.sousActivites || [];
    const domaines = D.domaines || [];
    const searchLower = (f.search || '').toLowerCase();

    const filtersHtml = `
    <div class="filters-bar">
        <div class="filters-row">
            <div class="filter-group">
                <label>${t('type')}</label>
                <select onchange="window._indFilters.type=this.value;renderPage();">
                    <option value="">${t('all_types')}</option>
                    <option value="conf" ${f.type==='conf'?'selected':''}>${t('conformity')}</option>
                    <option value="perf" ${f.type==='perf'?'selected':''}>${t('performance')}</option>
                    <option value="complex" ${f.type==='complex'?'selected':''}>${t('complexity')}</option>
                </select>
            </div>
            <div class="filter-group">
                <label>${t('domain')}</label>
                <select onchange="window._indFilters.domaine=this.value;renderPage();">
                    <option value="">${t('all_domains')}</option>
                    ${domaines.map(d => `<option value="${d.id}" ${f.domaine===d.id?'selected':''}>${d.code}</option>`).join('')}
                </select>
            </div>
            <div class="filter-group">
                <label>${t('sector')}</label>
                <select onchange="window._indFilters.secteur=this.value;renderPage();">
                    <option value="">${t('all_sectors')}</option>
                    ${secteurs.map(s => `<option value="${s.id}" ${f.secteur===s.id?'selected':''}>${s.code}</option>`).join('')}
                </select>
            </div>
            <div class="filter-group">
                <label>S.A.</label>
                <select onchange="window._indFilters.sa=this.value;renderPage();">
                    <option value="">${t('all_sub_activities')}</option>
                    ${sousActivites.map(s => `<option value="${s.id}" ${f.sa===s.id?'selected':''}>${s.code}</option>`).join('')}
                </select>
            </div>
            <div class="filter-group filter-search">
                <label>${t('search')}</label>
                <input type="text" id="pr-ind-search" placeholder="${t('search')}" value="${f.search}" oninput="_pesSearchInput(this, () => { window._indFilters.search=document.getElementById('pr-ind-search').value; renderPage(); })">
            </div>
            <div class="filter-actions">
                <button class="btn btn-outline btn-sm" title="${t('reset_filters')}" onclick="window._indFilters={type:'',domaine:'',secteur:'',sa:'',search:''};renderPage();">${ICONS.refresh}</button>
            </div>
        </div>
    </div>`;

    let accordionHtml = '';

    // -- Conformity indicators (Secteur > Indicateurs — 2 niveaux) --
    if (!f.type || f.type === 'conf') {
        let confInds = D.indConf || [];
        if (f.secteur) confInds = confInds.filter(i => i.secteur_id === f.secteur);
        if (f.domaine) {
            const domSectIds = secteurs.filter(s => s.domaine_id === f.domaine).map(s => s.id);
            confInds = confInds.filter(i => domSectIds.includes(i.secteur_id));
        }
        if (searchLower) confInds = confInds.filter(i => (i.code + ' ' + i.label).toLowerCase().includes(searchLower));

        if (confInds.length || (!f.type && !searchLower)) {
            // Group by sector
            const bySector = {};
            confInds.forEach(i => {
                const s = i.secteur_id || 'none';
                if (!bySector[s]) bySector[s] = [];
                bySector[s].push(i);
            });

            let confBody = '';
            Object.entries(bySector).forEach(([secId, inds]) => {
                const sec = secteurs.find(s => s.id === secId);
                const secAccId = `ind_conf_sec_${secId}`;
                confBody += `
                <div class="accordion-item acc-level-2">
                    <div class="accordion-header" data-acc-id="${secAccId}" onclick="toggleAccordion('${secAccId}')">
                        <span class="chevron">${ICONS.chevron}</span>
                        <span class="acc-title">${sec?.code || '-'} - ${sec?.nom || '-'}</span>
                        <span class="acc-count">${inds.length} ${t('indicator')}(s)</span>
                    </div>
                    <div class="accordion-body" id="acc-body-${secAccId}">
                        ${inds.map(i => `
                        <div class="indicator-item">
                            <div class="indicator-header">
                                <span class="acc-code">${i.code}</span>
                                <span class="acc-label">${i.label}</span>
                                ${isAdmin ? `<button class="btn-icon" onclick="openEntityModal('indicateurs_conf','${i.id}')">${ICONS.edit}</button>` : ''}
                            </div>
                            <div class="criteria-list">
                                ${i.c1 ? `<div class="criteria-item criteria-score-1-bad"><span class="criteria-label">1</span><span class="criteria-text">${i.c1}</span></div>` : ''}
                                ${i.c2 ? `<div class="criteria-item criteria-score-2-mid"><span class="criteria-label">2</span><span class="criteria-text">${i.c2}</span></div>` : ''}
                                ${i.c3 ? `<div class="criteria-item criteria-score-3-good"><span class="criteria-label">3</span><span class="criteria-text">${i.c3}</span></div>` : ''}
                            </div>
                        </div>`).join('')}
                    </div>
                </div>`;
            });

            const confId = 'ind_type_conf';
            accordionHtml += `
            <div class="accordion-item acc-level-1">
                <div class="accordion-header" data-acc-id="${confId}" onclick="toggleAccordion('${confId}')">
                    <span class="chevron">${ICONS.chevron}</span>
                    <span class="acc-title">${t('conformity')}</span>
                    <span class="acc-count">${confInds.length} ${t('indicator')}(s)</span>
                </div>
                <div class="accordion-body" id="acc-body-${confId}">${confBody}</div>
            </div>`;
        }
    }

    // -- Performance indicators --
    if (!f.type || f.type === 'perf') {
        let perfInds = D.indPerf || [];
        if (searchLower) perfInds = perfInds.filter(i => (i.code + ' ' + i.label).toLowerCase().includes(searchLower));

        if (perfInds.length || (!f.type && !searchLower)) {
            const perfId = 'ind_type_perf';
            accordionHtml += `
            <div class="accordion-item acc-level-1">
                <div class="accordion-header" data-acc-id="${perfId}" onclick="toggleAccordion('${perfId}')">
                    <span class="chevron">${ICONS.chevron}</span>
                    <span class="acc-title">${t('performance')}</span>
                    <span class="acc-count">${perfInds.length} ${t('indicator')}(s)</span>
                </div>
                <div class="accordion-body" id="acc-body-${perfId}">
                    ${perfInds.map(i => `
                    <div class="indicator-item">
                        <div class="indicator-header">
                            <span class="acc-code">${i.code}</span>
                            <span class="acc-label">${i.label}</span>
                            ${isAdmin ? `<button class="btn-icon" onclick="openEntityModal('indicateurs_perf','${i.id}')">${ICONS.edit}</button>` : ''}
                        </div>
                        <div class="criteria-list">
                            ${i.c1 ? `<div class="criteria-item criteria-score-1-bad"><span class="criteria-label">1</span><span class="criteria-text">${i.c1}</span></div>` : ''}
                            ${i.c2 ? `<div class="criteria-item criteria-score-2-mid"><span class="criteria-label">2</span><span class="criteria-text">${i.c2}</span></div>` : ''}
                            ${i.c3 ? `<div class="criteria-item criteria-score-3-good"><span class="criteria-label">3</span><span class="criteria-text">${i.c3}</span></div>` : ''}
                        </div>
                    </div>`).join('')}
                </div>
            </div>`;
        }
    }

    // -- Complexity indicators (Secteur > Sous-activité > Indicateurs — 3 niveaux) --
    if (!f.type || f.type === 'complex') {
        let compInds = D.indComplex || [];
        if (f.sa) compInds = compInds.filter(i => i.sous_activite_id === f.sa);
        if (f.secteur) {
            const secSAs = sousActivites.filter(sa => sa.secteur_id === f.secteur).map(sa => sa.id);
            compInds = compInds.filter(i => secSAs.includes(i.sous_activite_id));
        }
        if (f.domaine) {
            const domSects = secteurs.filter(s => s.domaine_id === f.domaine).map(s => s.id);
            const domSAs = sousActivites.filter(sa => domSects.includes(sa.secteur_id)).map(sa => sa.id);
            compInds = compInds.filter(i => domSAs.includes(i.sous_activite_id));
        }
        if (searchLower) compInds = compInds.filter(i => (i.code + ' ' + i.label).toLowerCase().includes(searchLower));

        if (compInds.length || (!f.type && !searchLower)) {
            // Group by SA first, then group SAs by sector
            const bySA = {};
            compInds.forEach(i => {
                const s = i.sous_activite_id || 'none';
                if (!bySA[s]) bySA[s] = [];
                bySA[s].push(i);
            });

            // Group SAs by their parent sector
            const bySector = {};
            Object.entries(bySA).forEach(([saId, inds]) => {
                const sa = sousActivites.find(s => s.id === saId);
                const secId = sa?.secteur_id || 'none';
                if (!bySector[secId]) bySector[secId] = {};
                bySector[secId][saId] = inds;
            });

            let compBody = '';
            Object.entries(bySector).forEach(([secId, saMap]) => {
                const sec = secteurs.find(s => s.id === secId);
                const secAccId = `ind_comp_sec_${secId}`;
                const totalInds = Object.values(saMap).reduce((sum, arr) => sum + arr.length, 0);
                const saCount = Object.keys(saMap).length;

                let saBody = '';
                Object.entries(saMap).forEach(([saId, inds]) => {
                    const sa = sousActivites.find(s => s.id === saId);
                    const saAccId = `ind_comp_sa_${saId}`;
                    saBody += `
                    <div class="accordion-item acc-level-3" style="margin-left:0.5rem;">
                        <div class="accordion-header" data-acc-id="${saAccId}" onclick="toggleAccordion('${saAccId}')">
                            <span class="chevron">${ICONS.chevron}</span>
                            <span class="acc-title">${sa?.code || '-'} - ${sa?.nom || '-'}</span>
                            <span class="acc-count">${inds.length} ${t('indicator')}(s)</span>
                        </div>
                        <div class="accordion-body" id="acc-body-${saAccId}">
                            ${inds.map(i => `
                            <div class="indicator-item">
                                <div class="indicator-header">
                                    <span class="acc-code">${i.code}</span>
                                    <span class="acc-label">${i.label}</span>
                                    ${isAdmin ? `<button class="btn-icon" onclick="openEntityModal('indicateurs_complex','${i.id}')">${ICONS.edit}</button>` : ''}
                                </div>
                                <div class="criteria-list">
                                    ${i.c1 ? `<div class="criteria-item criteria-score-1-good"><span class="criteria-label">1</span><span class="criteria-text">${i.c1}</span></div>` : ''}
                                    ${i.c2 ? `<div class="criteria-item criteria-score-2-mid"><span class="criteria-label">2</span><span class="criteria-text">${i.c2}</span></div>` : ''}
                                    ${i.c3 ? `<div class="criteria-item criteria-score-3-bad"><span class="criteria-label">3</span><span class="criteria-text">${i.c3}</span></div>` : ''}
                                </div>
                            </div>`).join('')}
                        </div>
                    </div>`;
                });

                compBody += `
                <div class="accordion-item acc-level-2">
                    <div class="accordion-header" data-acc-id="${secAccId}" onclick="toggleAccordion('${secAccId}')">
                        <span class="chevron">${ICONS.chevron}</span>
                        <span class="acc-title">${sec?.code || '-'} - ${sec?.nom || '-'}</span>
                        <span class="acc-count">${saCount} S.A. | ${totalInds} ${t('indicator')}(s)</span>
                    </div>
                    <div class="accordion-body" id="acc-body-${secAccId}">${saBody}</div>
                </div>`;
            });

            const compId = 'ind_type_complex';
            accordionHtml += `
            <div class="accordion-item acc-level-1">
                <div class="accordion-header" data-acc-id="${compId}" onclick="toggleAccordion('${compId}')">
                    <span class="chevron">${ICONS.chevron}</span>
                    <span class="acc-title">${t('complexity')}</span>
                    <span class="acc-count">${compInds.length} ${t('indicator')}(s)</span>
                </div>
                <div class="accordion-body" id="acc-body-${compId}">${compBody}</div>
            </div>`;
        }
    }

    return `
    <div class="page-header" id="printStart_indicateurs">
        <h2>${t('indicators')}</h2>
        <div class="flex gap-1">
            <button class="btn btn-primary btn-sm" onclick="expandCollapseAll('indAccordion',true)">${t('expand_all')}</button>
            <button class="btn btn-primary btn-sm" onclick="expandCollapseAll('indAccordion',false)">${t('collapse_all')}</button>
            <button class="btn btn-primary btn-sm" onclick="printPage('printStart_indicateurs')">${ICONS.print} ${t('print')}</button>
            <button class="btn btn-primary btn-sm" onclick="exportIndicateursExcel()" title="Exporter Excel">${ICONS.file_excel} Exporter Excel</button>
            <button class="btn btn-primary btn-sm" onclick="document.getElementById('indImportFile').click();" title="Importer Excel">${ICONS.upload} Importer Excel</button>
            <input type="file" id="indImportFile" accept=".xlsx,.xls" style="display:none" onchange="importIndicateursExcel(event)">
            ${isAdmin ? `
                <button class="btn btn-primary btn-sm" onclick="openEntityModal('indicateurs_conf')">${ICONS.plus} ${t('conformity')}</button>
                <button class="btn btn-primary btn-sm" onclick="openEntityModal('indicateurs_perf')">${ICONS.plus} ${t('performance')}</button>
                <button class="btn btn-primary btn-sm" onclick="openEntityModal('indicateurs_complex')">${ICONS.plus} ${t('complexity')}</button>
            ` : ''}
        </div>
    </div>
    ${filtersHtml}
    <div class="accordion-container" id="indAccordion">
        ${accordionHtml || `<div class="text-center">${t('no_data')}</div>`}
    </div>`;
}

async function exportIndicateursExcel() {
    try {
        const token = localStorage.getItem('pr_token');
        const res = await fetch(`${MODULE_API}/indicateurs/export`, { headers: { Authorization: `Bearer ${token}` } });
        if (!res.ok) throw new Error('Export failed');
        const blob = await res.blob();
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = 'indicateurs.xlsx';
        a.click();
        URL.revokeObjectURL(a.href);
    } catch (e) { showToast(e.message, 'error'); }
}

async function importIndicateursExcel(event) {
    const file = event.target.files[0];
    if (!file) return;
    try {
        const formData = new FormData();
        formData.append('file', file);
        const token = localStorage.getItem('pr_token');
        const res = await fetch(`${MODULE_API}/indicateurs/import`, {
            method: 'POST',
            headers: { Authorization: `Bearer ${token}` },
            body: formData
        });
        if (!res.ok) {
            const ct = res.headers.get('content-type') || '';
            if (ct.includes('application/json')) {
                const d = await res.json();
                throw new Error(d.error || 'Import failed');
            } else {
                throw new Error(`Erreur serveur (${res.status}). Vérifiez le format du fichier Excel. Les onglets attendus sont: Conformite, Performance, Complexite.`);
            }
        }
        const data = await res.json().catch(() => ({}));
        event.target.value = '';
        await loadAllData();
        renderPage();
        const a = data.added || 0, u = data.updated || 0;
        showToast(`Import : ${a} ajouté(s), ${u} mis à jour`);
    } catch (e) { showToast(e.message, 'error'); }
}

// ── Prestataires (Change 4: filters) ──
window._prestFilters = { domaine: '', secteur: '', search: '' };

// La vue Prestataires est désormais centralisée dans le portail (Configuration › Prestataires).
// L'implémentation locale précédente a été retirée pour éviter d'avoir deux pages distinctes.
// Pour ouvrir un prestataire, utilisez Configuration > Prestataires depuis le portail.

// ── Entity Modal (shared) ──
async function openEntityModal(collection, itemId) {
    const D = APP_STATE.data;
    let item = null;
    if (itemId) {
        const items = D[collection] || D[collection.replace('_','')] || [];
        item = items.find(i => i.id === itemId);
        if (!item) {
            const apiMap = { domaines:'/api/domaines', secteurs:'/api/secteurs', sous_activites:'/api/sous-activites',
                indicateurs_conf:`${MODULE_API}/indicateurs-conf`, indicateurs_perf:`${MODULE_API}/indicateurs-perf`, indicateurs_complex:`${MODULE_API}/indicateurs-complex`,
                prestataires:'/api/prestataires' };
            try { item = await api(`${apiMap[collection]}/${itemId}`); } catch(e) {}
        }
    }

    let fields = '';
    if (collection === 'domaines') {
        fields = `
        <div class="form-row"><div class="form-group"><label>${t('code')}</label><input id="eCode" value="${item?.code||''}"></div>
        <div class="form-group"><label>${t('name')}</label><input id="eNom" value="${item?.nom||''}"></div></div>`;
    } else if (collection === 'secteurs') {
        fields = `
        <div class="form-row"><div class="form-group"><label>${t('code')}</label><input id="eCode" value="${item?.code||''}"></div>
        <div class="form-group"><label>${t('domain')}</label><select id="eDomaine">${(D.domaines||[]).map(d=>`<option value="${d.id}" ${item?.domaine_id===d.id?'selected':''}>${d.code} - ${d.nom}</option>`).join('')}</select></div></div>
        <div class="form-row"><div class="form-group"><label>${t('name')}</label><input id="eNom" value="${item?.nom||''}"></div>
        <div class="form-group"><label>CSN (${t('months')})</label><input id="eCsn" type="number" value="${item?.csn||24}"></div></div>`;
    } else if (collection === 'sous_activites') {
        fields = `
        <div class="form-row"><div class="form-group"><label>${t('code')}</label><input id="eCode" value="${item?.code||''}"></div>
        <div class="form-group"><label>${t('sector')}</label><select id="eSecteur">${(D.secteurs||[]).map(s=>`<option value="${s.id}" ${item?.secteur_id===s.id?'selected':''}>${s.code} - ${s.nom}</option>`).join('')}</select></div></div>
        <div class="form-group"><label>${t('name')}</label><input id="eNom" value="${item?.nom||''}"></div>`;
    } else if (collection === 'indicateurs_conf') {
        fields = `
        <div class="form-row"><div class="form-group"><label>${t('code')}</label><input id="eCode" value="${item?.code||''}"></div>
        <div class="form-group"><label>${t('sector')}</label><select id="eSecteur">${(D.secteurs||[]).map(s=>`<option value="${s.id}" ${item?.secteur_id===s.id?'selected':''}>${s.code}</option>`).join('')}</select></div></div>
        <div class="form-group"><label>${t('label')}</label><textarea id="eLabel" class="auto-grow" rows="1" style="width:100%;resize:vertical;">${item?.label||''}</textarea></div>
        <div class="form-group"><label>${t('criterion1')} (${t('level1')})</label><textarea id="eC1" class="auto-grow" rows="1" style="width:100%;resize:vertical;">${item?.c1||''}</textarea></div>
        <div class="form-group"><label>${t('criterion2')} (${t('level2')})</label><textarea id="eC2" class="auto-grow" rows="1" style="width:100%;resize:vertical;">${item?.c2||''}</textarea></div>
        <div class="form-group"><label>${t('criterion3')} (${t('level3')})</label><textarea id="eC3" class="auto-grow" rows="1" style="width:100%;resize:vertical;">${item?.c3||''}</textarea></div>`;
    } else if (collection === 'indicateurs_perf') {
        fields = `
        <div class="form-group"><label>${t('code')}</label><input id="eCode" value="${item?.code||''}"></div>
        <div class="form-group"><label>${t('label')}</label><textarea id="eLabel" class="auto-grow" rows="1" style="width:100%;resize:vertical;">${item?.label||''}</textarea></div>
        <div class="form-group"><label>${t('criterion1')}</label><textarea id="eC1" class="auto-grow" rows="1" style="width:100%;resize:vertical;">${item?.c1||''}</textarea></div>
        <div class="form-group"><label>${t('criterion2')}</label><textarea id="eC2" class="auto-grow" rows="1" style="width:100%;resize:vertical;">${item?.c2||''}</textarea></div>
        <div class="form-group"><label>${t('criterion3')}</label><textarea id="eC3" class="auto-grow" rows="1" style="width:100%;resize:vertical;">${item?.c3||''}</textarea></div>`;
    } else if (collection === 'indicateurs_complex') {
        fields = `
        <div class="form-row"><div class="form-group"><label>${t('code')}</label><input id="eCode" value="${item?.code||''}"></div>
        <div class="form-group"><label>S.A.</label><select id="eSA">${(D.sousActivites||[]).map(s=>`<option value="${s.id}" ${item?.sous_activite_id===s.id?'selected':''}>${s.code} - ${s.nom}</option>`).join('')}</select></div></div>
        <div class="form-group"><label>${t('label')}</label><textarea id="eLabel" class="auto-grow" rows="1" style="width:100%;resize:vertical;">${item?.label||''}</textarea></div>
        <div class="form-group"><label>${t('criterion1')}</label><textarea id="eC1" class="auto-grow" rows="1" style="width:100%;resize:vertical;">${item?.c1||''}</textarea></div>
        <div class="form-group"><label>${t('criterion2')}</label><textarea id="eC2" class="auto-grow" rows="1" style="width:100%;resize:vertical;">${item?.c2||''}</textarea></div>
        <div class="form-group"><label>${t('criterion3')}</label><textarea id="eC3" class="auto-grow" rows="1" style="width:100%;resize:vertical;">${item?.c3||''}</textarea></div>`;
    } else if (collection === 'prestataires') {
        fields = `
        <div class="form-row"><div class="form-group"><label>${t('name')}</label><input id="eNom" value="${item?.nom||''}"></div>
        <div class="form-group"><label>${t('trigramme')}</label><input id="eTri" value="${item?.trigramme||''}" maxlength="3"></div></div>
        <div class="form-row"><div class="form-group"><label>${t('sector')}</label><select id="eSecteur">${(D.secteurs||[]).map(s=>`<option value="${s.id}" ${item?.secteur_id===s.id?'selected':''}>${s.code} - ${s.nom}</option>`).join('')}</select></div>
        <div class="form-group"><label>${t('domain')}</label><select id="eDomaine">${(D.domaines||[]).map(d=>`<option value="${d.id}" ${item?.domaine_id===d.id?'selected':''}>${d.code}</option>`).join('')}</select></div></div>
        <div class="form-row"><div class="form-group"><label>${t('contact')}</label><input id="eContact" value="${item?.contact_nom||''}"></div>
        <div class="form-group"><label>${t('telephone')}</label><input id="eTel" value="${item?.contact_tel||''}"></div></div>
        <div class="form-group"><label>${t('email_label')}</label><input id="eEmail" value="${item?.contact_email||''}"></div>
        <hr style="border:none;border-top:1px solid var(--border);margin:0.5rem 0;">
        <div style="font-weight:600;font-size:0.85rem;margin-bottom:0.4rem;">Surveillance basée sur le risque (Chap. 4 §4.2.1)</div>
        <div class="form-row">
            <div class="form-group"><label>Date de certification / agrément</label>
                <input id="eDateCert" type="date" value="${item?.date_certification||''}"></div>
            <div class="form-group"><label style="display:flex;align-items:center;gap:0.4rem;font-weight:500;">
                <input id="eIsNouveau" type="checkbox" ${item?.is_nouveau?'checked':''} style="margin:0;">
                Nouveau prestataire (2 ans avant SBR)</label></div>
        </div>
        <div class="form-group"><label>Date butoir SBR (auto-calculée si vide)</label>
            <input id="eDateButoir" type="date" value="${item?.date_butoir||''}"></div>`;
    }

    showModal(itemId ? t('edit') : t('add'), fields,
        `<button class="btn btn-outline" onclick="closeModal()">${t('cancel')}</button>
         ${itemId ? `<button class="btn btn-danger btn-sm" onclick="deleteEntity('${collection}','${itemId}')">${t('delete')}</button>` : ''}
         <button class="btn btn-primary" onclick="saveEntity('${collection}','${itemId||''}')">${t('save')}</button>`, 'modal-lg');
}

async function saveEntity(collection, itemId) {
    const apiMap = { domaines:'/api/domaines', secteurs:'/api/secteurs', sous_activites:'/api/sous-activites',
        indicateurs_conf:`${MODULE_API}/indicateurs-conf`, indicateurs_perf:`${MODULE_API}/indicateurs-perf`,
        indicateurs_complex:`${MODULE_API}/indicateurs-complex`, prestataires:'/api/prestataires' };
    const endpoint = apiMap[collection];

    let data = {};
    if (collection === 'domaines') {
        const code = document.getElementById('eCode').value;
        data = { id: itemId || code, code, nom: document.getElementById('eNom').value };
    } else if (collection === 'secteurs') {
        const code = document.getElementById('eCode').value;
        data = { id: itemId || code, code, nom: document.getElementById('eNom').value,
                 domaine_id: document.getElementById('eDomaine').value, csn: parseInt(document.getElementById('eCsn').value) || 24 };
    } else if (collection === 'sous_activites') {
        const code = document.getElementById('eCode').value;
        data = { id: itemId || code, code, nom: document.getElementById('eNom').value,
                 secteur_id: document.getElementById('eSecteur').value };
    } else if (collection === 'indicateurs_conf') {
        const code = document.getElementById('eCode').value;
        data = { id: itemId || code, code, label: document.getElementById('eLabel').value,
                 c1: document.getElementById('eC1').value, c2: document.getElementById('eC2').value,
                 c3: document.getElementById('eC3').value, secteur_id: document.getElementById('eSecteur').value };
    } else if (collection === 'indicateurs_perf') {
        const code = document.getElementById('eCode').value;
        data = { id: itemId || code, code, label: document.getElementById('eLabel').value,
                 c1: document.getElementById('eC1').value, c2: document.getElementById('eC2').value, c3: document.getElementById('eC3').value };
    } else if (collection === 'indicateurs_complex') {
        const code = document.getElementById('eCode').value;
        data = { id: itemId || code, code, label: document.getElementById('eLabel').value,
                 c1: document.getElementById('eC1').value, c2: document.getElementById('eC2').value,
                 c3: document.getElementById('eC3').value, sous_activite_id: document.getElementById('eSA').value };
    } else if (collection === 'prestataires') {
        const dateCert = document.getElementById('eDateCert')?.value || '';
        const isNouv = document.getElementById('eIsNouveau')?.checked ? 1 : 0;
        let dateBut = document.getElementById('eDateButoir')?.value || '';
        if (!dateBut && dateCert) {
            try {
                const base = new Date(dateCert);
                const years = isNouv ? 2 : 1;
                base.setFullYear(base.getFullYear() + years);
                dateBut = base.toISOString().slice(0, 10);
            } catch (e) {}
        }
        data = { nom: document.getElementById('eNom').value, trigramme: document.getElementById('eTri').value,
                 date_certification: dateCert, is_nouveau: isNouv, date_butoir: dateBut,
                 secteur_id: document.getElementById('eSecteur').value, domaine_id: document.getElementById('eDomaine').value,
                 contact_nom: document.getElementById('eContact').value, contact_tel: document.getElementById('eTel').value,
                 contact_email: document.getElementById('eEmail').value };
    }

    try {
        if (itemId) await api(`${endpoint}/${itemId}`, { method: 'PUT', body: JSON.stringify(data) });
        else await api(endpoint, { method: 'POST', body: JSON.stringify(data) });
        closeModal(); await loadAllData(); renderPage(); showToast('OK');
    } catch (e) { showToast(e.message, 'error'); }
}

async function deleteEntity(collection, itemId) {
    if (!confirm(t('confirm_delete'))) return;
    const apiMap = { domaines:'/api/domaines', secteurs:'/api/secteurs', sous_activites:'/api/sous-activites',
        indicateurs_conf:`${MODULE_API}/indicateurs-conf`, indicateurs_perf:`${MODULE_API}/indicateurs-perf`,
        indicateurs_complex:`${MODULE_API}/indicateurs-complex`, prestataires:'/api/prestataires' };
    try {
        await api(`${apiMap[collection]}/${itemId}`, { method: 'DELETE' });
        closeModal(); await loadAllData(); renderPage(); showToast('OK');
    } catch (e) { showToast(e.message, 'error'); }
}

// ── Indices & Seuils ──
function renderParamIndices() {
    const indices = APP_STATE.data.indices || {};
    return `
    <div class="page-header"><h2>${t('indices_cycles')}</h2></div>
    <div class="card" style="max-width:600px;">
        <h4 style="color:var(--primary);margin-bottom:1rem;">${t('conformity')}</h4>
        <div class="form-row">
            <div class="form-group"><label>${t('threshold_high')}</label><input id="idxConf1" type="number" step="0.01" min="0" max="1" value="${indices.conf1||0.8}"></div>
            <div class="form-group"><label>${t('threshold_low')}</label><input id="idxConf2" type="number" step="0.01" min="0" max="1" value="${indices.conf2||0.5}"></div>
        </div>
        <h4 style="color:var(--primary);margin-bottom:1rem;">${t('performance')}</h4>
        <div class="form-row">
            <div class="form-group"><label>${t('threshold_high')}</label><input id="idxPerf1" type="number" step="0.01" min="0" max="1" value="${indices.perf1||0.8}"></div>
            <div class="form-group"><label>${t('threshold_low')}</label><input id="idxPerf2" type="number" step="0.01" min="0" max="1" value="${indices.perf2||0.5}"></div>
        </div>
        <h4 style="color:var(--primary);margin-bottom:1rem;">${t('complexity')}</h4>
        <div class="form-row">
            <div class="form-group"><label>${t('threshold_high')}</label><input id="idxExpo1" type="number" step="0.01" min="0" max="1" value="${indices.expo1||0.8}"></div>
            <div class="form-group"><label>${t('threshold_low')}</label><input id="idxExpo2" type="number" step="0.01" min="0" max="1" value="${indices.expo2||0.5}"></div>
        </div>
        <button class="btn btn-primary" onclick="saveIndices()">${ICONS.check} ${t('save')}</button>
    </div>`;
}

async function saveIndices() {
    const data = {
        conf1: parseFloat(document.getElementById('idxConf1').value),
        conf2: parseFloat(document.getElementById('idxConf2').value),
        perf1: parseFloat(document.getElementById('idxPerf1').value),
        perf2: parseFloat(document.getElementById('idxPerf2').value),
        expo1: parseFloat(document.getElementById('idxExpo1').value),
        expo2: parseFloat(document.getElementById('idxExpo2').value)
    };
    try {
        await api('/api/indices', { method: 'PUT', body: JSON.stringify(data) });
        APP_STATE.data.indices = data;
        showToast('OK');
    } catch (e) { showToast(e.message, 'error'); }
}

// ── AAC Admin (Change 5: logo upload) ──
function renderParamAAC() {
    const aac = APP_STATE.data.aac || {};
    return `
    <div class="page-header"><h2>${t('admin_aac')}</h2></div>
    <div class="card" style="max-width:700px;">
        <div class="form-row">
            <div class="form-group"><label>${t('full_name')}</label><input id="aacNom" value="${aac.nom||''}"></div>
            <div class="form-group"><label>${t('abbreviation')}</label><input id="aacSigle" value="${aac.sigle||''}"></div>
        </div>
        <div class="form-row">
            <div class="form-group"><label>${t('state')}</label><input id="aacEtat" value="${aac.etat||''}"></div>
            <div class="form-group"><label>${t('city')}</label><input id="aacVille" value="${aac.ville||''}"></div>
        </div>
        <div class="form-row">
            <div class="form-group"><label>${t('address1')}</label><input id="aacAdr1" value="${aac.adresse1||''}"></div>
            <div class="form-group"><label>${t('address2')}</label><input id="aacAdr2" value="${aac.adresse2||''}"></div>
        </div>
        <div class="form-group"><label>${t('admin_email')}</label><input id="aacEmail" value="${aac.email_admin||''}"></div>
        <div class="form-group">
            <label>Logo</label>
            <div class="logo-upload-area">
                <div class="logo-preview" id="logoPreview">
                    ${aac.logo_data ? `<img src="${aac.logo_data}" alt="Logo">` : ICONS.upload}
                </div>
                <div>
                    <button class="btn btn-outline btn-sm" onclick="document.getElementById('logoFileInput').click();">${ICONS.upload} ${t('logo_upload')}</button>
                    <input type="file" id="logoFileInput" accept="image/*" style="display:none" onchange="handleLogoUpload(event)">
                    <input type="hidden" id="aacLogo" value="${aac.logo_data||''}">
                </div>
            </div>
        </div>
        <button class="btn btn-primary" onclick="saveAAC()">${ICONS.check} ${t('save')}</button>
    </div>`;
}

function handleLogoUpload(event) {
    const file = event.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = function(e) {
        const base64 = e.target.result;
        document.getElementById('aacLogo').value = base64;
        document.getElementById('logoPreview').innerHTML = `<img src="${base64}" alt="Logo">`;
    };
    reader.readAsDataURL(file);
}

async function saveAAC() {
    const data = {
        nom: document.getElementById('aacNom').value, sigle: document.getElementById('aacSigle').value,
        etat: document.getElementById('aacEtat').value, ville: document.getElementById('aacVille').value,
        adresse1: document.getElementById('aacAdr1').value, adresse2: document.getElementById('aacAdr2').value,
        email_admin: document.getElementById('aacEmail').value, logo_data: document.getElementById('aacLogo').value
    };
    try {
        await api('/api/aac', { method: 'PUT', body: JSON.stringify(data) });
        APP_STATE.data.aac = data;
        showToast('OK');
    } catch (e) { showToast(e.message, 'error'); }
}

// ══════════════════════════════════════
//  NOTIFICATIONS (bell)
// ══════════════════════════════════════

function _getPRNotifAlerts() {
    const D = APP_STATE.data;
    const alerts = [];
    const now = new Date();
    const in30 = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);

    // 1. Draft evaluations pending validation
    const drafts = (D.evaluations || []).filter(e => e.statut === 'brouillon');
    drafts.forEach(ev => {
        const prest = (D.prestataires || []).find(p => p.id === ev.prestataire_id);
        alerts.push({ type: 'info', icon: ICONS.evaluations, label: `${t('draft')}: ${prest?.nom || '?'}`, date: ev.date_validation || ev.date });
    });

    // 2. Evaluations with high/very high risk
    const validEvals = (D.evaluations || []).filter(e => e.statut === 'valide');
    validEvals.forEach(ev => {
        const risk = ev.resultats?.global?.globalRisk?.risk || '';
        if (risk.includes('Très élevé') || risk.includes('Very High') || risk.includes('Muito Elevado')) {
            const prest = (D.prestataires || []).find(p => p.id === ev.prestataire_id);
            alerts.push({ type: 'overdue', icon: ICONS.shield, label: `${t('very_high')} ${t('risk')}: ${prest?.nom || '?'}`, date: ev.date_validation || ev.date });
        } else if (risk.includes('Élevé') || risk.includes('High') || risk.includes('Elevado')) {
            const prest = (D.prestataires || []).find(p => p.id === ev.prestataire_id);
            alerts.push({ type: 'deadline', icon: ICONS.shield, label: `${t('high')} ${t('risk')}: ${prest?.nom || '?'}`, date: ev.date_validation || ev.date });
        }
    });

    // 3. Plans with approaching deadlines
    const plans = D.plans || [];
    plans.forEach(p => {
        if (p.statut === 'termine') return;
        const dDate = p.date_prochaine ? new Date(p.date_prochaine) : null;
        if (dDate && dDate >= now && dDate <= in30) {
            const days = Math.ceil((dDate - now) / (24 * 60 * 60 * 1000));
            const prest = (D.prestataires || []).find(pr => pr.id === p.prestataire_id);
            alerts.push({ type: 'deadline', icon: ICONS.clock, label: `${t('surveillance_freq')}: ${prest?.nom || '?'} (J-${days})`, date: p.date_prochaine, days });
        }
        // Overdue
        if (dDate && dDate < now) {
            const daysLate = Math.ceil((now - dDate) / (24 * 60 * 60 * 1000));
            const prest = (D.prestataires || []).find(pr => pr.id === p.prestataire_id);
            alerts.push({ type: 'overdue', icon: ICONS.clock, label: `${t('surveillance_freq')}: ${prest?.nom || '?'} (${daysLate}j)`, date: p.date_prochaine, days: -daysLate });
        }
    });

    alerts.sort((a, b) => (a.days || 999) - (b.days || 999));
    return alerts;
}

function prUpdateNotifBadge() {
    const alerts = _getPRNotifAlerts();
    const badge = document.getElementById('prNotifBadge');
    if (badge) {
        if (alerts.length > 0) {
            badge.textContent = alerts.length > 99 ? '99+' : alerts.length;
            badge.style.display = 'flex';
        } else {
            badge.style.display = 'none';
        }
    }
}

function prToggleNotifPanel() {
    const existing = document.getElementById('prNotifPanel');
    if (existing) { existing.remove(); return; }

    const alerts = _getPRNotifAlerts();
    const panel = document.createElement('div');
    panel.id = 'prNotifPanel';
    panel.className = 'pr-notif-panel';
    panel.innerHTML = `
        <div class="pr-notif-panel-header">
            <strong>${ICONS.bell} Notifications (${alerts.length})</strong>
            <button style="border:none;background:none;cursor:pointer;" onclick="document.getElementById('prNotifPanel')?.remove()">${ICONS.close}</button>
        </div>
        <div class="pr-notif-panel-body">
            ${alerts.length === 0 ? `<div style="padding:1.5rem;text-align:center;color:var(--text-muted);">${t('no_data')}</div>` :
            alerts.map(a => `
                <div class="pr-notif-item ${a.type}">
                    <div style="flex-shrink:0;">${a.icon}</div>
                    <div style="flex:1;min-width:0;">
                        <div style="font-size:0.84rem;font-weight:500;">${a.label}</div>
                        <div style="font-size:0.75rem;color:var(--text-muted);">
                            ${a.days !== undefined ? (a.days < 0 ? `<span style="color:#ef4444;font-weight:600;">${Math.abs(a.days)}j en retard</span>` : `<span>J-${a.days}</span>`) : ''}
                            ${a.date ? `<span>${formatDate(a.date)}</span>` : ''}
                        </div>
                    </div>
                </div>`).join('')}
        </div>`;

    const bell = document.querySelector('.pr-notif-bell');
    if (bell) {
        const rect = bell.getBoundingClientRect();
        panel.style.top = (rect.bottom + 4) + 'px';
        panel.style.right = (window.innerWidth - rect.right) + 'px';
    }
    document.body.appendChild(panel);

    setTimeout(() => {
        const handler = (e) => {
            if (!panel.contains(e.target) && !e.target.closest('.pr-notif-bell')) {
                panel.remove();
                document.removeEventListener('click', handler);
            }
        };
        document.addEventListener('click', handler);
    }, 100);
}

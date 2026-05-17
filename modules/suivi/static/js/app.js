/**
 * PESSCO - Module 4 : Suivi des Constatations
 * SPA: Dashboard, Constatations, Détail PAC, Indicateurs par prestataire, Export
 */

const SUIVI_API = '/api/m/suivi';

// ══════════════════════════════════════
//  STATE
// ══════════════════════════════════════

const SUIVI_STATE = {
    user: null,
    currentPage: 'dashboard',
    sidebarCollapsed: localStorage.getItem('suivi_sidebar') === 'true',
    data: {
        dashboard: null,
        constatations: [],
        prestataires: [],
        domaines: []
    },
    filters: { statut: '', criticite: '', prestataire_id: '', domaine_id: '', search: '', annee: String(new Date().getFullYear()) },
    selectedConstatation: null,
    sliderOpen: false,
    loading: false,
    pacMotif: ''
};

// ══════════════════════════════════════
//  API
// ══════════════════════════════════════

function suiviToken() {
    return localStorage.getItem('pessco_token') || '';
}

async function suiviApi(method, path, body) {
    const opts = {
        method,
        headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + suiviToken() }
    };
    if (body) opts.body = JSON.stringify(body);
    const r = await fetch(SUIVI_API + path, opts);
    if (!r.ok) {
        const err = await r.json().catch(() => ({ error: r.statusText }));
        throw new Error(err.error || r.statusText);
    }
    return r.json();
}

// ══════════════════════════════════════
//  ICONS
// ══════════════════════════════════════

const SV_ICO = {
    dashboard: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="14" y="14" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/></svg>',
    list: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="8" y1="6" x2="21" y2="6"/><line x1="8" y1="12" x2="21" y2="12"/><line x1="8" y1="18" x2="21" y2="18"/><line x1="3" y1="6" x2="3.01" y2="6"/><line x1="3" y1="12" x2="3.01" y2="12"/><line x1="3" y1="18" x2="3.01" y2="18"/></svg>',
    chart: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="18" y1="20" x2="18" y2="10"/><line x1="12" y1="20" x2="12" y2="4"/><line x1="6" y1="20" x2="6" y2="14"/><line x1="2" y1="20" x2="22" y2="20"/></svg>',
    export: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>',
    close: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>',
    back: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M19 12H5"/><polyline points="12 19 5 12 12 5"/></svg>',
    check: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="20 6 9 17 4 12"/></svg>',
    x: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>',
    menu: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="3" y1="12" x2="21" y2="12"/><line x1="3" y1="6" x2="21" y2="6"/><line x1="3" y1="18" x2="21" y2="18"/></svg>',
    warning: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>',
    lock_open: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="11" width="18" height="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 9.9-1"/></svg>'
};

// ══════════════════════════════════════
//  HELPERS
// ══════════════════════════════════════

function fmtDate(d) {
    if (!d) return '—';
    return d.substring(0, 10);
}

function isRetard(c) {
    if (!c.date_due_cloture || c.statut === 'soldee') return false;
    return c.date_due_cloture < new Date().toISOString().substring(0, 10);
}

function badgeCrit(val) {
    const map = { 'Critique': 'critique', 'Majeure': 'majeur', 'Mineure': 'mineur' };
    const cls = map[val] || 'mineur';
    return `<span class="badge-${cls}">${val || '—'}</span>`;
}

function badgeStatut(val) {
    const labels = {
        ouverte: 'Ouverte', pac_soumis: 'PAC soumis', pac_valide: 'PAC validé',
        pac_rejete: 'PAC rejeté', soldee: 'Soldée', pac_en_attente: 'En attente'
    };
    const cls = val || 'ouverte';
    return `<span class="badge-${cls}">${labels[val] || val || '—'}</span>`;
}

function canValidate() {
    const role = SUIVI_STATE.user?.role_m4 || '';
    return ['M4_Validateur', 'M4_Administrateur'].includes(role);
}

function isAdmin() {
    return SUIVI_STATE.user?.role_m4 === 'M4_Administrateur';
}

// ══════════════════════════════════════
//  RENDER
// ══════════════════════════════════════

function suiviRender() {
    const s = SUIVI_STATE;
    const collapsed = s.sidebarCollapsed;
    const pacBadge = s.data.dashboard?.pac_attente || 0;

    document.getElementById('suivi-root').innerHTML = `
    <div class="suivi-layout">
        <!-- Sidebar -->
        <aside class="suivi-sidebar ${collapsed ? 'collapsed' : ''}">
            <div class="suivi-sidebar-header">
                <div class="suivi-sidebar-logo">S4</div>
                ${!collapsed ? `<div><div class="suivi-sidebar-title">Suivi</div><div class="suivi-sidebar-subtitle">Module M4</div></div>` : ''}
            </div>
            <nav style="flex:1;padding:8px 0;">
                ${navItem('dashboard', 'Tableau de bord', SV_ICO.dashboard)}
                ${navItem('constatations', 'Constatations', SV_ICO.list, pacBadge > 0 && !collapsed ? `<span class="suivi-nav-badge">${pacBadge}</span>` : '')}
                ${navItem('indicateurs', 'Indicateurs', SV_ICO.chart)}
            </nav>
        </aside>
        <!-- Main -->
        <div class="suivi-main">
            <div class="suivi-topbar">
                <button class="suivi-btn suivi-btn-outline suivi-btn-sm" onclick="suiviToggleSidebar()">${SV_ICO.menu}</button>
                <span class="suivi-topbar-title">${pageTitle()}</span>
                <button class="suivi-btn suivi-btn-outline suivi-btn-sm" onclick="window.PESSCO && PESSCO.loadPortal()">${SV_ICO.back} Accueil</button>
            </div>
            <div class="suivi-content" id="suivi-page-content">
                ${s.loading ? '<div style="text-align:center;padding:60px;color:var(--text-muted);">Chargement...</div>' : renderPage()}
            </div>
        </div>
    </div>
    <!-- Slider overlay -->
    <div class="suivi-slider-overlay ${s.sliderOpen ? 'open' : ''}" onclick="suiviCloseSlider()"></div>
    <div class="suivi-slider ${s.sliderOpen ? 'open' : ''}" id="suivi-slider">
        ${s.sliderOpen ? renderSlider() : ''}
    </div>`;
}

function navItem(page, label, icon, extra = '') {
    const active = SUIVI_STATE.currentPage === page;
    const collapsed = SUIVI_STATE.sidebarCollapsed;
    return `<div class="suivi-nav-item ${active ? 'active' : ''}" onclick="suiviNavigate('${page}')">
        ${icon}
        ${!collapsed ? `<span class="suivi-nav-label">${label}</span>${extra}` : ''}
    </div>`;
}

function pageTitle() {
    const titles = { dashboard: 'Tableau de bord', constatations: 'Constatations & PAC', indicateurs: 'Indicateurs par prestataire' };
    return titles[SUIVI_STATE.currentPage] || '';
}

function renderPage() {
    switch (SUIVI_STATE.currentPage) {
        case 'dashboard': return renderDashboard();
        case 'constatations': return renderConstatations();
        case 'indicateurs': return renderIndicateurs();
        default: return '';
    }
}

// ── Dashboard ──

function renderDashboard() {
    const d = SUIVI_STATE.data.dashboard;
    if (!d) return '<div class="suivi-empty">Chargement des données...</div>';

    const parCrit = d.par_criticite || {};
    const parStatut = d.par_statut || {};
    const topPrest = d.top_prestataires || [];
    const maxPrest = topPrest.length ? Math.max(...topPrest.map(p => p.count)) : 1;

    return `
    <div class="suivi-kpi-grid">
        <div class="suivi-kpi info">
            <div class="suivi-kpi-value">${d.total}</div>
            <div class="suivi-kpi-label">Total constatations</div>
        </div>
        <div class="suivi-kpi danger">
            <div class="suivi-kpi-value">${d.ouvertes}</div>
            <div class="suivi-kpi-label">En cours</div>
        </div>
        <div class="suivi-kpi warning">
            <div class="suivi-kpi-value">${d.en_retard}</div>
            <div class="suivi-kpi-label">En retard</div>
        </div>
        <div class="suivi-kpi warning">
            <div class="suivi-kpi-value">${d.pac_attente}</div>
            <div class="suivi-kpi-label">PAC à valider</div>
        </div>
        <div class="suivi-kpi success">
            <div class="suivi-kpi-value">${d.soldees}</div>
            <div class="suivi-kpi-label">Soldées</div>
        </div>
        <div class="suivi-kpi success">
            <div class="suivi-kpi-value">${d.taux_cloture}%</div>
            <div class="suivi-kpi-label">Taux de clôture</div>
        </div>
    </div>
    <div class="suivi-grid-2">
        <div class="suivi-card">
            <div class="suivi-card-title">Par criticité</div>
            ${['Critique','Majeure','Mineure'].map(k => `
            <div class="suivi-stat-row">
                <span class="suivi-stat-label">${badgeCrit(k)}</span>
                <span class="suivi-stat-value">${parCrit[k] || 0}</span>
            </div>`).join('')}
        </div>
        <div class="suivi-card">
            <div class="suivi-card-title">Par statut</div>
            ${Object.entries({ ouverte: 'Ouverte', pac_soumis: 'PAC soumis', pac_valide: 'PAC validé', pac_rejete: 'PAC rejeté', soldee: 'Soldée' }).map(([k, label]) => `
            <div class="suivi-stat-row">
                <span class="suivi-stat-label">${label}</span>
                <span class="suivi-stat-value">${parStatut[k] || 0}</span>
            </div>`).join('')}
        </div>
    </div>
    <div class="suivi-card" style="margin-bottom:24px;">
        <div class="suivi-card-title">Top prestataires (par nombre de constatations)</div>
        ${topPrest.length === 0 ? '<div style="color:var(--text-muted);font-size:13px;">Aucune donnée</div>' :
            topPrest.map(p => `
            <div class="suivi-prest-bar">
                <span class="suivi-prest-name">${p.nom}</span>
                <div class="suivi-prest-fill">
                    <div class="suivi-progress"><div class="suivi-progress-bar" style="width:${Math.round(p.count/maxPrest*100)}%;background:#dc2626;"></div></div>
                </div>
                <span class="suivi-prest-count">${p.count}</span>
            </div>`).join('')
        }
    </div>
    <div style="text-align:right;">
        <button class="suivi-btn suivi-btn-outline suivi-btn-sm" onclick="suiviNavigate('constatations')">
            Voir toutes les constatations →
        </button>
    </div>`;
}

// ── Constatations ──

function renderConstatations() {
    const f = SUIVI_STATE.filters;
    const rows = SUIVI_STATE.data.constatations;
    const prest = SUIVI_STATE.data.prestataires;
    const today = new Date().toISOString().substring(0, 10);

    return `
    <div class="suivi-action-bar">
        <div class="suivi-filters">
            <input class="suivi-search" type="text" placeholder="Rechercher..." value="${f.search}"
                oninput="suiviSetFilter('search', this.value)">
            <select class="suivi-filter-select" onchange="suiviSetFilter('statut', this.value)">
                <option value="">Tous les statuts</option>
                <option value="ouverte" ${f.statut==='ouverte'?'selected':''}>Ouverte</option>
                <option value="pac_soumis" ${f.statut==='pac_soumis'?'selected':''}>PAC soumis</option>
                <option value="pac_valide" ${f.statut==='pac_valide'?'selected':''}>PAC validé</option>
                <option value="pac_rejete" ${f.statut==='pac_rejete'?'selected':''}>PAC rejeté</option>
                <option value="soldee" ${f.statut==='soldee'?'selected':''}>Soldée</option>
            </select>
            <select class="suivi-filter-select" onchange="suiviSetFilter('criticite', this.value)">
                <option value="">Toutes criticités</option>
                <option value="Critique" ${f.criticite==='Critique'?'selected':''}>Critique</option>
                <option value="Majeure" ${f.criticite==='Majeure'?'selected':''}>Majeure</option>
                <option value="Mineure" ${f.criticite==='Mineure'?'selected':''}>Mineure</option>
            </select>
            <select class="suivi-filter-select" onchange="suiviSetFilter('prestataire_id', this.value)">
                <option value="">Tous prestataires</option>
                ${prest.map(p => `<option value="${p.id}" ${f.prestataire_id===p.id?'selected':''}>${p.nom}</option>`).join('')}
            </select>
            <select class="suivi-filter-select" onchange="suiviSetFilter('annee', this.value)">
                ${[2023,2024,2025,2026].map(y => `<option value="${y}" ${f.annee==y?'selected':''}>${y}</option>`).join('')}
                <option value="">Toutes années</option>
            </select>
        </div>
        <div style="display:flex;gap:8px;">
            <button class="suivi-btn suivi-btn-outline suivi-btn-sm" onclick="suiviExport()">
                ${SV_ICO.export} Export Excel
            </button>
        </div>
    </div>
    <div class="suivi-card" style="padding:0;">
        <div class="suivi-table-wrap">
            <table class="suivi-table">
                <thead>
                    <tr>
                        <th>Référence</th>
                        <th>Titre</th>
                        <th>Criticité</th>
                        <th>Statut</th>
                        <th>Prestataire</th>
                        <th>Date ouverture</th>
                        <th>Date due</th>
                        <th>Actions</th>
                    </tr>
                </thead>
                <tbody>
                    ${rows.length === 0 ? `<tr><td colspan="8" style="text-align:center;color:var(--text-muted);padding:40px;">Aucune constatation trouvée</td></tr>` :
                        rows.map(c => {
                            const retard = isRetard(c);
                            return `<tr class="${retard ? 'retard' : ''}" style="cursor:pointer;" onclick="suiviOpenConstatation('${c.id}')">
                                <td><code style="font-size:11px;">${c.reference || '—'}</code></td>
                                <td>${c.titre || c.description?.substring(0,50) || '—'}</td>
                                <td>${badgeCrit(c.criticite)}</td>
                                <td>${badgeStatut(c.statut)}</td>
                                <td style="font-size:12px;">${c.prestataire_nom || '—'}</td>
                                <td style="font-size:12px;">${fmtDate(c.date_ouverture)}</td>
                                <td style="font-size:12px;">${retard ? `<span style="color:#dc2626;font-weight:700;">${SV_ICO.warning} ${fmtDate(c.date_due_cloture)}</span>` : fmtDate(c.date_due_cloture)}</td>
                                <td onclick="event.stopPropagation();">
                                    ${canValidate() && c.statut === 'pac_soumis' ? `
                                    <button class="suivi-btn suivi-btn-success suivi-btn-sm" onclick="suiviValiderPac('${c.id}')">${SV_ICO.check} Valider</button>
                                    <button class="suivi-btn suivi-btn-outline suivi-btn-sm" style="margin-left:4px;" onclick="suiviRejeterPac('${c.id}')">${SV_ICO.x}</button>
                                    ` : ''}
                                    ${canValidate() && c.statut === 'pac_valide' ? `
                                    <button class="suivi-btn suivi-btn-success suivi-btn-sm" onclick="suiviSolderConst('${c.id}')">Solder</button>
                                    ` : ''}
                                    ${isAdmin() && c.statut === 'soldee' ? `
                                    <button class="suivi-btn suivi-btn-outline suivi-btn-sm" onclick="suiviRouvrirConst('${c.id}')">${SV_ICO.lock_open}</button>
                                    ` : ''}
                                </td>
                            </tr>`;
                        }).join('')
                    }
                </tbody>
            </table>
        </div>
    </div>`;
}

// ── Indicateurs ──

function renderIndicateurs() {
    const prest = SUIVI_STATE.data.prestataires;
    const f = SUIVI_STATE.filters;
    const ind = SUIVI_STATE.data.indicateurs;

    return `
    <div style="margin-bottom:20px;">
        <label style="font-size:13px;font-weight:600;margin-right:10px;">Prestataire :</label>
        <select class="suivi-filter-select" onchange="suiviLoadIndicateurs(this.value)">
            <option value="">-- Sélectionner --</option>
            ${prest.map(p => `<option value="${p.id}" ${f.prestataire_id===p.id?'selected':''}>${p.nom}</option>`).join('')}
        </select>
    </div>
    ${!ind ? '<div class="suivi-empty"><div>Sélectionnez un prestataire pour afficher ses indicateurs</div></div>' : `
    <div class="suivi-kpi-grid">
        <div class="suivi-kpi info"><div class="suivi-kpi-value">${ind.total_constatations}</div><div class="suivi-kpi-label">Constatations totales</div></div>
        <div class="suivi-kpi success"><div class="suivi-kpi-value">${ind.soldees}</div><div class="suivi-kpi-label">Soldées</div></div>
        <div class="suivi-kpi danger"><div class="suivi-kpi-value">${ind.en_retard}</div><div class="suivi-kpi-label">En retard</div></div>
        <div class="suivi-kpi success"><div class="suivi-kpi-value">${ind.taux_cloture}%</div><div class="suivi-kpi-label">Taux de clôture</div></div>
        <div class="suivi-kpi info"><div class="suivi-kpi-value">${ind.total_dossiers}</div><div class="suivi-kpi-label">Dossiers réalisés</div></div>
    </div>
    <div class="suivi-grid-2">
        <div class="suivi-card">
            <div class="suivi-card-title">Par criticité</div>
            ${['Critique','Majeure','Mineure'].map(k => `
            <div class="suivi-stat-row">
                <span>${badgeCrit(k)}</span>
                <span class="suivi-stat-value">${(ind.par_criticite || {})[k] || 0}</span>
            </div>`).join('')}
        </div>
        <div class="suivi-card">
            <div class="suivi-card-title">Évolution annuelle</div>
            ${Object.entries(ind.par_annee || {}).sort(([a],[b])=>a.localeCompare(b)).map(([year, cnt]) => `
            <div class="suivi-stat-row">
                <span class="suivi-stat-label">${year}</span>
                <span class="suivi-stat-value">${cnt}</span>
            </div>`).join('') || '<div style="color:var(--text-muted);font-size:13px;">Aucune donnée</div>'}
        </div>
    </div>
    `}`;
}

// ── Slider détail ──

function renderSlider() {
    const c = SUIVI_STATE.selectedConstatation;
    if (!c) return '';
    const ac = Array.isArray(c.actions_correctives) ? c.actions_correctives : [];

    return `
    <div class="suivi-slider-header">
        <button class="suivi-btn suivi-btn-outline suivi-btn-sm" onclick="suiviCloseSlider()">${SV_ICO.close}</button>
        <div>
            <div style="font-weight:700;font-size:15px;">${c.reference || 'Constatation'}</div>
            <div style="font-size:12px;color:var(--text-muted);">${c.prestataire_nom || ''}</div>
        </div>
        <div style="margin-left:auto;display:flex;gap:8px;">
            ${badgeCrit(c.criticite)} ${badgeStatut(c.statut)}
        </div>
    </div>
    <div class="suivi-slider-body">
        <div class="suivi-detail-section">
            <div class="suivi-detail-label">Titre</div>
            <div class="suivi-detail-value">${c.titre || '—'}</div>
        </div>
        <div class="suivi-detail-section">
            <div class="suivi-detail-label">Description</div>
            <div class="suivi-detail-value" style="white-space:pre-wrap;">${c.description || '—'}</div>
        </div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:16px;margin-bottom:20px;">
            <div><div class="suivi-detail-label">Date ouverture</div><div class="suivi-detail-value">${fmtDate(c.date_ouverture)}</div></div>
            <div><div class="suivi-detail-label">Date due clôture</div><div class="suivi-detail-value ${isRetard(c) ? 'style="color:#dc2626;font-weight:700;"' : ''}">${fmtDate(c.date_due_cloture)}</div></div>
            <div><div class="suivi-detail-label">Domaine</div><div class="suivi-detail-value">${c.domaine_nom || '—'}</div></div>
            <div><div class="suivi-detail-label">Dossier</div><div class="suivi-detail-value">${c.dossier_reference || '—'}</div></div>
        </div>
        <div class="suivi-detail-section">
            <div class="suivi-detail-label">Recommandation</div>
            <div class="suivi-detail-value">${c.recommandation || '—'}</div>
        </div>
        <div class="suivi-detail-section">
            <div class="suivi-detail-label">Cause primaire</div>
            <div class="suivi-detail-value">${c.cause_primaire || '—'}</div>
        </div>
        ${ac.length > 0 ? `
        <div class="suivi-detail-section">
            <div class="suivi-detail-label">Actions correctives (${ac.length})</div>
            ${ac.map((a, i) => `
            <div style="padding:10px;background:var(--hover-bg);border-radius:8px;margin-top:8px;font-size:13px;">
                <div style="font-weight:600;">Action ${i+1}</div>
                <div>${a.description || a.action || '—'}</div>
                ${a.responsable ? `<div style="color:var(--text-muted);margin-top:4px;">Responsable : ${a.responsable}</div>` : ''}
                ${a.delai ? `<div style="color:var(--text-muted);">Délai : ${a.delai}</div>` : ''}
            </div>`).join('')}
        </div>` : ''}
        ${c.statut === 'pac_soumis' && canValidate() ? `
        <div style="display:flex;gap:10px;margin-top:24px;flex-wrap:wrap;">
            <button class="suivi-btn suivi-btn-success" onclick="suiviValiderPac('${c.id}')">${SV_ICO.check} Valider le PAC</button>
            <button class="suivi-btn suivi-btn-outline" onclick="suiviRejeterPacSlider('${c.id}')">${SV_ICO.x} Rejeter le PAC</button>
        </div>
        <div id="reject-form" style="display:none;margin-top:12px;">
            <textarea id="reject-motif" rows="3" style="width:100%;padding:8px;border-radius:8px;border:1px solid var(--border);background:var(--input-bg);color:var(--text-primary);font-size:13px;" placeholder="Motif du rejet..."></textarea>
            <div style="margin-top:8px;">
                <button class="suivi-btn suivi-btn-primary suivi-btn-sm" onclick="suiviConfirmRejet('${c.id}')">Confirmer le rejet</button>
            </div>
        </div>` : ''}
        ${c.statut === 'pac_valide' && canValidate() ? `
        <div style="margin-top:24px;">
            <button class="suivi-btn suivi-btn-success" onclick="suiviSolderConst('${c.id}')">Solder la constatation</button>
        </div>` : ''}
        ${c.statut === 'soldee' && c.date_solde ? `
        <div style="margin-top:16px;padding:12px;background:rgba(5,150,105,0.08);border-radius:8px;font-size:13px;">
            <div style="color:#059669;font-weight:700;">Soldée le ${fmtDate(c.date_solde)}</div>
            ${c.commentaire_evaluation ? `<div style="margin-top:4px;">${c.commentaire_evaluation}</div>` : ''}
        </div>` : ''}
    </div>`;
}

// ══════════════════════════════════════
//  ACTIONS
// ══════════════════════════════════════

function suiviToggleSidebar() {
    SUIVI_STATE.sidebarCollapsed = !SUIVI_STATE.sidebarCollapsed;
    localStorage.setItem('suivi_sidebar', SUIVI_STATE.sidebarCollapsed);
    suiviRender();
}

function suiviNavigate(page) {
    SUIVI_STATE.currentPage = page;
    if (page === 'constatations') suiviLoadConstatations();
    else if (page === 'indicateurs') { SUIVI_STATE.data.indicateurs = null; suiviRender(); }
    else suiviRender();
}

function suiviSetFilter(key, val) {
    SUIVI_STATE.filters[key] = val;
    suiviLoadConstatations();
}

async function suiviLoadConstatations() {
    const f = SUIVI_STATE.filters;
    const params = new URLSearchParams();
    if (f.statut) params.set('statut', f.statut);
    if (f.criticite) params.set('criticite', f.criticite);
    if (f.prestataire_id) params.set('prestataire_id', f.prestataire_id);
    if (f.domaine_id) params.set('domaine_id', f.domaine_id);
    if (f.search) params.set('search', f.search);
    if (f.annee) params.set('annee', f.annee);
    try {
        SUIVI_STATE.data.constatations = await suiviApi('GET', `/constatations?${params}`);
    } catch (e) { console.error(e); }
    suiviRender();
}

async function suiviOpenConstatation(id) {
    try {
        SUIVI_STATE.selectedConstatation = await suiviApi('GET', `/constatations/${id}`);
        SUIVI_STATE.sliderOpen = true;
        suiviRender();
    } catch(e) { alert('Erreur : ' + e.message); }
}

function suiviCloseSlider() {
    SUIVI_STATE.sliderOpen = false;
    suiviRender();
}

async function suiviValiderPac(id) {
    if (!confirm('Valider le PAC de cette constatation ?')) return;
    try {
        await suiviApi('POST', `/constatations/${id}/valider-pac`);
        await suiviReload();
    } catch(e) { alert('Erreur : ' + e.message); }
}

function suiviRejeterPacSlider(id) {
    const f = document.getElementById('reject-form');
    if (f) f.style.display = f.style.display === 'none' ? 'block' : 'none';
}

async function suiviConfirmRejet(id) {
    const motif = document.getElementById('reject-motif')?.value || '';
    try {
        await suiviApi('POST', `/constatations/${id}/rejeter-pac`, { motif });
        await suiviReload();
    } catch(e) { alert('Erreur : ' + e.message); }
}

async function suiviRejeterPac(id) {
    const motif = prompt('Motif du rejet :');
    if (motif === null) return;
    try {
        await suiviApi('POST', `/constatations/${id}/rejeter-pac`, { motif });
        await suiviReload();
    } catch(e) { alert('Erreur : ' + e.message); }
}

async function suiviSolderConst(id) {
    const commentaire = prompt('Commentaire de clôture (optionnel) :') || '';
    if (commentaire === null) return;
    try {
        await suiviApi('POST', `/constatations/${id}/solder`, { commentaire });
        await suiviReload();
    } catch(e) { alert('Erreur : ' + e.message); }
}

async function suiviRouvrirConst(id) {
    if (!confirm('Rouvrir cette constatation ?')) return;
    try {
        await suiviApi('POST', `/constatations/${id}/rouvrir`);
        await suiviReload();
    } catch(e) { alert('Erreur : ' + e.message); }
}

async function suiviReload() {
    SUIVI_STATE.sliderOpen = false;
    SUIVI_STATE.selectedConstatation = null;
    const [dashboard] = await Promise.all([
        suiviApi('GET', '/dashboard'),
        suiviLoadConstatations()
    ]);
    SUIVI_STATE.data.dashboard = dashboard;
    suiviRender();
}

async function suiviLoadIndicateurs(prestId) {
    if (!prestId) { SUIVI_STATE.data.indicateurs = null; SUIVI_STATE.filters.prestataire_id = ''; suiviRender(); return; }
    SUIVI_STATE.filters.prestataire_id = prestId;
    try {
        SUIVI_STATE.data.indicateurs = await suiviApi('GET', `/indicateurs?prestataire_id=${prestId}`);
    } catch(e) { console.error(e); }
    suiviRender();
}

function suiviExport() {
    const f = SUIVI_STATE.filters;
    const params = new URLSearchParams();
    if (f.statut) params.set('statut', f.statut);
    if (f.criticite) params.set('criticite', f.criticite);
    if (f.prestataire_id) params.set('prestataire_id', f.prestataire_id);
    window.open(`${SUIVI_API}/export?${params}&token=${suiviToken()}`);
}

// ══════════════════════════════════════
//  INIT
// ══════════════════════════════════════

async function initSuiviModule() {
    SUIVI_STATE.user = window.PESSCO?.user || JSON.parse(localStorage.getItem('pessco_user') || 'null');

    // Check access
    const role = SUIVI_STATE.user?.role_m4 || 'M4_Non Autorisé';
    if (role === 'M4_Non Autorisé') {
        document.getElementById('suivi-root').innerHTML = `
        <div style="display:flex;align-items:center;justify-content:center;height:100vh;flex-direction:column;gap:16px;">
            <div style="font-size:48px;">🔒</div>
            <div style="font-size:18px;font-weight:700;">Accès non autorisé</div>
            <div style="color:var(--text-muted);">Vous n'avez pas accès au Module Suivi (M4).</div>
            <button class="suivi-btn suivi-btn-outline" onclick="window.PESSCO && PESSCO.loadPortal()">Retour à l'accueil</button>
        </div>`;
        return;
    }

    SUIVI_STATE.loading = true;
    suiviRender();

    try {
        const [dashboard, constatations, prestataires, domaines] = await Promise.all([
            suiviApi('GET', '/dashboard'),
            suiviApi('GET', '/constatations?annee=' + SUIVI_STATE.filters.annee),
            fetch('/api/prestataires', { headers: { 'Authorization': 'Bearer ' + suiviToken() } }).then(r => r.json()),
            fetch('/api/domaines', { headers: { 'Authorization': 'Bearer ' + suiviToken() } }).then(r => r.json())
        ]);
        SUIVI_STATE.data.dashboard = dashboard;
        SUIVI_STATE.data.constatations = constatations;
        SUIVI_STATE.data.prestataires = prestataires;
        SUIVI_STATE.data.domaines = domaines;
    } catch(e) { console.error('Suivi init error:', e); }

    SUIVI_STATE.loading = false;
    suiviRender();
}

// Mount point
(function() {
    let root = document.getElementById('suivi-root');
    if (!root) {
        root = document.createElement('div');
        root.id = 'suivi-root';
        root.style.cssText = 'position:fixed;inset:0;z-index:100;';
        document.body.appendChild(root);
    }
    initSuiviModule();
})();

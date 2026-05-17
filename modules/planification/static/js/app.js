/**
 * PESSCO - Module Planification de la Surveillance
 * SPA: Dashboard, Prestataires, Plans (Planifiées/Inopinées/Spéciale), Validation, Historique, Calendrier Gantt
 */

const PLAN_MODULE_API = '/api/m/planification';

// ══════════════════════════════════════
//  STATE
// ══════════════════════════════════════

const PLAN_STATE = {
    user: null,
    lang: 'fr',
    theme: 'blue-dark',
    currentPage: 'dashboard',
    currentSub: '',
    planSubMenu: 'planifiees', // planifiees | inopinees | speciale
    selectedPlan: null,
    sidebarCollapsed: localStorage.getItem('plan_sidebar') === 'true',
    data: {},
    filters: {
        domaine: '', secteur: '', prestataire: '', sousActivite: '', theme: '', statut: '', search: '', annee: ''
    }
};

// ══════════════════════════════════════
//  TRANSLATIONS
// ══════════════════════════════════════

const PLAN_TR = {
    fr: {
        module_title: 'Planification de la Surveillance',
        module_subtitle: 'Gestion des plans de surveillance',
        dashboard: 'Tableau de Bord',
        plans: 'Plans de Surveillance',
        plans_planifiees: 'Planifiées',
        plans_inopinees: 'Inopinées',
        plans_speciale: 'Spéciale',
        prestataires: 'Prestataires',
        calendrier: 'Calendrier',
        workflow: 'Validation',
        historique: 'Historique',
        parametres: 'Paramètres',
        total_plans: 'Total Plans',
        plans_brouillon: 'Brouillons',
        plans_soumis: 'Soumis',
        plans_valides: 'Validés',
        plans_rejetes: 'Rejetés',
        plans_en_amendement: 'En Amendement',
        archive: 'Archivé',
        total_activites: 'Total Activités',
        recent_plans: 'Plans Récents',
        new_plan: 'Nouveau Plan',
        plan_title: 'Titre du Plan',
        year: 'Année',
        plan_type: 'Type',
        domain: 'Domaine',
        sector: 'Secteur',
        sub_activity: 'Sous-activité',
        provider: 'Prestataire',
        status: 'Statut',
        version: 'Version',
        activities: 'Activités',
        actions: 'Actions',
        search: 'Rechercher...',
        all_years: 'Toutes les années',
        all_statuses: 'Tous les statuts',
        all_domains: 'Tous les domaines',
        all_sectors: 'Tous les secteurs',
        all_providers: 'Tous les prestataires',
        all_sub_activities: 'Toutes les sous-activités',
        all_themes: 'Tous les thèmes',
        annual: 'Annuel',
        periodic: 'Périodique',
        inopine: 'Inopiné',
        ponctuel_special: 'Ponctuel/Spécial',
        brouillon: 'Brouillon',
        soumis: 'Soumis',
        en_revue: 'En Revue',
        valide: 'Validé',
        rejete: 'Rejeté',
        en_cours_amendement: 'En Amendement',
        planifie: 'Planifié',
        en_cours: 'En Cours',
        termine: 'Terminé',
        annule: 'Annulé',
        reporte: 'Reporté',
        creation: 'Création',
        soumission: 'Soumission',
        validation: 'Validation',
        rejet: 'Rejet',
        amendement: 'Amendement',
        edit: 'Modifier',
        delete: 'Supprimer',
        save: 'Enregistrer',
        cancel: 'Annuler',
        back: 'Retour',
        close: 'Fermer',
        confirm: 'Confirmer',
        confirm_delete: 'Êtes-vous sûr de vouloir supprimer ?',
        confirm_amend: 'Êtes-vous sûr de vouloir amender ce plan ?\n\nLa version actuelle restera en vigueur jusqu\'à la validation de la nouvelle version.',
        archive_plan: 'Archiver',
        confirm_archive: 'Archiver ce plan ? Cette action est irréversible.',
        no_data: 'Aucune donnée',
        loading: 'Chargement...',
        select_option: '-- Sélectionner --',
        select_sector_first: 'Sélectionnez un secteur d\'abord',
        select_sub_activity_first: 'Cochez des sous-activités d\'abord',
        import_risks: 'Importer Profils de Risque',
        sync_risks: 'Sync. Risques',
        import_desc: 'Importer les profils de risque validés pour générer automatiquement les activités ?',
        import_success: 'Import réussi : {0} profils importés, {1} activités créées.',
        sync_changes: '{0} changement(s) détecté(s)',
        sync_no_changes: 'Aucun changement détecté.',
        sync_select_changes: 'Sélectionner les changements à appliquer',
        sync_type_nouveau: 'Nouveau profil',
        sync_type_modifie: 'Profil modifié',
        sync_cycle_change: 'Cycle',
        sync_risk_change: 'Risque',
        sync_apply_selected: 'Appliquer la sélection',
        sync_select_all: 'Tout sélectionner',
        sync_applied: '{0} activité(s) créée(s), {1} ignorée(s) (déjà importées)',
        sync_already_imported: 'Déjà importé',
        sync_auto_amended: 'Plan validé amendé automatiquement. Les activités ont été importées dans la version brouillon (v{0}).',
        submit_plan: 'Soumettre',
        validate_plan: 'Valider',
        reject_plan: 'Rejeter',
        amend_plan: 'Amender',
        export_pdf: 'Export PDF',
        activity_title: 'Titre',
        start_date: 'Date Début',
        end_date: 'Date Fin',
        risk_label: 'Niveau de Risque',
        frequency: 'Fréquence',
        intensity: 'Intensité',
        priority: 'Priorité',
        priority_haute: 'Haute',
        priority_normale: 'Normale',
        priority_basse: 'Basse',
        cycle: 'Cycle (mois)',
        notes: 'Notes',
        new_activity: 'Nouvelle Activité',
        type_supervision: 'Type de Supervision',
        mode_supervision: 'Mode de Supervision',
        objet: 'Objet',
        description_activite: 'Description',
        lieu_activite: 'Lieu de l\'Activité',
        themes_couverts: 'Thèmes Couverts',
        responsable_activite: 'Responsable de l\'Activité',
        nombre_inspecteurs: 'Nombre d\'Inspecteurs',
        comments: 'Commentaires & Historique',
        comment: 'Commentaire',
        new_comment: 'Nouveau Commentaire',
        version_history: 'Historique des Versions',
        workflow_history: 'Journal du Workflow',
        reason: 'Motif',
        calendar_view: 'Vue Calendrier',
        created: 'Créé le',
        logout: 'Déconnexion',
        debut_cycle: 'Début du Cycle',
        fin_cycle: 'Fin du Cycle',
        csrbo: 'Cycle de Surv.',
        risk_profile: 'Profil de Risque',
        evaluation_date: 'Date Évaluation',
        add_prestataire: 'Ajouter Prestataire',
        save_cycles: 'Enregistrer les Cycles',
        cycle_warning: 'Attention : la date est en dehors du cycle de surveillance du prestataire.',
        reset_filters: 'Réinitialiser les filtres',
        gantt_diagram: 'Diagramme de Gantt',
        week: 'Semaine',
        month: 'Mois',
        period_start: 'Début Période',
        period_end: 'Fin Période',
        pending_validation: 'En Attente de Validation',
        very_high_risk: 'Risque Très Élevé',
        validated_rejected: 'Validés / Rejetés',
        no_permission: 'Accès non autorisé',
        theme_supervision: 'Thème',
        inspecteurs_param: 'Inspecteurs',
        exigences: 'Exigences',
        types_supervision: 'Types de Supervision',
        prestataires_param: 'Prestataires',
        plans_valides_tab: 'Plans Validés',
        cancel_amendment: 'Annuler l\'Amendement',
        confirm_cancel_amend: 'Annuler l\'amendement en cours et supprimer cette version brouillon ?',
        amendment_in_progress: 'Amendement en cours',
        prestataires_sans_evaluation: 'Prestataires sans évaluation',
        add_provider: 'Ajouter Prestataire',
        profils_de_risques: 'Profils de Risques',
        add_risk_profile: 'Ajout de Profil',
        risk_profile_saved: 'Profil de risque enregistré',
        sync_risk_profiles: 'Synchroniser Profils de Risque',
        sync_success: 'Profils de risque synchronisés avec succès',
        risk_profile_sub_activities: 'Profil de risque par sous-activité',
        source_freq_surveillance: 'Source : Fréquences de surveillance',
        months_unit: 'mois',
        cycle_unit: 'cycle',
        no_risk_profile_data: 'Aucune donnée de profil de risque disponible',
        select_prestataires_to_add: 'Sélectionnez les prestataires à ajouter au plan',
        add_to_plan: 'Ajouter au plan',
        select_at_least_one: 'Veuillez sélectionner au moins un prestataire',
        download_pdf: 'Télécharger PDF',
        previous_year: 'Année précédente',
        next_year: 'Année suivante',
        week_view: 'Vue Semaine',
        month_view: 'Vue Mois',
        all_quarters: 'Tous les trimestres',
        quarter_1: 'T1 (Jan-Mar)',
        quarter_2: 'T2 (Avr-Jun)',
        quarter_3: 'T3 (Jul-Sep)',
        quarter_4: 'T4 (Oct-Déc)',
        all_responsables: 'Tous les responsables',
        amendment_modifications: 'Modifications apportées',
        modif_added: 'Activités ajoutées',
        modif_removed: 'Activités supprimées',
        modif_modified: 'Activités modifiées',
        modif_count: '{0} modification(s)',
        no_modifications: 'Aucune modification détectée',
        initial_version: 'Version initiale',
        field_changed: '{0} : « {1} » → « {2} »',
        field: 'Champ',
        fields: 'champs',
        old_value: 'Ancienne valeur',
        new_value: 'Nouvelle valeur',
        modif_added_label: 'ajoutée',
        modif_removed_label: 'supprimée',
        validator_comment: 'Commentaire du validateur',
        validator_comment_placeholder: 'Commentaire sur cette modification…',
        activity_comments_heading: 'Commentaires par activité',
        modif_added_label_full: 'Nouvelle activité ajoutée',
        modif_removed_label_full: 'Activité supprimée',
        validator_comments: 'Commentaires du validateur',
        no_comments: 'Aucun commentaire pour cette activité',
        close: 'Fermer'
    },
    en: {
        module_title: 'Surveillance Planning',
        module_subtitle: 'Surveillance plan management',
        dashboard: 'Dashboard',
        plans: 'Surveillance Plans',
        plans_planifiees: 'Planned',
        plans_inopinees: 'Unannounced',
        plans_speciale: 'Special',
        prestataires: 'Providers',
        calendrier: 'Calendar',
        workflow: 'Validation',
        historique: 'History',
        parametres: 'Settings',
        total_plans: 'Total Plans',
        plans_brouillon: 'Drafts',
        plans_soumis: 'Submitted',
        plans_valides: 'Validated',
        plans_rejetes: 'Rejected',
        plans_en_amendement: 'Amending',
        total_activites: 'Total Activities',
        recent_plans: 'Recent Plans',
        new_plan: 'New Plan',
        plan_title: 'Plan Title',
        year: 'Year',
        plan_type: 'Type',
        domain: 'Domain',
        sector: 'Sector',
        sub_activity: 'Sub-activity',
        provider: 'Provider',
        status: 'Status',
        version: 'Version',
        activities: 'Activities',
        actions: 'Actions',
        search: 'Search...',
        all_years: 'All years',
        all_statuses: 'All statuses',
        all_domains: 'All domains',
        all_sectors: 'All sectors',
        all_providers: 'All providers',
        all_sub_activities: 'All sub-activities',
        all_themes: 'All themes',
        annual: 'Annual',
        periodic: 'Periodic',
        inopine: 'Unannounced',
        ponctuel_special: 'Special/Punctual',
        brouillon: 'Draft',
        soumis: 'Submitted',
        en_revue: 'In Review',
        valide: 'Validated',
        rejete: 'Rejected',
        en_cours_amendement: 'Amending',
        planifie: 'Planned',
        en_cours: 'In Progress',
        termine: 'Completed',
        annule: 'Cancelled',
        reporte: 'Postponed',
        creation: 'Creation',
        soumission: 'Submission',
        validation: 'Validation',
        rejet: 'Rejection',
        amendement: 'Amendment',
        edit: 'Edit',
        delete: 'Delete',
        save: 'Save',
        cancel: 'Cancel',
        back: 'Back',
        close: 'Close',
        confirm: 'Confirm',
        confirm_delete: 'Are you sure you want to delete?',
        confirm_amend: 'Are you sure you want to amend this plan?\n\nThe current version will remain in effect until the new version is validated.',
        archive_plan: 'Archive',
        confirm_archive: 'Archive this plan? This action cannot be undone.',
        no_data: 'No data',
        loading: 'Loading...',
        select_option: '-- Select --',
        select_sector_first: 'Select a sector first',
        select_sub_activity_first: 'Check sub-activities first',
        import_risks: 'Import Risk Profiles',
        sync_risks: 'Sync Risks',
        import_desc: 'Import validated risk profiles to auto-generate activities?',
        import_success: 'Import successful: {0} profiles imported, {1} activities created.',
        sync_changes: '{0} change(s) detected',
        sync_no_changes: 'No changes detected.',
        sync_select_changes: 'Select changes to apply',
        sync_type_nouveau: 'New profile',
        sync_type_modifie: 'Modified profile',
        sync_cycle_change: 'Cycle',
        sync_risk_change: 'Risk',
        sync_apply_selected: 'Apply selection',
        sync_select_all: 'Select all',
        sync_applied: '{0} activity(ies) created, {1} skipped (already imported)',
        sync_already_imported: 'Already imported',
        sync_auto_amended: 'Validated plan auto-amended. Activities imported into draft version (v{0}).',
        submit_plan: 'Submit',
        validate_plan: 'Validate',
        reject_plan: 'Reject',
        amend_plan: 'Amend',
        export_pdf: 'Export PDF',
        activity_title: 'Title',
        start_date: 'Start Date',
        end_date: 'End Date',
        risk_label: 'Risk Level',
        frequency: 'Frequency',
        intensity: 'Intensity',
        priority: 'Priority',
        priority_haute: 'High',
        priority_normale: 'Normal',
        priority_basse: 'Low',
        cycle: 'Cycle (months)',
        notes: 'Notes',
        new_activity: 'New Activity',
        type_supervision: 'Supervision Type',
        mode_supervision: 'Supervision Mode',
        objet: 'Subject',
        description_activite: 'Description',
        lieu_activite: 'Activity Location',
        themes_couverts: 'Covered Themes',
        responsable_activite: 'Activity Manager',
        nombre_inspecteurs: 'Number of Inspectors',
        comments: 'Comments & History',
        comment: 'Comment',
        new_comment: 'New Comment',
        version_history: 'Version History',
        workflow_history: 'Workflow Log',
        reason: 'Reason',
        calendar_view: 'Calendar View',
        created: 'Created',
        logout: 'Logout',
        debut_cycle: 'Cycle Start',
        fin_cycle: 'Cycle End',
        csrbo: 'Surv. Cycle',
        risk_profile: 'Risk Profile',
        evaluation_date: 'Evaluation Date',
        add_prestataire: 'Add Provider',
        save_cycles: 'Save Cycles',
        cycle_warning: 'Warning: date is outside the provider\'s surveillance cycle.',
        reset_filters: 'Reset filters',
        gantt_diagram: 'Gantt Diagram',
        week: 'Week',
        month: 'Month',
        period_start: 'Period Start',
        period_end: 'Period End',
        pending_validation: 'Pending Validation',
        very_high_risk: 'Very High Risk',
        validated_rejected: 'Validated / Rejected',
        no_permission: 'Access denied',
        theme_supervision: 'Theme',
        inspecteurs_param: 'Inspectors',
        exigences: 'Requirements',
        types_supervision: 'Supervision Types',
        prestataires_param: 'Providers',
        plans_valides_tab: 'Validated Plans',
        cancel_amendment: 'Cancel Amendment',
        confirm_cancel_amend: 'Cancel the current amendment and delete this draft version?',
        amendment_in_progress: 'Amendment in progress',
        prestataires_sans_evaluation: 'Providers without evaluation',
        add_provider: 'Add Provider',
        profils_de_risques: 'Risk Profiles',
        add_risk_profile: 'Add Profile',
        risk_profile_saved: 'Risk profile saved',
        sync_risk_profiles: 'Sync Risk Profiles',
        sync_success: 'Risk profiles synchronized successfully',
        risk_profile_sub_activities: 'Risk profile by sub-activity',
        source_freq_surveillance: 'Source: Surveillance frequencies',
        months_unit: 'months',
        cycle_unit: 'cycle',
        no_risk_profile_data: 'No risk profile data available',
        select_prestataires_to_add: 'Select providers to add to the plan',
        add_to_plan: 'Add to plan',
        select_at_least_one: 'Please select at least one provider',
        download_pdf: 'Download PDF',
        previous_year: 'Previous year',
        next_year: 'Next year',
        week_view: 'Week View',
        month_view: 'Month View',
        all_quarters: 'All quarters',
        quarter_1: 'Q1 (Jan-Mar)',
        quarter_2: 'Q2 (Apr-Jun)',
        quarter_3: 'Q3 (Jul-Sep)',
        quarter_4: 'Q4 (Oct-Dec)',
        all_responsables: 'All managers',
        amendment_modifications: 'Modifications made',
        modif_added: 'Added activities',
        modif_removed: 'Removed activities',
        modif_modified: 'Modified activities',
        modif_count: '{0} modification(s)',
        no_modifications: 'No modifications detected',
        initial_version: 'Initial version',
        field_changed: '{0}: "{1}" → "{2}"',
        field: 'Field',
        fields: 'fields',
        old_value: 'Old value',
        new_value: 'New value',
        modif_added_label: 'added',
        modif_removed_label: 'removed',
        validator_comment: 'Validator comment',
        validator_comment_placeholder: 'Comment on this modification…',
        activity_comments_heading: 'Per-activity comments',
        modif_added_label_full: 'New activity added',
        modif_removed_label_full: 'Activity removed',
        validator_comments: 'Validator comments',
        no_comments: 'No comments for this activity',
        close: 'Close'
    },
    pt: {
        module_title: 'Planejamento da Vigilância',
        module_subtitle: 'Gestão dos planos de vigilância',
        dashboard: 'Painel',
        plans: 'Planos de Vigilância',
        plans_planifiees: 'Planejadas',
        plans_inopinees: 'Inopinadas',
        plans_speciale: 'Especial',
        prestataires: 'Prestadores',
        calendrier: 'Calendário',
        workflow: 'Validação',
        historique: 'Histórico',
        parametres: 'Configurações',
        total_plans: 'Total Planos',
        plans_brouillon: 'Rascunhos',
        plans_soumis: 'Submetidos',
        plans_valides: 'Validados',
        plans_rejetes: 'Rejeitados',
        plans_en_amendement: 'Em Emenda',
        total_activites: 'Total Atividades',
        recent_plans: 'Planos Recentes',
        new_plan: 'Novo Plano',
        plan_title: 'Título do Plano',
        year: 'Ano',
        plan_type: 'Tipo',
        domain: 'Domínio',
        sector: 'Setor',
        sub_activity: 'Sub-atividade',
        provider: 'Prestador',
        status: 'Status',
        version: 'Versão',
        activities: 'Atividades',
        actions: 'Ações',
        search: 'Pesquisar...',
        all_years: 'Todos os anos',
        all_statuses: 'Todos os status',
        all_domains: 'Todos os domínios',
        all_sectors: 'Todos os setores',
        all_providers: 'Todos os prestadores',
        all_sub_activities: 'Todas as sub-atividades',
        all_themes: 'Todos os temas',
        annual: 'Anual',
        periodic: 'Periódico',
        inopine: 'Inopinado',
        ponctuel_special: 'Especial/Pontual',
        brouillon: 'Rascunho',
        soumis: 'Submetido',
        en_revue: 'Em Revisão',
        valide: 'Validado',
        rejete: 'Rejeitado',
        en_cours_amendement: 'Em Emenda',
        planifie: 'Planejado',
        en_cours: 'Em Andamento',
        termine: 'Concluído',
        annule: 'Cancelado',
        reporte: 'Adiado',
        creation: 'Criação',
        soumission: 'Submissão',
        validation: 'Validação',
        rejet: 'Rejeição',
        amendement: 'Emenda',
        edit: 'Editar',
        delete: 'Excluir',
        save: 'Salvar',
        cancel: 'Cancelar',
        back: 'Voltar',
        close: 'Fechar',
        confirm: 'Confirmar',
        confirm_delete: 'Tem certeza que deseja excluir?',
        confirm_amend: 'Tem certeza que deseja emendar este plano?\n\nA versão atual permanecerá em vigor até a validação da nova versão.',
        archive_plan: 'Arquivar',
        confirm_archive: 'Arquivar este plano? Esta ação é irreversível.',
        no_data: 'Sem dados',
        loading: 'Carregando...',
        select_option: '-- Selecionar --',
        select_sector_first: 'Selecione um setor primeiro',
        select_sub_activity_first: 'Marque sub-atividades primeiro',
        import_risks: 'Importar Perfis de Risco',
        sync_risks: 'Sinc. Riscos',
        import_desc: 'Importar perfis de risco validados para gerar atividades automaticamente?',
        import_success: 'Importação bem-sucedida: {0} perfis importados, {1} atividades criadas.',
        sync_changes: '{0} alteração(ões) detectada(s)',
        sync_no_changes: 'Nenhuma alteração detectada.',
        sync_select_changes: 'Selecionar alterações a aplicar',
        sync_type_nouveau: 'Novo perfil',
        sync_type_modifie: 'Perfil modificado',
        sync_cycle_change: 'Ciclo',
        sync_risk_change: 'Risco',
        sync_apply_selected: 'Aplicar seleção',
        sync_select_all: 'Selecionar tudo',
        sync_applied: '{0} atividade(s) criada(s), {1} ignorada(s) (já importadas)',
        sync_already_imported: 'Já importado',
        sync_auto_amended: 'Plano validado emendado automaticamente. Atividades importadas na versão rascunho (v{0}).',
        submit_plan: 'Submeter',
        validate_plan: 'Validar',
        reject_plan: 'Rejeitar',
        amend_plan: 'Emendar',
        export_pdf: 'Exportar PDF',
        activity_title: 'Título',
        start_date: 'Data Início',
        end_date: 'Data Fim',
        risk_label: 'Nível de Risco',
        frequency: 'Frequência',
        intensity: 'Intensidade',
        priority: 'Prioridade',
        priority_haute: 'Alta',
        priority_normale: 'Normal',
        priority_basse: 'Baixa',
        cycle: 'Ciclo (meses)',
        notes: 'Notas',
        new_activity: 'Nova Atividade',
        type_supervision: 'Tipo de Supervisão',
        mode_supervision: 'Modo de Supervisão',
        objet: 'Objeto',
        description_activite: 'Descrição',
        lieu_activite: 'Local da Atividade',
        themes_couverts: 'Temas Cobertos',
        responsable_activite: 'Responsável da Atividade',
        nombre_inspecteurs: 'Número de Inspetores',
        comments: 'Comentários & Histórico',
        comment: 'Comentário',
        new_comment: 'Novo Comentário',
        version_history: 'Histórico de Versões',
        workflow_history: 'Log do Workflow',
        reason: 'Motivo',
        calendar_view: 'Vista Calendário',
        created: 'Criado em',
        logout: 'Sair',
        debut_cycle: 'Início do Ciclo',
        fin_cycle: 'Fim do Ciclo',
        csrbo: 'Ciclo de Vig.',
        risk_profile: 'Perfil de Risco',
        evaluation_date: 'Data Avaliação',
        add_prestataire: 'Adicionar Prestador',
        save_cycles: 'Salvar Ciclos',
        cycle_warning: 'Atenção: a data está fora do ciclo de vigilância do prestador.',
        reset_filters: 'Redefinir filtros',
        gantt_diagram: 'Diagrama de Gantt',
        week: 'Semana',
        month: 'Mês',
        period_start: 'Início Período',
        period_end: 'Fim Período',
        pending_validation: 'Aguardando Validação',
        very_high_risk: 'Risco Muito Elevado',
        validated_rejected: 'Validados / Rejeitados',
        no_permission: 'Acesso negado',
        theme_supervision: 'Tema',
        inspecteurs_param: 'Inspetores',
        exigences: 'Exigências',
        types_supervision: 'Tipos de Supervisão',
        prestataires_param: 'Prestadores',
        plans_valides_tab: 'Planos Validados',
        cancel_amendment: 'Cancelar Emenda',
        confirm_cancel_amend: 'Cancelar a emenda em andamento e excluir esta versão rascunho?',
        amendment_in_progress: 'Emenda em andamento',
        prestataires_sans_evaluation: 'Prestadores sem avaliação',
        add_provider: 'Adicionar Prestador',
        profils_de_risques: 'Perfis de Risco',
        add_risk_profile: 'Adicionar Perfil',
        risk_profile_saved: 'Perfil de risco salvo',
        sync_risk_profiles: 'Sincronizar Perfis de Risco',
        sync_success: 'Perfis de risco sincronizados com sucesso',
        risk_profile_sub_activities: 'Perfil de risco por sub-atividade',
        source_freq_surveillance: 'Fonte: Frequências de vigilância',
        months_unit: 'meses',
        cycle_unit: 'ciclo',
        no_risk_profile_data: 'Nenhum dado de perfil de risco disponível',
        select_prestataires_to_add: 'Selecione os prestadores a adicionar ao plano',
        add_to_plan: 'Adicionar ao plano',
        select_at_least_one: 'Selecione pelo menos um prestador',
        download_pdf: 'Baixar PDF',
        previous_year: 'Ano anterior',
        next_year: 'Próximo ano',
        week_view: 'Vista Semana',
        month_view: 'Vista Mês',
        all_quarters: 'Todos os trimestres',
        quarter_1: 'T1 (Jan-Mar)',
        quarter_2: 'T2 (Abr-Jun)',
        quarter_3: 'T3 (Jul-Set)',
        quarter_4: 'T4 (Out-Dez)',
        all_responsables: 'Todos os responsáveis',
        amendment_modifications: 'Modificações realizadas',
        modif_added: 'Atividades adicionadas',
        modif_removed: 'Atividades removidas',
        modif_modified: 'Atividades modificadas',
        modif_count: '{0} modificação(ões)',
        no_modifications: 'Nenhuma modificação detectada',
        initial_version: 'Versão inicial',
        field_changed: '{0}: « {1} » → « {2} »',
        field: 'Campo',
        fields: 'campos',
        old_value: 'Valor antigo',
        new_value: 'Novo valor',
        modif_added_label: 'adicionada',
        modif_removed_label: 'removida',
        validator_comment: 'Comentário do validador',
        validator_comment_placeholder: 'Comentário sobre esta modificação…',
        activity_comments_heading: 'Comentários por atividade',
        modif_added_label_full: 'Nova atividade adicionada',
        modif_removed_label_full: 'Atividade removida',
        validator_comments: 'Comentários do validador',
        no_comments: 'Nenhum comentário para esta atividade',
        close: 'Fechar'
    }
};

function tp(key, ...args) {
    let str = (PLAN_TR[PLAN_STATE.lang] || PLAN_TR.fr)[key] || (PLAN_TR.fr)[key] || key;
    args.forEach((a, i) => { str = str.replace(`{${i}}`, a); });
    return str;
}

function pt(key) {
    const lang = PLAN_STATE.lang || window.PESSCO?.lang || 'fr';
    const shared = (typeof PORTAL_TRANSLATIONS !== 'undefined') ? (PORTAL_TRANSLATIONS[lang] || PORTAL_TRANSLATIONS.fr || {}) : {};
    return shared[key] || key;
}

// ══════════════════════════════════════
//  ICONS
// ══════════════════════════════════════

const PLAN_ICONS = {
    dashboard: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/></svg>',
    plans: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/><polyline points="10 9 9 9 8 9"/></svg>',
    prestataires: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>',
    calendar: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>',
    workflow: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="9 11 12 14 22 4"/><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"/></svg>',
    history: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>',
    settings: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>',
    add: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>',
    edit: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>',
    delete: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>',
    eye: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>',
    close: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>',
    back: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="19" y1="12" x2="5" y2="12"/><polyline points="12 19 5 12 12 5"/></svg>',
    check: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="20 6 9 17 4 12"/></svg>',
    x: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>',
    send: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="22" y1="2" x2="11" y2="13"/><polygon points="22 2 15 22 11 13 2 9 22 2"/></svg>',
    import: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>',
    sync: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="23 4 23 10 17 10"/><polyline points="1 20 1 14 7 14"/><path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15"/></svg>',
    pdf: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/></svg>',
    comment: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>',
    chevron: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="15 18 9 12 15 6"/></svg>',
    menu: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="3" y1="12" x2="21" y2="12"/><line x1="3" y1="6" x2="21" y2="6"/><line x1="3" y1="18" x2="21" y2="18"/></svg>',
    logout: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/></svg>',
    gantt: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="4" width="8" height="4" rx="1"/><rect x="7" y="10" width="10" height="4" rx="1"/><rect x="5" y="16" width="12" height="4" rx="1"/></svg>',
    reset: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="1 4 1 10 7 10"/><path d="M3.51 15a9 9 0 1 0 2.13-9.36L1 10"/></svg>',
    bell: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/></svg>',
    clock: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>',
    shield: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>',
    risk_profile: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><polyline points="9 12 11 14 15 10"/></svg>',
    archive: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="21 8 21 21 3 21 3 8"/><rect x="1" y="3" width="22" height="5"/><line x1="10" y1="12" x2="14" y2="12"/></svg>'
};

// ══════════════════════════════════════
//  NAVIGATION CONFIG
// ══════════════════════════════════════

const PLAN_NAV = {
    dashboard: { labelKey: 'dashboard', icon: 'dashboard' },
    prestataires: { labelKey: 'profils_de_risques', icon: 'risk_profile' },
    plans: { labelKey: 'plans', icon: 'plans' },
    calendrier: { labelKey: 'calendrier', icon: 'gantt' },
    workflow: { labelKey: 'workflow', icon: 'workflow' },
    historique: { labelKey: 'historique', icon: 'history' },
    // Paramètres removed - managed from portal Configuration
};

// ══════════════════════════════════════
//  INITIALIZATION
// ══════════════════════════════════════

window.initPlanificationModule = function() {
    PLAN_STATE.user = window.PESSCO?.user || JSON.parse(localStorage.getItem('pr_user') || 'null');
    PLAN_STATE.lang = window.PESSCO?.lang || localStorage.getItem('pr_lang') || 'fr';
    PLAN_STATE.theme = window.PESSCO?.theme || localStorage.getItem('pr_theme') || 'blue-dark';
    if (!PLAN_STATE.user) { window.location.href = '/login'; return; }
    document.documentElement.setAttribute('data-theme', PLAN_STATE.theme);
    planLoadData().then(() => {
        planRenderApp();
        planNavigateTo('dashboard');
    });
};

document.addEventListener('DOMContentLoaded', () => {
    if (!window.PESSCO) {
        PLAN_STATE.user = JSON.parse(localStorage.getItem('pr_user') || 'null');
        if (!PLAN_STATE.user) { window.location.href = '/login'; return; }
        document.documentElement.setAttribute('data-theme', PLAN_STATE.theme);
        planLoadData().then(() => {
            planRenderApp();
            planNavigateTo('dashboard');
        });
    }
});

// ── Data Loading ──
async function planLoadData() {
    try {
        const shared = window.PESSCO?.sharedData || {};
        const domaines = shared.domaines || await api('/api/domaines');
        const secteurs = shared.secteurs || await api('/api/secteurs');
        const sousActivites = shared.sousActivites || await api('/api/sous-activites');
        const prestataires = shared.prestataires || await api('/api/prestataires');
        const aac = shared.aac || await api('/api/aac');

        const [plans, stats, inspecteurs, typesSupervision, exigences, riskProfiles,
               modesSupervision, themesSupervision, prestataireRisques, allActivites] = await Promise.all([
            api(`${PLAN_MODULE_API}/plans`),
            api(`${PLAN_MODULE_API}/stats`),
            api('/api/inspecteurs'),
            api('/api/types-supervision'),
            api('/api/exigences'),
            api('/api/shared/risk-profiles').catch(() => []),
            api('/api/modes-supervision').catch(() => []),
            api('/api/themes-supervision').catch(() => []),
            api(`${PLAN_MODULE_API}/prestataires-risques`).catch(() => []),
            api(`${PLAN_MODULE_API}/all-activites`).catch(() => [])
        ]);

        PLAN_STATE.data = {
            domaines, secteurs, sousActivites, prestataires, aac, plans, stats,
            inspecteurs, typesSupervision, exigences, riskProfiles,
            modesSupervision, themesSupervision, prestataireRisques, allActivites
        };
    } catch (e) {
        console.error('Planification data load error:', e);
    }
}

// ══════════════════════════════════════
//  ROLE HELPERS
// ══════════════════════════════════════

function _userM2Role() {
    return PLAN_STATE.user?.role_m2 || 'M2_Non Autorisé';
}

function _isConsultation() { return _userM2Role() === 'M2_Consultation'; }
function _isContributeur() { return _userM2Role() === 'M2_Contributeur'; }
function _isValidateur() { return _userM2Role() === 'M2_Validateur'; }
function _isAdmin() { return _userM2Role() === 'M2_Administrateur'; }
function _canValidate() { return _isValidateur() || _isAdmin(); }
function _canContribute() { return _isContributeur() || _isValidateur() || _isAdmin(); }

// ══════════════════════════════════════
//  NAVIGATION
// ══════════════════════════════════════

function planNavigateTo(page, sub = '') {
    PLAN_STATE.currentPage = page;
    PLAN_STATE.currentSub = sub;
    if (page !== 'plan-detail') {
        PLAN_STATE.selectedPlan = null;
    }
    planUpdateNavUI();
    planRenderPage();
    document.querySelector('.app-sidebar')?.classList.remove('mobile-open');
    document.querySelector('.sidebar-backdrop')?.classList.remove('show');
}

function planUpdateNavUI() {
    document.querySelectorAll('.nav-btn').forEach(btn => {
        const p = btn.dataset.page;
        btn.classList.toggle('active', p === PLAN_STATE.currentPage || (PLAN_STATE.currentPage === 'plan-detail' && p === 'plans'));
    });
}

function planSetTheme(theme) {
    PLAN_STATE.theme = theme;
    localStorage.setItem('pr_theme', theme);
    document.documentElement.setAttribute('data-theme', theme);
    document.querySelectorAll('.theme-dot').forEach(d => d.classList.toggle('active', d.dataset.theme === theme));
}

function planSetLang(lang) {
    PLAN_STATE.lang = lang;
    localStorage.setItem('pr_lang', lang);
    if (window.PESSCO) window.PESSCO.lang = lang;
    planRenderApp();
    planNavigateTo(PLAN_STATE.currentPage, PLAN_STATE.currentSub);
}

function planToggleSidebar() {
    PLAN_STATE.sidebarCollapsed = !PLAN_STATE.sidebarCollapsed;
    localStorage.setItem('plan_sidebar', PLAN_STATE.sidebarCollapsed);
    document.querySelector('.app-sidebar')?.classList.toggle('collapsed', PLAN_STATE.sidebarCollapsed);
    document.querySelector('.app-layout')?.classList.toggle('sidebar-collapsed', PLAN_STATE.sidebarCollapsed);
    // Update chevron direction
    const toggleBtn = document.querySelector('.sidebar-toggle');
    if (toggleBtn) {
        toggleBtn.innerHTML = PLAN_STATE.sidebarCollapsed
            ? '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="9 6 15 12 9 18"/></svg>'
            : '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="15 18 9 12 15 6"/></svg>';
    }
}

function planToggleMobileSidebar() {
    document.querySelector('.app-sidebar')?.classList.toggle('mobile-open');
    document.querySelector('.sidebar-backdrop')?.classList.toggle('show');
}

function planLogout() {
    localStorage.removeItem('pr_token');
    localStorage.removeItem('pr_user');
    window.location.href = '/login';
}

function planResetFilters() {
    PLAN_STATE.filters = { domaine: '', secteur: '', prestataire: '', sousActivite: '', theme: '', statut: '', search: '', annee: '' };
    planRenderPage();
}

// ══════════════════════════════════════
//  RENDER APP SHELL
// ══════════════════════════════════════

function planRenderApp() {
    const S = PLAN_STATE;
    const initials = (S.user?.nom || 'U').split(' ').map(w => w[0]).join('').substring(0, 2).toUpperCase();

    let navHtml = '';
    for (const [key, config] of Object.entries(PLAN_NAV)) {
        navHtml += `<button class="nav-btn ${S.currentPage === key ? 'active' : ''}" data-page="${key}" onclick="planNavigateTo('${key}')" title="${tp(config.labelKey)}">
            ${PLAN_ICONS[config.icon] || ''} <span>${tp(config.labelKey)}</span>
        </button>`;
    }

    document.getElementById('app').innerHTML = `
    <div class="app-layout ${S.sidebarCollapsed ? 'sidebar-collapsed' : ''}">
        <aside class="app-sidebar ${S.sidebarCollapsed ? 'collapsed' : ''}">
            <div class="sidebar-header">
                ${window.PESSCO ? `<button class="btn-back-portal" onclick="backToPortal()" title="${pt('back_portal')}">
                    ${PLAN_ICONS.back} <span class="back-portal-label">${pt('back_portal')}</span>
                </button>` : ''}
            </div>
            <nav class="sidebar-nav">${navHtml}</nav>
            <div class="sidebar-footer">
                <div class="theme-selector sidebar-theme-selector">
                    ${['blue-dark','orange-dark','violet','green','grey'].map(th =>
                        `<div class="theme-dot ${S.theme===th?'active':''}" data-theme="${th}" onclick="planSetTheme('${th}')" title="${th}"></div>`
                    ).join('')}
                </div>
                <div class="lang-selector sidebar-lang-selector">
                    ${['FR','EN','PT'].map(l =>
                        `<button class="lang-btn ${S.lang===l.toLowerCase()?'active':''}" onclick="planSetLang('${l.toLowerCase()}')">${l}</button>`
                    ).join('')}
                </div>
            </div>
            <button class="sidebar-toggle" onclick="planToggleSidebar()">
                ${S.sidebarCollapsed ? '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="9 6 15 12 9 18"/></svg>' : PLAN_ICONS.chevron}
            </button>
        </aside>
        <div class="sidebar-backdrop" onclick="planToggleMobileSidebar()"></div>
        <div class="app-content">
            <header class="app-header">
                <div class="header-left">
                    <button class="btn-icon mobile-menu-btn" onclick="planToggleMobileSidebar()">${PLAN_ICONS.menu}</button>
                    <div class="header-module-title">
                        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" style="color:var(--accent)">
                            <rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/>
                            <line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/>
                        </svg>
                        <span>${tp('module_title')}</span>
                    </div>
                </div>
                <div class="header-right">
                    <div class="plan-notif-bell" onclick="planToggleNotifPanel()" title="Notifications" style="position:relative;cursor:pointer;padding:0.35rem;">
                        ${PLAN_ICONS.bell}
                        <span class="plan-notif-badge" id="planNotifBadge" style="display:none;"></span>
                    </div>
                    <div class="user-info">
                        <div class="user-avatar">${initials}</div>
                        <span>${S.user?.nom || ''}</span>
                        <span class="role-badge">${_userM2Role()}</span>
                    </div>
                    <button class="btn-logout" onclick="planLogout()">${PLAN_ICONS.logout} ${tp('logout')}</button>
                </div>
            </header>
            <main class="main-content" id="planPageContent"></main>
        </div>
    </div>`;
}

// ══════════════════════════════════════
//  RENDER PAGE CONTENT
// ══════════════════════════════════════

function planRenderPage() {
    const el = document.getElementById('planPageContent');
    if (!el) return;

    const config = PLAN_NAV[PLAN_STATE.currentPage];
    let subNav = '';
    if (config?.subs?.length) {
        if (!PLAN_STATE.currentSub) PLAN_STATE.currentSub = config.subs[0].id;
        subNav = `<div class="sub-nav">${config.subs.map(s =>
            `<button class="sub-nav-btn ${PLAN_STATE.currentSub===s.id?'active':''}" onclick="PLAN_STATE.currentSub='${s.id}';planRenderPage();">${tp(s.labelKey)}</button>`
        ).join('')}</div>`;
    }

    let content = '';
    switch (PLAN_STATE.currentPage) {
        case 'dashboard': content = planRenderDashboard(); break;
        case 'plans': content = planRenderPlans(); break;
        case 'plan-detail': content = planRenderPlanDetail(); break;
        case 'prestataires': content = planRenderPrestataires(); break;
        case 'calendrier': content = planRenderCalendar(); break;
        case 'workflow': content = planRenderWorkflow(); break;
        case 'historique': content = planRenderHistory(); break;
        default: content = `<div class="text-center">${tp('no_data')}</div>`;
    }
    el.innerHTML = subNav + content;

    // Load comments async after plan detail renders
    if (PLAN_STATE.currentPage === 'plan-detail' && PLAN_STATE.selectedPlan) {
        setTimeout(() => planLoadComments(PLAN_STATE.selectedPlan.id), 100);
    }

    // Update notification badge
    planUpdateNotifBadge();
}

// ── Modal helper ──
function planShowModal(title, bodyHtml, footerHtml = '', size = '') {
    const existing = document.getElementById('planModal');
    if (existing) existing.remove();
    const div = document.createElement('div');
    div.id = 'planModal';
    div.className = 'modal-overlay';
    div.innerHTML = `<div class="modal ${size}">
        <div class="modal-header"><h3>${title}</h3><button class="btn-icon" onclick="planCloseModal()">${PLAN_ICONS.close}</button></div>
        <div class="modal-body">${bodyHtml}</div>
        ${footerHtml ? `<div class="modal-footer">${footerHtml}</div>` : ''}
    </div>`;
    document.body.appendChild(div);
    div.addEventListener('click', (e) => { if (e.target === div) planCloseModal(); });
}

function planCloseModal() {
    const m = document.getElementById('planModal');
    if (m) m.remove();
}

// ══════════════════════════════════════
//  FILTER BAR (reusable)
// ══════════════════════════════════════

function _renderFilterBar(onchangeFunc, opts = {}) {
    const F = PLAN_STATE.filters;
    const domaines = PLAN_STATE.data.domaines || [];
    const secteurs = PLAN_STATE.data.secteurs || [];
    const prestataires = PLAN_STATE.data.prestataires || [];
    const sousActivites = PLAN_STATE.data.sousActivites || [];
    const themes = PLAN_STATE.data.themesSupervision || [];
    const plans = PLAN_STATE.data.plans || [];
    const years = [...new Set(plans.map(p => p.annee))].sort((a, b) => b - a);

    let filteredSecteurs = secteurs;
    if (F.domaine) filteredSecteurs = secteurs.filter(s => s.domaine_id === F.domaine);
    let filteredSA = sousActivites;
    if (F.secteur) filteredSA = sousActivites.filter(sa => sa.secteur_id === F.secteur);

    // Collect filter HTML first so we can count filters and decide whether the
    // reset button would end up alone on a new row in a 5-per-row grid.
    const filters = [];

    if (opts.showYearFirst && opts.showYear) filters.push(`<select class="form-select" onchange="PLAN_STATE.filters.annee=this.value;${onchangeFunc}">
        <option value="">${tp('all_years')}</option>${years.map(y => `<option value="${y}" ${F.annee==y?'selected':''}>${y}</option>`).join('')}</select>`);

    if (opts.showDomaine !== false) filters.push(`<select class="form-select" onchange="PLAN_STATE.filters.domaine=this.value;PLAN_STATE.filters.secteur='';PLAN_STATE.filters.sousActivite='';${onchangeFunc}">
        <option value="">${tp('all_domains')}</option>${domaines.map(d => `<option value="${d.id}" ${F.domaine===d.id?'selected':''}>${d.code} - ${_esc(d.nom)}</option>`).join('')}</select>`);

    if (opts.showSecteur !== false) filters.push(`<select class="form-select" onchange="PLAN_STATE.filters.secteur=this.value;PLAN_STATE.filters.sousActivite='';${onchangeFunc}">
        <option value="">${tp('all_sectors')}</option>${filteredSecteurs.map(s => `<option value="${s.id}" ${F.secteur===s.id?'selected':''}>${s.code} - ${_esc(s.nom)}</option>`).join('')}</select>`);

    if (opts.showPrestataire) filters.push(`<select class="form-select" onchange="PLAN_STATE.filters.prestataire=this.value;${onchangeFunc}">
        <option value="">${tp('all_providers')}</option>${prestataires.map(p => `<option value="${p.id}" ${F.prestataire===p.id?'selected':''}>${_esc(p.nom)}</option>`).join('')}</select>`);

    if (opts.showSousActivite) filters.push(`<select class="form-select" onchange="PLAN_STATE.filters.sousActivite=this.value;${onchangeFunc}">
        <option value="">${tp('all_sub_activities')}</option>${filteredSA.map(sa => `<option value="${sa.id}" ${F.sousActivite===sa.id?'selected':''}>${sa.code} - ${_esc(sa.nom)}</option>`).join('')}</select>`);

    if (opts.showTheme) filters.push(`<select class="form-select" onchange="PLAN_STATE.filters.theme=this.value;${onchangeFunc}">
        <option value="">${tp('all_themes')}</option>${themes.map(t => `<option value="${t.id}" ${F.theme===t.id?'selected':''}>${_esc(t.libelle)}</option>`).join('')}</select>`);

    if (opts.showStatut) {
        // Optionally force the Statut + Search pair onto a new line.
        if (opts.newLineBeforeStatut) {
            filters.push('<div class="plan-filter-break" aria-hidden="true"></div>');
        }
        filters.push(`<select class="form-select" onchange="PLAN_STATE.filters.statut=this.value;${onchangeFunc}">
        <option value="">${tp('all_statuses')}</option>
        <option value="brouillon" ${F.statut==='brouillon'?'selected':''}>${tp('brouillon')}</option>
        <option value="soumis" ${F.statut==='soumis'?'selected':''}>${tp('soumis')}</option>
        <option value="valide" ${F.statut==='valide'?'selected':''}>${tp('valide')}</option>
        <option value="rejete" ${F.statut==='rejete'?'selected':''}>${tp('rejete')}</option>
        <option value="en_cours_amendement" ${F.statut==='en_cours_amendement'?'selected':''}>${tp('en_cours_amendement')}</option>
        </select>`);
    }

    if (opts.showYear && !opts.showYearFirst) filters.push(`<select class="form-select" onchange="PLAN_STATE.filters.annee=this.value;${onchangeFunc}">
        <option value="">${tp('all_years')}</option>${years.map(y => `<option value="${y}" ${F.annee==y?'selected':''}>${y}</option>`).join('')}</select>`);

    if (opts.showSearch !== false) filters.push(`<input type="text" class="form-input" id="plan-filter-search" placeholder="${tp('search')}" value="${_esc(F.search)}" oninput="_pesSearchInput(this, () => { PLAN_STATE.filters.search=document.getElementById('plan-filter-search').value; ${onchangeFunc} })">`);

    let html = `<div class="plan-filter-bar">`;
    html += filters.join('');
    html += `<button class="btn-icon-reset" onclick="planResetFilters()" title="${tp('reset_filters')}">${PLAN_ICONS.reset}</button>`;
    html += '</div>';
    return html;
}

// ══════════════════════════════════════
//  DASHBOARD
// ══════════════════════════════════════

function planRenderDashboard() {
    const stats = PLAN_STATE.data.stats || {};
    const plans = PLAN_STATE.data.plans || [];

    // Set default year filter to current year on first load
    if (!PLAN_STATE._dashboardInitialized) {
        PLAN_STATE.filters.annee = String(new Date().getFullYear());
        PLAN_STATE._dashboardInitialized = true;
    }

    // Role-based recent plans (excluding archived)
    const recentPlans = _getRecentPlans(plans).filter(p => p.statut !== 'archive');

    return `
    <div class="page-content">
        <div class="page-header">
            <h2>${tp('dashboard')}</h2>
            <p style="color:var(--text-muted)">${tp('module_subtitle')}</p>
        </div>

        <div class="kpi-grid">
            <div class="kpi-card" style="--kpi-color: #f59e0b">
                <div class="kpi-value">${stats.par_statut?.brouillon || 0}</div>
                <div class="kpi-label">${tp('plans_brouillon')}</div>
            </div>
            <div class="kpi-card" style="--kpi-color: #3b82f6">
                <div class="kpi-value">${stats.par_statut?.soumis || 0}</div>
                <div class="kpi-label">${tp('plans_soumis')}</div>
            </div>
            <div class="kpi-card" style="--kpi-color: #10b981">
                <div class="kpi-value">${stats.par_statut?.valide || 0}</div>
                <div class="kpi-label">${tp('plans_valides')}</div>
            </div>
            <div class="kpi-card" style="--kpi-color: #ef4444">
                <div class="kpi-value">${stats.par_statut?.rejete || 0}</div>
                <div class="kpi-label">${tp('plans_rejetes')}</div>
            </div>
        </div>

        <div style="margin-top:1rem;">
            ${_renderFilterBar('planRenderPage()', { showYear: true, showYearFirst: true, showPrestataire: true, showSousActivite: true, showTheme: true, showStatut: true, newLineBeforeStatut: true })}
        </div>

        <div class="card" style="margin-top:1rem;">
            <div class="card-header">
                <h3>${tp('recent_plans')}</h3>
            </div>
            <div class="card-body">
                ${recentPlans.length ? `
                <table class="data-table">
                    <thead><tr>
                        <th>${tp('plan_title')}</th><th>${tp('year')}</th><th>${tp('plan_type')}</th>
                        <th>${tp('status')}</th><th>${tp('activities')}</th>
                        <th>${tp('actions')}</th>
                    </tr></thead>
                    <tbody>
                        ${recentPlans.map(p => `<tr>
                            <td><a href="#" onclick="planOpenDetail('${p.id}');return false;">${_esc(p.titre)}</a></td>
                            <td>${p.annee}</td>
                            <td>${_planTypeBadge(p.type)}</td>
                            <td>${_statusBadge(p.statut)}</td>
                            <td>${p.nb_activites || 0}</td>
                            <td>
                                <button class="btn-icon" onclick="planOpenDetail('${p.id}')" title="${tp('eye')}">${PLAN_ICONS.eye}</button>
                            </td>
                        </tr>`).join('')}
                    </tbody>
                </table>` : `<p class="text-center" style="padding:2rem;color:var(--text-muted);">${tp('no_data')}</p>`}
            </div>
        </div>
    </div>`;
}

function _getRecentPlans(plans) {
    const role = _userM2Role();
    const userDomaines = _getUserDomaines();
    const userId = PLAN_STATE.user?.id;

    let filtered = _applyPlanFilters(plans);
    let result = [];

    if (role === 'M2_Consultation') {
        // 5 last validated plans linked to user's domain
        result = filtered.filter(p => p.statut === 'valide' && _planMatchesDomaine(p, userDomaines))
            .sort((a, b) => (b.date_validation || b.date_creation || '').localeCompare(a.date_validation || a.date_creation || ''))
            .slice(0, 5);
    } else if (role === 'M2_Contributeur') {
        // 5 last validated (domain) + 5 last drafts they submitted
        const validated = filtered.filter(p => p.statut === 'valide' && _planMatchesDomaine(p, userDomaines))
            .sort((a, b) => (b.date_creation || '').localeCompare(a.date_creation || '')).slice(0, 5);
        const drafts = filtered.filter(p => p.statut === 'brouillon' && p.createur_id === userId)
            .sort((a, b) => (b.date_creation || '').localeCompare(a.date_creation || '')).slice(0, 5);
        result = [...validated, ...drafts];
    } else if (role === 'M2_Validateur') {
        // 5 last soumis + validés + brouillons (domain)
        const soumis = filtered.filter(p => p.statut === 'soumis' && _planMatchesDomaine(p, userDomaines))
            .sort((a, b) => (b.date_creation || '').localeCompare(a.date_creation || '')).slice(0, 5);
        const valides = filtered.filter(p => p.statut === 'valide' && _planMatchesDomaine(p, userDomaines))
            .sort((a, b) => (b.date_creation || '').localeCompare(a.date_creation || '')).slice(0, 5);
        const brouillons = filtered.filter(p => p.statut === 'brouillon' && _planMatchesDomaine(p, userDomaines))
            .sort((a, b) => (b.date_creation || '').localeCompare(a.date_creation || '')).slice(0, 5);
        result = [...soumis, ...valides, ...brouillons];
    } else {
        // Admin: all plans
        result = filtered.sort((a, b) => (b.date_creation || '').localeCompare(a.date_creation || '')).slice(0, 15);
    }
    return result;
}

function _getUserDomaines() {
    const raw = PLAN_STATE.user?.domaines || '[]';
    try {
        return typeof raw === 'string' ? JSON.parse(raw) : (Array.isArray(raw) ? raw : []);
    } catch { return []; }
}

function _planMatchesDomaine(plan, userDomaines) {
    if (!userDomaines.length) return true;
    if (!plan.domaine_id) return true;
    return userDomaines.includes(plan.domaine_id);
}

function _applyPlanFilters(plans) {
    const F = PLAN_STATE.filters;
    let filtered = [...plans];
    if (F.domaine) filtered = filtered.filter(p => p.domaine_id === F.domaine);
    if (F.secteur) filtered = filtered.filter(p => p.secteur_id === F.secteur);
    if (F.statut) filtered = filtered.filter(p => p.statut === F.statut);
    if (F.annee) filtered = filtered.filter(p => String(p.annee) === String(F.annee));
    if (F.search) {
        const s = F.search.toLowerCase();
        filtered = filtered.filter(p => (p.titre || '').toLowerCase().includes(s));
    }
    return filtered;
}

// ══════════════════════════════════════
//  PRESTATAIRES PAGE
// ══════════════════════════════════════

function planRenderPrestataires() {
    const prestRisques = PLAN_STATE.data.prestataireRisques || [];
    // Map validation dates from shared risk profiles (profil de risque module)
    const riskProfiles = PLAN_STATE.data.riskProfiles || [];
    const rpByPrestId = new Map(riskProfiles.map(rp => [rp.prestataire_id, rp]));
    const canEditCycles = _canValidate();

    // Apply filters
    let filtered = [...prestRisques];
    const F = PLAN_STATE.filters;
    if (F.domaine) filtered = filtered.filter(p => p.domaine_id === F.domaine);
    if (F.secteur) filtered = filtered.filter(p => p.secteur_id === F.secteur);
    if (F.search) {
        const s = F.search.toLowerCase();
        filtered = filtered.filter(p => (p.nom || '').toLowerCase().includes(s));
    }

    // Prestataires without risk evaluation
    const allPrest = PLAN_STATE.data.prestataires || [];
    const evaluatedIds = new Set(prestRisques.map(pr => pr.id));
    const noEvalPrest = allPrest.filter(p => !evaluatedIds.has(p.id));

    return `
    <div class="page-content">
        <div class="page-header">
            <h2>${tp('profils_de_risques')}</h2>
            <div class="page-actions">
                <button class="btn btn-outline btn-sm" onclick="planSyncPrestatairesRisques()" title="${tp('sync_risk_profiles')}">${PLAN_ICONS.sync} ${tp('sync_risk_profiles')}</button>
                <button class="btn btn-primary btn-sm" onclick="planShowAddRiskProfileModal()">${PLAN_ICONS.add} ${tp('add_risk_profile')}</button>
            </div>
        </div>

        ${_renderFilterBar('planRenderPage()', { showPrestataire: false, showSousActivite: true, showTheme: true, showStatut: false, showYear: false })}

        <div class="card">
            <div class="card-body" style="overflow-x:auto;">
                ${filtered.length ? `
                <table class="data-table">
                    <thead><tr>
                        <th>${tp('provider')}</th>
                        <th>${tp('sector')}</th>
                        <th>${tp('risk_label')}</th>
                        <th>${tp('csrbo')}</th>
                        <th>${tp('intensity')}</th>
                        <th>${tp('debut_cycle')}</th>
                        <th>${tp('fin_cycle')}</th>
                        <th>${tp('evaluation_date')}</th>
                        <th></th>
                    </tr></thead>
                    <tbody>
                        ${filtered.map(p => {
                            const sect = (PLAN_STATE.data.secteurs || []).find(s => s.id === p.secteur_id);
                            // Parse sous_activites risk details from evaluation
                            const saDetails = _parseSADetails(p);
                            return `<tr>
                                <td><strong>${_esc(p.nom)}</strong></td>
                                <td>${sect ? sect.code : '-'}</td>
                                <td>${_riskBadge(p.risk_label)}</td>
                                <td>${p.csrbo || '-'} mois</td>
                                <td>${_esc(p.intensite || '-')}</td>
                                <td>${canEditCycles ?
                                    `<input type="date" class="cycle-date-input" value="${p.debut_cycle || ''}" onchange="planUpdateCycleDate('${p.id}','debut_cycle',this.value)">` :
                                    (p.debut_cycle || '-')}</td>
                                <td>${canEditCycles ?
                                    `<input type="date" class="cycle-date-input" value="${p.fin_cycle || ''}" onchange="planUpdateCycleDate('${p.id}','fin_cycle',this.value)">` :
                                    (p.fin_cycle || '-')}</td>
                                <td>${(rpByPrestId.get(p.id)?.date_validation || p.evaluation_date || '').substring(0, 10)}</td>
                                <td><button class="btn-icon" onclick="this.closest('tr').nextElementSibling.classList.toggle('hidden')" title="${tp('details')}">${PLAN_ICONS.chevron}</button></td>
                            </tr>
                            <tr class="hidden prest-detail-row">
                                <td colspan="9" style="padding:0;">
                                    <div class="prest-accordion-content">
                                        <div class="prest-accordion-header">
                                            <strong>${tp('risk_profile_sub_activities')}</strong>
                                            <span class="text-muted" style="font-size:0.78rem;margin-left:0.5rem;">(${tp('source_freq_surveillance')})</span>
                                        </div>
                                        ${saDetails.length ? `<table class="data-table sa-risk-table" style="margin:0;width:100%;background:var(--bg);">
                                            <thead><tr>
                                                <th>${tp('sub_activity')}</th>
                                                <th>${tp('risk_label')}</th>
                                                <th>${tp('frequency')}</th>
                                                <th>${tp('intensity')}</th>
                                            </tr></thead>
                                            <tbody>${saDetails.map(sa => `<tr>
                                                <td><strong>${_esc(sa.nom)}</strong></td>
                                                <td>${_riskBadge(sa.risk_label)}</td>
                                                <td>${sa.frequence || '-'}x / ${tp('cycle_unit')}</td>
                                                <td>${_esc(sa.intensite || '-')}</td>
                                            </tr>`).join('')}</tbody>
                                        </table>` : `<p style="padding:0.5rem 1rem;color:var(--text-muted);font-size:0.85rem;font-style:italic;">${tp('no_risk_profile_data')}</p>`}
                                    </div>
                                </td>
                            </tr>`;
                        }).join('')}
                    </tbody>
                </table>` : `<p class="text-center" style="padding:2rem;color:var(--text-muted);">${tp('no_data')}</p>`}
            </div>
        </div>
    </div>`;
}

function _parseSADetails(prest) {
    // Parse sub-activity risk details from prestataire risk profile (evaluation resultats)
    const sousActivites = PLAN_STATE.data.sousActivites || [];
    const globalCsrbo = prest.csrbo || 0;
    let saDetails = [];
    try {
        const resultats = typeof prest.resultats === 'string' ? JSON.parse(prest.resultats || '{}') : (prest.resultats || {});
        const saResults = resultats.sousActivites || resultats.sous_activites || {};
        for (const [saId, saData] of Object.entries(saResults)) {
            const saRef = sousActivites.find(s => s.id === saId);
            // Support both formats:
            // New format: saData.risk = "2b" (string), saData.freq = 1 (number)
            // Old format: saData.risk = {label:"2b", csrbo:12, freq:1, ...}
            const riskIsObj = saData.risk && typeof saData.risk === 'object';
            saDetails.push({
                id: saId,
                nom: saRef ? `${saRef.code} - ${saRef.nom}` : saId,
                risk_label: riskIsObj ? (saData.risk.label || '') : (saData.risk || saData.riskLabel || ''),
                risk_desc: riskIsObj ? (saData.risk.risk || '') : (saData.risk_desc || ''),
                csrbo: saData.csrbo || (riskIsObj ? saData.risk.csrbo : '') || globalCsrbo || '',
                frequence: saData.freq || (riskIsObj ? saData.risk.freq : '') || saData.frequence || '',
                intensite: saData.intensite || (riskIsObj ? saData.risk.intensite : '') || ''
            });
        }
    } catch { /* ignore parse errors */ }
    return saDetails;
}

async function planUpdateCycleDate(prestId, field, value) {
    try {
        const prest = (PLAN_STATE.data.prestataireRisques || []).find(p => p.id === prestId);
        const data = {
            debut_cycle: prest?.debut_cycle || '',
            fin_cycle: prest?.fin_cycle || ''
        };
        data[field] = value;

        // Auto-calculate fin_cycle if debut_cycle set and fin_cycle empty
        if (field === 'debut_cycle' && value && !data.fin_cycle && prest?.csrbo) {
            const d = new Date(value);
            d.setMonth(d.getMonth() + parseInt(prest.csrbo));
            data.fin_cycle = d.toISOString().substring(0, 10);
        }

        await api(`${PLAN_MODULE_API}/prestataires/${prestId}/cycle`, {
            method: 'PUT', body: JSON.stringify(data)
        });
        // Update local state
        if (prest) {
            prest.debut_cycle = data.debut_cycle;
            prest.fin_cycle = data.fin_cycle;
        }
        planRenderPage();
    } catch (e) {
        alert(e.message);
    }
}

// ══════════════════════════════════════
//  Add Risk Profile (directly from Prestataires page)
// ══════════════════════════════════════

function planShowAddRiskProfileModal() {
    const allPrest = PLAN_STATE.data.prestataires || [];
    const prestRisques = PLAN_STATE.data.prestataireRisques || [];
    const evaluatedIds = new Set(prestRisques.map(pr => pr.id));
    const candidates = allPrest.filter(p => !evaluatedIds.has(p.id));
    const secteurs = PLAN_STATE.data.secteurs || [];
    const today = new Date().toISOString().substring(0, 10);

    const body = `
    <div class="form-grid">
        <div class="form-group">
            <label>${tp('provider')} *</label>
            <select id="rpPrestataire" class="form-select" onchange="planRPFillDefaults()">
                <option value="">-- ${tp('provider')} --</option>
                ${candidates.map(p => {
                    const sect = secteurs.find(s => s.id === p.secteur_id);
                    return `<option value="${p.id}" data-secteur="${p.secteur_id || ''}">${_esc(p.trigramme || '')} - ${_esc(p.nom)}${sect ? ' (' + sect.code + ')' : ''}</option>`;
                }).join('')}
            </select>
        </div>
        <div class="form-group">
            <label>${tp('sector')} *</label>
            <select id="rpSecteur" class="form-select" onchange="planRPRenderSARows()">
                <option value="">${tp('select_option')}</option>
                ${secteurs.map(s => `<option value="${s.id}">${s.code} - ${_esc(s.nom)}</option>`).join('')}
            </select>
        </div>
        <div class="form-group">
            <label>${tp('risk_label')} *</label>
            <input type="text" class="form-input" id="rpRiskLabel" placeholder="ex: Élevé">
        </div>
        <div class="form-group">
            <label>${tp('csrbo')} (${tp('months_unit')}) *</label>
            <input type="number" class="form-input" id="rpCsrbo" min="1" value="12">
        </div>
        <div class="form-group">
            <label>${tp('intensity')} *</label>
            <input type="text" class="form-input" id="rpIntensite" placeholder="ex: Normale">
        </div>
        <div class="form-group">
            <label>${tp('debut_cycle')}</label>
            <input type="date" class="form-input" id="rpDebutCycle" value="${today}">
        </div>
        <div class="form-group">
            <label>${tp('fin_cycle')}</label>
            <input type="date" class="form-input" id="rpFinCycle">
        </div>
        <div class="form-group">
            <label>${tp('evaluation_date')} *</label>
            <input type="date" class="form-input" id="rpEvalDate" value="${today}">
        </div>
        <div class="form-group full-width">
            <label>${tp('sub_activity')}</label>
            <div id="rpSARowsWrap" style="border:1px solid var(--border);border-radius:6px;padding:0.5rem;background:var(--bg);">
                <p class="text-muted" style="margin:0;font-size:0.85rem;">${tp('select_sector_first') || 'Sélectionnez un secteur d\'abord'}</p>
            </div>
        </div>
    </div>`;

    const footer = `
        <button class="btn btn-ghost" onclick="planCloseModal()">${tp('cancel')}</button>
        <button class="btn btn-primary" onclick="planSaveRiskProfile()">${tp('save')}</button>`;

    planShowModal(tp('add_risk_profile'), body, footer, 'modal-lg');
}

function planRPFillDefaults() {
    const sel = document.getElementById('rpPrestataire');
    const opt = sel?.selectedOptions[0];
    const secteurId = opt?.getAttribute('data-secteur') || '';
    if (secteurId) {
        const secSel = document.getElementById('rpSecteur');
        if (secSel) { secSel.value = secteurId; planRPRenderSARows(); }
    }
}

function planRPRenderSARows() {
    const secteurId = document.getElementById('rpSecteur')?.value || '';
    const wrap = document.getElementById('rpSARowsWrap');
    if (!wrap) return;
    const sas = (PLAN_STATE.data.sousActivites || []).filter(sa => sa.secteur_id === secteurId);
    if (!secteurId) {
        wrap.innerHTML = `<p class="text-muted" style="margin:0;font-size:0.85rem;">${tp('select_sector_first') || 'Sélectionnez un secteur d\'abord'}</p>`;
        return;
    }
    if (!sas.length) {
        wrap.innerHTML = `<p class="text-muted" style="margin:0;font-size:0.85rem;">${tp('no_data')}</p>`;
        return;
    }
    wrap.innerHTML = `
    <table class="data-table" style="margin:0;width:100%;">
        <thead><tr>
            <th>${tp('sub_activity')}</th>
            <th style="width:130px;">${tp('risk_label')}</th>
            <th style="width:110px;">${tp('frequency')}</th>
            <th style="width:130px;">${tp('intensity')}</th>
        </tr></thead>
        <tbody>
            ${sas.map(sa => `<tr data-sa-id="${sa.id}">
                <td><strong>${_esc(sa.code)}</strong> - ${_esc(sa.nom)}</td>
                <td><input type="text" class="form-input rp-sa-risk" style="padding:0.25rem 0.4rem;" placeholder="ex: 2b"></td>
                <td><input type="number" class="form-input rp-sa-freq" style="padding:0.25rem 0.4rem;" min="0" step="0.5" value="1"></td>
                <td><input type="text" class="form-input rp-sa-intensite" style="padding:0.25rem 0.4rem;" placeholder="ex: Normale"></td>
            </tr>`).join('')}
        </tbody>
    </table>`;
}

async function planSaveRiskProfile() {
    const pid = document.getElementById('rpPrestataire')?.value || '';
    const secteurId = document.getElementById('rpSecteur')?.value || '';
    const riskLabel = document.getElementById('rpRiskLabel')?.value || '';
    const csrbo = parseInt(document.getElementById('rpCsrbo')?.value || '12', 10);
    const intensite = document.getElementById('rpIntensite')?.value || '';
    const debutCycle = document.getElementById('rpDebutCycle')?.value || '';
    let finCycle = document.getElementById('rpFinCycle')?.value || '';
    const evalDate = document.getElementById('rpEvalDate')?.value || new Date().toISOString().substring(0, 10);

    if (!pid || !secteurId || !riskLabel || !intensite) {
        alert(tp('required_fields') || 'Champs obligatoires manquants');
        return;
    }

    // Auto-compute fin_cycle if empty
    if (debutCycle && !finCycle && csrbo) {
        const d = new Date(debutCycle);
        d.setMonth(d.getMonth() + csrbo);
        finCycle = d.toISOString().substring(0, 10);
    }

    // Collect SA rows
    const saRows = [...document.querySelectorAll('#rpSARowsWrap tbody tr')];
    const sousActivites = {};
    saRows.forEach(tr => {
        const saId = tr.getAttribute('data-sa-id');
        const risk = tr.querySelector('.rp-sa-risk')?.value || '';
        const freq = parseFloat(tr.querySelector('.rp-sa-freq')?.value || '0') || 0;
        const saIntensite = tr.querySelector('.rp-sa-intensite')?.value || '';
        if (risk || freq || saIntensite) {
            sousActivites[saId] = { risk, freq, intensite: saIntensite };
        }
    });

    const payload = {
        prestataire_id: pid,
        secteur_id: secteurId,
        risk_label: riskLabel,
        csrbo,
        intensite,
        debut_cycle: debutCycle,
        fin_cycle: finCycle,
        evaluation_date: evalDate,
        sous_activites: sousActivites
    };

    try {
        await api(`${PLAN_MODULE_API}/risk-profiles`, { method: 'POST', body: JSON.stringify(payload) });
        planCloseModal();
        if (typeof planShowEphemeralToast === 'function') planShowEphemeralToast(tp('risk_profile_saved'), 'success', 4000);
        await planLoadData();
        planRenderPage();
    } catch (e) {
        alert(e.message);
    }
}

function planShowNoEvalPrestataires() {
    const allPrest = PLAN_STATE.data.prestataires || [];
    const prestRisques = PLAN_STATE.data.prestataireRisques || [];
    const evaluatedIds = new Set(prestRisques.map(pr => pr.id));
    const noEval = allPrest.filter(p => !evaluatedIds.has(p.id));

    const domaines = PLAN_STATE.data.domaines || [];
    const secteurs = PLAN_STATE.data.secteurs || [];

    const body = noEval.length ? `
    <p style="margin-bottom:0.75rem;color:var(--text-muted);font-size:0.85rem;">${tp('select_prestataires_to_add')}</p>
    <div class="form-grid">
        <div class="form-group full-width">
            <label>${tp('provider')} *</label>
            <select id="noEvalPrestSelect" class="form-select" onchange="planFillNoEvalForm()">
                <option value="">-- ${tp('provider')} --</option>
                ${noEval.map(p => {
                    const sect = secteurs.find(s => s.id === p.secteur_id);
                    return `<option value="${p.id}">${_esc(p.trigramme || '')} - ${_esc(p.nom)}${sect ? ' (' + sect.code + ')' : ''}</option>`;
                }).join('')}
            </select>
        </div>
        <div class="form-group full-width">
            <label>${tp('objet')} *</label>
            <input type="text" class="form-input" id="noEvalObjet" value="" placeholder="Ex: Surveillance prestataire...">
        </div>
        <div class="form-group">
            <label>${tp('sector')}</label>
            <select id="noEvalSecteur" class="form-select">
                <option value="">${tp('select_option')}</option>
                ${secteurs.map(s => `<option value="${s.id}">${s.code} - ${_esc(s.nom)}</option>`).join('')}
            </select>
        </div>
        <div class="form-group">
            <label>${tp('type_supervision')}</label>
            <select id="noEvalTypeSupervision" class="form-select">
                <option value="">${tp('select_option')}</option>
                ${(PLAN_STATE.data.typesSupervision || []).map(ts => `<option value="${ts.id}">${_esc(ts.type_supervision)}</option>`).join('')}
            </select>
        </div>
        <div class="form-group">
            <label>${tp('start_date')}</label>
            <input type="date" class="form-input" id="noEvalDebut" value="">
        </div>
        <div class="form-group">
            <label>${tp('end_date')}</label>
            <input type="date" class="form-input" id="noEvalFin" value="">
        </div>
        <div class="form-group">
            <label>${tp('responsable_activite')}</label>
            <select id="noEvalResponsable" class="form-select">
                <option value="">${tp('select_option')}</option>
                ${(PLAN_STATE.data.inspecteurs || []).map(ins => `<option value="${ins.id}">${_esc(ins.nom)} ${_esc(ins.prenom || '')}</option>`).join('')}
            </select>
        </div>
        <div class="form-group">
            <label>${tp('nombre_inspecteurs')}</label>
            <input type="number" class="form-input" id="noEvalNbInspecteurs" value="1" min="1">
        </div>
        <div class="form-group">
            <label>${tp('lieu_activite')}</label>
            <input type="text" class="form-input" id="noEvalLieu" value="">
        </div>
        <div class="form-group">
            <label>${tp('priority')}</label>
            <select id="noEvalPriorite" class="form-select">
                <option value="normale">${tp('priority_normale')}</option>
                <option value="haute">${tp('priority_haute')}</option>
                <option value="basse">${tp('priority_basse')}</option>
            </select>
        </div>
        <div class="form-group full-width">
            <label>${tp('notes')}</label>
            <textarea class="form-input" id="noEvalNotes" rows="2"></textarea>
        </div>
    </div>` : `<p>${tp('no_data')}</p>`;

    const footer = noEval.length ? `
        <button class="btn btn-ghost" onclick="planCloseModal()">${tp('cancel')}</button>
        <button class="btn btn-primary" onclick="planAddNoEvalPrestataires()">${tp('add_to_plan')}</button>` : '';

    planShowModal(tp('prestataires_sans_evaluation'), body, footer, 'modal-lg');
}

function planFillNoEvalForm() {
    const sel = document.getElementById('noEvalPrestSelect');
    if (!sel) return;
    const pId = sel.value;
    if (!pId) return;
    const p = (PLAN_STATE.data.prestataires || []).find(x => x.id === pId);
    if (!p) return;
    // Auto-fill fields from selected prestataire
    const plan = PLAN_STATE.selectedPlan;
    const objetField = document.getElementById('noEvalObjet');
    if (objetField && !objetField.value) objetField.value = `Surveillance ${p.nom || ''}`;
    const sectField = document.getElementById('noEvalSecteur');
    if (sectField && p.secteur_id) sectField.value = p.secteur_id;
    const debutField = document.getElementById('noEvalDebut');
    if (debutField && !debutField.value && plan) debutField.value = `${plan.annee}-01-01`;
    const finField = document.getElementById('noEvalFin');
    if (finField && !finField.value && plan) finField.value = `${plan.annee}-12-31`;
}

async function planSyncPrestatairesRisques() {
    try {
        // Reload prestataire risk data from the backend (which reads from evaluations)
        const freshData = await api(`${PLAN_MODULE_API}/prestataires-risques`);
        PLAN_STATE.data.prestataireRisques = freshData;
        planRenderPage();
        if (typeof showToast === 'function') showToast(tp('sync_success'), 'success');
        else alert(tp('sync_success'));
    } catch (e) {
        alert(e.message);
    }
}

async function planAddNoEvalPrestataires() {
    const sel = document.getElementById('noEvalPrestSelect');
    const prestId = sel ? sel.value : '';
    if (!prestId) { alert(tp('select_at_least_one')); return; }
    const objet = document.getElementById('noEvalObjet')?.value || '';
    if (!objet) { alert(tp('required_field') || 'Champ obligatoire'); return; }

    const plan = PLAN_STATE.selectedPlan;
    if (!plan) { alert('No plan selected'); return; }

    try {
        const data = {
            prestataire_id: prestId,
            secteur_id: document.getElementById('noEvalSecteur')?.value || '',
            objet: objet,
            titre: objet,
            type_supervision_id: document.getElementById('noEvalTypeSupervision')?.value || '',
            date_debut: document.getElementById('noEvalDebut')?.value || '',
            date_fin: document.getElementById('noEvalFin')?.value || '',
            responsable_id: document.getElementById('noEvalResponsable')?.value || '',
            nombre_inspecteurs: parseInt(document.getElementById('noEvalNbInspecteurs')?.value) || 1,
            lieu_activite: document.getElementById('noEvalLieu')?.value || '',
            priorite: document.getElementById('noEvalPriorite')?.value || 'normale',
            notes: document.getElementById('noEvalNotes')?.value || '',
            risk_label: '',
        };
        await api(`${PLAN_MODULE_API}/plans/${plan.id}/activites`, { method: 'POST', body: JSON.stringify(data) });
        planCloseModal();
        await planOpenDetail(plan.id);
    } catch (e) {
        alert(e.message);
    }
}

// ══════════════════════════════════════
//  PLANS LIST (3 sub-menus)
// ══════════════════════════════════════

function planRenderPlans() {
    // All plans regardless of status, except archived plans which are hidden from this page.
    let plans = (PLAN_STATE.data.plans || []).filter(p => p.statut !== 'archive');
    plans = _applyPlanFilters(plans);
    plans = _applyRoleFilter(plans);

    return `
    <div class="page-content">
        <div class="page-header">
            <h2>${tp('plans')}</h2>
            <div class="page-actions">
                ${_canContribute() ? `<button class="btn btn-primary" onclick="planShowCreateModal('planifiees')">
                    ${PLAN_ICONS.add} ${tp('new_plan')}
                </button>` : ''}
            </div>
        </div>

        ${_renderFilterBar('planRenderPage()', { showPrestataire: true, showSousActivite: false, showTheme: false, showStatut: true, showYear: true })}

        <div class="card">
            <div class="card-body" id="plansTableContainer">
                ${_renderPlansByDomaineTypeAccordion(plans)}
            </div>
        </div>
    </div>`;
}

// Sort state for plans table
window._planTableSort = { col: 'annee', dir: 'desc' };
window._planSortBy = function(col) {
    const s = window._planTableSort;
    s.dir = (s.col === col && s.dir === 'asc') ? 'desc' : 'asc';
    s.col = col;
    planRenderPage();
};

// Group plans by Domaine / Secteur into 2-level accordions.
function _renderPlansByDomaineTypeAccordion(plans) {
    if (!plans.length) return `<p class="text-center" style="padding:2rem;color:var(--text-muted);">${tp('no_data')}</p>`;

    const domaines = PLAN_STATE.data.domaines || [];
    const secteurs = PLAN_STATE.data.secteurs || [];
    const domById = new Map(domaines.map(d => [d.id, d]));
    const secById = new Map(secteurs.map(s => [s.id, s]));

    // Build 2-level map: domId → secId → plans[]
    const domMap = new Map();
    plans.forEach(p => {
        const domId = p.domaine_id || '';
        const secId = p.secteur_id || '';
        if (!domMap.has(domId)) domMap.set(domId, new Map());
        const secMap = domMap.get(domId);
        if (!secMap.has(secId)) secMap.set(secId, []);
        secMap.get(secId).push(p);
    });

    // Sort domains by code
    const sortedDoms = Array.from(domMap.entries()).sort(([a], [b]) =>
        (domById.get(a)?.code || 'ZZZ').localeCompare(domById.get(b)?.code || 'ZZZ')
    );

    let html = '<div class="plan-activities-accordion">';
    sortedDoms.forEach(([domId, secMap], domIdx) => {
        const dom = domById.get(domId);
        const domLabel = dom ? `${dom.code} - ${_esc(dom.nom)}` : `<span style="color:var(--text-muted);">-</span>`;
        const domTotal = Array.from(secMap.values()).reduce((s, ps) => s + ps.length, 0);

        // Sort sectors by code
        const sortedSecs = Array.from(secMap.entries()).sort(([a], [b]) =>
            (secById.get(a)?.code || 'ZZZ').localeCompare(secById.get(b)?.code || 'ZZZ')
        );

        let secHtml = '<div style="padding:0.5rem 0.75rem;">';
        sortedSecs.forEach(([secId, secPlans], secIdx) => {
            const sec = secById.get(secId);
            const secLabel = sec ? `${sec.code} - ${_esc(sec.nom)}` : '-';
            const secExpanded = secIdx === 0 ? ' expanded' : '';
            secHtml += `
            <div class="act-acc-item${secExpanded}" style="margin-bottom:0.35rem;border-left:3px solid var(--accent);">
                <div class="act-acc-header" onclick="this.parentElement.classList.toggle('expanded')" style="padding:0.5rem 0.75rem;background:var(--bg-card);">
                    <span class="act-acc-chevron">${PLAN_ICONS.chevron}</span>
                    <span style="font-size:0.88rem;font-weight:600;">${secLabel}</span>
                    <span class="act-acc-count">${secPlans.length} ${tp('plans').toLowerCase()}</span>
                </div>
                <div class="act-acc-body">${_renderPlansTable(secPlans)}</div>
            </div>`;
        });
        secHtml += '</div>';

        const expanded = domIdx === 0 ? ' expanded' : '';
        html += `
        <div class="act-acc-item${expanded}" style="border-left:3px solid var(--primary);">
            <div class="act-acc-header" onclick="this.parentElement.classList.toggle('expanded')">
                <span class="act-acc-chevron">${PLAN_ICONS.chevron}</span>
                <strong>${domLabel}</strong>
                <span class="act-acc-count">${domTotal} ${tp('plans').toLowerCase()}</span>
            </div>
            <div class="act-acc-body">${secHtml}</div>
        </div>`;
    });
    html += '</div>';
    return html;
}

function _applyRoleFilter(plans) {
    const role = _userM2Role();
    const userDomaines = _getUserDomaines();
    const userId = PLAN_STATE.user?.id;

    if (role === 'M2_Administrateur') return plans;

    if (role === 'M2_Consultation') {
        return plans.filter(p => p.statut === 'valide' && _planMatchesDomaine(p, userDomaines));
    }

    if (role === 'M2_Contributeur') {
        return plans.filter(p =>
            (p.statut === 'valide' && _planMatchesDomaine(p, userDomaines)) ||
            (p.createur_id === userId)
        );
    }

    if (role === 'M2_Validateur') {
        return plans.filter(p => _planMatchesDomaine(p, userDomaines));
    }

    return plans;
}

function _renderPlansTable(plans) {
    if (!plans.length) return `<p class="text-center" style="padding:2rem;color:var(--text-muted);">${tp('no_data')}</p>`;
    const s = window._planTableSort;
    const sortedPlans = [...plans].sort((a, b) => {
        let va, vb;
        if (s.col === 'titre') { va = a.titre || ''; vb = b.titre || ''; }
        else if (s.col === 'annee') { va = a.annee || ''; vb = b.annee || ''; }
        else if (s.col === 'type') { va = a.type || ''; vb = b.type || ''; }
        else if (s.col === 'statut') { va = a.statut || ''; vb = b.statut || ''; }
        else if (s.col === 'version') { va = a.version || 0; vb = b.version || 0; }
        else if (s.col === 'nb_activites') { va = a.nb_activites || 0; vb = b.nb_activites || 0; }
        else { va = ''; vb = ''; }
        const cmp = typeof va === 'number' ? va - vb : String(va).localeCompare(String(vb));
        return s.dir === 'asc' ? cmp : -cmp;
    });
    const _th = (col, label) => {
        const active = s.col === col;
        const arrow = active ? (s.dir === 'asc' ? ' ▲' : ' ▼') : '';
        return `<th style="cursor:pointer;user-select:none;white-space:nowrap;" onclick="_planSortBy('${col}')">${label}${arrow}</th>`;
    };
    return `
    <table class="data-table">
        <thead><tr>
            ${_th('titre', tp('plan_title'))}
            ${_th('annee', tp('year'))}
            ${_th('type', tp('plan_type'))}
            ${_th('statut', tp('status'))}
            ${_th('version', tp('version'))}
            ${_th('nb_activites', tp('activities'))}
            <th>${tp('actions')}</th>
        </tr></thead>
        <tbody>
            ${sortedPlans.map(p => `<tr>
                <td><a href="#" onclick="planOpenDetail('${p.id}');return false;">${_esc(p.titre)}</a></td>
                <td>${p.annee}</td>
                <td>${_planTypeBadge(p.type)}</td>
                <td>${_statusBadge(p.statut)}</td>
                <td>v${p.version || 1}</td>
                <td>${p.nb_activites || 0}</td>
                <td class="actions-cell">
                    <button class="btn-icon" onclick="planOpenDetail('${p.id}')" title="${tp('details')}">${PLAN_ICONS.eye}</button>
                    ${_canContribute() ? `<button class="btn-icon" onclick="planShowEditModal('${p.id}')" title="${tp('edit')}">${PLAN_ICONS.edit}</button>` : ''}
                    ${_canValidate() ? `<button class="btn-icon" onclick="planArchivePlan('${p.id}')" title="${tp('archive_plan')}" style="color:var(--text-muted);">${PLAN_ICONS.archive || '🗄'}</button>` : ''}
                    ${_isAdmin() ? `<button class="btn-icon text-danger" onclick="planDeletePlan('${p.id}')" title="${tp('delete')}">${PLAN_ICONS.delete}</button>` : ''}
                </td>
            </tr>`).join('')}
        </tbody>
    </table>`;
}

// ══════════════════════════════════════
//  PLAN DETAIL
// ══════════════════════════════════════

async function planOpenDetail(planId) {
    try {
        const plan = await api(`${PLAN_MODULE_API}/plans/${planId}`);
        PLAN_STATE.selectedPlan = plan;
        PLAN_STATE.currentPage = 'plan-detail';
        // Load workflow to map rejet/validation comments per activity (for red-icon coloring)
        PLAN_STATE.selectedPlanActivityRejet = new Set();
        try {
            const wfs = await api(`${PLAN_MODULE_API}/plans/${planId}/workflow`);
            (wfs || []).forEach(w => {
                if ((w.action === 'rejet' || w.action === 'rejeter') && w.commentaire) {
                    const parsed = _parseActivityCommentsFromText(w.commentaire);
                    parsed.perActivity.forEach(pa => {
                        if (pa.objet) PLAN_STATE.selectedPlanActivityRejet.add(pa.objet.trim());
                    });
                }
            });
        } catch { /* non-fatal */ }
        planUpdateNavUI();
        planRenderPage();
    } catch (e) {
        console.error('Error loading plan:', e);
    }
}

function planRenderPlanDetail() {
    const plan = PLAN_STATE.selectedPlan;
    if (!plan) return `<p>${tp('no_data')}</p>`;

    const activites = plan.activites || [];
    const dom = (PLAN_STATE.data.domaines || []).find(d => d.id === plan.domaine_id);
    const canEdit = (plan.statut === 'brouillon' || plan.statut === 'rejete') && _canContribute();
    const canSubmit = canEdit && activites.length > 0;
    // Plans inopinés / ponctuels : Import et Sync disponibles quelque soit le statut
    const isAdHocType = plan.type === 'inopine' || plan.type === 'ponctuel_special';
    const isPonctuelSpecial = plan.type === 'ponctuel_special';
    const canImport = _canContribute() && (canEdit || isAdHocType) && plan.statut !== 'archive';
    // Sync disabled for "Ponctuel/Spécial" type
    const canSync   = _canContribute() && plan.statut !== 'archive' && !isPonctuelSpecial;
    const canValidateBtn = plan.statut === 'soumis' && _canValidate();
    const canAmendBtn = plan.statut === 'valide' && _canContribute() && !_isConsultation();
    // "Amendement en cours" only for VALIDATED plans that have a child amendment in progress
    const hasChildAmendment = (PLAN_STATE.data.plans || []).some(p =>
        p.parent_plan_id === plan.id && ['brouillon', 'soumis', 'en_revue'].includes(p.statut));
    const isAmendmentInProgress = plan.statut === 'valide' && hasChildAmendment;
    // Distinct flag: this plan itself is an amendment child (used for cancel button logic)
    const isAmendmentChild = !!(plan.parent_plan_id);
    const canCancelAmend = isAmendmentChild && (plan.statut === 'brouillon' || plan.statut === 'rejete') && _canContribute();

    return `
    <div class="page-content">
        <div class="page-header" style="flex-direction:column;align-items:stretch;">
            <div style="display:flex;align-items:center;gap:0.75rem;justify-content:space-between;flex-wrap:wrap;">
                <div style="display:flex;align-items:center;gap:0.75rem;flex:1;min-width:0;">
                    <button class="btn btn-ghost btn-sm" onclick="planNavigateTo('plans')">${PLAN_ICONS.back} ${tp('back')}</button>
                    <div>
                        <h2>${_esc(plan.titre)}</h2>
                        <p style="color:var(--text-muted);font-size:0.85rem;">${plan.annee} | ${dom ? dom.code + ' - ' + _esc(dom.nom) : ''} | v${plan.version || 1} | ${_planTypeBadge(plan.type)}${isAmendmentInProgress ? ` | <span style="color:var(--warning);font-weight:600;">${tp('amendment_in_progress')}</span>` : ''}</p>
                    </div>
                </div>
                <div style="display:flex;gap:0.5rem;flex-wrap:wrap;align-items:center;">
                    <button class="btn btn-outline btn-sm"
                            onclick="${canSync ? `planSyncRisksSelective('${plan.id}')` : 'void(0)'}"
                            ${canSync ? '' : 'disabled title="' + (tp('sync_disabled_for_ponctuel') || 'Synchronisation indisponible pour les plans Ponctuels/Spéciaux') + '"'}>
                        ${PLAN_ICONS.sync} ${tp('sync_risks')}
                    </button>
                    <button class="btn btn-primary btn-sm" onclick="planExportPDF('${plan.id}')" title="Exporter PDF">${PLAN_ICONS.pdf} Exporter PDF</button>
                    ${canAmendBtn ? `<button class="btn btn-warning btn-sm" onclick="planAmend('${plan.id}')">${PLAN_ICONS.edit} ${tp('amend_plan')}</button>` : ''}
                </div>
            </div>
            <div class="page-actions" style="display:flex;gap:0.5rem;flex-wrap:wrap;margin-top:0.5rem;">
                ${canSubmit ? `<button class="btn btn-primary btn-sm" onclick="planSubmit('${plan.id}')">${PLAN_ICONS.send} ${tp('submit_plan')}</button>` : ''}
                ${canCancelAmend ? `<button class="btn btn-ghost btn-sm" onclick="planCancelAmendment('${plan.id}')">${PLAN_ICONS.x} ${tp('cancel_amendment')}</button>` : ''}
            </div>
        </div>

        <div class="detail-status-bar">
            ${_statusBadge(plan.statut)}
            ${plan.date_soumission ? `<span class="detail-meta">${tp('soumission')}: ${plan.date_soumission.substring(0, 10)}</span>` : ''}
            ${plan.date_validation ? `<span class="detail-meta">${tp('validation')}: ${plan.date_validation.substring(0, 10)}</span>` : ''}
        </div>

        <div class="card" style="margin-top:1rem;">
            <div class="card-header">
                <h3>${tp('activities')} (${activites.length})</h3>
                ${canEdit ? `<button class="btn btn-primary btn-sm" onclick="planShowActivityModal('${plan.id}')">
                    ${PLAN_ICONS.add} ${tp('new_activity')}
                </button>` : ''}
            </div>
            <div class="card-body">
                ${activites.length ? _renderActivitiesTable(activites, canEdit, plan) : `<p class="text-center" style="padding:2rem;color:var(--text-muted);">${tp('no_data')}<br><small>${tp('import_desc')}</small></p>`}
            </div>
        </div>

        ${_renderGanttChart(activites, plan.annee)}

        <div class="card" style="margin-top:1rem;">
            <div class="card-header">
                <h3>${tp('comments')}</h3>
                <button class="btn btn-outline btn-sm" onclick="planShowCommentModal('${plan.id}')">${PLAN_ICONS.comment} ${tp('new_comment')}</button>
            </div>
            <div class="card-body" id="planCommentsContainer">
                <p class="text-center" style="color:var(--text-muted);padding:1rem;">${tp('loading')}</p>
            </div>
        </div>
    </div>`;
}

function _renderActivitiesTable(activites, canEdit, plan) {
    // Group activities by prestataire
    const grouped = {};
    for (const a of activites) {
        const prest = (PLAN_STATE.data.prestataires || []).find(p => p.id === a.prestataire_id);
        const key = prest ? prest.id : '_none';
        const label = prest ? prest.nom : '-';
        if (!grouped[key]) grouped[key] = { label, acts: [] };
        grouped[key].acts.push(a);
    }

    let html = '<div class="plan-activities-accordion">';
    for (const [key, group] of Object.entries(grouped)) {
        html += `
        <div class="act-acc-item expanded">
            <div class="act-acc-header" onclick="this.parentElement.classList.toggle('expanded')">
                <span class="act-acc-chevron">${PLAN_ICONS.chevron}</span>
                <strong>${_esc(group.label)}</strong>
                <span class="act-acc-count">${group.acts.length} ${tp('activities').toLowerCase()}</span>
            </div>
            <div class="act-acc-body">
                <div style="overflow-x:auto;">
                <table class="data-table">
                    <thead><tr>
                        <th>#</th><th>${tp('objet')}</th><th>${tp('sector')}</th>
                        <th>Mode / Type</th>
                        <th>${tp('lieu_activite')}</th>
                        <th>${tp('responsable_activite')}</th>
                        <th>${tp('start_date')}</th><th>${tp('end_date')}</th>
                        <th>${tp('actions')}</th>
                    </tr></thead>
                    <tbody>
                        ${group.acts.map((a, idx) => {
                            const sect = (PLAN_STATE.data.secteurs || []).find(s => s.id === a.secteur_id);
                            // All sous-activités with their associated themes
                            let saIds = [];
                            try {
                                if (a.sous_activite_ids) {
                                    saIds = typeof a.sous_activite_ids === 'string' ? JSON.parse(a.sous_activite_ids) : a.sous_activite_ids;
                                }
                                if (!saIds.length && a.sous_activite_id) saIds = [a.sous_activite_id];
                            } catch { saIds = []; }
                            const saObjects = saIds.map(sid => (PLAN_STATE.data.sousActivites || []).find(x => x.id === sid)).filter(Boolean);

                            // All themes
                            let themeObjects = [];
                            if (a.themes_couverts) {
                                try {
                                    const tids = typeof a.themes_couverts === 'string' ? JSON.parse(a.themes_couverts) : a.themes_couverts;
                                    themeObjects = tids.map(tid => (PLAN_STATE.data.themesSupervision || []).find(t => t.id === tid)).filter(Boolean);
                                } catch { themeObjects = []; }
                            }
                            const themesStr = themeObjects.map(t => t.libelle).join(', ') || '-';

                            // Build SA/themes table: one column per sous-activité, with its themes listed below
                            let saCell = '-';
                            if (saObjects.length > 0) {
                                const headerCells = saObjects.map(sa => `<th style="background:#fff;color:var(--text);font-weight:600;border:1px solid var(--border);padding:0.5rem;vertical-align:top;min-width:180px;text-align:left;text-transform:none;letter-spacing:normal;font-size:0.9rem;">${_esc(sa.code + ' - ' + sa.nom)}</th>`).join('');
                                const bodyCells = saObjects.map(sa => {
                                    const saThemes = themeObjects.filter(t => t.sous_activite_id === sa.id);
                                    const content = saThemes.length
                                        ? `<ul class="sa-theme-list" style="margin:0;padding-left:1.1rem;">${saThemes.map(t => `<li>${_esc(t.libelle)}</li>`).join('')}</ul>`
                                        : `<span class="text-muted" style="font-size:0.85rem;">-</span>`;
                                    return `<td style="border:1px solid var(--border);padding:0.5rem;vertical-align:top;">${content}</td>`;
                                }).join('');
                                saCell = `<div style="overflow-x:auto;">
                                    <table class="sa-themes-detail-table" style="border-collapse:collapse;width:auto;min-width:100%;margin:0;">
                                        <thead><tr>${headerCells}</tr></thead>
                                        <tbody><tr>${bodyCells}</tr></tbody>
                                    </table>
                                </div>`;
                            }

                            const mode = (PLAN_STATE.data.modesSupervision || []).find(m => m.id === a.mode_supervision_id);
                            const prestRisk = (PLAN_STATE.data.prestataireRisques || []).find(pr => pr.id === a.prestataire_id);
                            let cycleWarn = '';
                            if (prestRisk && prestRisk.debut_cycle && a.date_debut) {
                                if (a.date_debut < prestRisk.debut_cycle || (prestRisk.fin_cycle && a.date_debut > prestRisk.fin_cycle)) {
                                    cycleWarn = ' ⚠️';
                                }
                            }
                            // Detail row data
                            const typeS = (PLAN_STATE.data.typesSupervision || []).find(t => t.id === a.type_supervision_id);
                            const resp = (PLAN_STATE.data.inspecteurs || []).find(i => i.id === a.responsable_id);
                            const modeTypeStr = `${mode ? _esc(mode.mode) : '-'} / ${typeS ? _esc(typeS.type_supervision) : '-'}`;
                            const respStr = resp ? _esc((resp.nom || '') + ' ' + (resp.prenom || '')).trim() : '-';
                            const _actKey = (a.objet || a.titre || '').trim();
                            const hasRejet = !!(PLAN_STATE.selectedPlanActivityRejet && PLAN_STATE.selectedPlanActivityRejet.has(_actKey));
                            return `<tr>
                                <td>${idx + 1}</td>
                                <td>${_esc(a.objet || a.titre)}</td>
                                <td>${sect ? sect.code + ' - ' + _esc(sect.nom) : '-'}</td>
                                <td>${modeTypeStr}</td>
                                <td>${_esc(a.lieu_activite || '-')}</td>
                                <td>${respStr}</td>
                                <td>${(a.date_debut || '').substring(0, 10)}${cycleWarn}</td>
                                <td>${(a.date_fin || '').substring(0, 10)}</td>
                                <td class="actions-cell">
                                    <button class="btn-icon" onclick="this.closest('tr').nextElementSibling.classList.toggle('hidden')" title="${tp('details')}">${PLAN_ICONS.eye}</button>
                                    <button class="btn-icon${hasRejet ? ' text-danger' : ''}" style="${hasRejet ? 'color:#ef4444;' : ''}" onclick="planShowActivityCommentsDrawer('${a.plan_id}','${a.id}')" title="${hasRejet ? (tp('validator_comment_rejet') || 'Commentaire de rejet') : (tp('validator_comments') || 'Commentaires du validateur')}">${PLAN_ICONS.comment}</button>
                                    ${canEdit ? `<button class="btn-icon" onclick="planShowActivityModal('${a.plan_id}','${a.id}')" title="${tp('edit')}">${PLAN_ICONS.edit}</button>
                                    <button class="btn-icon text-danger" onclick="planDeleteActivity('${a.id}')" title="${tp('delete')}">${PLAN_ICONS.delete}</button>` : ''}
                                </td>
                            </tr>
                            <tr class="hidden activity-detail-row">
                                <td colspan="9" style="max-width:0;">
                                    <div class="activity-detail-grid">
                                        <div class="detail-item"><label>${tp('description_activite')}</label><span>${_esc(a.description_activite || '-')}</span></div>
                                        <div class="detail-item"><label>${tp('nombre_inspecteurs')}</label><span>${a.nombre_inspecteurs || 1}</span></div>
                                        <div class="detail-item"><label>${tp('notes')}</label><span>${_esc(a.notes || '-')}</span></div>
                                        <div class="detail-item full-width"><label>${tp('sub_activity')} / ${tp('themes_couverts')}</label><span>${saCell}</span></div>
                                    </div>
                                </td>
                            </tr>`;
                        }).join('')}
                    </tbody>
                </table>
                </div>
            </div>
        </div>`;
    }
    html += '</div>';
    return html;
}

// ══════════════════════════════════════
//  GANTT CHART
// ══════════════════════════════════════

function _renderGanttChart(activites, annee) {
    if (!activites.length) return '';
    const months = ['Jan','Fév','Mar','Avr','Mai','Jun','Jul','Aoû','Sep','Oct','Nov','Déc'];

    let rows = activites.map(a => {
        const startMonth = a.date_debut ? parseInt(a.date_debut.substring(5, 7)) : 1;
        const endMonth = a.date_fin ? parseInt(a.date_fin.substring(5, 7)) : startMonth;
        const prest = (PLAN_STATE.data.prestataires || []).find(p => p.id === a.prestataire_id);
        const label = prest ? prest.nom.substring(0, 20) : (a.objet || a.titre || '').substring(0, 20);

        let cells = '';
        for (let m = 1; m <= 12; m++) {
            const active = m >= startMonth && m <= endMonth;
            const riskColor = _riskColor(a.risk_label);
            cells += `<td class="gantt-cell ${active ? 'gantt-active' : ''}" ${active ? `style="background:${riskColor};opacity:0.8;"` : ''}>${active && m === startMonth ? `<div class="gantt-bar" style="background:${riskColor}">${_esc(label).substring(0,10)}</div>` : ''}</td>`;
        }
        return `<tr><td class="gantt-label" title="${_esc(a.objet || a.titre)}">${_esc(label)}</td>${cells}</tr>`;
    }).join('');

    return `
    <div class="card" style="margin-top:1rem;">
        <div class="card-header"><h3>${tp('calendar_view')} - ${annee}</h3></div>
        <div class="card-body" style="overflow-x:auto;">
            <table class="gantt-table">
                <thead><tr>
                    <th class="gantt-label-header">${tp('activities')}</th>
                    ${months.map(m => `<th class="gantt-month">${m}</th>`).join('')}
                </tr></thead>
                <tbody>${rows}</tbody>
            </table>
        </div>
    </div>`;
}

// ══════════════════════════════════════
//  CALENDAR / GANTT PAGE
// ══════════════════════════════════════

function planRenderCalendar() {
    if (PLAN_STATE.calendarYear == null) PLAN_STATE.calendarYear = new Date().getFullYear();
    if (!PLAN_STATE.calendarView) PLAN_STATE.calendarView = 'month';
    if (PLAN_STATE.calendarMonth == null) PLAN_STATE.calendarMonth = new Date().getMonth(); // 0-indexed
    if (!PLAN_STATE.calendarWeek) PLAN_STATE.calendarWeek = 1;

    // Calendar-specific filter state (separate from PLAN_STATE.filters to avoid cross-page pollution)
    if (!PLAN_STATE.calFilters) PLAN_STATE.calFilters = { domaine: '', secteur: '', prestataire: '', annee: '', trimestre: '', responsable: '', search: '' };
    const CF = PLAN_STATE.calFilters;

    const year = PLAN_STATE.calendarYear;
    const view = PLAN_STATE.calendarView;
    const plans = PLAN_STATE.data.plans || [];
    const months = ['Jan','Fév','Mar','Avr','Mai','Jun','Jul','Aoû','Sep','Oct','Nov','Déc'];
    const fullMonths = ['Janvier','Février','Mars','Avril','Mai','Juin','Juillet','Août','Septembre','Octobre','Novembre','Décembre'];

    // Reference data maps
    const domaines = PLAN_STATE.data.domaines || [];
    const secteurs = PLAN_STATE.data.secteurs || [];
    const prestataires = PLAN_STATE.data.prestataires || [];
    const inspecteurs = PLAN_STATE.data.inspecteurs || [];
    const prestMap = {};
    prestataires.forEach(p => prestMap[p.id] = p.nom);
    const inspMap = {};
    inspecteurs.forEach(i => inspMap[i.id] = ((i.nom || '') + ' ' + (i.prenom || '')).trim());

    // Secteur → domaine lookup for activity filtering
    const secteurDomaineMap = {};
    secteurs.forEach(s => secteurDomaineMap[s.id] = s.domaine_id);
    // Prestataire → secteur lookup
    const prestSecteurMap = {};
    prestataires.forEach(p => prestSecteurMap[p.id] = p.secteur_id);

    // Cascading filter options
    let filteredSecteurs = secteurs;
    if (CF.domaine) filteredSecteurs = secteurs.filter(s => s.domaine_id === CF.domaine);
    let filteredPrest = prestataires;
    if (CF.secteur) filteredPrest = prestataires.filter(p => p.secteur_id === CF.secteur);
    else if (CF.domaine) {
        const secIds = new Set(filteredSecteurs.map(s => s.id));
        filteredPrest = prestataires.filter(p => secIds.has(p.secteur_id));
    }

    // Collect available years from plans
    const availYears = [...new Set(plans.map(p => p.annee))].sort((a, b) => b - a);

    // Build calendar filter bar HTML
    const calFilterBar = `<div class="plan-filter-bar">
        <select class="form-select" onchange="PLAN_STATE.calFilters.domaine=this.value;PLAN_STATE.calFilters.secteur='';PLAN_STATE.calFilters.prestataire='';planRenderPage();">
            <option value="">${tp('all_domains')}</option>
            ${domaines.map(d => `<option value="${d.id}" ${CF.domaine===d.id?'selected':''}>${d.code} - ${_esc(d.nom)}</option>`).join('')}
        </select>
        <select class="form-select" onchange="PLAN_STATE.calFilters.secteur=this.value;PLAN_STATE.calFilters.prestataire='';planRenderPage();">
            <option value="">${tp('all_sectors')}</option>
            ${filteredSecteurs.map(s => `<option value="${s.id}" ${CF.secteur===s.id?'selected':''}>${s.code} - ${_esc(s.nom)}</option>`).join('')}
        </select>
        <select class="form-select" onchange="PLAN_STATE.calFilters.prestataire=this.value;planRenderPage();">
            <option value="">${tp('all_providers')}</option>
            ${filteredPrest.map(p => `<option value="${p.id}" ${CF.prestataire===p.id?'selected':''}>${_esc(p.nom)}</option>`).join('')}
        </select>
        <select class="form-select" onchange="PLAN_STATE.calFilters.annee=this.value;if(this.value)PLAN_STATE.calendarYear=parseInt(this.value);planRenderPage();">
            <option value="">${tp('all_years')}</option>
            ${availYears.map(y => `<option value="${y}" ${CF.annee==y?'selected':''}>${y}</option>`).join('')}
        </select>
        <select class="form-select" onchange="PLAN_STATE.calFilters.trimestre=this.value;planRenderPage();">
            <option value="">${tp('all_quarters')}</option>
            <option value="1" ${CF.trimestre==='1'?'selected':''}>${tp('quarter_1')}</option>
            <option value="2" ${CF.trimestre==='2'?'selected':''}>${tp('quarter_2')}</option>
            <option value="3" ${CF.trimestre==='3'?'selected':''}>${tp('quarter_3')}</option>
            <option value="4" ${CF.trimestre==='4'?'selected':''}>${tp('quarter_4')}</option>
        </select>
        <select class="form-select" onchange="PLAN_STATE.calFilters.responsable=this.value;planRenderPage();">
            <option value="">${tp('all_responsables')}</option>
            ${inspecteurs.map(i => `<option value="${i.id}" ${CF.responsable===i.id?'selected':''}>${_esc((i.nom||'')+' '+(i.prenom||''))}</option>`).join('')}
        </select>
        <input type="text" class="form-input" id="plan-cal-search" placeholder="${tp('search')}" value="${_esc(CF.search)}" oninput="_pesSearchInput(this, () => { PLAN_STATE.calFilters.search=document.getElementById('plan-cal-search').value; planRenderPage(); })">
        <button class="btn-icon-reset" onclick="PLAN_STATE.calFilters={domaine:'',secteur:'',prestataire:'',annee:'',trimestre:'',responsable:'',search:''};planRenderPage();" title="${tp('reset_filters')}">${PLAN_ICONS.reset}</button>
    </div>`;

    // ── Load & filter all activities (only from validated plans) ──
    let allActivities = (PLAN_STATE.data.allActivites || []).filter(a => {
        if (!a.date_debut) return false;
        if (a.plan_statut !== 'valide') return false;
        const aYear = parseInt(a.date_debut.substring(0, 4));
        const eYear = a.date_fin ? parseInt(a.date_fin.substring(0, 4)) : aYear;
        return aYear <= year && eYear >= year;
    });

    // Apply calendar filters
    if (CF.domaine) {
        const secIds = new Set(secteurs.filter(s => s.domaine_id === CF.domaine).map(s => s.id));
        allActivities = allActivities.filter(a => {
            if (a.secteur_id) return secIds.has(a.secteur_id);
            return secIds.has(prestSecteurMap[a.prestataire_id]);
        });
    }
    if (CF.secteur) {
        allActivities = allActivities.filter(a => {
            if (a.secteur_id) return a.secteur_id === CF.secteur;
            return prestSecteurMap[a.prestataire_id] === CF.secteur;
        });
    }
    if (CF.prestataire) allActivities = allActivities.filter(a => a.prestataire_id === CF.prestataire);
    if (CF.responsable) allActivities = allActivities.filter(a => a.responsable_id === CF.responsable);
    if (CF.trimestre) {
        const qStart = (parseInt(CF.trimestre) - 1) * 3 + 1;
        const qEnd = qStart + 2;
        allActivities = allActivities.filter(a => {
            const sm = a.date_debut ? parseInt(a.date_debut.substring(5, 7)) : 0;
            const em = a.date_fin ? parseInt(a.date_fin.substring(5, 7)) : sm;
            return sm <= qEnd && em >= qStart;
        });
    }
    if (CF.search) {
        const s = CF.search.toLowerCase();
        allActivities = allActivities.filter(a => {
            const label = ((prestMap[a.prestataire_id] || '') + ' ' + (a.objet || '') + ' ' + (a.titre || '') + ' ' + (inspMap[a.responsable_id] || '')).toLowerCase();
            return label.includes(s);
        });
    }

    // Initialize prestataire color cache for consistent colors
    const uniquePrestIds = [...new Set(allActivities.map(a => a.prestataire_id).filter(Boolean))];
    uniquePrestIds.forEach(pid => _prestataireColor(pid));

    // Build prestataire legend
    const prestLegend = uniquePrestIds.length ? `
    <div class="gantt-legend">
        ${uniquePrestIds.map(pid => {
            const color = _prestataireColor(pid);
            const name = _esc(prestMap[pid] || pid);
            return `<span class="gantt-legend-item"><span class="gantt-legend-dot" style="background:${color}"></span>${name}</span>`;
        }).join('')}
    </div>` : '';

    // Year navigation
    const yearNav = `
    <div class="calendar-year-nav">
        <button class="btn btn-icon btn-sm" onclick="PLAN_STATE.calendarYear--;planRenderPage();" title="${tp('previous_year')}">${PLAN_ICONS.back}</button>
        <h3 style="margin:0;min-width:80px;text-align:center;">${year}</h3>
        <button class="btn btn-icon btn-sm" onclick="PLAN_STATE.calendarYear++;planRenderPage();" title="${tp('next_year')}" style="transform:rotate(180deg)">${PLAN_ICONS.back}</button>
    </div>`;

    // View toggle
    const viewToggle = `
    <div class="calendar-view-toggle">
        <button class="btn btn-sm ${view==='month'?'btn-primary':'btn-outline'}" onclick="PLAN_STATE.calendarView='month';planRenderPage();">${tp('month_view')}</button>
        <button class="btn btn-sm ${view==='week'?'btn-primary':'btn-outline'}" onclick="PLAN_STATE.calendarView='week';planRenderPage();">${tp('week_view')}</button>
    </div>`;

    let calendarContent = '';

    if (view === 'month') {
        // ── Month view: horizontal bars per activity across days ──
        const cm = PLAN_STATE.calendarMonth;
        const daysInMonth = new Date(year, cm + 1, 0).getDate();
        const dayHeaders = Array.from({length: daysInMonth}, (_, i) => {
            const dayDate = new Date(year, cm, i + 1);
            const isWeekend = dayDate.getDay() === 0 || dayDate.getDay() === 6;
            return `<th class="gantt-day-header${isWeekend ? ' gantt-weekend' : ''}">${i + 1}</th>`;
        }).join('');

        const monthNav = `
        <div class="calendar-month-nav">
            <button class="btn btn-icon btn-sm" onclick="PLAN_STATE.calendarMonth=Math.max(0,PLAN_STATE.calendarMonth-1);planRenderPage();">${PLAN_ICONS.back}</button>
            <h4 style="margin:0;min-width:120px;text-align:center;">${fullMonths[cm]}</h4>
            <button class="btn btn-icon btn-sm" onclick="PLAN_STATE.calendarMonth=Math.min(11,PLAN_STATE.calendarMonth+1);planRenderPage();" style="transform:rotate(180deg)">${PLAN_ICONS.back}</button>
        </div>`;

        // Filter activities for this month
        const monthActs = allActivities.filter(a => {
            if (!a.date_debut) return false;
            const aYear = parseInt(a.date_debut.substring(0, 4));
            const aMonth = parseInt(a.date_debut.substring(5, 7)) - 1;
            const eYear = a.date_fin ? parseInt(a.date_fin.substring(0, 4)) : aYear;
            const eMonth = a.date_fin ? parseInt(a.date_fin.substring(5, 7)) - 1 : aMonth;
            return (aYear <= year && aMonth <= cm || aYear < year) && (eYear >= year && eMonth >= cm || eYear > year);
        });

        let rows = monthActs.map((a, idx) => {
            const prestNom = _esc(prestMap[a.prestataire_id] || '');
            const objet = _esc(a.objet || a.titre || '');
            const fullLabel = prestNom ? `${prestNom} / ${objet}` : objet;
            const label = fullLabel.length > 30 ? fullLabel.substring(0, 30) + '…' : fullLabel;
            const barColor = _prestataireColor(a.prestataire_id);
            const respName = inspMap[a.responsable_id] || '';
            const startDay = a.date_debut && parseInt(a.date_debut.substring(0, 4)) === year && parseInt(a.date_debut.substring(5, 7)) - 1 === cm ? parseInt(a.date_debut.substring(8, 10)) : 1;
            const endDay = a.date_fin && parseInt(a.date_fin.substring(0, 4)) === year && parseInt(a.date_fin.substring(5, 7)) - 1 === cm ? parseInt(a.date_fin.substring(8, 10)) : daysInMonth;
            const barSpan = endDay - startDay + 1;

            // Build cells with a merged bar spanning the active period
            let cells = '';
            let d = 1;
            while (d <= daysInMonth) {
                const dayDate = new Date(year, cm, d);
                const isWeekend = dayDate.getDay() === 0 || dayDate.getDay() === 6;
                if (d === startDay) {
                    const barLabel = respName ? _esc(respName) : '';
                    cells += `<td class="gantt-cell gantt-bar-cell" colspan="${barSpan}" title="${fullLabel}${respName ? ' — ' + _esc(respName) : ''}">
                        <div class="gantt-bar" style="background:${barColor};">${barLabel}</div>
                    </td>`;
                    d = endDay + 1;
                } else {
                    cells += `<td class="gantt-cell${isWeekend ? ' gantt-weekend' : ''}"></td>`;
                    d++;
                }
            }
            return `<tr class="gantt-row ${idx % 2 === 1 ? 'gantt-row-alt' : ''}"><td class="gantt-label" title="${fullLabel}"><span class="gantt-label-dot" style="background:${barColor}"></span>${label}</td>${cells}</tr>`;
        }).join('');

        calendarContent = `
            ${monthNav}
            <div style="overflow-x:auto;margin-top:0.5rem;">
                ${rows ? `<table class="gantt-table gantt-table-enhanced">
                    <thead><tr><th class="gantt-label-header">${tp('activities')}</th>${dayHeaders}</tr></thead>
                    <tbody>${rows}</tbody>
                </table>` : `<p class="text-center" style="padding:2rem;color:var(--text-muted);">${tp('no_data')}</p>`}
            </div>`;
    } else {
        // ── Week view: show weeks of selected month with activity bars ──
        const cm = PLAN_STATE.calendarMonth;
        const firstDay = new Date(year, cm, 1).getDay(); // 0=Sunday
        const daysInMonth = new Date(year, cm + 1, 0).getDate();
        const weekDays = ['Lun','Mar','Mer','Jeu','Ven','Sam','Dim'];

        // Build weeks
        let weeks = [];
        let currentWeek = [];
        const startOffset = (firstDay + 6) % 7; // Monday=0
        for (let i = 0; i < startOffset; i++) currentWeek.push(null);
        for (let d = 1; d <= daysInMonth; d++) {
            currentWeek.push(d);
            if (currentWeek.length === 7) { weeks.push(currentWeek); currentWeek = []; }
        }
        if (currentWeek.length) { while (currentWeek.length < 7) currentWeek.push(null); weeks.push(currentWeek); }

        // Find activities for each day
        const getActsForDay = (day) => {
            if (!day) return [];
            const dateStr = `${year}-${String(cm + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
            return allActivities.filter(a => {
                if (!a.date_debut) return false;
                const start = a.date_debut.substring(0, 10);
                const end = (a.date_fin || a.date_debut).substring(0, 10);
                return dateStr >= start && dateStr <= end;
            });
        };

        const monthNav = `
        <div class="calendar-month-nav">
            <button class="btn btn-icon btn-sm" onclick="PLAN_STATE.calendarMonth=Math.max(0,PLAN_STATE.calendarMonth-1);planRenderPage();">${PLAN_ICONS.back}</button>
            <h4 style="margin:0;min-width:120px;text-align:center;">${fullMonths[cm]}</h4>
            <button class="btn btn-icon btn-sm" onclick="PLAN_STATE.calendarMonth=Math.min(11,PLAN_STATE.calendarMonth+1);planRenderPage();" style="transform:rotate(180deg)">${PLAN_ICONS.back}</button>
        </div>`;

        // Week number labels
        const getWeekNumber = (day) => {
            if (!day) return '';
            const d = new Date(year, cm, day);
            const oneJan = new Date(d.getFullYear(), 0, 1);
            return Math.ceil(((d - oneJan) / 86400000 + oneJan.getDay() + 1) / 7);
        };

        calendarContent = `${monthNav}
        <div class="calendar-week-grid calendar-week-enhanced">
            <div class="cal-header-row">
                <div class="cal-week-label-header">S.</div>
                ${weekDays.map(d => `<div class="cal-header-cell">${d}</div>`).join('')}
            </div>
            ${weeks.map((week, wIdx) => {
                const firstDayOfWeek = week.find(d => d !== null);
                const weekNum = firstDayOfWeek ? getWeekNumber(firstDayOfWeek) : '';
                return `<div class="cal-week-row ${wIdx % 2 === 1 ? 'cal-week-row-alt' : ''}">
                    <div class="cal-week-label">S${weekNum}</div>
                    ${week.map(day => {
                    if (!day) return '<div class="cal-day-cell empty"></div>';
                    const dayDate = new Date(year, cm, day);
                    const isWeekend = dayDate.getDay() === 0 || dayDate.getDay() === 6;
                    const dayActs = getActsForDay(day);
                    return `<div class="cal-day-cell${dayActs.length ? ' has-activities' : ''}${isWeekend ? ' cal-weekend' : ''}">
                        <div class="cal-day-num">${day}</div>
                        ${dayActs.slice(0, 3).map(a => {
                            const color = _prestataireColor(a.prestataire_id);
                            const respName = inspMap[a.responsable_id] || '';
                            const actLabel = _esc(a.objet || a.titre || '');
                            return `<div class="cal-activity-bar" style="background:${color};" title="${actLabel}${respName ? ' — ' + _esc(respName) : ''}">
                                <span class="cal-activity-bar-text">${respName ? _esc(respName.split(' ')[0]) : actLabel.substring(0, 8)}</span>
                            </div>`;
                        }).join('')}
                        ${dayActs.length > 3 ? `<span class="cal-more">+${dayActs.length - 3}</span>` : ''}
                    </div>`;
                }).join('')}
                </div>`;
            }).join('')}
        </div>`;
    }

    // ── Gantt section (annual overview) — exclude superseded plan versions ──
    const validatedPlans = (PLAN_STATE.data.plans || []).filter(p => p.statut === 'valide');
    const amendedParentIds = new Set(validatedPlans.filter(p => p.parent_plan_id).map(p => p.parent_plan_id));
    const ganttActivities = allActivities.filter(a => !amendedParentIds.has(a.plan_id));

    let ganttRows = '';
    for (const [idx, a] of ganttActivities.entries()) {
        const startMonth = a.date_debut ? parseInt(a.date_debut.substring(5, 7)) : 0;
        const endMonth = a.date_fin ? parseInt(a.date_fin.substring(5, 7)) : startMonth;
        const barColor = _prestataireColor(a.prestataire_id);
        const prestNom = _esc(prestMap[a.prestataire_id] || '');
        const objet = _esc(a.objet || a.titre || '');
        const label = prestNom ? `${prestNom} / ${objet}` : objet;
        const shortLabel = label.length > 35 ? label.substring(0, 35) + '…' : label;
        const respName = inspMap[a.responsable_id] || '';

        // Build cells with merged bar for the active period
        let cells = '';
        let m = 1;
        while (m <= 12) {
            if (m === startMonth && startMonth > 0) {
                const span = endMonth - startMonth + 1;
                const barLabel = respName ? _esc(respName) : '';
                cells += `<td class="gantt-cell gantt-bar-cell" colspan="${span}" title="${label}${respName ? ' — ' + _esc(respName) : ''} — cliquer pour voir le mois" onclick="PLAN_STATE.calendarMonth=${startMonth-1};PLAN_STATE.calendarView='month';planRenderPage();" style="cursor:pointer;">
                    <div class="gantt-bar" style="background:${barColor};">${barLabel}</div>
                </td>`;
                m = endMonth + 1;
            } else {
                const isMonthSep = m === 4 || m === 7 || m === 10; // Q separators
                cells += `<td class="gantt-cell${isMonthSep ? ' gantt-quarter-sep' : ''}" title=""></td>`;
                m++;
            }
        }
        ganttRows += `<tr class="gantt-row ${idx % 2 === 1 ? 'gantt-row-alt' : ''}"><td class="gantt-label" title="${label}"><span class="gantt-label-dot" style="background:${barColor}"></span>${shortLabel}</td>${cells}</tr>`;
    }

    return `
    <div class="page-content">
        <div class="page-header">
            <h2>${tp('calendrier')}</h2>
        </div>

        ${calFilterBar}

        <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:0.5rem;margin-bottom:0.5rem;">
            ${yearNav}
            ${viewToggle}
        </div>

        ${prestLegend}

        <div class="card">
            <div class="card-body">${calendarContent}</div>
        </div>

        <div class="card" style="margin-top:1rem;">
            <div class="card-header"><h3>${tp('gantt_diagram')} - ${year}</h3></div>
            <div class="card-body gantt-full" style="overflow-x:auto;">
                ${ganttRows ? `
                <table class="gantt-table gantt-table-enhanced">
                    <thead><tr>
                        <th class="gantt-label-header">${tp('activities')}</th>
                        ${months.map((m, i) => `<th class="gantt-month${i === 3 || i === 6 || i === 9 ? ' gantt-quarter-sep' : ''}" style="cursor:pointer;" onclick="PLAN_STATE.calendarMonth=${i};PLAN_STATE.calendarView='month';planRenderPage();" title="Voir ${fullMonths[i]}">${m}</th>`).join('')}
                    </tr></thead>
                    <tbody>${ganttRows}</tbody>
                </table>` : `<p class="text-center" style="padding:2rem;color:var(--text-muted);">${tp('no_data')}</p>`}
            </div>
        </div>
    </div>`;
}

// ══════════════════════════════════════
//  WORKFLOW / VALIDATION PAGE
// ══════════════════════════════════════

// Fields to compare for an amendment diff (key => label getter)
const _PLAN_DIFF_FIELDS = [
    { key: 'objet',                 label: () => tp('objet') },
    { key: 'titre',                 label: () => tp('plan_title') },
    { key: 'description_activite',  label: () => tp('description_activite') },
    { key: 'date_debut',            label: () => tp('start_date') },
    { key: 'date_fin',              label: () => tp('end_date') },
    { key: 'priorite',              label: () => tp('priority') },
    { key: 'risk_label',            label: () => tp('risk_label') },
    { key: 'intensite',             label: () => tp('intensity') },
    { key: 'frequence',             label: () => tp('frequency') },
    { key: 'cycle_mois',            label: () => tp('cycle') },
    { key: 'nombre_inspecteurs',    label: () => tp('nombre_inspecteurs') },
    { key: 'notes',                 label: () => tp('notes') },
    { key: 'lieu_activite',         label: () => tp('lieu_activite') || 'Lieu' },
    { key: 'prestataire_id',        label: () => tp('provider'),          resolve: (id) => { const p = (PLAN_STATE.data.prestataires || []).find(x => x.id === id); return p ? p.nom : (id || ''); } },
    { key: 'secteur_id',            label: () => tp('sector'),            resolve: (id) => { const s = (PLAN_STATE.data.secteurs || []).find(x => x.id === id); return s ? `${s.code} - ${s.nom}` : (id || ''); } },
    { key: 'mode_supervision_id',   label: () => tp('mode_supervision') || 'Mode supervision', resolve: (id) => { const m = (PLAN_STATE.data.modesSupervision || []).find(x => x.id === id); return m ? (m.mode || m.libelle || '') : (id || ''); } },
    { key: 'type_supervision_id',   label: () => tp('type_supervision') || 'Type supervision', resolve: (id) => { const t = (PLAN_STATE.data.typesSupervision || []).find(x => x.id === id); return t ? (t.type_supervision || t.libelle || '') : (id || ''); } },
    { key: 'responsable_id',        label: () => tp('responsable_activite') || 'Responsable', resolve: (id) => { const i = (PLAN_STATE.data.inspecteurs || []).find(x => x.id === id); return i ? ((i.nom || '') + ' ' + (i.prenom || '')).trim() : (id || ''); } },
    { key: 'sous_activite_ids',     label: () => tp('sub_activity'),      isList: true, resolve: (id) => { const s = (PLAN_STATE.data.sousActivites || []).find(x => x.id === id); return s ? `${s.code} - ${s.nom}` : (id || ''); } },
    { key: 'themes_couverts',       label: () => tp('themes_couverts'),   isList: true, resolve: (id) => { const t = (PLAN_STATE.data.themesSupervision || []).find(x => x.id === id); return t ? t.libelle : (id || ''); } },
];

function _normalizeList(val) {
    if (!val) return [];
    if (Array.isArray(val)) return val.filter(v => v !== null && v !== undefined && v !== '');
    if (typeof val === 'string') {
        try { const p = JSON.parse(val); return Array.isArray(p) ? p.filter(v => v !== null && v !== undefined && v !== '') : []; }
        catch { return val ? [val] : []; }
    }
    return [];
}

function _sameValue(a, b, isList) {
    if (isList) {
        const la = _normalizeList(a).slice().sort();
        const lb = _normalizeList(b).slice().sort();
        if (la.length !== lb.length) return false;
        return la.every((v, i) => v === lb[i]);
    }
    const na = (a === null || a === undefined) ? '' : String(a);
    const nb = (b === null || b === undefined) ? '' : String(b);
    // Date fields: compare just YYYY-MM-DD
    return na.substring(0, 10) === nb.substring(0, 10) || na === nb;
}

function _formatDiffValue(val, field) {
    if (field.isList) {
        const list = _normalizeList(val);
        if (!list.length) return '—';
        return list.map(id => field.resolve ? field.resolve(id) : id).join(', ');
    }
    if (val === null || val === undefined || val === '') return '—';
    if (field.resolve) return field.resolve(val) || '—';
    if (typeof val === 'string' && /^\d{4}-\d{2}-\d{2}/.test(val)) return val.substring(0, 10);
    return String(val);
}

function _computeActivityDiff(newAct, oldAct) {
    const changes = [];
    _PLAN_DIFF_FIELDS.forEach(f => {
        const nv = newAct ? newAct[f.key] : undefined;
        const ov = oldAct ? oldAct[f.key] : undefined;
        if (!_sameValue(nv, ov, f.isList)) {
            changes.push({ field: f, from: _formatDiffValue(ov, f), to: _formatDiffValue(nv, f) });
        }
    });
    return changes;
}

function _computePlanDiff(currentPlan, overrideParentId) {
    const parentId = overrideParentId || currentPlan.parent_plan_id;
    if (!parentId) return null;
    const allActs = PLAN_STATE.data.allActivites || [];
    const currentActs = allActs.filter(a => a.plan_id === currentPlan.id);
    const parentActs  = allActs.filter(a => a.plan_id === parentId);

    // Activities across versions share the SAME root ancestor id.
    // Backend stores `parent_activite_id` = root ancestor id (walked back at amendment time),
    // so match via root key = (parent_activite_id || id).
    const rootKey = (a) => a.parent_activite_id || a.id;
    const parentByRoot = new Map(parentActs.map(a => [rootKey(a), a]));

    const added = [];
    const modified = [];
    const matchedParentIds = new Set();

    currentActs.forEach(a => {
        const key = rootKey(a);
        if (parentByRoot.has(key)) {
            const orig = parentByRoot.get(key);
            matchedParentIds.add(orig.id);
            const changes = _computeActivityDiff(a, orig);
            if (changes.length) modified.push({ activity: a, original: orig, changes });
            // Unchanged activity → excluded from the diff entirely
        } else {
            added.push(a);
        }
    });

    const removed = parentActs.filter(a => !matchedParentIds.has(a.id));
    return { added, removed, modified, totalCount: added.length + removed.length + modified.length };
}

function _renderActivityDetailSummary(a) {
    // Concise read-only view of an activity for added/removed cases
    const prest = (PLAN_STATE.data.prestataires || []).find(p => p.id === a.prestataire_id);
    const sect  = (PLAN_STATE.data.secteurs || []).find(s => s.id === a.secteur_id);
    const resp  = (PLAN_STATE.data.inspecteurs || []).find(i => i.id === a.responsable_id);
    const mode  = (PLAN_STATE.data.modesSupervision || []).find(m => m.id === a.mode_supervision_id);
    const typeS = (PLAN_STATE.data.typesSupervision || []).find(t => t.id === a.type_supervision_id);
    const sa    = _normalizeList(a.sous_activite_ids).map(id => {
        const x = (PLAN_STATE.data.sousActivites || []).find(s => s.id === id);
        return x ? `${x.code} - ${x.nom}` : id;
    }).join(', ') || '—';
    const themes = _normalizeList(a.themes_couverts).map(id => {
        const x = (PLAN_STATE.data.themesSupervision || []).find(t => t.id === id);
        return x ? x.libelle : id;
    }).join(', ') || '—';
    const row = (label, value) => `<tr><td style="padding:0.25rem 0.5rem;color:var(--text-muted);width:30%;">${label}</td><td style="padding:0.25rem 0.5rem;">${value || '—'}</td></tr>`;
    return `<table style="width:100%;border-collapse:collapse;font-size:0.85rem;">
        ${row(tp('description_activite'), _esc(a.description_activite || ''))}
        ${row(tp('provider'), prest ? _esc(prest.nom) : '—')}
        ${row(tp('sector'), sect ? _esc(sect.code + ' - ' + sect.nom) : '—')}
        ${row(tp('sub_activity'), _esc(sa))}
        ${row(tp('themes_couverts'), _esc(themes))}
        ${row(tp('mode_supervision') || 'Mode', mode ? _esc(mode.mode || mode.libelle || '') : '—')}
        ${row(tp('type_supervision') || 'Type', typeS ? _esc(typeS.type_supervision || typeS.libelle || '') : '—')}
        ${row(tp('responsable_activite') || 'Responsable', resp ? _esc(((resp.nom || '') + ' ' + (resp.prenom || '')).trim()) : '—')}
        ${row(tp('lieu_activite') || 'Lieu', _esc(a.lieu_activite || ''))}
        ${row(tp('start_date'), (a.date_debut || '').substring(0, 10) || '—')}
        ${row(tp('end_date'), (a.date_fin || '').substring(0, 10) || '—')}
        ${row(tp('nombre_inspecteurs'), a.nombre_inspecteurs || '—')}
        ${row(tp('priority'), _esc(a.priorite || ''))}
        ${row(tp('risk_label'), _esc(a.risk_label || ''))}
        ${row(tp('frequency'), a.frequence || '—')}
        ${row(tp('intensity'), _esc(a.intensite || ''))}
        ${row(tp('cycle'), a.cycle_mois || '—')}
        ${row(tp('notes'), _esc(a.notes || ''))}
    </table>`;
}

function _renderPlanDiffBody(diff, planId) {
    if (!diff || diff.totalCount === 0) {
        return `<p style="padding:0.75rem;color:var(--text-muted);">${tp('no_modifications')}</p>`;
    }
    const _scope = planId || 'x';

    // Unified list: modified activities + added (new lines) + removed (lines removed).
    // Each activity = ONE list entry. Only impacted activities appear.
    const rows = [];

    // Modified activities: identification info + amended fields table
    diff.modified.forEach(m => {
        const a = m.activity;
        const prest = (PLAN_STATE.data.prestataires || []).find(p => p.id === a.prestataire_id);
        const sect  = (PLAN_STATE.data.secteurs || []).find(s => s.id === a.secteur_id);
        const resp  = (PLAN_STATE.data.inspecteurs || []).find(i => i.id === a.responsable_id);
        const mode  = (PLAN_STATE.data.modesSupervision || []).find(x => x.id === a.mode_supervision_id);
        const typeS = (PLAN_STATE.data.typesSupervision || []).find(x => x.id === a.type_supervision_id);
        const modeStr  = mode  ? _esc(mode.mode || mode.libelle || '')            : '—';
        const typeStr  = typeS ? _esc(typeS.type_supervision || typeS.libelle || '') : '—';
        const prestStr = prest ? _esc(prest.nom) : '—';
        const sectStr  = sect  ? _esc(sect.code + ' - ' + sect.nom) : '—';
        const respStr  = resp  ? _esc(((resp.nom || '') + ' ' + (resp.prenom || '')).trim()) : '—';
        const objetStr = _esc(a.objet || a.titre || '') || '—';
        const field = (label, value) => `
            <span style="display:inline-flex;flex-direction:column;margin-right:1.25rem;">
                <span style="color:var(--text-muted);font-size:0.75rem;">${label}</span>
                <strong style="color:var(--text);">${value}</strong>
            </span>`;

        rows.push(`
        <li style="margin-bottom:0.75rem;padding:0.6rem 0.75rem;border:1px solid var(--border);border-radius:6px;background:var(--bg);">
            <div style="display:flex;flex-wrap:wrap;gap:0.25rem 0;margin-bottom:0.5rem;">
                ${field(tp('provider'), prestStr)}
                ${field(tp('objet'), objetStr)}
                ${field(tp('sector'), sectStr)}
                ${field((tp('mode_supervision') || 'Mode de Supervision') + ' / ' + (tp('type_supervision') || 'Type de Supervision'), modeStr + ' / ' + typeStr)}
                ${field(tp('responsable_activite') || "Responsable de l'Activité", respStr)}
            </div>
            <div style="margin:0.25rem 0 0.3rem 0;color:var(--danger,#ef4444);font-size:0.85rem;font-weight:700;">
                ${m.changes.length} ${m.changes.length > 1 ? (tp('fields') || 'champs') : (tp('field') || 'champ')} ${tp('modif_modified') ? '— ' + tp('modif_modified').toLowerCase() : 'modifié(s)'}
            </div>
            <table style="width:100%;border-collapse:collapse;font-size:0.85rem;">
                <thead><tr>
                    <th style="text-align:left;padding:0.2rem 0.5rem;border-bottom:1px solid var(--border);width:25%;color:var(--text-muted);font-weight:600;">${tp('field') || 'Champ'}</th>
                    <th style="text-align:left;padding:0.2rem 0.5rem;border-bottom:1px solid var(--border);color:var(--text-muted);font-weight:600;">${tp('old_value') || 'Ancienne valeur'}</th>
                    <th style="text-align:left;padding:0.2rem 0.5rem;border-bottom:1px solid var(--border);color:var(--text-muted);font-weight:600;">${tp('new_value') || 'Nouvelle valeur'}</th>
                </tr></thead>
                <tbody>
                    ${m.changes.map(c => `<tr>
                        <td style="padding:0.2rem 0.5rem;color:var(--text-muted);">${_esc(c.field.label())}</td>
                        <td style="padding:0.2rem 0.5rem;text-decoration:line-through;color:#ef4444;font-weight:600;">${_esc(c.from)}</td>
                        <td style="padding:0.2rem 0.5rem;"><strong style="color:#065f46;">${_esc(c.to)}</strong></td>
                    </tr>`).join('')}
                </tbody>
            </table>
            ${_canValidate() ? `
            <div style="margin-top:0.5rem;">
                <label style="display:block;color:var(--text-muted);font-size:0.8rem;font-weight:600;margin-bottom:0.2rem;">
                    ${tp('validator_comment') || 'Commentaire du validateur'}
                </label>
                <textarea
                    class="form-input validator-activity-comment"
                    data-plan-id="${_scope}"
                    data-activity-id="${m.activity.id}"
                    data-activity-objet="${_esc(m.activity.objet || m.activity.titre || '')}"
                    rows="2"
                    placeholder="${tp('validator_comment_placeholder') || 'Commentaire sur cette modification…'}"
                    style="width:100%;font-size:0.85rem;"
                    onclick="event.stopPropagation();"></textarea>
            </div>` : ''}
        </li>`);
    });

    // Added activities: display ALL fields for validator review
    diff.added.forEach(a => {
        const prest = (PLAN_STATE.data.prestataires || []).find(p => p.id === a.prestataire_id);
        const sect  = (PLAN_STATE.data.secteurs || []).find(s => s.id === a.secteur_id);
        const resp  = (PLAN_STATE.data.inspecteurs || []).find(i => i.id === a.responsable_id);
        const mode  = (PLAN_STATE.data.modesSupervision || []).find(x => x.id === a.mode_supervision_id);
        const typeS = (PLAN_STATE.data.typesSupervision || []).find(x => x.id === a.type_supervision_id);
        const saList = _normalizeList(a.sous_activite_ids).map(id => {
            const s = (PLAN_STATE.data.sousActivites || []).find(x => x.id === id);
            return s ? `${s.code} - ${s.nom}` : id;
        }).join(', ') || '—';
        const themesList = _normalizeList(a.themes_couverts).map(id => {
            const t = (PLAN_STATE.data.themesSupervision || []).find(x => x.id === id);
            return t ? t.libelle : id;
        }).join(', ') || '—';
        const modeStr  = mode  ? _esc(mode.mode || mode.libelle || '')            : '—';
        const typeStr  = typeS ? _esc(typeS.type_supervision || typeS.libelle || '') : '—';
        const prestStr = prest ? _esc(prest.nom) : '—';
        const sectStr  = sect  ? _esc(sect.code + ' - ' + sect.nom) : '—';
        const respStr  = resp  ? _esc(((resp.nom || '') + ' ' + (resp.prenom || '')).trim()) : '—';
        const objetStr = _esc(a.objet || a.titre || '') || '—';
        const field = (label, value) => `
            <span style="display:inline-flex;flex-direction:column;margin-right:1.25rem;margin-bottom:0.25rem;">
                <span style="color:var(--text-muted);font-size:0.75rem;">${label}</span>
                <strong style="color:var(--text);">${value}</strong>
            </span>`;

        rows.push(`
        <li style="margin-bottom:0.75rem;padding:0.6rem 0.75rem;border:1px solid var(--success,#10b981);border-radius:6px;background:rgba(16,185,129,0.06);">
            <div style="margin:0 0 0.4rem 0;color:var(--success,#10b981);font-size:0.85rem;font-weight:700;">
                + ${tp('modif_added_label_full') || 'Nouvelle activité ajoutée'}
            </div>
            <div style="display:flex;flex-wrap:wrap;gap:0.25rem 0;margin-bottom:0.4rem;">
                ${field(tp('provider'), prestStr)}
                ${field(tp('objet'), objetStr)}
                ${field(tp('sector'), sectStr)}
                ${field((tp('mode_supervision') || 'Mode de Supervision') + ' / ' + (tp('type_supervision') || 'Type de Supervision'), modeStr + ' / ' + typeStr)}
                ${field(tp('responsable_activite') || "Responsable de l'Activité", respStr)}
            </div>
            <div style="display:flex;flex-wrap:wrap;gap:0.25rem 0;margin-bottom:0.4rem;">
                ${field(tp('description_activite'), _esc(a.description_activite || '—') || '—')}
                ${field(tp('sub_activity'), _esc(saList))}
                ${field(tp('themes_couverts'), _esc(themesList))}
            </div>
            <div style="display:flex;flex-wrap:wrap;gap:0.25rem 0;margin-bottom:0.4rem;">
                ${field(tp('lieu_activite') || 'Lieu', _esc(a.lieu_activite || '') || '—')}
                ${field(tp('start_date'), (a.date_debut || '').substring(0, 10) || '—')}
                ${field(tp('end_date'), (a.date_fin || '').substring(0, 10) || '—')}
                ${field(tp('nombre_inspecteurs'), a.nombre_inspecteurs || '—')}
                ${field(tp('priority'), _esc(a.priorite || '—'))}
                ${field(tp('risk_label'), _esc(a.risk_label || '—'))}
                ${field(tp('frequency'), a.frequence || '—')}
                ${field(tp('intensity'), _esc(a.intensite || '—'))}
                ${field(tp('cycle'), a.cycle_mois || '—')}
            </div>
            ${a.notes ? `<div style="margin-top:0.3rem;">${field(tp('notes'), _esc(a.notes))}</div>` : ''}
            ${_canValidate() ? `
            <div style="margin-top:0.5rem;">
                <label style="display:block;color:var(--text-muted);font-size:0.8rem;font-weight:600;margin-bottom:0.2rem;">
                    ${tp('validator_comment') || 'Commentaire du validateur'}
                </label>
                <textarea
                    class="form-input validator-activity-comment"
                    data-plan-id="${_scope}"
                    data-activity-id="${a.id}"
                    data-activity-objet="${_esc(a.objet || a.titre || '')}"
                    rows="2"
                    placeholder="${tp('validator_comment_placeholder') || 'Commentaire sur cette modification…'}"
                    style="width:100%;font-size:0.85rem;"
                    onclick="event.stopPropagation();"></textarea>
            </div>` : ''}
        </li>`);
    });

    // Removed activities
    diff.removed.forEach(a => {
        rows.push(`
        <li style="margin-bottom:0.4rem;padding:0.4rem 0.5rem;border-bottom:1px solid var(--border);">
            <strong style="text-decoration:line-through;color:var(--text-muted);">${_esc(a.objet || a.titre || '')}</strong>
            <span style="color:var(--text-muted);font-size:0.8rem;margin-left:0.5rem;">[${tp('modif_removed_label') || 'supprimée'}]</span>
        </li>`);
    });

    return `<ul style="list-style:none;padding:0.25rem 0.5rem;margin:0;">${rows.join('')}</ul>`;
}

function _renderPlanDiffAccordion(plan) {
    const isAmendment = !!plan.parent_plan_id;
    const diff = isAmendment ? _computePlanDiff(plan) : null;
    const isAdminRole = (window.PESSCO?.user?.role === 'Administrateur');
    let actionsHtml = '';
    if (_canValidate()) {
        actionsHtml += `
        <button class="btn btn-success btn-sm" onclick="event.stopPropagation();planValidate('${plan.id}')">${PLAN_ICONS.check} ${tp('validate_plan')}</button>
        <button class="btn btn-danger btn-sm" onclick="event.stopPropagation();planReject('${plan.id}')">${PLAN_ICONS.x} ${tp('reject_plan')}</button>`;
    }
    // Phase 7 — Approbation DG + transmission (Chap. 4 §4.2.3.e-f) — Admin agit comme DG
    if (isAdminRole) {
        if (plan.statut === 'valide' || plan.statut === 'valide_directeur') {
            actionsHtml += ` <button class="btn btn-primary btn-sm" onclick="event.stopPropagation();planApprouverDG('${plan.id}')">📑 Approuver DG</button>`;
        }
        if (plan.statut === 'approuve_dg') {
            actionsHtml += ` <button class="btn btn-primary btn-sm" onclick="event.stopPropagation();planTransmettre('${plan.id}')">📤 Transmettre au prestataire</button>`;
        }
    }

    const badge = isAmendment
        ? `<span class="badge badge-warning" style="margin-left:0.5rem;">${tp('amendement')}</span>
           <span style="margin-left:0.5rem;color:var(--text-muted);font-size:0.85rem;">${(tp('modif_count') || '{0} modification(s)').replace('{0}', diff ? diff.totalCount : 0)}</span>`
        : `<span class="badge badge-info" style="margin-left:0.5rem;">${tp('initial_version')}</span>
           <span style="margin-left:0.5rem;color:var(--text-muted);font-size:0.85rem;">${plan.nb_activites || 0} ${tp('activities')}</span>`;

    let bodyHtml;
    if (!isAmendment) {
        bodyHtml = `<p style="padding:0.5rem;color:var(--text-muted);">${tp('initial_version')} — ${plan.nb_activites || 0} ${tp('activities')}</p>`;
    } else {
        bodyHtml = _renderPlanDiffBody(diff, plan.id);
    }

    return `
    <div class="act-acc-item">
        <div class="act-acc-header" onclick="this.parentElement.classList.toggle('expanded')" style="display:flex;align-items:center;gap:0.5rem;">
            <span class="act-acc-chevron">${PLAN_ICONS.chevron}</span>
            <strong><a href="#" onclick="event.stopPropagation();planOpenDetail('${plan.id}');return false;">${_esc(plan.titre)}</a></strong>
            <span style="color:var(--text-muted);font-size:0.85rem;margin-left:0.5rem;">${plan.annee} · v${plan.version || 1} · ${_planTypeBadge(plan.type)}</span>
            ${badge}
            <span style="margin-left:auto;display:flex;gap:0.25rem;">${actionsHtml}</span>
        </div>
        <div class="act-acc-body" style="padding:0.75rem 1rem;">
            ${bodyHtml}
        </div>
    </div>`;
}

function planRenderWorkflow() {
    let plans = PLAN_STATE.data.plans || [];
    plans = _applyPlanFilters(plans);
    let pending = plans.filter(p => p.statut === 'soumis');
    // Per chain (same root plan), keep only the latest pending version
    const allById = new Map(plans.map(p => [p.id, p]));
    const _rootIdOf = (p) => {
        let cur = p; const seen = new Set();
        while (cur && cur.parent_plan_id && allById.has(cur.parent_plan_id) && !seen.has(cur.id)) {
            seen.add(cur.id);
            cur = allById.get(cur.parent_plan_id);
        }
        return cur ? cur.id : p.id;
    };
    const latestByChain = new Map();
    pending.forEach(p => {
        const rid = _rootIdOf(p);
        const existing = latestByChain.get(rid);
        if (!existing || (p.version || 1) > (existing.version || 1)) latestByChain.set(rid, p);
    });
    pending = [...latestByChain.values()].sort((a, b) => (b.version || 1) - (a.version || 1) || (a.titre || '').localeCompare(b.titre || ''));

    return `
    <div class="page-content">
        <div class="page-header"><h2>${tp('workflow')}</h2></div>

        ${_renderFilterBar('planRenderPage()', { showPrestataire: true, showSousActivite: false, showTheme: false, showStatut: false, showYear: true })}

        <div class="card">
            <div class="card-header"><h3>${tp('pending_validation')} (${pending.length})</h3></div>
            <div class="card-body">
                ${pending.length ? `
                <div class="plan-activities-accordion">
                    ${pending.map(p => _renderPlanDiffAccordion(p)).join('')}
                </div>` : `<p class="text-center" style="padding:2rem;color:var(--text-muted);">${tp('no_data')}</p>`}
            </div>
        </div>
    </div>`;
}

// ══════════════════════════════════════
//  HISTORY PAGE
// ══════════════════════════════════════

function planRenderHistory() {
    let plans = PLAN_STATE.data.plans || [];
    plans = _applyPlanFilters(plans);

    // Build amendment chains: link each plan to its root ancestor via parent_plan_id
    const byId = new Map(plans.map(p => [p.id, p]));
    const rootOf = (p) => {
        let cur = p;
        const seen = new Set();
        while (cur && cur.parent_plan_id && byId.has(cur.parent_plan_id) && !seen.has(cur.id)) {
            seen.add(cur.id);
            cur = byId.get(cur.parent_plan_id);
        }
        return cur;
    };

    // Group by root id
    const chains = new Map();
    plans.forEach(p => {
        const root = rootOf(p);
        if (!chains.has(root.id)) chains.set(root.id, { root, versions: [] });
        chains.get(root.id).versions.push(p);
    });

    // Sort versions within each chain (newest version first)
    chains.forEach(chain => {
        chain.versions.sort((a, b) => (b.version || 1) - (a.version || 1));
    });

    const chainList = [...chains.values()]
        .sort((a, b) => (b.root.annee || 0) - (a.root.annee || 0) || (a.root.titre || '').localeCompare(b.root.titre || ''));

    return `
    <div class="page-content">
        <div class="page-header"><h2>${tp('historique')}</h2></div>

        ${_renderFilterBar('planRenderPage()', { showPrestataire: false, showSousActivite: false, showTheme: false, showStatut: true, showYear: true })}

        <div class="plan-activities-accordion">
            ${chainList.length ? chainList.map(chain => {
                const root = chain.root;
                const versions = chain.versions; // newest → oldest
                const latest = versions[0];
                const maxVersion = latest.version || 1;
                // Build parent map by id within the chain (same byId above covers it)
                const versionsHtml = versions.map(v => {
                    const vParent = v.parent_plan_id && byId.has(v.parent_plan_id) ? byId.get(v.parent_plan_id) : null;
                    const isAmend = !!vParent;
                    const diff = isAmend ? _computePlanDiff(v) : null;
                    const modifCount = diff ? diff.totalCount : 0;
                    const diffRowId = `plan-diff-${v.id}`;
                    const hasDiff = isAmend;
                    return `
                    <tr>
                        <td>
                            ${hasDiff ? `<button class="btn-icon" onclick="const r=document.getElementById('${diffRowId}');r.style.display=r.style.display==='none'?'':'none';this.classList.toggle('expanded');" title="${tp('amendment_modifications')}">${PLAN_ICONS.chevron}</button>` : ''}
                            v${v.version || 1}
                        </td>
                        <td>${_statusBadge(v.statut)}</td>
                        <td>${(v.date_validation || v.date_creation || '').substring(0, 10) || '-'}</td>
                        <td>${isAmend ? `<span style="color:var(--warning);">${tp('amendement')} — ${(tp('modif_count') || '{0} modification(s)').replace('{0}', modifCount)}</span>` : `<span style="color:var(--text-muted);">${tp('initial_version')}</span>`}</td>
                        <td>
                            <button class="btn btn-primary btn-sm" onclick="planExportPDF('${v.id}')" title="${tp('download_pdf')}">
                                ${PLAN_ICONS.pdf} v${v.version || 1}
                            </button>
                            <button class="btn-icon" onclick="planShowWorkflowHistory('${v.id}')" title="${tp('workflow_history')}">${PLAN_ICONS.workflow}</button>
                            <button class="btn-icon" onclick="planOpenDetail('${v.id}')" title="${tp('details')}">${PLAN_ICONS.eye}</button>
                        </td>
                    </tr>
                    ${hasDiff ? `
                    <tr id="${diffRowId}" style="display:none;">
                        <td colspan="5" style="background:var(--bg-muted,#f9fafb);padding:0.75rem 1rem;">
                            <h5 style="margin:0 0 0.5rem 0;">${tp('amendment_modifications')} (v${vParent.version || 1} → v${v.version || 1})</h5>
                            ${_renderPlanDiffBody(diff, v.id)}
                        </td>
                    </tr>` : ''}`;
                }).join('');
                return `
                <div class="act-acc-item">
                    <div class="act-acc-header" onclick="this.parentElement.classList.toggle('expanded')">
                        <span class="act-acc-chevron">${PLAN_ICONS.chevron}</span>
                        <strong>${_esc(root.titre)}</strong>
                        <span style="margin-left:auto;display:flex;gap:0.5rem;align-items:center;">
                            ${_planTypeBadge(root.type)}
                            ${_statusBadge(latest.statut)}
                            <span style="color:var(--text-muted);font-size:0.85rem;">${root.annee} | ${versions.length} ${versions.length > 1 ? 'versions' : 'version'} (v${maxVersion})</span>
                        </span>
                    </div>
                    <div class="act-acc-body">
                        <table class="data-table">
                            <thead><tr>
                                <th>${tp('version')}</th><th>${tp('status')}</th>
                                <th>${tp('validation')}</th><th>${tp('amendment_modifications')}</th><th>${tp('actions')}</th>
                            </tr></thead>
                            <tbody>${versionsHtml}</tbody>
                        </table>
                    </div>
                </div>`;
            }).join('') : `<p class="text-center" style="padding:2rem;color:var(--text-muted);">${tp('no_data')}</p>`}
        </div>
    </div>`;
}

// ══════════════════════════════════════
//  PARAMETRES (placeholder)
// ══════════════════════════════════════

function planRenderParametres() {
    return `
    <div class="page-content">
        <div class="page-header"><h2>${tp('parametres')}</h2></div>
        <div class="card"><div class="card-body"><p style="color:var(--text-muted);padding:2rem;text-align:center;">
            Les paramètres de ce module sont gérés dans la Configuration du portail.
        </p></div></div>
    </div>`;
}

// ══════════════════════════════════════
//  CRUD OPERATIONS
// ══════════════════════════════════════

function planShowCreateModal(subMenu = 'planifiees') {
    const domaines = PLAN_STATE.data.domaines || [];
    const secteurs = PLAN_STATE.data.secteurs || [];
    const currentYear = new Date().getFullYear();

    // Default type based on sub-menu
    let defaultType = 'periodique';
    if (subMenu === 'inopinees') defaultType = 'inopine';
    else if (subMenu === 'speciale') defaultType = 'ponctuel_special';

    const body = `
    <div class="form-grid">
        <div class="form-group full-width">
            <label>${tp('plan_title')}</label>
            <input type="text" class="form-input" id="planTitre" value="Plan de Surveillance ${currentYear}">
        </div>
        <div class="form-group">
            <label>${tp('year')}</label>
            <input type="number" class="form-input" id="planAnnee" value="${currentYear}">
        </div>
        <div class="form-group">
            <label>${tp('plan_type')}</label>
            <select class="form-select" id="planType">
                <option value="periodique" ${defaultType==='periodique'?'selected':''}>${tp('periodic')}</option>
                <option value="inopine" ${defaultType==='inopine'?'selected':''}>${tp('inopine')}</option>
                <option value="ponctuel_special" ${defaultType==='ponctuel_special'?'selected':''}>${tp('ponctuel_special')}</option>
            </select>
        </div>
        <div class="form-group">
            <label>${tp('domain')}</label>
            <select class="form-select" id="planDomaine">
                <option value="">${tp('all_domains')}</option>
                ${domaines.map(d => `<option value="${d.id}">${d.code} - ${_esc(d.nom)}</option>`).join('')}
            </select>
        </div>
        <div class="form-group">
            <label>${tp('sector')}</label>
            <select class="form-select" id="planSecteur">
                <option value="">${tp('all_sectors')}</option>
                ${secteurs.map(s => `<option value="${s.id}">${s.code} - ${_esc(s.nom)}</option>`).join('')}
            </select>
        </div>
    </div>`;

    const footer = `
        <button class="btn btn-ghost" onclick="planCloseModal()">${tp('cancel')}</button>
        <button class="btn btn-primary" onclick="planCreatePlan()">${tp('save')}</button>`;

    planShowModal(tp('new_plan'), body, footer);
}

async function planCreatePlan() {
    const data = {
        titre: document.getElementById('planTitre')?.value || '',
        annee: parseInt(document.getElementById('planAnnee')?.value) || new Date().getFullYear(),
        type: document.getElementById('planType')?.value || 'periodique',
        domaine_id: document.getElementById('planDomaine')?.value || '',
        secteur_id: document.getElementById('planSecteur')?.value || ''
    };
    try {
        await api(`${PLAN_MODULE_API}/plans`, { method: 'POST', body: JSON.stringify(data) });
        planCloseModal();
        await planLoadData();
        planNavigateTo('plans');
    } catch (e) {
        alert(e.message);
    }
}

function planShowEditModal(planId) {
    const plan = (PLAN_STATE.data.plans || []).find(p => p.id === planId);
    if (!plan) return;
    const domaines = PLAN_STATE.data.domaines || [];
    const secteurs = PLAN_STATE.data.secteurs || [];

    const body = `
    <div class="form-grid">
        <div class="form-group full-width">
            <label>${tp('plan_title')}</label>
            <input type="text" class="form-input" id="editPlanTitre" value="${_esc(plan.titre)}">
        </div>
        <div class="form-group">
            <label>${tp('year')}</label>
            <input type="number" class="form-input" id="editPlanAnnee" value="${plan.annee}">
        </div>
        <div class="form-group">
            <label>${tp('plan_type')}</label>
            <select class="form-select" id="editPlanType">
                <option value="periodique" ${plan.type === 'periodique' || plan.type === 'annuel' ? 'selected' : ''}>${tp('periodic')}</option>
                <option value="inopine" ${plan.type === 'inopine' ? 'selected' : ''}>${tp('inopine')}</option>
                <option value="ponctuel_special" ${plan.type === 'ponctuel_special' ? 'selected' : ''}>${tp('ponctuel_special')}</option>
            </select>
        </div>
        <div class="form-group">
            <label>${tp('domain')}</label>
            <select class="form-select" id="editPlanDomaine">
                <option value="">${tp('all_domains')}</option>
                ${domaines.map(d => `<option value="${d.id}" ${plan.domaine_id === d.id ? 'selected' : ''}>${d.code} - ${_esc(d.nom)}</option>`).join('')}
            </select>
        </div>
        <div class="form-group">
            <label>${tp('sector')}</label>
            <select class="form-select" id="editPlanSecteur">
                <option value="">${tp('all_sectors')}</option>
                ${secteurs.map(s => `<option value="${s.id}" ${plan.secteur_id === s.id ? 'selected' : ''}>${s.code} - ${_esc(s.nom)}</option>`).join('')}
            </select>
        </div>
    </div>`;

    const footer = `
        <button class="btn btn-ghost" onclick="planCloseModal()">${tp('cancel')}</button>
        <button class="btn btn-primary" onclick="planUpdatePlan('${planId}')">${tp('save')}</button>`;

    planShowModal(tp('edit') + ' - ' + _esc(plan.titre), body, footer);
}

async function planUpdatePlan(planId) {
    const data = {
        titre: document.getElementById('editPlanTitre')?.value || '',
        annee: parseInt(document.getElementById('editPlanAnnee')?.value) || new Date().getFullYear(),
        type: document.getElementById('editPlanType')?.value || 'periodique',
        domaine_id: document.getElementById('editPlanDomaine')?.value || '',
        secteur_id: document.getElementById('editPlanSecteur')?.value || ''
    };
    try {
        await api(`${PLAN_MODULE_API}/plans/${planId}`, { method: 'PUT', body: JSON.stringify(data) });
        planCloseModal();
        await planLoadData();
        if (PLAN_STATE.selectedPlan?.id === planId) {
            await planOpenDetail(planId);
        } else {
            planRenderPage();
        }
    } catch (e) {
        alert(e.message);
    }
}

async function planDeletePlan(planId) {
    if (!confirm(tp('confirm_delete'))) return;
    try {
        await api(`${PLAN_MODULE_API}/plans/${planId}`, { method: 'DELETE' });
        await planLoadData();
        planNavigateTo('plans');
    } catch (e) {
        alert(e.message);
    }
}

async function planArchivePlan(planId) {
    if (!confirm(tp('confirm_archive'))) return;
    try {
        await api(`${PLAN_MODULE_API}/plans/${planId}/archiver`, { method: 'POST' });
        await planLoadData();
        planRenderPage();
    } catch (e) {
        alert(e.message);
    }
}

// ── Activities CRUD ──

function planShowActivityModal(planId, actId = '') {
    const prestataires = PLAN_STATE.data.prestataires || [];
    const secteurs = PLAN_STATE.data.secteurs || [];
    const sousActivites = PLAN_STATE.data.sousActivites || [];
    const typesSupervision = PLAN_STATE.data.typesSupervision || [];
    const modesSupervision = PLAN_STATE.data.modesSupervision || [];
    const inspecteurs = PLAN_STATE.data.inspecteurs || [];
    const themes = PLAN_STATE.data.themesSupervision || [];

    let act = null;
    if (actId && PLAN_STATE.selectedPlan?.activites) {
        act = PLAN_STATE.selectedPlan.activites.find(a => a.id === actId);
    }

    // Parse themes_couverts
    let selectedThemes = [];
    if (act?.themes_couverts) {
        try {
            selectedThemes = typeof act.themes_couverts === 'string' ? JSON.parse(act.themes_couverts) : act.themes_couverts;
        } catch { selectedThemes = []; }
    }

    // Parse sous_activites (multi-select)
    let selectedSA = [];
    if (act?.sous_activite_ids) {
        try {
            selectedSA = typeof act.sous_activite_ids === 'string' ? JSON.parse(act.sous_activite_ids) : act.sous_activite_ids;
        } catch { selectedSA = []; }
    } else if (act?.sous_activite_id) {
        selectedSA = [act.sous_activite_id];
    }

    // Read-only for Priorité/Risque/Fréquence/Intensité/Cycle unless Validateur or Admin
    const riskReadonly = !_canValidate();
    const roAttr = riskReadonly ? 'disabled' : '';
    const roClass = riskReadonly ? 'form-input readonly-field' : 'form-input';
    const roSelectClass = riskReadonly ? 'form-select readonly-field' : 'form-select';

    const body = `
    <div class="form-grid">
        <div class="form-group full-width">
            <label>${tp('objet')}</label>
            <input type="text" class="form-input" id="actObjet" value="${act ? _esc(act.objet || '') : ''}">
        </div>
        <div class="form-group full-width">
            <label>${tp('description_activite')}</label>
            <textarea class="form-input" id="actDescription" rows="2">${act ? _esc(act.description_activite || '') : ''}</textarea>
        </div>
        <div class="form-group">
            <label>${tp('provider')}</label>
            <select class="form-select" id="actPrestataire">
                <option value="">${tp('select_option')}</option>
                ${prestataires.map(p => `<option value="${p.id}" ${act?.prestataire_id === p.id ? 'selected' : ''}>${_esc(p.nom)}</option>`).join('')}
            </select>
        </div>
        <div class="form-group">
            <label>${tp('sector')}</label>
            <select class="form-select" id="actSecteur">
                <option value="">${tp('select_option')}</option>
                ${secteurs.map(s => `<option value="${s.id}" ${act?.secteur_id === s.id ? 'selected' : ''}>${s.code} - ${_esc(s.nom)}</option>`).join('')}
            </select>
        </div>
        <div class="form-group full-width">
            <label>${tp('sub_activity')} / ${tp('themes_couverts')}</label>
            <div id="actSAThemesTableWrap" style="overflow-x:auto;max-height:320px;overflow-y:auto;border:1px solid var(--border);border-radius:6px;">
            </div>
            <small class="form-hint" id="actSAHint">${tp('select_sector_first') || 'Sélectionnez un secteur d\'abord'}</small>
            <div id="actSousActiviteGroup" style="display:none;"></div>
            <div id="actThemesGroup" style="display:none;"></div>
            <small class="form-hint" id="actThemeHint" style="display:none;"></small>
        </div>
        <div class="form-group">
            <label>${tp('mode_supervision') || 'Mode de supervision'}</label>
            <select class="form-select" id="actModeSupervision">
                <option value="">${tp('select_option')}</option>
                ${modesSupervision.map(m => `<option value="${m.id}" ${act?.mode_supervision_id === m.id ? 'selected' : ''}>${_esc(m.mode || m.libelle || m.nom || m.code || '')}</option>`).join('')}
            </select>
        </div>
        <div class="form-group">
            <label>${tp('type_supervision') || 'Type de supervision'}</label>
            <select class="form-select" id="actTypeSupervision">
                <option value="">${tp('select_option')}</option>
                ${typesSupervision.map(t => `<option value="${t.id}" ${act?.type_supervision_id === t.id ? 'selected' : ''}>${_esc(t.type_supervision || t.libelle || t.nom || t.code || '')}</option>`).join('')}
            </select>
        </div>
        <div class="form-group">
            <label>${tp('lieu_activite') || 'Lieu de l\'Activité'}</label>
            <input type="text" class="form-input" id="actLieu" value="${act ? _esc(act.lieu_activite || '') : ''}">
        </div>
        <div class="form-group">
            <label>${tp('responsable_activite') || 'Responsable de l\'Activité'}</label>
            <select class="form-select" id="actResponsable">
                <option value="">${tp('select_option')}</option>
                ${inspecteurs.map(i => { const label = ((i.nom || '') + ' ' + (i.prenom || '')).trim() || i.nom_complet || i.email || ''; return `<option value="${i.id}" ${act?.responsable_id === i.id ? 'selected' : ''}>${_esc(label)}</option>`; }).join('')}
            </select>
        </div>
        <div class="form-group">
            <label>${tp('start_date')}</label>
            <input type="date" class="form-input" id="actDebut" value="${act?.date_debut?.substring(0, 10) || ''}">
        </div>
        <div class="form-group">
            <label>${tp('end_date')}</label>
            <input type="date" class="form-input" id="actFin" value="${act?.date_fin?.substring(0, 10) || ''}">
        </div>
        <div class="form-group">
            <label>${tp('nombre_inspecteurs')}</label>
            <input type="number" class="form-input" id="actNbInspecteurs" value="${act?.nombre_inspecteurs || 1}" min="1">
        </div>
        <div class="form-group">
            <label>${tp('priority')}${riskReadonly ? ' 🔒' : ''}</label>
            <select class="${roSelectClass}" id="actPriorite" ${roAttr}>
                <option value="haute" ${act?.priorite === 'haute' ? 'selected' : ''}>${tp('priority_haute')}</option>
                <option value="normale" ${!act || act?.priorite === 'normale' ? 'selected' : ''}>${tp('priority_normale')}</option>
                <option value="basse" ${act?.priorite === 'basse' ? 'selected' : ''}>${tp('priority_basse')}</option>
            </select>
        </div>
        <div class="form-group">
            <label>${tp('risk_label')}${riskReadonly ? ' 🔒' : ''}</label>
            <input type="text" class="${roClass}" id="actRiskLabel" value="${act ? _esc(act.risk_label || '') : ''}" placeholder="ex: Élevé" ${roAttr}>
        </div>
        <div class="form-group">
            <label>${tp('frequency')}${riskReadonly ? ' 🔒' : ''}</label>
            <input type="number" class="${roClass}" id="actFrequence" value="${act?.frequence || 1}" min="1" ${roAttr}>
        </div>
        <div class="form-group">
            <label>${tp('intensity')}${riskReadonly ? ' 🔒' : ''}</label>
            <input type="text" class="${roClass}" id="actIntensite" value="${act ? _esc(act.intensite || '') : ''}" placeholder="ex: Normale" ${roAttr}>
        </div>
        <div class="form-group">
            <label>${tp('cycle')}${riskReadonly ? ' 🔒' : ''}</label>
            <input type="number" class="${roClass}" id="actCycle" value="${act?.cycle_mois || 12}" min="1" ${roAttr}>
        </div>
        <div class="form-group full-width">
            <label>${tp('notes')}</label>
            <textarea class="form-input" id="actNotes" rows="2">${act ? _esc(act.notes || '') : ''}</textarea>
        </div>
    </div>`;

    const footer = `
        <button class="btn btn-ghost" onclick="planCloseModal()">${tp('cancel')}</button>
        <button class="btn btn-primary" onclick="${actId ? `planUpdateActivity('${actId}')` : `planCreateActivity('${planId}')`}">${tp('save')}</button>`;

    planShowModal(actId ? tp('edit') : tp('new_activity'), body, footer, 'modal-lg');

    // ── Dynamic: SA/Themes table (columns = sous-activités) ──
    const secteurSelect = document.getElementById('actSecteur');
    const _renderSAThemesTable = () => {
        const selSecteur = secteurSelect?.value || '';
        const wrap = document.getElementById('actSAThemesTableWrap');
        const hint = document.getElementById('actSAHint');
        if (!wrap) return;
        const filteredSA = selSecteur ? sousActivites.filter(sa => sa.secteur_id === selSecteur) : [];
        if (!selSecteur) {
            wrap.innerHTML = '';
            wrap.style.display = 'none';
            if (hint) hint.style.display = '';
            return;
        }
        if (hint) hint.style.display = 'none';
        wrap.style.display = '';
        if (!filteredSA.length) {
            wrap.innerHTML = `<div style="padding:1rem;text-align:center;color:var(--text-muted);">${tp('no_data')}</div>`;
            return;
        }
        // Build table: one column per SA, header = SA checkbox + code/nom, body = themes as checkboxes
        const headerCells = filteredSA.map(sa => {
            const checked = selectedSA.includes(sa.id) ? 'checked' : '';
            return `<th style="min-width:200px;vertical-align:top;padding:0.5rem;color:#fff;">
                <label class="checkbox-item" style="font-weight:600;color:#fff;">
                    <input type="checkbox" class="actSACheck" data-sa-id="${sa.id}" value="${sa.id}" ${checked}>
                    <span style="color:#fff;">${sa.code} - ${_esc(sa.nom)}</span>
                </label>
            </th>`;
        }).join('');
        const bodyCells = filteredSA.map(sa => {
            const saThemes = themes.filter(t => {
                if (t.sous_activite_id === sa.id) return true;
                if (!t.sous_activite_id && t.secteur_id && t.secteur_id === selSecteur) return true;
                if (!t.sous_activite_id && !t.secteur_id) return true;
                return false;
            });
            const saEnabled = selectedSA.includes(sa.id);
            const themesHTML = saThemes.length ? saThemes.map(t => {
                const tChecked = selectedThemes.includes(t.id) ? 'checked' : '';
                return `<label class="checkbox-item" style="display:block;margin-bottom:0.25rem;">
                    <input type="checkbox" class="actThemeCheck" data-sa-id="${sa.id}" value="${t.id}" ${tChecked} ${saEnabled ? '' : 'disabled'}>
                    <span>${_esc(t.libelle)}</span>
                </label>`;
            }).join('') : `<span class="text-muted" style="font-size:0.85rem;">${tp('no_data')}</span>`;
            return `<td data-sa-col="${sa.id}" style="vertical-align:top;padding:0.5rem;border-left:1px solid var(--border);${saEnabled ? '' : 'opacity:0.5;'}">${themesHTML}</td>`;
        }).join('');
        wrap.innerHTML = `<table class="data-table" style="margin:0;width:auto;min-width:100%;">
            <thead><tr>${headerCells}</tr></thead>
            <tbody><tr>${bodyCells}</tr></tbody>
        </table>`;
        // SA checkbox handler: enable/disable themes in its column
        wrap.querySelectorAll('.actSACheck').forEach(cb => {
            cb.addEventListener('change', () => {
                const saId = cb.getAttribute('data-sa-id');
                const cell = wrap.querySelector(`td[data-sa-col="${saId}"]`);
                if (cell) {
                    cell.style.opacity = cb.checked ? '' : '0.5';
                    cell.querySelectorAll('.actThemeCheck').forEach(tc => {
                        tc.disabled = !cb.checked;
                        if (!cb.checked) tc.checked = false;
                    });
                }
            });
        });
    };

    // Attach secteur change handler
    if (secteurSelect) {
        secteurSelect.addEventListener('change', _renderSAThemesTable);
    }

    // Initial population (if editing or secteur pre-selected)
    _renderSAThemesTable();
}

async function planCreateActivity(planId) {
    const data = _collectActivityForm();
    try {
        await api(`${PLAN_MODULE_API}/plans/${planId}/activites`, { method: 'POST', body: JSON.stringify(data) });
        planCloseModal();
        await planOpenDetail(planId);
    } catch (e) {
        alert(e.message);
    }
}

async function planUpdateActivity(actId) {
    const data = _collectActivityForm();
    try {
        await api(`${PLAN_MODULE_API}/activites/${actId}`, { method: 'PUT', body: JSON.stringify(data) });
        planCloseModal();
        if (PLAN_STATE.selectedPlan) {
            await planOpenDetail(PLAN_STATE.selectedPlan.id);
        }
    } catch (e) {
        alert(e.message);
    }
}

async function planDeleteActivity(actId) {
    if (!confirm(tp('confirm_delete'))) return;
    try {
        await api(`${PLAN_MODULE_API}/activites/${actId}`, { method: 'DELETE' });
        if (PLAN_STATE.selectedPlan) {
            await planOpenDetail(PLAN_STATE.selectedPlan.id);
        }
    } catch (e) {
        alert(e.message);
    }
}

function _collectActivityForm() {
    // Collect checkbox themes
    const themes = [...document.querySelectorAll('.actThemeCheck:checked')].map(c => c.value);

    // Collect checkbox sous-activités
    const sousActiviteIds = [...document.querySelectorAll('.actSACheck:checked')].map(c => c.value);

    const data = {
        objet: document.getElementById('actObjet')?.value || '',
        description_activite: document.getElementById('actDescription')?.value || '',
        titre: document.getElementById('actObjet')?.value || '',
        prestataire_id: document.getElementById('actPrestataire')?.value || '',
        secteur_id: document.getElementById('actSecteur')?.value || '',
        sous_activite_id: sousActiviteIds[0] || '',
        sous_activite_ids: sousActiviteIds,
        type_supervision_id: document.getElementById('actTypeSupervision')?.value || '',
        mode_supervision_id: document.getElementById('actModeSupervision')?.value || '',
        lieu_activite: document.getElementById('actLieu')?.value || '',
        date_debut: document.getElementById('actDebut')?.value || '',
        date_fin: document.getElementById('actFin')?.value || '',
        responsable_id: document.getElementById('actResponsable')?.value || '',
        nombre_inspecteurs: parseInt(document.getElementById('actNbInspecteurs')?.value) || 1,
        themes_couverts: themes,
        notes: document.getElementById('actNotes')?.value || ''
    };

    // Only include risk fields if user can validate (not read-only)
    if (_canValidate()) {
        data.priorite = document.getElementById('actPriorite')?.value || 'normale';
        data.risk_label = document.getElementById('actRiskLabel')?.value || '';
        data.frequence = parseInt(document.getElementById('actFrequence')?.value) || 1;
        data.intensite = document.getElementById('actIntensite')?.value || '';
        data.cycle_mois = parseInt(document.getElementById('actCycle')?.value) || 12;
    }

    return data;
}

// ══════════════════════════════════════
//  IMPORT / SYNC RISK PROFILES
// ══════════════════════════════════════

async function planImportRisks(planId) {
    if (!confirm(tp('import_desc'))) return;
    try {
        const result = await api(`${PLAN_MODULE_API}/plans/${planId}/import-risques`, { method: 'POST' });
        alert(tp('import_success', result.imported, result.activities_created));
        await planLoadData();
        await planOpenDetail(planId);
    } catch (e) {
        // Duplicate import → ephemeral 5s notification, do not block with alert
        if (/déjà.*import|already.*import|Importation interrompue/i.test(e.message)) {
            planShowEphemeralToast(e.message, 'warning', 5000);
        } else {
            alert(e.message);
        }
    }
}

// Ephemeral toast for planification module (5-second default)
function planShowEphemeralToast(message, type = 'info', duration = 5000) {
    // Remove any existing planification toast
    document.querySelectorAll('.plan-toast').forEach(t => t.remove());
    const div = document.createElement('div');
    div.className = `plan-toast plan-toast-${type}`;
    div.textContent = message;
    document.body.appendChild(div);
    // Force reflow then animate in
    requestAnimationFrame(() => div.classList.add('show'));
    setTimeout(() => {
        div.classList.remove('show');
        setTimeout(() => div.remove(), 300);
    }, duration);
}

async function planSyncRisks(planId) {
    try {
        const result = await api(`${PLAN_MODULE_API}/plans/${planId}/sync-risques`);
        if (result.has_changes) {
            const changes = result.changes || [];
            let msg = tp('sync_changes', changes.length) + '\n\n';
            changes.forEach(c => {
                const prest = (PLAN_STATE.data.prestataires || []).find(p => p.id === c.prestataire_id);
                msg += `- ${prest ? prest.nom : c.prestataire_id}: ${c.type}`;
                if (c.avant) msg += ` (${c.avant.risk_label} → ${c.apres.risk_label})`;
                msg += '\n';
            });
            alert(msg);
        } else {
            alert(tp('sync_no_changes'));
        }
    } catch (e) {
        alert(e.message);
    }
}

async function planSyncRisksSelective(planId) {
    try {
        const result = await api(`${PLAN_MODULE_API}/plans/${planId}/sync-risques`);
        if (!result.has_changes) {
            planShowEphemeralToast(tp('sync_no_changes'), 'info', 4000);
            return;
        }

        const changes = result.changes || [];
        const prestataires = PLAN_STATE.data.prestataires || [];
        const prestMap = {};
        prestataires.forEach(p => prestMap[p.id] = p.nom);

        // Check which prestataires already have activities in this plan
        const plan = PLAN_STATE.selectedPlan;
        const existingPrestIds = new Set((plan?.activites || []).map(a => a.prestataire_id));

        const rows = changes.map((c, idx) => {
            const prestNom = _esc(prestMap[c.prestataire_id] || c.prestataire_id);
            const isNew = c.type === 'nouveau';
            const alreadyImported = existingPrestIds.has(c.prestataire_id);

            let changeDetail = '';
            if (isNew) {
                changeDetail = `<span class="status-badge" style="background:#10b98120;color:#10b981;border:1px solid #10b98140;">${tp('sync_type_nouveau')}</span>`;
                if (c.current) changeDetail += ` <small>${tp('sync_risk_change')}: ${_esc(c.current.risk_label || '-')}, ${tp('sync_cycle_change')}: ${c.current.csrbo || '-'}</small>`;
            } else {
                changeDetail = `<span class="status-badge" style="background:#f59e0b20;color:#f59e0b;border:1px solid #f59e0b40;">${tp('sync_type_modifie')}</span>`;
                if (c.avant && c.apres) {
                    const parts = [];
                    if (c.avant.risk_label !== c.apres.risk_label) parts.push(`${tp('sync_risk_change')}: ${_esc(c.avant.risk_label)} → ${_esc(c.apres.risk_label)}`);
                    if (c.avant.csrbo !== c.apres.csrbo) parts.push(`${tp('sync_cycle_change')}: ${c.avant.csrbo} → ${c.apres.csrbo}`);
                    changeDetail += ` <small>${parts.join(', ')}</small>`;
                }
            }

            const disabledAttr = (alreadyImported && isNew) ? 'disabled' : '';
            const checkedAttr = (alreadyImported && isNew) ? '' : 'checked';
            const rowOpacity = (alreadyImported && isNew) ? 'opacity:0.5;' : '';

            return `<tr style="${rowOpacity}">
                <td><input type="checkbox" class="sync-check" data-pid="${c.prestataire_id}" ${checkedAttr} ${disabledAttr}></td>
                <td><strong>${prestNom}</strong></td>
                <td>${changeDetail}</td>
                <td>${(alreadyImported && isNew) ? `<span style="color:var(--text-muted);font-size:0.75rem;">${tp('sync_already_imported')}</span>` : ''}</td>
            </tr>`;
        }).join('');

        const isValidated = plan?.statut === 'valide';
        const amendWarning = isValidated ? `
            <div style="background:#f59e0b15;border:1px solid #f59e0b40;border-radius:8px;padding:0.6rem 0.8rem;margin-bottom:0.75rem;font-size:0.82rem;color:#92400e;">
                <strong>⚠ ${tp('amendment_in_progress')}</strong> — Ce plan est validé. L'application des changements créera automatiquement une version brouillon (amendement) du plan.
            </div>` : '';

        const body = `
            ${amendWarning}
            <div style="margin-bottom:0.75rem;display:flex;align-items:center;gap:0.75rem;">
                <label style="display:flex;align-items:center;gap:0.4rem;font-size:0.85rem;cursor:pointer;">
                    <input type="checkbox" id="syncSelectAll" checked onchange="document.querySelectorAll('.sync-check:not([disabled])').forEach(cb=>cb.checked=this.checked);">
                    ${tp('sync_select_all')}
                </label>
                <span style="color:var(--text-muted);font-size:0.8rem;">${tp('sync_changes', changes.length)}</span>
            </div>
            <div style="max-height:400px;overflow-y:auto;">
                <table class="data-table" style="font-size:0.82rem;">
                    <thead><tr><th style="width:30px;"></th><th>${tp('provider')}</th><th>${tp('status')}</th><th></th></tr></thead>
                    <tbody>${rows}</tbody>
                </table>
            </div>`;

        const footer = `
            <button class="btn btn-primary" onclick="planApplySyncSelection('${planId}')">${tp('sync_apply_selected')}</button>
            <button class="btn btn-ghost" onclick="planCloseModal()">${tp('cancel')}</button>`;

        planShowModal(tp('sync_select_changes'), body, footer, 'modal-lg');

    } catch (e) {
        alert(e.message);
    }
}

async function planApplySyncSelection(planId) {
    const checks = document.querySelectorAll('.sync-check:checked:not([disabled])');
    const pids = [...checks].map(cb => cb.dataset.pid);
    if (!pids.length) {
        planShowEphemeralToast(tp('select_at_least_one'), 'warning', 3000);
        return;
    }
    try {
        const result = await api(`${PLAN_MODULE_API}/plans/${planId}/apply-sync`, {
            method: 'POST',
            body: JSON.stringify({ prestataire_ids: pids })
        });
        planCloseModal();
        await planLoadData();

        if (result.amended && result.target_plan_id) {
            // Plan was auto-amended — navigate to the new brouillon amendment
            const newPlan = (PLAN_STATE.data.plans || []).find(p => p.id === result.target_plan_id);
            const version = newPlan ? newPlan.version : '?';
            planShowEphemeralToast(tp('sync_auto_amended', version), 'success', 7000);
            await planOpenDetail(result.target_plan_id);
        } else {
            planShowEphemeralToast(tp('sync_applied', result.activities_created, result.skipped), 'success', 5000);
            await planOpenDetail(planId);
        }
    } catch (e) {
        alert(e.message);
    }
}

// ══════════════════════════════════════
//  WORKFLOW ACTIONS
// ══════════════════════════════════════

async function planSubmit(planId) {
    const comment = prompt(tp('comment') + ':');
    if (comment === null) return;
    try {
        await api(`${PLAN_MODULE_API}/plans/${planId}/soumettre`, {
            method: 'POST', body: JSON.stringify({ commentaire: comment })
        });
        await planLoadData();
        await planOpenDetail(planId);
    } catch (e) {
        alert(e.message);
    }
}

function _collectValidatorActivityComments(planId) {
    // Collect per-activity validator comments typed in the diff accordion.
    // Returns an array of { activity_id, activity_objet, commentaire }.
    const nodes = document.querySelectorAll(`.validator-activity-comment[data-plan-id="${planId}"]`);
    const items = [];
    nodes.forEach(n => {
        const val = (n.value || '').trim();
        if (val) items.push({
            activity_id:    n.getAttribute('data-activity-id') || '',
            activity_objet: n.getAttribute('data-activity-objet') || '',
            commentaire:    val
        });
    });
    return items;
}

function _buildValidationPayload(planId, globalComment) {
    const perActivity = _collectValidatorActivityComments(planId);
    // Merge: global comment + per-activity comments into a readable block for audit trail.
    let merged = (globalComment || '').trim();
    if (perActivity.length) {
        const lines = perActivity.map(c => `• ${c.activity_objet || c.activity_id} : ${c.commentaire}`).join('\n');
        merged = merged
            ? `${merged}\n\n${tp('activity_comments_heading') || 'Commentaires par activité'}:\n${lines}`
            : `${tp('activity_comments_heading') || 'Commentaires par activité'}:\n${lines}`;
    }
    return { commentaire: merged, activity_comments: perActivity };
}

async function planValidate(planId) {
    const comment = prompt(tp('comment') + ':');
    if (comment === null) return;
    try {
        await api(`${PLAN_MODULE_API}/plans/${planId}/valider`, {
            method: 'POST', body: JSON.stringify(_buildValidationPayload(planId, comment))
        });
        await planLoadData();
        await planOpenDetail(planId);
    } catch (e) {
        alert(e.message);
    }
}

// Phase 7 — Approbation DG + transmission (Chap. 4 §4.2.3.e-f)
async function planApprouverDG(planId) {
    const commentaire = prompt('Commentaire d\'approbation (facultatif) :') || '';
    const lettre = prompt('Lettre de transmission au prestataire (texte) :') || '';
    try {
        await api(`${PLAN_MODULE_API}/plans/${planId}/approuver-dg`, {
            method: 'POST', body: JSON.stringify({ commentaire, lettre_transmission: lettre })
        });
        await planLoadData(); await planOpenDetail(planId);
        alert('Plan approuvé par le DG');
    } catch (e) { alert(e.message); }
}

async function planTransmettre(planId) {
    if (!confirm('Marquer ce plan comme transmis au prestataire ?\nLa lettre de transmission doit avoir été enregistrée.')) return;
    try {
        await api(`${PLAN_MODULE_API}/plans/${planId}/transmettre`, { method: 'POST' });
        await planLoadData(); await planOpenDetail(planId);
        alert('Plan transmis au prestataire');
    } catch (e) { alert(e.message); }
}

async function planReject(planId) {
    const comment = prompt(tp('comment') + ' (' + tp('reason') + '):');
    if (comment === null) return;
    try {
        await api(`${PLAN_MODULE_API}/plans/${planId}/rejeter`, {
            method: 'POST', body: JSON.stringify(_buildValidationPayload(planId, comment))
        });
        await planLoadData();
        await planOpenDetail(planId);
    } catch (e) {
        alert(e.message);
    }
}

async function planAmend(planId) {
    // Confirmation dialog
    if (!confirm(tp('confirm_amend'))) return;
    const motif = prompt(tp('reason') + ':');
    if (motif === null) return;
    try {
        const result = await api(`${PLAN_MODULE_API}/plans/${planId}/amender`, {
            method: 'POST', body: JSON.stringify({ motif })
        });
        await planLoadData();
        // Open the NEW amendment plan (copy in brouillon)
        if (result.new_plan_id) {
            await planOpenDetail(result.new_plan_id);
        } else {
            await planOpenDetail(planId);
        }
    } catch (e) {
        alert(e.message);
    }
}

async function planCancelAmendment(planId) {
    if (!confirm(tp('confirm_cancel_amend'))) return;
    const comment = prompt(tp('comment') + ':');
    if (comment === null) return;
    try {
        const result = await api(`${PLAN_MODULE_API}/plans/${planId}/annuler-amendement`, {
            method: 'POST', body: JSON.stringify({ commentaire: comment })
        });
        await planLoadData();
        // Redirect to parent plan (which stays valide)
        if (result.parent_plan_id) {
            await planOpenDetail(result.parent_plan_id);
        } else {
            PLAN_STATE.currentPage = 'plans';
            planRenderPage();
        }
    } catch (e) {
        alert(e.message);
    }
}

function planExportPDF(planId) {
    const token = localStorage.getItem('pr_token');
    window.open(`${PLAN_MODULE_API}/plans/${planId}/export-pdf?token=${token}`, '_blank');
}

// ══════════════════════════════════════
//  COMMENTS (Timeline / Conversation)
// ══════════════════════════════════════

async function planLoadComments(planId) {
    const container = document.getElementById('planCommentsContainer');
    if (!container) return;
    try {
        const timeline = await api(`${PLAN_MODULE_API}/plans/${planId}/commentaires`);
        if (!timeline.length) {
            container.innerHTML = `<p class="text-center" style="padding:1rem;color:var(--text-muted);">${tp('no_data')}</p>`;
            return;
        }
        container.innerHTML = `<div class="timeline-container">${timeline.map(item => {
            const displayName = item.user_display_name || item.user_id || '';
            if (item.timeline_type === 'workflow') {
                const initials = displayName.split(' ').map(w => w[0] || '').join('').substring(0, 2).toUpperCase() || 'S';
                return `<div class="timeline-item">
                    <div class="timeline-avatar workflow">${PLAN_ICONS.workflow}</div>
                    <div class="timeline-content">
                        <div class="timeline-header">
                            <span class="timeline-action-badge" style="background:${_statusColor(item.action)}15;color:${_statusColor(item.action)};">${_esc(item.action)}</span>
                            <strong>${_esc(displayName)}</strong>
                            <span class="timeline-date">${(item.date_action || '').substring(0, 16)}</span>
                            ${item.version ? `<span class="timeline-date">v${item.version}</span>` : ''}
                        </div>
                        ${item.commentaire ? `<div class="timeline-body">${_esc(item.commentaire)}</div>` : ''}
                    </div>
                </div>`;
            } else {
                const initials = displayName.split(' ').map(w => w[0] || '').join('').substring(0, 2).toUpperCase() || 'U';
                return `<div class="timeline-item">
                    <div class="timeline-avatar">${initials}</div>
                    <div class="timeline-content">
                        <div class="timeline-header">
                            <strong>${_esc(displayName)}</strong>
                            <span class="timeline-date">${(item.date_creation || '').substring(0, 16)}</span>
                            <button class="btn-icon text-danger btn-xs" onclick="planDeleteComment('${item.id}','${planId}')" style="margin-left:auto;">${PLAN_ICONS.delete}</button>
                        </div>
                        <div class="timeline-body">${_esc(item.contenu)}</div>
                    </div>
                </div>`;
            }
        }).join('')}</div>`;
    } catch (e) {
        container.innerHTML = `<p class="text-danger">${e.message}</p>`;
    }
}

function planShowCommentModal(planId) {
    const body = `
        <div class="form-group">
            <label>${tp('comment')}</label>
            <textarea class="form-input" id="commentContenu" rows="4"></textarea>
        </div>`;
    const footer = `
        <button class="btn btn-ghost" onclick="planCloseModal()">${tp('cancel')}</button>
        <button class="btn btn-primary" onclick="planCreateComment('${planId}')">${tp('save')}</button>`;
    planShowModal(tp('new_comment'), body, footer);
}

async function planCreateComment(planId) {
    const contenu = document.getElementById('commentContenu')?.value || '';
    if (!contenu.trim()) return;
    try {
        await api(`${PLAN_MODULE_API}/plans/${planId}/commentaires`, {
            method: 'POST', body: JSON.stringify({ contenu })
        });
        planCloseModal();
        planLoadComments(planId);
    } catch (e) {
        alert(e.message);
    }
}

async function planDeleteComment(comId, planId) {
    if (!confirm(tp('confirm_delete'))) return;
    try {
        await api(`${PLAN_MODULE_API}/commentaires/${comId}`, { method: 'DELETE' });
        planLoadComments(planId);
    } catch (e) {
        alert(e.message);
    }
}

// ══════════════════════════════════════
//  VERSION / WORKFLOW HISTORY MODALS
// ══════════════════════════════════════

async function planShowVersionHistory(planId) {
    try {
        const versions = await api(`${PLAN_MODULE_API}/plans/${planId}/versions`);
        const body = versions.length ? `
        <table class="data-table">
            <thead><tr><th>${tp('version')}</th><th>Modifié par</th><th>Date</th><th>${tp('reason')}</th></tr></thead>
            <tbody>${versions.map(v => `<tr>
                <td>v${v.version}</td><td>${_esc(v.modifie_par)}</td>
                <td>${(v.date_modification || '').substring(0, 16)}</td><td>${_esc(v.motif)}</td>
            </tr>`).join('')}</tbody>
        </table>` : `<p>${tp('no_data')}</p>`;
        planShowModal(tp('version_history'), body);
    } catch (e) {
        alert(e.message);
    }
}

async function planShowWorkflowHistory(planId) {
    try {
        const wfs = await api(`${PLAN_MODULE_API}/plans/${planId}/workflow`);
        const body = wfs.length ? `
        <table class="data-table">
            <thead><tr><th>Action</th><th>Utilisateur</th><th>${tp('version')}</th><th>Date</th><th>${tp('comment')}</th></tr></thead>
            <tbody>${wfs.map(w => `<tr>
                <td>${_statusBadge(w.action)}</td><td>${_esc(w.user_id)}</td>
                <td>v${w.version || '-'}</td>
                <td>${(w.date_action || '').substring(0, 16)}</td><td>${_esc(w.commentaire)}</td>
            </tr>`).join('')}</tbody>
        </table>` : `<p>${tp('no_data')}</p>`;
        planShowModal(tp('workflow_history'), body);
    } catch (e) {
        alert(e.message);
    }
}

// ── Parse validator-merged commentaire to extract per-activity comments ──
// The payload format (built by _buildValidationPayload) is:
//   <global comment>
//
//   Commentaires par activité:
//   • <activity objet> : <comment>
//   • <activity objet> : <comment>
function _parseActivityCommentsFromText(text) {
    if (!text) return { global: '', perActivity: [] };
    // Split on the heading (any locale) or the "•" bullet
    const headings = ['Commentaires par activité', 'Per-activity comments', 'Comentários por atividade'];
    let idx = -1;
    for (const h of headings) {
        const i = text.indexOf(h);
        if (i >= 0) { idx = i; break; }
    }
    const global = (idx >= 0 ? text.substring(0, idx) : text).trim();
    const block  = idx >= 0 ? text.substring(idx) : '';
    const perActivity = [];
    if (block) {
        const lines = block.split(/\r?\n/);
        lines.forEach(line => {
            const m = line.match(/^\s*[•\-*]\s*(.+?)\s*:\s*(.+)$/);
            if (m) perActivity.push({ objet: m[1].trim(), commentaire: m[2].trim() });
        });
    }
    return { global, perActivity };
}

async function planShowActivityCommentsDrawer(planId, activityId) {
    // Find the activity to get its objet/title
    const plan = PLAN_STATE.selectedPlan;
    const activity = (plan?.activites || []).find(a => a.id === activityId);
    const activityObjet = activity ? (activity.objet || activity.titre || '') : '';

    // Build/show drawer shell immediately (with loading state)
    _openActivityCommentsDrawer(activityObjet, `<p style="color:var(--text-muted);padding:1rem;text-align:center;">${tp('loading')}</p>`);

    try {
        const wfs = await api(`${PLAN_MODULE_API}/plans/${planId}/workflow`);
        // Filter workflow entries that are validations or rejections with comments
        const entries = (wfs || []).filter(w =>
            (w.action === 'validation' || w.action === 'rejet' || w.action === 'valider' || w.action === 'rejeter')
            && w.commentaire
        );
        const matching = [];
        entries.forEach(w => {
            const parsed = _parseActivityCommentsFromText(w.commentaire);
            parsed.perActivity.forEach(pa => {
                if (pa.objet && activityObjet && pa.objet.trim() === activityObjet.trim()) {
                    matching.push({
                        action: w.action,
                        user: w.user_display_name || w.user_id,
                        date: w.date_action,
                        version: w.version,
                        commentaire: pa.commentaire
                    });
                }
            });
        });
        // Also include global comments attached to validation/rejet for context? Keep only per-activity for now.

        const content = matching.length ? matching.map(c => {
            const isRejet = (c.action === 'rejet' || c.action === 'rejeter');
            const color = isRejet ? '#ef4444' : 'var(--text)';
            const bg = isRejet ? 'rgba(239,68,68,0.06)' : 'var(--bg)';
            return `
            <div style="border:1px solid var(--border);border-left:4px solid ${color};border-radius:6px;padding:0.75rem;margin-bottom:0.6rem;background:${bg};">
                <div style="display:flex;align-items:center;gap:0.5rem;margin-bottom:0.4rem;">
                    ${_statusBadge(c.action)}
                    <span style="color:var(--text-muted);font-size:0.8rem;">v${c.version || '-'} · ${(c.date || '').substring(0, 16)}</span>
                </div>
                <div style="color:var(--text-muted);font-size:0.8rem;margin-bottom:0.25rem;">${_esc(c.user || '')}</div>
                <div style="color:${color};${isRejet ? 'font-weight:600;' : ''}">${_esc(c.commentaire)}</div>
            </div>`;
        }).join('') : `<p style="color:var(--text-muted);padding:1rem;text-align:center;">${tp('no_comments') || 'Aucun commentaire pour cette activité'}</p>`;

        _openActivityCommentsDrawer(activityObjet, content);
    } catch (e) {
        _openActivityCommentsDrawer(activityObjet, `<p style="color:var(--danger);padding:1rem;">${_esc(e.message)}</p>`);
    }
}

function _openActivityCommentsDrawer(title, contentHtml) {
    // Remove any existing drawer
    _closeActivityCommentsDrawer();
    const overlay = document.createElement('div');
    overlay.id = 'plan-act-comments-overlay';
    overlay.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,0.35);z-index:9998;';
    overlay.onclick = _closeActivityCommentsDrawer;

    const drawer = document.createElement('div');
    drawer.id = 'plan-act-comments-drawer';
    drawer.style.cssText = 'position:fixed;top:0;right:0;bottom:0;width:25vw;min-width:320px;max-width:500px;background:var(--bg-card,#fff);box-shadow:-4px 0 20px rgba(0,0,0,0.15);z-index:9999;display:flex;flex-direction:column;animation:slideInRight 0.2s ease-out;';
    drawer.innerHTML = `
        <div style="padding:1rem;border-bottom:1px solid var(--border);display:flex;align-items:center;gap:0.5rem;background:var(--bg);">
            <div style="flex:1;">
                <div style="color:var(--text-muted);font-size:0.75rem;text-transform:uppercase;letter-spacing:0.05em;">${tp('validator_comments') || 'Commentaires du validateur'}</div>
                <div style="font-weight:600;margin-top:0.15rem;">${_esc(title || '')}</div>
            </div>
            <button class="btn-icon" onclick="_closeActivityCommentsDrawer()" title="${tp('close') || 'Fermer'}" style="font-size:1.25rem;">✕</button>
        </div>
        <div style="flex:1;overflow-y:auto;padding:0.75rem;">${contentHtml}</div>`;

    // Inject slide-in keyframes once
    if (!document.getElementById('plan-drawer-styles')) {
        const st = document.createElement('style');
        st.id = 'plan-drawer-styles';
        st.textContent = '@keyframes slideInRight { from { transform: translateX(100%); } to { transform: translateX(0); } }';
        document.head.appendChild(st);
    }

    document.body.appendChild(overlay);
    document.body.appendChild(drawer);
    // Allow ESC to close
    document.addEventListener('keydown', _activityCommentsDrawerKeyHandler);
}

function _closeActivityCommentsDrawer() {
    const o = document.getElementById('plan-act-comments-overlay');
    const d = document.getElementById('plan-act-comments-drawer');
    if (o) o.remove();
    if (d) d.remove();
    document.removeEventListener('keydown', _activityCommentsDrawerKeyHandler);
}

function _activityCommentsDrawerKeyHandler(e) {
    if (e.key === 'Escape') _closeActivityCommentsDrawer();
}

// ══════════════════════════════════════
//  HELPERS
// ══════════════════════════════════════

function _esc(str) {
    if (!str) return '';
    const div = document.createElement('div');
    div.textContent = str;
    return div.innerHTML;
}

function _statusBadge(status) {
    const color = _statusColor(status);
    const label = tp(status) || status;
    return `<span class="status-badge" style="background:${color}15;color:${color};border:1px solid ${color}40;">${label}</span>`;
}

function _statusColor(status) {
    const colors = {
        brouillon: '#f59e0b', soumis: '#3b82f6', en_revue: '#8b5cf6',
        valide: '#10b981', rejete: '#ef4444', en_cours_amendement: '#f97316', archive: '#9ca3af',
        planifie: '#6366f1', en_cours: '#f59e0b', termine: '#10b981', annule: '#6b7280',
        creation: '#6366f1', soumission: '#3b82f6', validation: '#10b981',
        rejet: '#ef4444', amendement: '#f59e0b'
    };
    return colors[status] || '#6b7280';
}

function _planTypeBadge(type) {
    const colors = { periodique: '#3b82f6', annuel: '#3b82f6', inopine: '#f97316', ponctuel_special: '#8b5cf6' };
    const color = colors[type] || '#6b7280';
    const label = tp(type) || type;
    return `<span class="status-badge" style="background:${color}15;color:${color};border:1px solid ${color}40;">${label}</span>`;
}

function _riskBadge(riskLabel) {
    if (!riskLabel) return '-';
    const color = _riskColor(riskLabel);
    return `<span class="status-badge" style="background:${color}15;color:${color};border:1px solid ${color}40;">${_esc(riskLabel)}</span>`;
}

function _riskColor(label) {
    if (!label) return '#6b7280';
    const l = label.toLowerCase();
    if (l.includes('très élevé') || l.includes('very high')) return '#dc2626';
    if (l.includes('élevé') || l.includes('high')) return '#f97316';
    if (l.includes('modéré') || l.includes('moderate')) return '#f59e0b';
    if (l.includes('faible') || l.includes('low')) return '#10b981';
    if (l.includes('très faible') || l.includes('very low')) return '#059669';
    return '#6b7280';
}

// Prestataire color palette for calendar views
const _PRESTATAIRE_COLORS = [
    '#3b82f6', '#8b5cf6', '#ec4899', '#14b8a6', '#f97316',
    '#06b6d4', '#84cc16', '#ef4444', '#a855f7', '#f59e0b',
    '#10b981', '#6366f1', '#e11d48', '#0891b2', '#65a30d'
];
const _prestataireColorCache = {};
function _prestataireColor(prestataireId) {
    if (!prestataireId) return '#6b7280';
    if (_prestataireColorCache[prestataireId]) return _prestataireColorCache[prestataireId];
    const idx = Object.keys(_prestataireColorCache).length % _PRESTATAIRE_COLORS.length;
    _prestataireColorCache[prestataireId] = _PRESTATAIRE_COLORS[idx];
    return _prestataireColorCache[prestataireId];
}

function _priorityBadge(priority) {
    const colors = { haute: '#ef4444', normale: '#3b82f6', basse: '#6b7280' };
    const color = colors[priority] || '#6b7280';
    const label = tp('priority_' + (priority || 'normale'));
    return `<span class="status-badge" style="background:${color}15;color:${color};border:1px solid ${color}40;">${label}</span>`;
}

// ══════════════════════════════════════
//  NOTIFICATION BELL
// ══════════════════════════════════════

function _getPlanNotifAlerts() {
    const D = PLAN_STATE.data;
    const alerts = [];
    const now = new Date();
    const in30 = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);

    // 1. Draft plans pending submission
    const plans = D.plans || [];
    plans.forEach(p => {
        if (p.statut === 'brouillon') {
            alerts.push({ type: 'info', icon: PLAN_ICONS.plans, label: `${tp('brouillon')}: ${_esc(p.titre || '')}`, date: p.date_creation || '' });
        }
        // Rejected plans needing attention
        if (p.statut === 'rejete') {
            alerts.push({ type: 'overdue', icon: PLAN_ICONS.x, label: `${tp('rejete')}: ${_esc(p.titre || '')}`, date: p.date_validation || '' });
        }
        // Submitted plans awaiting validation (for validators)
        if (p.statut === 'soumis' && _canValidate()) {
            alerts.push({ type: 'task', icon: PLAN_ICONS.send, label: `${tp('pending_validation')}: ${_esc(p.titre || '')}`, date: p.date_soumission || '' });
        }
    });

    // 2. Activities with approaching deadlines (within 30 days)
    plans.filter(p => p.statut === 'valide').forEach(p => {
        (p.activites || []).forEach(a => {
            const dFin = a.date_fin ? new Date(a.date_fin) : null;
            if (dFin && dFin >= now && dFin <= in30) {
                const days = Math.ceil((dFin - now) / (24 * 60 * 60 * 1000));
                const prest = (D.prestataires || []).find(pr => pr.id === a.prestataire_id);
                alerts.push({ type: 'deadline', icon: PLAN_ICONS.clock, label: `${_esc(a.objet || a.titre || '')} - ${_esc(prest?.nom || '')}`, date: a.date_fin, days });
            }
            // Overdue activities
            if (dFin && dFin < now) {
                const daysLate = Math.ceil((now - dFin) / (24 * 60 * 60 * 1000));
                const prest = (D.prestataires || []).find(pr => pr.id === a.prestataire_id);
                alerts.push({ type: 'overdue', icon: PLAN_ICONS.clock, label: `${_esc(a.objet || a.titre || '')} - ${_esc(prest?.nom || '')} (${daysLate}j)`, date: a.date_fin, days: -daysLate });
            }
        });
    });

    // 3. High-risk providers needing attention
    const prestRisques = D.prestataireRisques || [];
    prestRisques.forEach(pr => {
        const risk = (pr.risk_label || '').toLowerCase();
        if (risk.includes('très élevé') || risk.includes('very high')) {
            alerts.push({ type: 'overdue', icon: PLAN_ICONS.shield, label: `${tp('very_high_risk')}: ${_esc(pr.nom || '')}`, date: '' });
        }
    });

    alerts.sort((a, b) => (a.days || 999) - (b.days || 999));
    return alerts;
}

function planUpdateNotifBadge() {
    const alerts = _getPlanNotifAlerts();
    const badge = document.getElementById('planNotifBadge');
    if (badge) {
        if (alerts.length > 0) {
            badge.textContent = alerts.length > 99 ? '99+' : alerts.length;
            badge.style.display = 'flex';
        } else {
            badge.style.display = 'none';
        }
    }
}

function planToggleNotifPanel() {
    const existing = document.getElementById('planNotifPanel');
    if (existing) { existing.remove(); return; }

    const alerts = _getPlanNotifAlerts();
    const panel = document.createElement('div');
    panel.id = 'planNotifPanel';
    panel.className = 'plan-notif-panel';
    panel.innerHTML = `
        <div class="plan-notif-panel-header">
            <strong>${PLAN_ICONS.bell} Notifications (${alerts.length})</strong>
            <button style="border:none;background:none;cursor:pointer;" onclick="document.getElementById('planNotifPanel')?.remove()">${PLAN_ICONS.close}</button>
        </div>
        <div class="plan-notif-panel-body">
            ${alerts.length === 0 ? `<div style="padding:1.5rem;text-align:center;color:var(--text-muted);">${tp('no_data')}</div>` :
            alerts.map(a => `
                <div class="plan-notif-item ${a.type}">
                    <div style="flex-shrink:0;">${a.icon}</div>
                    <div style="flex:1;min-width:0;">
                        <div style="font-size:0.84rem;font-weight:500;">${a.label}</div>
                        <div style="font-size:0.75rem;color:var(--text-muted);">
                            ${a.days !== undefined ? (a.days < 0 ? `<span style="color:#ef4444;font-weight:600;">${Math.abs(a.days)}j en retard</span>` : `<span>J-${a.days}</span>`) : ''}
                            ${a.date ? `<span>${a.date.substring(0, 10)}</span>` : ''}
                        </div>
                    </div>
                </div>`).join('')}
        </div>`;

    const bell = document.querySelector('.plan-notif-bell');
    if (bell) {
        const rect = bell.getBoundingClientRect();
        panel.style.top = (rect.bottom + 4) + 'px';
        panel.style.right = (window.innerWidth - rect.right) + 'px';
    }
    document.body.appendChild(panel);

    setTimeout(() => {
        const handler = (e) => {
            if (!panel.contains(e.target) && !e.target.closest('.plan-notif-bell')) {
                panel.remove();
                document.removeEventListener('click', handler);
            }
        };
        document.addEventListener('click', handler);
    }, 100);
}

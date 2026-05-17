"""
PESSCO - Planification, Exécution et Suivi de la Surveillance Continue
Shell Application - Routes partagées (auth, données de référence, config)
"""
import os, json, uuid, sqlite3, datetime, io, base64
from functools import wraps
from flask import Flask, request, jsonify, render_template, send_from_directory, g, send_file
from flask_cors import CORS
import jwt, bcrypt
from dotenv import load_dotenv
from openpyxl import Workbook, load_workbook
from openpyxl.styles import Font, PatternFill, Alignment
from fpdf import FPDF

# Import shared core (app instance, DB helpers, auth decorators, CRUD helper)
from core import app, get_db, q, token_required, admin_required, register_crud, USE_POSTGRES, DATABASE_URL

CORS(app, origins=os.environ.get('CORS_ORIGINS', 'http://localhost:5050').split(','),
     supports_credentials=False)

# H4 — taille max des uploads
app.config['MAX_CONTENT_LENGTH'] = 10 * 1024 * 1024

# M4 — compression gzip + cache des assets statiques
try:
    from flask_compress import Compress
    Compress(app)
except ImportError:
    pass
app.config['SEND_FILE_MAX_AGE_DEFAULT'] = 86400


# H3 — en-tetes de securite HTTP
@app.after_request
def _security_headers(resp):
    resp.headers['X-Frame-Options'] = 'DENY'
    resp.headers['X-Content-Type-Options'] = 'nosniff'
    resp.headers['Referrer-Policy'] = 'strict-origin-when-cross-origin'
    resp.headers['Content-Security-Policy'] = (
        "default-src 'self'; img-src 'self' data:; "
        "style-src 'self' 'unsafe-inline'; script-src 'self' 'unsafe-inline'")
    if os.environ.get('FLASK_ENV') != 'development':
        resp.headers['Strict-Transport-Security'] = 'max-age=31536000; includeSubDomains'
    return resp


# M1 — gestionnaire d'erreurs global
@app.errorhandler(Exception)
def _handle_error(e):
    from werkzeug.exceptions import HTTPException
    if isinstance(e, HTTPException):
        return jsonify({'error': e.description}), e.code
    app.logger.exception(e)
    return jsonify({'error': 'Erreur interne'}), 500


# H7 — health check
@app.route('/healthz')
def healthz():
    return jsonify({'status': 'ok'}), 200


# H2 — rate limiting (best-effort : no-op si Flask-Limiter absent)
try:
    from flask_limiter import Limiter
    from flask_limiter.util import get_remote_address
    limiter = Limiter(get_remote_address, app=app, default_limits=[])
    login_limit = limiter.limit("5 per minute")
except ImportError:
    def login_limit(f):
        return f


def init_db():
    serial_type = 'SERIAL' if USE_POSTGRES else 'INTEGER'
    text_type = 'TEXT'
    bool_default_true = 'BOOLEAN DEFAULT TRUE' if USE_POSTGRES else 'BOOLEAN DEFAULT 1'
    bool_default_false = 'BOOLEAN DEFAULT FALSE' if USE_POSTGRES else 'BOOLEAN DEFAULT 0'
    auto_inc = '' if USE_POSTGRES else 'AUTOINCREMENT'
    timestamp_default = "TIMESTAMP DEFAULT CURRENT_TIMESTAMP"

    tables = [
        # ── Shared tables ──
        f"""CREATE TABLE IF NOT EXISTS users (
            id {text_type} PRIMARY KEY,
            nom {text_type} NOT NULL,
            nom_utilisateur {text_type} DEFAULT '',
            email {text_type} UNIQUE NOT NULL,
            password_hash {text_type} NOT NULL,
            role {text_type} NOT NULL DEFAULT 'Consultation',
            role_m1 {text_type} NOT NULL DEFAULT 'M1_Non Autorisé',
            role_m2 {text_type} NOT NULL DEFAULT 'M2_Non Autorisé',
            role_m3 {text_type} NOT NULL DEFAULT 'M3_Non Autorisé',
            role_m4 {text_type} NOT NULL DEFAULT 'M4_Non Autorisé',
            domaines {text_type} DEFAULT '[]',
            prestataire_id {text_type} DEFAULT '',
            actif {bool_default_true},
            must_change_password {bool_default_true},
            temp_password {text_type} DEFAULT '',
            photo {text_type} DEFAULT '',
            prenom {text_type} DEFAULT '',
            administration {text_type} DEFAULT '',
            direction {text_type} DEFAULT '',
            service {text_type} DEFAULT '',
            division {text_type} DEFAULT '',
            fonction {text_type} DEFAULT '',
            niveau_qualification {text_type} DEFAULT '',
            signature_data {text_type} DEFAULT '',
            qr_code {text_type} DEFAULT '',
            created_at {timestamp_default}
        )""",
        f"""CREATE TABLE IF NOT EXISTS user_logs (
            id {serial_type} PRIMARY KEY {'AUTOINCREMENT' if not USE_POSTGRES else ''},
            user_id {text_type} REFERENCES users(id),
            action {text_type} NOT NULL,
            date {timestamp_default}
        )""",
        f"""CREATE TABLE IF NOT EXISTS aac_config (
            id INTEGER PRIMARY KEY {'AUTOINCREMENT' if not USE_POSTGRES else ''} ,
            nom {text_type} DEFAULT '',
            sigle {text_type} DEFAULT 'AAC',
            etat {text_type} DEFAULT '',
            bigramme {text_type} DEFAULT '',
            pays {text_type} DEFAULT '',
            ville {text_type} DEFAULT '',
            adresse1 {text_type} DEFAULT '',
            adresse2 {text_type} DEFAULT '',
            email_admin {text_type} DEFAULT '',
            logo_data {text_type} DEFAULT ''
        )""",
        f"""CREATE TABLE IF NOT EXISTS domaines (
            id {text_type} PRIMARY KEY,
            code {text_type} UNIQUE NOT NULL,
            nom {text_type} NOT NULL,
            description {text_type} DEFAULT '',
            actif {bool_default_true}
        )""",
        f"""CREATE TABLE IF NOT EXISTS secteurs (
            id {text_type} PRIMARY KEY,
            code {text_type} UNIQUE NOT NULL,
            domaine_id {text_type} REFERENCES domaines(id),
            nom {text_type} NOT NULL,
            csn INTEGER DEFAULT 24,
            actif {bool_default_true}
        )""",
        f"""CREATE TABLE IF NOT EXISTS sous_activites (
            id {text_type} PRIMARY KEY,
            code {text_type} NOT NULL,
            secteur_id {text_type} REFERENCES secteurs(id),
            nom {text_type} NOT NULL
        )""",
        f"""CREATE TABLE IF NOT EXISTS prestataires (
            id {text_type} PRIMARY KEY,
            nom {text_type} NOT NULL,
            trigramme {text_type} DEFAULT '',
            secteur_id {text_type} REFERENCES secteurs(id),
            domaine_id {text_type} REFERENCES domaines(id),
            fonction_responsable {text_type} DEFAULT '',
            dirigeant {text_type} DEFAULT '',
            point_focal {text_type} DEFAULT '',
            fonction_point_focal {text_type} DEFAULT '',
            email_prestataire {text_type} DEFAULT '',
            email_point_focal {text_type} DEFAULT '',
            numero_point_focal {text_type} DEFAULT '',
            ref_agrement {text_type} DEFAULT '',
            contact_nom {text_type} DEFAULT '',
            contact_tel {text_type} DEFAULT '',
            contact_email {text_type} DEFAULT '',
            contacts_additionnels {text_type} DEFAULT '[]',
            actif {bool_default_true},
            statut {text_type} DEFAULT 'actif',
            date_init_surveillance {text_type} DEFAULT '',
            debut_cycle {text_type} DEFAULT '',
            fin_cycle {text_type} DEFAULT ''
        )""",
        f"""CREATE TABLE IF NOT EXISTS documents (
            id {text_type} PRIMARY KEY,
            nom {text_type} NOT NULL,
            type {text_type} DEFAULT '',
            taille INTEGER DEFAULT 0,
            uploaded_by {text_type} DEFAULT '',
            date_upload {timestamp_default},
            data {text_type} DEFAULT ''
        )""",
        f"""CREATE TABLE IF NOT EXISTS indices_config (
            cle {text_type} PRIMARY KEY,
            valeur REAL DEFAULT 0
        )""",
        # ── Organisation table ──
        f"""CREATE TABLE IF NOT EXISTS organisation (
            id {text_type} PRIMARY KEY,
            type {text_type} NOT NULL,
            sigle {text_type} NOT NULL,
            libelle {text_type} NOT NULL,
            parent_id {text_type} DEFAULT '',
            ordre INTEGER DEFAULT 0
        )""",
        # ── Affectations des personnes (utilisateurs / inspecteurs) à des postes de l'organigramme ──
        f"""CREATE TABLE IF NOT EXISTS organisation_assignments (
            id {text_type} PRIMARY KEY,
            org_id {text_type} NOT NULL,
            person_id {text_type} NOT NULL,
            person_type {text_type} NOT NULL,
            role {text_type} NOT NULL DEFAULT 'rattache'
        )""",
        # ── Niveaux hiérarchiques paramétrables de l'organisation (Admin AAC) ──
        f"""CREATE TABLE IF NOT EXISTS organisation_levels (
            id {text_type} PRIMARY KEY,
            type {text_type} NOT NULL,
            ordre INTEGER DEFAULT 0
        )""",
        # ── Modes de supervision table ──
        f"""CREATE TABLE IF NOT EXISTS modes_supervision (
            id {text_type} PRIMARY KEY,
            mode {text_type} NOT NULL,
            description {text_type} DEFAULT '',
            statut {text_type} DEFAULT 'actif'
        )""",
        # ── Thèmes de supervision table ──
        f"""CREATE TABLE IF NOT EXISTS themes_supervision (
            id {text_type} PRIMARY KEY,
            libelle {text_type} NOT NULL,
            domaine_id {text_type} DEFAULT '',
            secteur_id {text_type} DEFAULT '',
            sous_activite_id {text_type} DEFAULT '',
            description {text_type} DEFAULT '',
            statut {text_type} DEFAULT 'actif'
        )""",
        # ── Module Profils de Risque tables ──
        f"""CREATE TABLE IF NOT EXISTS indicateurs_conf (
            id {text_type} PRIMARY KEY,
            code {text_type} NOT NULL,
            label {text_type} NOT NULL,
            c1 {text_type} DEFAULT '',
            c2 {text_type} DEFAULT '',
            c3 {text_type} DEFAULT '',
            secteur_id {text_type} REFERENCES secteurs(id),
            actif {bool_default_true}
        )""",
        f"""CREATE TABLE IF NOT EXISTS indicateurs_perf (
            id {text_type} PRIMARY KEY,
            code {text_type} NOT NULL,
            label {text_type} NOT NULL,
            c1 {text_type} DEFAULT '',
            c2 {text_type} DEFAULT '',
            c3 {text_type} DEFAULT '',
            actif {bool_default_true}
        )""",
        f"""CREATE TABLE IF NOT EXISTS indicateurs_complex (
            id {text_type} PRIMARY KEY,
            code {text_type} NOT NULL,
            sous_activite_id {text_type} REFERENCES sous_activites(id),
            label {text_type} NOT NULL,
            c1 {text_type} DEFAULT '',
            c2 {text_type} DEFAULT '',
            c3 {text_type} DEFAULT '',
            actif {bool_default_true}
        )""",
        f"""CREATE TABLE IF NOT EXISTS evaluations (
            id {text_type} PRIMARY KEY,
            prestataire_id {text_type} REFERENCES prestataires(id),
            secteur_id {text_type} REFERENCES secteurs(id),
            domaine_id {text_type} REFERENCES domaines(id),
            evaluateur_id {text_type} REFERENCES users(id),
            validateur_id {text_type} DEFAULT '',
            date {timestamp_default},
            statut {text_type} DEFAULT 'brouillon',
            notes_conf {text_type} DEFAULT '{{}}',
            notes_perf {text_type} DEFAULT '{{}}',
            notes_comp {text_type} DEFAULT '{{}}',
            resultats {text_type} DEFAULT '{{}}',
            snapshot {text_type} DEFAULT '{{}}',
            commentaires {text_type} DEFAULT '',
            date_validation {text_type} DEFAULT '',
            generalites {text_type} DEFAULT '{{}}'
        )""",
        f"""CREATE TABLE IF NOT EXISTS plans_surveillance (
            id {text_type} PRIMARY KEY,
            evaluation_id {text_type} REFERENCES evaluations(id),
            prestataire_id {text_type} REFERENCES prestataires(id),
            data {text_type} DEFAULT '{{}}',
            date_creation {timestamp_default}
        )""",
        # ── Shared reference tables ──
        f"""CREATE TABLE IF NOT EXISTS inspecteurs (
            id {text_type} PRIMARY KEY,
            nom {text_type} NOT NULL,
            prenom {text_type} NOT NULL,
            numero_inspecteur {text_type} DEFAULT '',
            email {text_type} DEFAULT '',
            telephone {text_type} DEFAULT '',
            domaines {text_type} DEFAULT '[]',
            specialite {text_type} DEFAULT '',
            qualifications {text_type} DEFAULT '[]',
            niveau_qualification {text_type} DEFAULT 'Junior',
            date_qualification {text_type} DEFAULT '',
            statut {text_type} DEFAULT 'actif',
            user_id {text_type} DEFAULT '',
            notes {text_type} DEFAULT '',
            date_creation {timestamp_default}
        )""",
        f"""CREATE TABLE IF NOT EXISTS exigences (
            id {text_type} PRIMARY KEY,
            domaine_id {text_type} REFERENCES domaines(id),
            secteur_id {text_type} REFERENCES secteurs(id),
            sous_activite_id {text_type} DEFAULT '',
            reference {text_type} NOT NULL,
            libelle {text_type} NOT NULL,
            theme {text_type} DEFAULT '',
            directives_evaluation {text_type} DEFAULT '',
            moyen_controle {text_type} DEFAULT '',
            statut {text_type} DEFAULT 'actif',
            date_creation {timestamp_default}
        )""",
        f"""CREATE TABLE IF NOT EXISTS types_supervision (
            id {text_type} PRIMARY KEY,
            type_supervision {text_type} NOT NULL,
            secteur_id {text_type} REFERENCES secteurs(id),
            specialite {text_type} DEFAULT '',
            description {text_type} DEFAULT '',
            duree_standard INTEGER DEFAULT 1,
            statut {text_type} DEFAULT 'actif',
            date_creation {timestamp_default}
        )""",
        # ── Module Planification tables ──
        f"""CREATE TABLE IF NOT EXISTS plans_annuels (
            id {text_type} PRIMARY KEY,
            titre {text_type} NOT NULL,
            annee INTEGER NOT NULL,
            type {text_type} DEFAULT 'annuel',
            domaine_id {text_type} DEFAULT '',
            secteur_id {text_type} DEFAULT '',
            createur_id {text_type} REFERENCES users(id),
            statut {text_type} DEFAULT 'brouillon',
            version INTEGER DEFAULT 1,
            date_creation {timestamp_default},
            date_soumission {text_type} DEFAULT '',
            date_validation {text_type} DEFAULT '',
            validateur_id {text_type} DEFAULT '',
            commentaires_validation {text_type} DEFAULT '',
            metadata {text_type} DEFAULT '{{}}',
            risk_snapshot {text_type} DEFAULT '[]',
            parent_plan_id {text_type} DEFAULT ''
        )""",
        f"""CREATE TABLE IF NOT EXISTS activites_planifiees (
            id {text_type} PRIMARY KEY,
            plan_id {text_type} REFERENCES plans_annuels(id),
            prestataire_id {text_type} REFERENCES prestataires(id),
            secteur_id {text_type} DEFAULT '',
            sous_activite_id {text_type} DEFAULT '',
            type_supervision_id {text_type} DEFAULT '',
            titre {text_type} NOT NULL,
            date_debut {text_type} DEFAULT '',
            date_fin {text_type} DEFAULT '',
            priorite {text_type} DEFAULT 'normale',
            statut {text_type} DEFAULT 'planifie',
            risk_label {text_type} DEFAULT '',
            risk_level {text_type} DEFAULT '',
            cycle_mois INTEGER DEFAULT 0,
            frequence INTEGER DEFAULT 0,
            intensite {text_type} DEFAULT '',
            inspecteurs {text_type} DEFAULT '[]',
            exigences {text_type} DEFAULT '[]',
            notes {text_type} DEFAULT '',
            ordre INTEGER DEFAULT 0,
            objet {text_type} DEFAULT '',
            description_activite {text_type} DEFAULT '',
            mode_supervision_id {text_type} DEFAULT '',
            lieu_activite {text_type} DEFAULT '',
            themes_couverts {text_type} DEFAULT '[]',
            responsable_id {text_type} DEFAULT '',
            nombre_inspecteurs INTEGER DEFAULT 1,
            sous_activite_ids {text_type} DEFAULT '[]'
        )""",
        f"""CREATE TABLE IF NOT EXISTS plan_versions (
            id {text_type} PRIMARY KEY,
            plan_id {text_type} REFERENCES plans_annuels(id),
            version INTEGER DEFAULT 1,
            modifie_par {text_type} REFERENCES users(id),
            date_modification {timestamp_default},
            motif {text_type} DEFAULT '',
            diff_data {text_type} DEFAULT '{{}}',
            statut_avant {text_type} DEFAULT ''
        )""",
        f"""CREATE TABLE IF NOT EXISTS plan_commentaires (
            id {text_type} PRIMARY KEY,
            plan_id {text_type} REFERENCES plans_annuels(id),
            activite_id {text_type} DEFAULT '',
            user_id {text_type} REFERENCES users(id),
            contenu {text_type} NOT NULL,
            type {text_type} DEFAULT 'commentaire',
            date_creation {timestamp_default},
            resolu {bool_default_false}
        )""",
        f"""CREATE TABLE IF NOT EXISTS plan_workflow (
            id {text_type} PRIMARY KEY,
            plan_id {text_type} REFERENCES plans_annuels(id),
            action {text_type} NOT NULL,
            user_id {text_type} REFERENCES users(id),
            date_action {timestamp_default},
            commentaire {text_type} DEFAULT '',
            version INTEGER DEFAULT 1
        )""",
        # ── Niveaux de qualifications table ──
        f"""CREATE TABLE IF NOT EXISTS niveaux_qualifications (
            id {text_type} PRIMARY KEY,
            libelle {text_type} NOT NULL,
            ordre INTEGER DEFAULT 0,
            statut {text_type} DEFAULT 'actif'
        )""",
        # ── Paramètres M3 : Niveau de constatations ──
        f"""CREATE TABLE IF NOT EXISTS exec_criticites (
            id {text_type} PRIMARY KEY,
            item {text_type} NOT NULL,
            niveau INTEGER DEFAULT 0,
            delai_cloture INTEGER DEFAULT 0,
            ordre INTEGER DEFAULT 0,
            statut {text_type} DEFAULT 'actif'
        )""",
        # ── Paramètres M3 : Types de cas ──
        f"""CREATE TABLE IF NOT EXISTS exec_types_cas (
            id {text_type} PRIMARY KEY,
            item {text_type} NOT NULL,
            description {text_type} DEFAULT '',
            ordre INTEGER DEFAULT 0,
            statut {text_type} DEFAULT 'actif'
        )""",
        # ── Checklists M3 : entêtes (rattachées à des domaines/secteurs/sous-activités) ──
        f"""CREATE TABLE IF NOT EXISTS exec_checklists (
            id {text_type} PRIMARY KEY,
            reference {text_type} DEFAULT '',
            nom {text_type} NOT NULL,
            description {text_type} DEFAULT '',
            domaines_ids {text_type} DEFAULT '[]',
            secteurs_ids {text_type} DEFAULT '[]',
            sous_activites_ids {text_type} DEFAULT '[]',
            statut {text_type} DEFAULT 'actif',
            date_creation {timestamp_default}
        )""",
        # ── Items d'une checklist ──
        f"""CREATE TABLE IF NOT EXISTS exec_checklist_items (
            id {text_type} PRIMARY KEY,
            checklist_id {text_type} NOT NULL,
            ref_item {text_type} DEFAULT '',
            ref_reglement {text_type} DEFAULT '',
            description {text_type} DEFAULT '',
            directives {text_type} DEFAULT '',
            theme_id {text_type} DEFAULT '',
            sous_theme_id {text_type} DEFAULT '',
            statut_id {text_type} DEFAULT '',
            observations {text_type} DEFAULT '',
            ordre INTEGER DEFAULT 0
        )""",
        # ── Statuts d'évaluation des questions de checklist ──
        f"""CREATE TABLE IF NOT EXISTS exec_checklist_statuts (
            id {text_type} PRIMARY KEY,
            libelle {text_type} NOT NULL,
            couleur {text_type} DEFAULT '',
            ordre INTEGER DEFAULT 0
        )""",
        # ── Sous-thèmes de checklist (rattachés à un thème) ──
        f"""CREATE TABLE IF NOT EXISTS exec_checklist_sous_themes (
            id {text_type} PRIMARY KEY,
            checklist_id {text_type} NOT NULL,
            theme_id {text_type} NOT NULL,
            libelle {text_type} NOT NULL,
            ordre INTEGER DEFAULT 0
        )""",
        # ── Réponses (renseignement) d'une checklist rattachée à un dossier ──
        f"""CREATE TABLE IF NOT EXISTS exec_checklist_responses (
            id {text_type} PRIMARY KEY,
            dossier_id {text_type} NOT NULL,
            checklist_id {text_type} NOT NULL,
            item_id {text_type} NOT NULL,
            statut_id {text_type} DEFAULT '',
            observations {text_type} DEFAULT '',
            statut_resp {text_type} DEFAULT 'brouillon',
            date_maj {text_type} DEFAULT ''
        )""",
        # ══════════════════════════════════════
        #  MODULE M3 – Exécution de la Surveillance
        # ══════════════════════════════════════
        # ── Notifications (fiches de notification d'activité) ──
        f"""CREATE TABLE IF NOT EXISTS exec_notifications (
            id {text_type} PRIMARY KEY,
            activite_id {text_type} DEFAULT '',
            plan_id {text_type} DEFAULT '',
            prestataire_id {text_type} DEFAULT '',
            reference {text_type} DEFAULT '',
            statut {text_type} DEFAULT 'brouillon',
            prestataire_designation {text_type} DEFAULT '',
            prestataire_responsable_fonction {text_type} DEFAULT '',
            prestataire_dirigeant_nom {text_type} DEFAULT '',
            prestataire_interlocuteur {text_type} DEFAULT '',
            interlocuteur_nom {text_type} DEFAULT '',
            interlocuteur_email {text_type} DEFAULT '',
            admin_designation {text_type} DEFAULT '',
            equipe_chef {text_type} DEFAULT '',
            equipe_membres {text_type} DEFAULT '',
            nature_activite {text_type} DEFAULT '',
            reference_activite {text_type} DEFAULT '',
            date_activite {text_type} DEFAULT '',
            lieu_activite {text_type} DEFAULT '',
            objet_activite {text_type} DEFAULT '',
            perimetre_activite {text_type} DEFAULT '',
            programme {text_type} DEFAULT '[]',
            referentiels {text_type} DEFAULT '',
            documents_requis {text_type} DEFAULT '',
            fait_a {text_type} DEFAULT '',
            date_edition {text_type} DEFAULT '',
            signataire {text_type} DEFAULT '',
            date_envoi {text_type} DEFAULT '',
            validateur_id {text_type} DEFAULT '',
            date_validation {text_type} DEFAULT '',
            date_soumission {text_type} DEFAULT '',
            motif_rejet {text_type} DEFAULT '',
            date_rejet {text_type} DEFAULT '',
            date_debut_effective {text_type} DEFAULT '',
            date_fin_effective {text_type} DEFAULT '',
            date_accord {text_type} DEFAULT '',
            perimetre_valide {text_type} DEFAULT '',
            secteur_id {text_type} DEFAULT '',
            created_by {text_type} DEFAULT '',
            date_creation {timestamp_default}
        )""",
        # ── Échanges (négociation avec exploitant) ──
        f"""CREATE TABLE IF NOT EXISTS exec_echanges (
            id {text_type} PRIMARY KEY,
            notification_id {text_type} REFERENCES exec_notifications(id),
            auteur_id {text_type} DEFAULT '',
            auteur_type {text_type} DEFAULT 'admin',
            type_message {text_type} DEFAULT 'message',
            contenu {text_type} DEFAULT '',
            pieces_jointes {text_type} DEFAULT '[]',
            date_creation {timestamp_default}
        )""",
        # ── Dossiers d'exécution ──
        f"""CREATE TABLE IF NOT EXISTS exec_dossiers (
            id {text_type} PRIMARY KEY,
            notification_id {text_type} DEFAULT '',
            activite_id {text_type} DEFAULT '',
            plan_id {text_type} DEFAULT '',
            prestataire_id {text_type} DEFAULT '',
            reference {text_type} DEFAULT '',
            statut {text_type} DEFAULT 'ouvert',
            equipe {text_type} DEFAULT '[]',
            introduction {text_type} DEFAULT '',
            description_activite {text_type} DEFAULT '',
            objet_activite {text_type} DEFAULT '',
            dates_activite {text_type} DEFAULT '',
            equipe_inspection {text_type} DEFAULT '',
            aspects_couverts {text_type} DEFAULT '',
            referentiel {text_type} DEFAULT '',
            synthese_points_forts {text_type} DEFAULT '',
            synthese_points_faibles {text_type} DEFAULT '',
            synthese_recommandations {text_type} DEFAULT '',
            opportunites_amelioration {text_type} DEFAULT '',
            resume_global_constatations {text_type} DEFAULT '',
            conclusion {text_type} DEFAULT '',
            checklists {text_type} DEFAULT '[]',
            annexes {text_type} DEFAULT '[]',
            date_debut_execution {text_type} DEFAULT '',
            date_fin_execution {text_type} DEFAULT '',
            date_soumission {text_type} DEFAULT '',
            created_by {text_type} DEFAULT '',
            date_creation {timestamp_default}
        )""",
        # ── Constatations / Fiches de Non-Conformité (FNC) ──
        f"""CREATE TABLE IF NOT EXISTS exec_constatations (
            id {text_type} PRIMARY KEY,
            dossier_id {text_type} DEFAULT '',
            activite_id {text_type} DEFAULT '',
            prestataire_id {text_type} DEFAULT '',
            reference {text_type} DEFAULT '',
            emis_par {text_type} DEFAULT '',
            adresse_a {text_type} DEFAULT '',
            ref_reglementaires {text_type} DEFAULT '',
            date_ouverture {text_type} DEFAULT '',
            source {text_type} DEFAULT 'audit',
            domaine_id {text_type} DEFAULT '',
            criticite {text_type} DEFAULT 'mineur',
            cas_type {text_type} DEFAULT '',
            titre {text_type} DEFAULT '',
            description {text_type} DEFAULT '',
            delai_solde {text_type} DEFAULT '',
            date_due_cloture {text_type} DEFAULT '',
            recommandation {text_type} DEFAULT '',
            preuves_constatation {text_type} DEFAULT '[]',
            cause_primaire {text_type} DEFAULT '',
            action_curative_desc {text_type} DEFAULT '',
            action_curative_delai {text_type} DEFAULT '',
            actions_correctives {text_type} DEFAULT '[]',
            identification_dangers {text_type} DEFAULT '',
            preuves_pac {text_type} DEFAULT '[]',
            commentaire_evaluation {text_type} DEFAULT '',
            statut {text_type} DEFAULT 'ouverte',
            date_soumission_pac {text_type} DEFAULT '',
            date_validation_pac {text_type} DEFAULT '',
            valideur_pac_id {text_type} DEFAULT '',
            motif_rejet_pac {text_type} DEFAULT '',
            date_rejet_pac {text_type} DEFAULT '',
            motif_renvoi {text_type} DEFAULT '',
            date_solde {text_type} DEFAULT '',
            solde_par {text_type} DEFAULT '',
            created_by {text_type} DEFAULT '',
            date_creation {timestamp_default}
        )""",
        # ── Rapports d'audit ──
        f"""CREATE TABLE IF NOT EXISTS exec_rapports (
            id {text_type} PRIMARY KEY,
            dossier_id {text_type} DEFAULT '',
            notification_id {text_type} DEFAULT '',
            activite_id {text_type} DEFAULT '',
            prestataire_id {text_type} DEFAULT '',
            reference {text_type} DEFAULT '',
            titre {text_type} DEFAULT '',
            statut {text_type} DEFAULT 'brouillon',
            contenu {text_type} DEFAULT '{{}}',
            date_debut {text_type} DEFAULT '',
            date_fin {text_type} DEFAULT '',
            signe_par_inspecteur {text_type} DEFAULT '',
            date_signature_inspecteur {text_type} DEFAULT '',
            signe_par_directeur {text_type} DEFAULT '',
            date_signature_directeur {text_type} DEFAULT '',
            date_transmission {text_type} DEFAULT '',
            pdf_path {text_type} DEFAULT '',
            created_by {text_type} DEFAULT '',
            date_creation {timestamp_default}
        )"""
    ]
    for sql in tables:
        q(sql, commit=True)

    # M6 — index sur les colonnes fréquemment filtrées
    for _idx in [
        "CREATE INDEX IF NOT EXISTS idx_dossiers_prest ON exec_dossiers(prestataire_id)",
        "CREATE INDEX IF NOT EXISTS idx_dossiers_statut ON exec_dossiers(statut)",
        "CREATE INDEX IF NOT EXISTS idx_const_dossier ON exec_constatations(dossier_id)",
        "CREATE INDEX IF NOT EXISTS idx_const_prest ON exec_constatations(prestataire_id)",
        "CREATE INDEX IF NOT EXISTS idx_notif_prest ON exec_notifications(prestataire_id)",
        "CREATE INDEX IF NOT EXISTS idx_notif_statut ON exec_notifications(statut)"]:
        try:
            q(_idx, commit=True)
        except Exception:
            pass

    # Migration: add temp_password column if missing
    try:
        q("SELECT temp_password FROM users LIMIT 1", one=True)
    except Exception:
        try:
            q("ALTER TABLE users ADD COLUMN temp_password TEXT DEFAULT ''", commit=True)
        except Exception:
            pass

    # Migration: add date_init_surveillance column to prestataires if missing
    try:
        q("SELECT date_init_surveillance FROM prestataires LIMIT 1", one=True)
    except Exception:
        try:
            q("ALTER TABLE prestataires ADD COLUMN date_init_surveillance TEXT DEFAULT ''", commit=True)
        except Exception:
            pass

    # Migration: add cycle date columns to prestataires if missing
    for col in ('debut_cycle', 'fin_cycle'):
        try:
            q(f"SELECT {col} FROM prestataires LIMIT 1", one=True)
        except Exception:
            try:
                q(f"ALTER TABLE prestataires ADD COLUMN {col} TEXT DEFAULT ''", commit=True)
            except Exception:
                pass

    # Migration: add new prestataires columns (fonction_responsable, dirigeant, point_focal, emails, numero)
    for col in ('fonction_responsable', 'dirigeant', 'point_focal', 'fonction_point_focal', 'email_prestataire', 'email_point_focal', 'numero_point_focal', 'statut'):
        try:
            q(f"SELECT {col} FROM prestataires LIMIT 1", one=True)
        except Exception:
            try:
                default = "'actif'" if col == 'statut' else "''"
                q(f"ALTER TABLE prestataires ADD COLUMN {col} TEXT DEFAULT {default}", commit=True)
            except Exception:
                pass

    # Migration: add contacts_additionnels to prestataires
    try:
        q("SELECT contacts_additionnels FROM prestataires LIMIT 1", one=True)
    except Exception:
        try:
            q("ALTER TABLE prestataires ADD COLUMN contacts_additionnels TEXT DEFAULT '[]'", commit=True)
        except Exception:
            pass

    # Migration: add ref_agrement to prestataires
    try:
        q("SELECT ref_agrement FROM prestataires LIMIT 1", one=True)
    except Exception:
        try:
            q("ALTER TABLE prestataires ADD COLUMN ref_agrement TEXT DEFAULT ''", commit=True)
        except Exception:
            pass

    # Migration: add bigramme and pays columns to aac_config + recopier etat -> bigramme si besoin
    try:
        q("SELECT bigramme FROM aac_config LIMIT 1", one=True)
    except Exception:
        try:
            q("ALTER TABLE aac_config ADD COLUMN bigramme TEXT DEFAULT ''", commit=True)
            # Copie l'ancien 'etat' (utilisé comme bigramme auparavant) dans la nouvelle colonne.
            try:
                q("UPDATE aac_config SET bigramme=etat WHERE (bigramme IS NULL OR bigramme='') AND etat IS NOT NULL AND etat<>''", commit=True)
            except Exception:
                pass
        except Exception:
            pass
    try:
        q("SELECT pays FROM aac_config LIMIT 1", one=True)
    except Exception:
        try:
            q("ALTER TABLE aac_config ADD COLUMN pays TEXT DEFAULT ''", commit=True)
        except Exception:
            pass

    # Migration: add new columns to activites_planifiees if missing
    act_new_cols = {
        'objet': "TEXT DEFAULT ''",
        'description_activite': "TEXT DEFAULT ''",
        'mode_supervision_id': "TEXT DEFAULT ''",
        'lieu_activite': "TEXT DEFAULT ''",
        'themes_couverts': "TEXT DEFAULT '[]'",
        'responsable_id': "TEXT DEFAULT ''",
        'nombre_inspecteurs': "INTEGER DEFAULT 1",
        'sous_activite_ids': "TEXT DEFAULT '[]'",
        # Tracks the original activity id when this row is a copy produced by
        # an amendment. Used by Module 3 (Execution) to exclude activities
        # already triggered on the parent plan during sync.
        'parent_activite_id': "TEXT DEFAULT ''",
        'reference': "TEXT DEFAULT ''"
    }
    for col, coltype in act_new_cols.items():
        try:
            q(f"SELECT {col} FROM activites_planifiees LIMIT 1", one=True)
        except Exception:
            try:
                q(f"ALTER TABLE activites_planifiees ADD COLUMN {col} {coltype}", commit=True)
            except Exception:
                pass

    # Migration: add parent_plan_id to plans_annuels if missing
    try:
        q("SELECT parent_plan_id FROM plans_annuels LIMIT 1", one=True)
    except Exception:
        try:
            q("ALTER TABLE plans_annuels ADD COLUMN parent_plan_id TEXT DEFAULT ''", commit=True)
        except Exception:
            pass

    # Migration: add per-module role columns to users if missing
    migration_cols = ['role_m1', 'role_m2', 'role_m3', 'role_m4',
                      'photo', 'prenom', 'administration', 'direction',
                      'service', 'division', 'fonction', 'niveau_qualification',
                      'signature_data', 'qr_code',
                      'nom_utilisateur', 'prestataire_id',
                      'categorie', 'inspecteur_id']
    for col in migration_cols:
        try:
            q(f"SELECT {col} FROM users LIMIT 1", one=True)
        except Exception:
            try:
                q(f"ALTER TABLE users ADD COLUMN {col} TEXT DEFAULT ''", commit=True)
            except Exception:
                pass

    # One-time backfill: copy nom -> nom_utilisateur for users where nom_utilisateur is empty
    try:
        q("UPDATE users SET nom_utilisateur=nom WHERE nom_utilisateur IS NULL OR nom_utilisateur=''", commit=True)
    except Exception:
        pass

    # Migration: set default module roles for existing users based on their global role
    existing_users = q("SELECT id, role, role_m1, role_m2, role_m3, role_m4 FROM users")
    role_map = {
        'Administrateur': ('M1_Administrateur', 'M2_Administrateur', 'M3_Administrateur', 'M4_Administrateur'),
        'Validateur': ('M1_Validateur', 'M2_Non Autorisé', 'M3_Non Autorisé', 'M4_Non Autorisé'),
        'Evaluateur': ('M1_Contributeur', 'M2_Non Autorisé', 'M3_Non Autorisé', 'M4_Non Autorisé'),
        'Consultation': ('M1_Consultation', 'M2_Non Autorisé', 'M3_Non Autorisé', 'M4_Non Autorisé'),
    }
    for eu in existing_users:
        gr = eu.get('role', 'Consultation')
        expected = role_map.get(gr, ('M1_Non Autorisé', 'M2_Non Autorisé', 'M3_Non Autorisé', 'M4_Non Autorisé'))
        current_m1 = eu.get('role_m1') or ''
        # Migrate if empty, or if user is stuck at default Non Autorisé when global role says otherwise
        needs_migration = (
            current_m1 == '' or
            (gr in role_map and current_m1 == 'M1_Non Autorisé' and expected[0] != 'M1_Non Autorisé')
        )
        if needs_migration:
            q("UPDATE users SET role_m1=?, role_m2=?, role_m3=?, role_m4=? WHERE id=?",
              (expected[0], expected[1], expected[2], expected[3], eu['id']), commit=True)

    # Migration: add missing columns to exec_notifications
    exec_notif_cols = {
        'date_soumission': "TEXT DEFAULT ''",
        'motif_rejet': "TEXT DEFAULT ''",
        'date_rejet': "TEXT DEFAULT ''",
        'date_debut_effective': "TEXT DEFAULT ''",
        'date_fin_effective': "TEXT DEFAULT ''",
        'date_accord': "TEXT DEFAULT ''",
        'secteur_id': "TEXT DEFAULT ''",
        'interlocuteur_nom': "TEXT DEFAULT ''",
        'interlocuteur_email': "TEXT DEFAULT ''",
        'perimetre_valide': "TEXT DEFAULT ''"
    }
    for col, coltype in exec_notif_cols.items():
        try:
            q(f"SELECT {col} FROM exec_notifications LIMIT 1", one=True)
        except Exception:
            try:
                q(f"ALTER TABLE exec_notifications ADD COLUMN {col} {coltype}", commit=True)
            except Exception:
                pass

    # Migration: add missing columns to exec_echanges
    exec_ech_cols = {
        'auteur_id': "TEXT DEFAULT ''",
        'type_message': "TEXT DEFAULT 'message'",
        'contenu': "TEXT DEFAULT ''"
    }
    for col, coltype in exec_ech_cols.items():
        try:
            q(f"SELECT {col} FROM exec_echanges LIMIT 1", one=True)
        except Exception:
            try:
                q(f"ALTER TABLE exec_echanges ADD COLUMN {col} {coltype}", commit=True)
            except Exception:
                pass

    # Migration: add missing columns to exec_constatations
    exec_const_cols = {
        'valideur_pac_id': "TEXT DEFAULT ''",
        'motif_rejet_pac': "TEXT DEFAULT ''",
        'date_rejet_pac': "TEXT DEFAULT ''",
        'titre': "TEXT DEFAULT ''",
        'motif_renvoi': "TEXT DEFAULT ''",
        'checklist_item_id': "TEXT DEFAULT ''",
        'checklist_id': "TEXT DEFAULT ''"
    }
    for col, coltype in exec_const_cols.items():
        try:
            q(f"SELECT {col} FROM exec_constatations LIMIT 1", one=True)
        except Exception:
            try:
                q(f"ALTER TABLE exec_constatations ADD COLUMN {col} {coltype}", commit=True)
            except Exception:
                pass

    # Migration: add missing columns to exec_dossiers
    exec_dossier_cols = {
        'opportunites_amelioration': "TEXT DEFAULT ''",
        'resume_global_constatations': "TEXT DEFAULT ''",
        'description_activite': "TEXT DEFAULT ''",
        'objet_activite': "TEXT DEFAULT ''",
        'dates_activite': "TEXT DEFAULT ''",
        'equipe_inspection': "TEXT DEFAULT ''",
        'aspects_couverts': "TEXT DEFAULT ''",
        'referentiel': "TEXT DEFAULT ''",
        'date_soumission': "TEXT DEFAULT ''",
        'observations_retour': "TEXT DEFAULT ''",
        'current_step': "TEXT DEFAULT 'realisation'",
        'realisation_equipe': "TEXT DEFAULT ''",
        'realisation_activite': "TEXT DEFAULT ''",
        'realisation_programme': "TEXT DEFAULT ''",
        'realisation_checklists': "TEXT DEFAULT '[]'",
        'realisation_nature': "TEXT DEFAULT ''",
        'realisation_date_debut': "TEXT DEFAULT ''",
        'realisation_date_fin': "TEXT DEFAULT ''",
        'realisation_lieu': "TEXT DEFAULT ''",
        'realisation_perimetre': "TEXT DEFAULT ''",
        'realisation_pieces_jointes': "TEXT DEFAULT '[]'",
        'checklists_validees': "TEXT DEFAULT '[]'",
        'realisation_closed': "INTEGER DEFAULT 0",
        'redaction_closed': "INTEGER DEFAULT 0",
        'notification_pdf_path': "TEXT DEFAULT ''",
        'base_reference': "TEXT DEFAULT ''",
        'final_reference': "TEXT DEFAULT ''",
        'date_maj': "TEXT DEFAULT ''"
    }
    for col, coltype in exec_dossier_cols.items():
        try:
            q(f"SELECT {col} FROM exec_dossiers LIMIT 1", one=True)
        except Exception:
            try:
                q(f"ALTER TABLE exec_dossiers ADD COLUMN {col} {coltype}", commit=True)
            except Exception:
                pass

    # Migration: add missing columns to exec_rapports
    exec_rapport_cols = {
        'notification_id': "TEXT DEFAULT ''",
        'titre': "TEXT DEFAULT ''",
        'date_debut': "TEXT DEFAULT ''",
        'date_fin': "TEXT DEFAULT ''",
        'version': "INTEGER DEFAULT 1",
        'observations_validation': "TEXT DEFAULT ''",
        'commentaires_apercu': "TEXT DEFAULT ''"
    }
    for col, coltype in exec_rapport_cols.items():
        try:
            q(f"SELECT {col} FROM exec_rapports LIMIT 1", one=True)
        except Exception:
            try:
                q(f"ALTER TABLE exec_rapports ADD COLUMN {col} {coltype}", commit=True)
            except Exception:
                pass

    # Migration: add generalites JSON column to evaluations
    try:
        q("SELECT generalites FROM evaluations LIMIT 1", one=True)
    except Exception:
        try:
            q("ALTER TABLE evaluations ADD COLUMN generalites TEXT DEFAULT '{}'", commit=True)
        except Exception:
            pass

    # Migration: add multi-evaluator support to evaluations
    for col, default in (('evaluateurs_designes', "'[]'"), ('notes_per_evaluator', "'{}'")):
        try:
            q(f"SELECT {col} FROM evaluations LIMIT 1", one=True)
        except Exception:
            try:
                q(f"ALTER TABLE evaluations ADD COLUMN {col} TEXT DEFAULT {default}", commit=True)
            except Exception:
                pass

    # Migration: minimum number of evaluators required (set per evaluation by validator/admin)
    try:
        q("SELECT nb_evaluateurs_min FROM evaluations LIMIT 1", one=True)
    except Exception:
        try:
            q("ALTER TABLE evaluations ADD COLUMN nb_evaluateurs_min INTEGER DEFAULT 3", commit=True)
        except Exception:
            pass

    # Migration: per-indicator comments (entered during soumis_directeur step)
    try:
        q("SELECT commentaires_indicateurs FROM evaluations LIMIT 1", one=True)
    except Exception:
        try:
            q("ALTER TABLE evaluations ADD COLUMN commentaires_indicateurs TEXT DEFAULT '{}'", commit=True)
        except Exception:
            pass

    # Migration: per-evaluator DRAFT notes — private to each evaluator, not visible to validator
    try:
        q("SELECT notes_per_evaluator_draft FROM evaluations LIMIT 1", one=True)
    except Exception:
        try:
            q("ALTER TABLE evaluations ADD COLUMN notes_per_evaluator_draft TEXT DEFAULT '{}'", commit=True)
        except Exception:
            pass

    # Migration: reference column on checklists
    try:
        q("SELECT reference FROM exec_checklists LIMIT 1", one=True)
    except Exception:
        try:
            q("ALTER TABLE exec_checklists ADD COLUMN reference TEXT DEFAULT ''", commit=True)
        except Exception:
            pass

    # Migration: alias column on checklist evaluation statuses
    try:
        q("SELECT alias FROM exec_checklist_statuts LIMIT 1", one=True)
    except Exception:
        try:
            q("ALTER TABLE exec_checklist_statuts ADD COLUMN alias TEXT DEFAULT ''", commit=True)
        except Exception:
            pass

    # Migration: disabled flag on checklist responses (groupes désactivés)
    try:
        q("SELECT disabled FROM exec_checklist_responses LIMIT 1", one=True)
    except Exception:
        try:
            q("ALTER TABLE exec_checklist_responses ADD COLUMN disabled INTEGER DEFAULT 0", commit=True)
        except Exception:
            pass

    # Migration: alias column on constatation criticity levels
    try:
        q("SELECT alias FROM exec_criticites LIMIT 1", one=True)
    except Exception:
        try:
            q("ALTER TABLE exec_criticites ADD COLUMN alias TEXT DEFAULT ''", commit=True)
        except Exception:
            pass

    # Migration: directives column on checklist items
    try:
        q("SELECT directives FROM exec_checklist_items LIMIT 1", one=True)
    except Exception:
        try:
            q("ALTER TABLE exec_checklist_items ADD COLUMN directives TEXT DEFAULT ''", commit=True)
        except Exception:
            pass

    # Migration: cycle dates (début/fin) on validated evaluations
    for _col in ('date_debut_cycle', 'date_fin_cycle'):
        try:
            q(f"SELECT {_col} FROM evaluations LIMIT 1", one=True)
        except Exception:
            try:
                q(f"ALTER TABLE evaluations ADD COLUMN {_col} TEXT", commit=True)
            except Exception:
                pass

    # ══════════════════════════════════════
    #  Plan Chapitre 4 migrations
    # ══════════════════════════════════════
    # Phase 1 — Date butoir, nouveau prestataire (4.2.1)
    for col, coltype in (
        ('date_certification', "TEXT DEFAULT ''"),
        ('date_butoir', "TEXT DEFAULT ''"),
        ('is_nouveau', "INTEGER DEFAULT 0"),
    ):
        try:
            q(f"SELECT {col} FROM prestataires LIMIT 1", one=True)
        except Exception:
            try: q(f"ALTER TABLE prestataires ADD COLUMN {col} {coltype}", commit=True)
            except Exception: pass

    # Phase 4 + 8 — Workflow validation directeur + révision (4.2.2.f / 4.3)
    for col, coltype in (
        ('directeur_id', "TEXT DEFAULT ''"),
        ('commentaire_directeur', "TEXT DEFAULT ''"),
        ('date_soumission_directeur', "TEXT DEFAULT ''"),
        ('date_revue_directeur', "TEXT DEFAULT ''"),
        ('motif_revision', "TEXT DEFAULT ''"),
        ('date_archive', "TEXT DEFAULT ''"),
        ('parent_eval_id', "TEXT DEFAULT ''"),
    ):
        try:
            q(f"SELECT {col} FROM evaluations LIMIT 1", one=True)
        except Exception:
            try: q(f"ALTER TABLE evaluations ADD COLUMN {col} {coltype}", commit=True)
            except Exception: pass

    # Phase 7 — Approbation DG + lettre de transmission sur plans (4.2.3)
    for col, coltype in (
        ('dg_id', "TEXT DEFAULT ''"),
        ('date_approbation_dg', "TEXT DEFAULT ''"),
        ('commentaire_dg', "TEXT DEFAULT ''"),
        ('lettre_transmission', "TEXT DEFAULT ''"),
        ('date_transmission_prestataire', "TEXT DEFAULT ''"),
        ('date_archive', "TEXT DEFAULT ''"),
    ):
        try:
            q(f"SELECT {col} FROM plans_annuels LIMIT 1", one=True)
        except Exception:
            try: q(f"ALTER TABLE plans_annuels ADD COLUMN {col} {coltype}", commit=True)
            except Exception: pass

    # Phase 7 — Enrichissement des activités planifiées
    for col, coltype in (
        ('moyens', "TEXT DEFAULT ''"),
        ('expertises_requises', "TEXT DEFAULT '[]'"),
        ('equipe_previsionnelle', "TEXT DEFAULT '[]'"),
    ):
        try:
            q(f"SELECT {col} FROM activites_planifiees LIMIT 1", one=True)
        except Exception:
            try: q(f"ALTER TABLE activites_planifiees ADD COLUMN {col} {coltype}", commit=True)
            except Exception: pass

    # Phase 3 — Réunions évaluateurs
    q("""CREATE TABLE IF NOT EXISTS eval_reunions (
        id TEXT PRIMARY KEY,
        eval_id TEXT NOT NULL,
        date TEXT DEFAULT '',
        participants TEXT DEFAULT '[]',
        ordre_du_jour TEXT DEFAULT '',
        compte_rendu TEXT DEFAULT '',
        notes_finales TEXT DEFAULT '{}',
        consolidation_data TEXT DEFAULT '{}',
        created_by TEXT DEFAULT '',
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )""", commit=True)
    # Migration: add consolidation_data column to existing eval_reunions tables
    try:
        q("SELECT consolidation_data FROM eval_reunions LIMIT 1", one=True)
    except Exception:
        try: q("ALTER TABLE eval_reunions ADD COLUMN consolidation_data TEXT DEFAULT '{}'", commit=True)
        except Exception: pass

    # Phase 5 — Réunions prestataires
    q("""CREATE TABLE IF NOT EXISTS eval_reunions_prestataires (
        id TEXT PRIMARY KEY,
        eval_id TEXT NOT NULL,
        prestataire_id TEXT NOT NULL,
        date TEXT DEFAULT '',
        participants_aac TEXT DEFAULT '[]',
        participants_prestataire TEXT DEFAULT '[]',
        resume_echanges TEXT DEFAULT '',
        recommandations TEXT DEFAULT '',
        signature_aac TEXT DEFAULT '',
        signature_prestataire TEXT DEFAULT '',
        statut TEXT DEFAULT 'brouillon',
        created_by TEXT DEFAULT '',
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )""", commit=True)

    # Seed default data
    admin = q("SELECT id FROM users WHERE email=?", ('Admin',), one=True)
    if not admin:
        import secrets as _secrets
        admin_pw = _secrets.token_urlsafe(12)
        pw = bcrypt.hashpw(admin_pw.encode(), bcrypt.gensalt()).decode()
        q("""INSERT INTO users (id,nom,email,password_hash,role,role_m1,role_m2,role_m3,role_m4,domaines,actif,must_change_password)
             VALUES (?,?,?,?,?,?,?,?,?,?,?,?)""",
          ('u1','Admin Général','Admin',pw,'Administrateur',
           'M1_Administrateur','M2_Administrateur','M3_Administrateur','M4_Administrateur',
           '[]',True,True), commit=True)
        for uid, nom, email, role, m1, doms in [
            ('u2','Inspecteur Validation','val@aac.org','Validateur','M1_Validateur','["AIR","OPS"]'),
            ('u3','Inspecteur Éval','eval@aac.org','Evaluateur','M1_Contributeur','[]')]:
            upw = bcrypt.hashpw(_secrets.token_urlsafe(12).encode(), bcrypt.gensalt()).decode()
            q("""INSERT INTO users (id,nom,email,password_hash,role,role_m1,role_m2,role_m3,role_m4,domaines,actif,must_change_password)
                 VALUES (?,?,?,?,?,?,?,?,?,?,?,?)""",
              (uid,nom,email,upw,role,m1,'M2_Non Autorisé','M3_Non Autorisé','M4_Non Autorisé',
               doms,True,True), commit=True)
        print(f"[SEED] Compte Admin cree — mot de passe initial: {admin_pw}")

    aac = q("SELECT id FROM aac_config LIMIT 1", one=True)
    if not aac:
        q("INSERT INTO aac_config (id,nom,sigle) VALUES (1,?,?)", ("Autorité de l'Aviation Civile","AAC"), commit=True)

    # Seed indices defaults
    defaults = {'conf1':0.80,'conf2':0.50,'perf1':0.80,'perf2':0.50,'expo1':0.80,'expo2':0.50}
    for k,v in defaults.items():
        existing = q("SELECT cle FROM indices_config WHERE cle=?", (k,), one=True)
        if not existing:
            q("INSERT INTO indices_config (cle,valeur) VALUES (?,?)", (k,v), commit=True)

    # Seed domaines
    dom_data = [
        ('PEL','PEL','Délivrance des licences et formation du personnel'),
        ('OPS','OPS','Exploitation technique des aéronefs'),
        ('AIR','AIR','Navigabilité des aéronefs'),
        ('ANS','ANS','Navigation Aérienne'),
        ('AGA','AGA','Aérodromes et aides au sol')
    ]
    for did,code,nom in dom_data:
        existing = q("SELECT id FROM domaines WHERE id=?", (did,), one=True)
        if not existing:
            q("INSERT INTO domaines (id,code,nom) VALUES (?,?,?)", (did,code,nom), commit=True)

    # Seed secteurs
    sec_data = [
        ('ATO','ATO','PEL','Organisme de formation',24),
        ('CAT','CAT','OPS','Compagnie aérienne',12),
        ('AMO','AMO','AIR','Organisme de maintenance',12),
        ('ANP','ANP','ANS','Fournisseur de service de navigation aérienne',24),
        ('ADM','ADM','AGA',"Gestionnaire d'aérodrome",24)
    ]
    for sid,code,did,nom,csn in sec_data:
        existing = q("SELECT id FROM secteurs WHERE id=?", (sid,), one=True)
        if not existing:
            q("INSERT INTO secteurs (id,code,domaine_id,nom,csn) VALUES (?,?,?,?,?)", (sid,code,did,nom,csn), commit=True)

    # Seed sous-activites
    sa_data = [
        ('OSG','OSG','AMO','Organisation et systèmes de gestion'),
        ('TMA','TMA','AMO','Personnel technique'),
        ('IOE','IOE','AMO','Installations, outils, équipements et matériels'),
        ('ETR','ETR','AMO','Exécution et enregistrement des travaux de maintenance')
    ]
    for said,code,sid,nom in sa_data:
        existing = q("SELECT id FROM sous_activites WHERE id=?", (said,), one=True)
        if not existing:
            q("INSERT INTO sous_activites (id,code,secteur_id,nom) VALUES (?,?,?,?)", (said,code,sid,nom), commit=True)

    # Remove deprecated indicators OSG.C.01 and OSG.C.02
    for _dep in ('OSG.C.01', 'OSG.C.02'):
        q("DELETE FROM indicateurs_conf WHERE id=?", (_dep,), commit=True)

    # Seed sample indicators
    ind_conf = []
    for iid,code,label,c1,c2,c3,sid in ind_conf:
        existing = q("SELECT id FROM indicateurs_conf WHERE id=?", (iid,), one=True)
        if not existing:
            q("INSERT INTO indicateurs_conf (id,code,label,c1,c2,c3,secteur_id) VALUES (?,?,?,?,?,?,?)", (iid,code,label,c1,c2,c3,sid), commit=True)

    ind_perf = []
    for iid,code,label,c1,c2,c3 in ind_perf:
        existing = q("SELECT id FROM indicateurs_perf WHERE id=?", (iid,), one=True)
        if not existing:
            q("INSERT INTO indicateurs_perf (id,code,label,c1,c2,c3) VALUES (?,?,?,?,?,?)", (iid,code,label,c1,c2,c3), commit=True)
    # Cleanup: remove deprecated seed indicator AMO.P.01 if it was previously inserted
    q("DELETE FROM indicateurs_perf WHERE id=?", ('AMO.P.01',), commit=True)

    ind_comp = [('OSG.E.01','OSG.E.01','OSG',"Nombre d'année d'expérience entant qu'organisme",'Plus de 10 ans avec changements mineurs','Entre 5 et 10 ans ou plus de 10 ans avec changements majeurs','Moins de 5 ans')]
    for iid,code,said,label,c1,c2,c3 in ind_comp:
        existing = q("SELECT id FROM indicateurs_complex WHERE id=?", (iid,), one=True)
        if not existing:
            q("INSERT INTO indicateurs_complex (id,code,sous_activite_id,label,c1,c2,c3) VALUES (?,?,?,?,?,?,?)", (iid,code,said,label,c1,c2,c3), commit=True)

    # Seed sample prestataire
    p = q("SELECT id FROM prestataires WHERE id=?", ('PRE_1',), one=True)
    if not p:
        q("""INSERT INTO prestataires (id,nom,trigramme,secteur_id,domaine_id,fonction_responsable,dirigeant,point_focal,fonction_point_focal,
             email_prestataire,email_point_focal,numero_point_focal,contact_nom,contact_tel,contact_email)
             VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)""",
          ('PRE_1','Air Afrique Maintenance','AAM','AMO','AIR','Directeur Technique','M. Konaté Ibrahim','Mme Traoré Aïcha','Responsable Qualité',
           'info@aam.com','atraore@aam.com','+226 71000000','Jean Dupont','+226 70000000','jean@aam.com'), commit=True)

    # Seed modes_supervision
    modes_data = [
        ('MOD_DOC', 'Documentaire', 'Contrôle basé sur les documents'),
        ('MOD_AUD', 'Audit', 'Audit de conformité'),
        ('MOD_INS', 'Inspection', 'Inspection sur site'),
        ('MOD_PRD', 'Produit', 'Contrôle de produit')
    ]
    for mid, mode, desc in modes_data:
        existing = q("SELECT id FROM modes_supervision WHERE id=?", (mid,), one=True)
        if not existing:
            q("INSERT INTO modes_supervision (id,mode,description) VALUES (?,?,?)", (mid, mode, desc), commit=True)

    # Update types_supervision seed to include type categories (Périodique, Ponctuel, Inopiné)
    types_cat_data = [
        ('TCAT_PER', 'Périodique', 'Type de supervision périodique'),
        ('TCAT_PON', 'Ponctuel/Spécial', 'Type de supervision ponctuel ou spécial'),
        ('TCAT_INO', 'Inopiné', 'Type de supervision inopiné')
    ]
    for tid, tsup, desc in types_cat_data:
        existing = q("SELECT id FROM types_supervision WHERE id=?", (tid,), one=True)
        if not existing:
            q("INSERT INTO types_supervision (id,type_supervision,description,duree_standard,statut) VALUES (?,?,?,?,?)",
              (tid, tsup, desc, 1, 'actif'), commit=True)

    # Seed Niveau de constatations (criticités) - valeurs par défaut
    criticites_data = [
        ('CRIT_CRI', 'Critique', 3, 30, 1),
        ('CRIT_MAJ', 'Majeure',  2, 60, 2),
        ('CRIT_MIN', 'Mineure',  1, 90, 3)
    ]
    for cid, item, niveau, delai, ordre in criticites_data:
        existing = q("SELECT id FROM exec_criticites WHERE id=?", (cid,), one=True)
        if not existing:
            q("INSERT INTO exec_criticites (id,item,niveau,delai_cloture,ordre,statut) VALUES (?,?,?,?,?,?)",
              (cid, item, niveau, delai, ordre, 'actif'), commit=True)

    # Seed Types de cas - valeurs par défaut
    types_cas_data = [
        ('TC_ISO', 'Isolé',     'Cas isolé',     1),
        ('TC_REC', 'Récurrent', 'Cas récurrent', 2)
    ]
    for tid, item, desc, ordre in types_cas_data:
        existing = q("SELECT id FROM exec_types_cas WHERE id=?", (tid,), one=True)
        if not existing:
            q("INSERT INTO exec_types_cas (id,item,description,ordre,statut) VALUES (?,?,?,?,?)",
              (tid, item, desc, ordre, 'actif'), commit=True)

    # Seed default organisation levels — if the table is empty, derive from existing organisation rows
    # (distinct types in their natural order) or fall back to the canonical 4-level hierarchy.
    try:
        existing_levels = q("SELECT id FROM organisation_levels LIMIT 1", one=True)
    except Exception:
        existing_levels = None
    if not existing_levels:
        try:
            existing_types = q("SELECT DISTINCT type FROM organisation")
            distinct_types = [r['type'] for r in existing_types if r.get('type')]
        except Exception:
            distinct_types = []
        default_order = ['administration', 'direction', 'service', 'division']
        seed = []
        # Preserve canonical order first
        for t in default_order:
            if not distinct_types or t in distinct_types:
                seed.append(t)
        # Append any additional custom types found in organisation but not in the canonical list
        for t in distinct_types:
            if t not in seed:
                seed.append(t)
        if not seed:
            seed = default_order[:]
        for idx, t in enumerate(seed, 1):
            try:
                q("INSERT INTO organisation_levels (id, type, ordre) VALUES (?,?,?)",
                  (f"lvl_{uuid.uuid4().hex[:8]}", t, idx), commit=True)
            except Exception:
                pass


# ══════════════════════════════════════
#  PAGES
# ══════════════════════════════════════

@app.route('/')
def index():
    return render_template('index.html')

@app.route('/login')
def login_page():
    return render_template('login.html')


# ══════════════════════════════════════
#  Serve module static files
# ══════════════════════════════════════

@app.route('/modules/<path:filepath>')
def serve_module_static(filepath):
    return send_from_directory(os.path.join(os.path.dirname(__file__), 'modules'), filepath)


@app.route('/uploads/<path:filepath>')
def serve_upload(filepath):
    # H5 — acces authentifie. Token via en-tete ou ?token= (liens <a> de telechargement).
    import jwt as _jwt
    tok = request.headers.get('Authorization', '').replace('Bearer ', '') or request.args.get('token', '')
    try:
        _jwt.decode(tok, app.config['SECRET_KEY'], algorithms=['HS256'])
    except Exception:
        return jsonify({'error': 'Non autorisé'}), 401
    return send_from_directory(os.path.join(os.path.dirname(__file__), 'uploads'),
                               filepath, as_attachment=True)


# ══════════════════════════════════════
#  AUTH API
# ══════════════════════════════════════

@app.route('/api/auth/login', methods=['POST'])
@login_limit
def api_login():
    data = request.get_json()
    email = data.get('email', '')
    password = data.get('password', '')
    user = q("SELECT * FROM users WHERE email=?", (email,), one=True)
    if not user:
        return jsonify({'error': 'Identifiants incorrects'}), 401
    if not user.get('actif', True):
        return jsonify({'error': 'Compte désactivé'}), 401
    if not bcrypt.checkpw(password.encode(), user['password_hash'].encode()):
        return jsonify({'error': 'Identifiants incorrects'}), 401
    token = jwt.encode({
        'user_id': user['id'],
        'exp': datetime.datetime.utcnow() + datetime.timedelta(hours=12)
    }, app.config['SECRET_KEY'], algorithm='HS256')
    q("INSERT INTO user_logs (user_id,action) VALUES (?,?)", (user['id'], 'Connexion'), commit=True)
    return jsonify({
        'token': token,
        'user': {
            'id': user['id'], 'nom': user['nom'], 'prenom': user.get('prenom', ''),
            'email': user['email'],
            'role': user['role'],
            'role_m1': user.get('role_m1', 'M1_Non Autorisé'),
            'role_m2': user.get('role_m2', 'M2_Non Autorisé'),
            'role_m3': user.get('role_m3', 'M3_Non Autorisé'),
            'role_m4': user.get('role_m4', 'M4_Non Autorisé'),
            'domaines': json.loads(user.get('domaines','[]')),
            # Required so M3_Prestataire clients can scope their views to the
            # prestataire selected in their profile (needed by dashboards, etc.)
            'prestataire_id': user.get('prestataire_id', ''),
            'must_change_password': user.get('must_change_password', False)
        }
    })


@app.route('/api/auth/logout', methods=['POST'])
@token_required
def api_logout():
    q("INSERT INTO user_logs (user_id,action) VALUES (?,?)",
      (g.current_user['id'], 'Déconnexion'), commit=True)
    return jsonify({'status': 'ok'})


@app.route('/api/auth/me', methods=['GET'])
@token_required
def api_me():
    """Return the full profile of the currently authenticated user.

    The client uses this to hydrate fields (e.g. prestataire_id) that may be
    missing from older login payloads cached in localStorage.
    """
    user = g.current_user or {}
    return jsonify({
        'id': user.get('id'),
        'nom': user.get('nom'),
        'prenom': user.get('prenom', ''),
        'email': user.get('email'),
        'role': user.get('role'),
        'role_m1': user.get('role_m1', 'M1_Non Autorisé'),
        'role_m2': user.get('role_m2', 'M2_Non Autorisé'),
        'role_m3': user.get('role_m3', 'M3_Non Autorisé'),
        'role_m4': user.get('role_m4', 'M4_Non Autorisé'),
        'domaines': json.loads(user.get('domaines', '[]') or '[]'),
        'prestataire_id': user.get('prestataire_id', ''),
    })

@app.route('/api/auth/change-password', methods=['POST'])
@token_required
def change_password():
    data = request.get_json()
    new_pw = data.get('new_password', '')
    if len(new_pw) < 4:
        return jsonify({'error': 'Mot de passe trop court'}), 400
    pw_hash = bcrypt.hashpw(new_pw.encode(), bcrypt.gensalt()).decode()
    q("UPDATE users SET password_hash=?, must_change_password=? WHERE id=?",
      (pw_hash, False, g.current_user['id']), commit=True)
    return jsonify({'status': 'ok'})


# ══════════════════════════════════════
#  AAC Config
# ══════════════════════════════════════

@app.route('/api/aac', methods=['GET'])
@token_required
def get_aac():
    return jsonify(q("SELECT * FROM aac_config WHERE id=1", one=True) or {})

@app.route('/api/aac', methods=['PUT'])
@token_required
@admin_required
def update_aac():
    d = request.get_json()
    q("UPDATE aac_config SET nom=?,sigle=?,bigramme=?,pays=?,ville=?,adresse1=?,adresse2=?,email_admin=?,logo_data=? WHERE id=1",
      (d.get('nom',''),d.get('sigle',''),d.get('bigramme',''),d.get('pays',''),d.get('ville',''),
       d.get('adresse1',''),d.get('adresse2',''),d.get('email_admin',''),d.get('logo_data','')), commit=True)
    return jsonify({'status': 'ok'})


# ══════════════════════════════════════
#  Indices
# ══════════════════════════════════════

@app.route('/api/indices', methods=['GET'])
@token_required
def get_indices():
    rows = q("SELECT cle,valeur FROM indices_config")
    return jsonify({r['cle']:r['valeur'] for r in rows})

@app.route('/api/indices', methods=['PUT'])
@token_required
@admin_required
def update_indices():
    data = request.get_json()
    for k,v in data.items():
        q("UPDATE indices_config SET valeur=? WHERE cle=?", (v, k), commit=True)
    return jsonify({'status': 'ok'})


# Shared CRUD entities
register_crud(app, 'domaines', 'domaines')
register_crud(app, 'secteurs', 'secteurs')
register_crud(app, 'sous_activites', 'sous-activites')
register_crud(app, 'prestataires', 'prestataires')
register_crud(app, 'inspecteurs', 'inspecteurs')
register_crud(app, 'exigences', 'exigences')
register_crud(app, 'types_supervision', 'types-supervision')
register_crud(app, 'organisation', 'organisation')
register_crud(app, 'organisation_assignments', 'organisation-assignments')
register_crud(app, 'organisation_levels', 'organisation-levels')
register_crud(app, 'exec_checklists', 'exec-checklists')
register_crud(app, 'exec_checklist_items', 'exec-checklist-items')
register_crud(app, 'exec_checklist_statuts', 'exec-checklist-statuts')
register_crud(app, 'exec_checklist_sous_themes', 'exec-checklist-sous-themes')
register_crud(app, 'exec_checklist_responses', 'exec-checklist-responses')
register_crud(app, 'modes_supervision', 'modes-supervision')
register_crud(app, 'themes_supervision', 'themes-supervision')
register_crud(app, 'niveaux_qualifications', 'niveaux-qualifications')


# ══════════════════════════════════════
#  EXPORT / IMPORT ENDPOINTS
# ══════════════════════════════════════

EXPORTABLE_TABLES = {
    'organisation': {'cols': ['type', 'sigle', 'libelle', 'parent_id', 'ordre'], 'headers': ['Type', 'Sigle', 'Libellé', 'Parent', 'Ordre']},
    'inspecteurs': {'cols': ['nom', 'prenom', 'numero_inspecteur', 'email', 'telephone', 'specialite', 'niveau_qualification', 'statut'], 'headers': ['Nom', 'Prénom', 'N° Inspecteur', 'Email', 'Téléphone', 'Spécialité', 'Niveau', 'Statut']},
    'exigences': {'cols': ['reference', 'libelle', 'theme', 'domaine_id', 'secteur_id', 'statut'], 'headers': ['Référence', 'Libellé', 'Thème', 'Domaine', 'Secteur', 'Statut']},
    'types_supervision': {'cols': ['type_supervision', 'description', 'duree_standard', 'statut'], 'headers': ['Type', 'Description', 'Durée standard', 'Statut']},
    'modes_supervision': {'cols': ['mode', 'description', 'statut'], 'headers': ['Mode', 'Description', 'Statut']},
    'themes_supervision': {'cols': ['libelle', 'domaine_id', 'secteur_id', 'sous_activite_id', 'description', 'statut'], 'headers': ['Libellé', 'Domaine', 'Secteur', 'Sous-activité', 'Description', 'Statut']},
    'niveaux_qualifications': {'cols': ['libelle', 'ordre', 'statut'], 'headers': ['Libellé', 'Ordre', 'Statut']},
    'domaines': {'cols': ['code', 'nom', 'description'], 'headers': ['Code', 'Nom', 'Description']},
    'secteurs': {'cols': ['code', 'nom', 'domaine_id', 'csn', 'description'], 'headers': ['Code', 'Nom', 'Domaine', 'CSN (mois)', 'Description']},
    'aac': {'cols': ['nom', 'sigle', 'bigramme', 'pays', 'ville', 'adresse1', 'adresse2', 'email_admin'], 'headers': ['Nom', 'Sigle', 'Bigramme', 'Pays', 'Ville', 'Adresse 1', 'Adresse 2', 'Email Admin']},
}

@app.route('/api/export/<table_name>', methods=['GET'])
@token_required
def export_table(table_name):
    fmt = request.args.get('format', 'xlsx')
    if table_name not in EXPORTABLE_TABLES:
        return jsonify({'error': 'Table non exportable'}), 400

    meta = EXPORTABLE_TABLES[table_name]
    rows = q(f"SELECT * FROM {table_name}")

    # Pré-chargement des tables de lookup pour résoudre les clés étrangères en libellés clairs
    # à l'export (ex. theme → libellé du thème, domaine_id → code du domaine, …).
    def _build_lookup(table, label_col):
        try:
            data = q(f"SELECT id, {label_col} FROM {table}")
            return {r['id']: r.get(label_col) or r['id'] for r in data}
        except Exception:
            return {}
    lookups = {
        'domaine_id':       _build_lookup('domaines', 'code'),
        'secteur_id':       _build_lookup('secteurs', 'code'),
        'sous_activite_id': _build_lookup('sous_activites', 'code'),
        'theme':            _build_lookup('themes_supervision', 'libelle'),
        'prestataire_id':   _build_lookup('prestataires', 'nom'),
        'parent_id':        _build_lookup(table_name, 'sigle') if table_name == 'organisation' else {},
    }
    def _cell_value(row, col_name):
        raw = row.get(col_name, '')
        if raw is None:
            return ''
        # Résolution FK : si la colonne est listée et la valeur correspond à un id connu
        lk = lookups.get(col_name)
        if lk and raw in lk:
            return str(lk[raw])
        return str(raw)

    if fmt == 'xlsx':
        wb = Workbook()
        ws = wb.active
        ws.title = table_name
        # Header row with styling
        header_font = Font(bold=True, color="FFFFFF", size=11)
        header_fill = PatternFill(start_color="1a365d", end_color="1a365d", fill_type="solid")
        for col_idx, h in enumerate(meta['headers'], 1):
            cell = ws.cell(row=1, column=col_idx, value=h)
            cell.font = header_font
            cell.fill = header_fill
            cell.alignment = Alignment(horizontal='center')
        # Data rows
        for row_idx, row in enumerate(rows, 2):
            for col_idx, col_name in enumerate(meta['cols'], 1):
                ws.cell(row=row_idx, column=col_idx, value=_cell_value(row, col_name))
        # Auto-width
        for col_idx in range(1, len(meta['headers']) + 1):
            max_len = max(len(str(ws.cell(row=r, column=col_idx).value or '')) for r in range(1, len(rows) + 2))
            ws.column_dimensions[ws.cell(row=1, column=col_idx).column_letter].width = min(max_len + 4, 50)

        buf = io.BytesIO()
        wb.save(buf)
        buf.seek(0)
        return send_file(buf, download_name=f'{table_name}.xlsx', as_attachment=True, mimetype='application/vnd.openxmlformats-officedocument.spreadsheetml.sheet')

    elif fmt == 'pdf':
        pdf = FPDF()
        pdf.add_page('L')  # Landscape for tables
        pdf.set_font('Helvetica', 'B', 14)
        pdf.cell(0, 10, table_name.replace('_', ' ').title(), ln=True, align='C')
        pdf.ln(5)

        # Calculate column widths
        n_cols = len(meta['headers'])
        page_width = pdf.w - 20  # margins
        col_width = page_width / n_cols

        # Header
        pdf.set_font('Helvetica', 'B', 8)
        pdf.set_fill_color(26, 54, 93)
        pdf.set_text_color(255, 255, 255)
        for h in meta['headers']:
            pdf.cell(col_width, 8, h, border=1, fill=True, align='C')
        pdf.ln()

        # Data
        pdf.set_font('Helvetica', '', 7)
        pdf.set_text_color(0, 0, 0)
        for row in rows:
            for col_name in meta['cols']:
                val = _cell_value(row, col_name)[:40]  # Truncate long values
                pdf.cell(col_width, 7, val, border=1)
            pdf.ln()

        buf = io.BytesIO()
        pdf.output(buf)
        buf.seek(0)
        return send_file(buf, download_name=f'{table_name}.pdf', as_attachment=True, mimetype='application/pdf')

    return jsonify({'error': 'Format non supporté'}), 400


@app.route('/api/import/<table_name>', methods=['POST'])
@token_required
@admin_required
def import_table(table_name):
    if table_name not in EXPORTABLE_TABLES:
        return jsonify({'error': 'Table non importable'}), 400

    if 'file' not in request.files:
        return jsonify({'error': 'Aucun fichier fourni'}), 400

    file = request.files['file']
    if not file.filename.endswith('.xlsx'):
        return jsonify({'error': 'Format non supporté. Utilisez .xlsx'}), 400

    meta = EXPORTABLE_TABLES[table_name]
    try:
        wb = load_workbook(file)
        ws = wb.active

        # Read headers from first row
        file_headers = [str(cell.value or '').strip() for cell in ws[1]]

        imported = 0
        errors = []
        for row_idx, row in enumerate(ws.iter_rows(min_row=2, values_only=True), 2):
            if not any(row):  # Skip empty rows
                continue
            data = {}
            for col_idx, col_name in enumerate(meta['cols']):
                if col_idx < len(row):
                    data[col_name] = str(row[col_idx] or '')

            # Generate ID
            item_id = f"{table_name[:3]}_{uuid.uuid4().hex[:8]}"
            data['id'] = item_id

            try:
                cols = list(data.keys())
                placeholders = ','.join(['?' for _ in cols])
                col_names = ','.join(cols)
                q(f"INSERT INTO {table_name} ({col_names}) VALUES ({placeholders})",
                  tuple(data[c] for c in cols), commit=True)
                imported += 1
            except Exception as e:
                errors.append(f"Ligne {row_idx}: {str(e)}")

        return jsonify({'status': 'ok', 'imported': imported, 'errors': errors})
    except Exception as e:
        return jsonify({'error': f'Erreur de lecture: {str(e)}'}), 400


# ══════════════════════════════════════
#  Documents
# ══════════════════════════════════════

@app.route('/api/documents', methods=['GET'])
@token_required
def list_documents():
    return jsonify(q("SELECT id,nom,type,taille,uploaded_by,date_upload FROM documents ORDER BY date_upload DESC"))

@app.route('/api/documents', methods=['POST'])
@token_required
def upload_document():
    did = f"doc_{uuid.uuid4().hex[:8]}"
    if request.content_type and 'multipart/form-data' in request.content_type:
        nom = request.form.get('nom', '')
        doc_type = request.form.get('type', '')
        file = request.files.get('file')
        file_data = ''
        taille = 0
        if file:
            raw = file.read()
            taille = len(raw)
            file_data = base64.b64encode(raw).decode()
        q("INSERT INTO documents (id,nom,type,taille,uploaded_by,data) VALUES (?,?,?,?,?,?)",
          (did, nom, doc_type, taille, g.current_user['id'], file_data), commit=True)
    else:
        d = request.get_json()
        q("INSERT INTO documents (id,nom,type,taille,uploaded_by,data) VALUES (?,?,?,?,?,?)",
          (did, d.get('nom',''), d.get('type',''), d.get('taille',0), g.current_user['id'], d.get('data','')), commit=True)
    return jsonify({'status':'ok','id':did}), 201

@app.route('/api/documents/<item_id>', methods=['GET'])
@token_required
def get_document(item_id):
    doc = q("SELECT * FROM documents WHERE id=?", (item_id,), one=True)
    if not doc:
        return jsonify({'error': 'Non trouvé'}), 404
    return jsonify(doc)

@app.route('/api/documents/<item_id>', methods=['DELETE'])
@token_required
@admin_required
def delete_document(item_id):
    q("DELETE FROM documents WHERE id=?", (item_id,), commit=True)
    return jsonify({'status':'ok'})

@app.route('/api/documents/<item_id>/download', methods=['GET'])
@token_required
def download_document(item_id):
    doc = q("SELECT * FROM documents WHERE id=?", (item_id,), one=True)
    if not doc:
        return jsonify({'error': 'Non trouvé'}), 404
    data = doc.get('data', '')
    if not data:
        return jsonify({'error': 'Pas de fichier'}), 404
    raw = base64.b64decode(data)
    buf = io.BytesIO(raw)
    buf.seek(0)
    ext = (doc.get('type', '') or '').lower()
    mime_map = {'pdf': 'application/pdf', 'xlsx': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
                'docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
                'xls': 'application/vnd.ms-excel', 'doc': 'application/msword',
                'png': 'image/png', 'jpg': 'image/jpeg', 'jpeg': 'image/jpeg'}
    mimetype = mime_map.get(ext, 'application/octet-stream')
    fname = doc.get('nom', 'document')
    if ext and not fname.lower().endswith(f'.{ext}'):
        fname = f"{fname}.{ext}"
    return send_file(buf, mimetype=mimetype, as_attachment=True, download_name=fname)


# ══════════════════════════════════════
#  Users
# ══════════════════════════════════════

@app.route('/api/users', methods=['GET'])
@token_required
@admin_required
def list_users():
    rows = q("SELECT id,nom,nom_utilisateur,prenom,email,role,role_m1,role_m2,role_m3,role_m4,domaines,prestataire_id,categorie,inspecteur_id,actif,must_change_password,temp_password,created_at FROM users")
    for r in rows:
        if isinstance(r.get('domaines'), str):
            try: r['domaines'] = json.loads(r['domaines'])
            except: pass
        r['has_temp_password'] = bool(r.get('temp_password'))
        r.pop('temp_password', None)
        r['logs'] = q("SELECT action,date FROM user_logs WHERE user_id=? ORDER BY date DESC LIMIT 20", (r['id'],))
    return jsonify(rows)

@app.route('/api/users', methods=['POST'])
@token_required
@admin_required
def create_user():
    d = request.get_json()
    uid = f"u_{uuid.uuid4().hex[:8]}"
    temp_pw = uuid.uuid4().hex[:8]
    pw_hash = bcrypt.hashpw(temp_pw.encode(), bcrypt.gensalt()).decode()
    # Generate QR code identifier
    qr_code = f"PESSCO-{uid}-{uuid.uuid4().hex[:6]}"
    q("""INSERT INTO users (id,nom,nom_utilisateur,prenom,email,password_hash,role,role_m1,role_m2,role_m3,role_m4,domaines,prestataire_id,categorie,inspecteur_id,actif,must_change_password,temp_password,qr_code)
         VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)""",
      (uid, d.get('nom',''), d.get('nom_utilisateur', d.get('nom','')), d.get('prenom',''), d.get('email',''), pw_hash, d.get('role','Consultation'),
       d.get('role_m1','M1_Non Autorisé'), d.get('role_m2','M2_Non Autorisé'),
       d.get('role_m3','M3_Non Autorisé'), d.get('role_m4','M4_Non Autorisé'),
       json.dumps(d.get('domaines',[])), d.get('prestataire_id',''),
       d.get('categorie',''), d.get('inspecteur_id',''),
       True, True, temp_pw, qr_code), commit=True)
    return jsonify({'status':'ok','id':uid,'temp_password':temp_pw}), 201

@app.route('/api/users/<user_id>', methods=['PUT'])
@token_required
@admin_required
def update_user(user_id):
    d = request.get_json()
    sets, vals = [], []
    for k,v in d.items():
        if k in ('id','password_hash','logs'): continue
        if k == 'domaines': v = json.dumps(v)
        sets.append(f"{k}=?")
        vals.append(v)
    vals.append(user_id)
    q(f"UPDATE users SET {','.join(sets)} WHERE id=?", tuple(vals), commit=True)
    return jsonify({'status':'ok'})

@app.route('/api/users/<user_id>', methods=['DELETE'])
@token_required
@admin_required
def delete_user(user_id):
    if user_id == g.current_user['id']:
        return jsonify({'error': 'Impossible de supprimer votre propre compte'}), 400
    q("DELETE FROM user_logs WHERE user_id=?", (user_id,), commit=True)
    q("DELETE FROM users WHERE id=?", (user_id,), commit=True)
    return jsonify({'status':'ok'})

@app.route('/api/users/<user_id>/reset-password', methods=['POST'])
@token_required
@admin_required
def reset_user_password(user_id):
    new_pw = uuid.uuid4().hex[:8]
    pw_hash = bcrypt.hashpw(new_pw.encode(), bcrypt.gensalt()).decode()
    q("UPDATE users SET password_hash=?, must_change_password=?, temp_password=? WHERE id=?",
      (pw_hash, True, new_pw, user_id), commit=True)
    q("INSERT INTO user_logs (user_id,action) VALUES (?,?)",
      (user_id, f"Password reset by {g.current_user['nom']}"), commit=True)
    user = q("SELECT nom,email FROM users WHERE id=?", (user_id,), one=True)
    return jsonify({'status':'ok','new_password':new_pw,'email':user.get('email','') if user else ''})

@app.route('/api/users/<user_id>/reveal-password', methods=['POST'])
@token_required
@admin_required
def reveal_user_password(user_id):
    d = request.get_json() or {}
    admin_pw = d.get('admin_password', '')
    if not admin_pw:
        return jsonify({'error': 'Mot de passe administrateur requis'}), 400
    admin = q("SELECT password_hash FROM users WHERE id=?", (g.current_user['id'],), one=True)
    if not admin or not bcrypt.checkpw(admin_pw.encode(), admin['password_hash'].encode()):
        return jsonify({'error': 'Mot de passe administrateur incorrect'}), 403
    user = q("SELECT temp_password FROM users WHERE id=?", (user_id,), one=True)
    if not user or not user.get('temp_password'):
        return jsonify({'error': 'Aucun mot de passe temporaire disponible'}), 404
    return jsonify({'temp_password': user['temp_password']})


# ══════════════════════════════════════
#  Profile API
# ══════════════════════════════════════

@app.route('/api/profile', methods=['GET'])
@token_required
def get_profile():
    """Get current user's profile"""
    user = q("SELECT id,nom,prenom,email,role,role_m1,role_m2,role_m3,role_m4,domaines,photo,administration,direction,service,division,fonction,niveau_qualification,signature_data,qr_code,created_at FROM users WHERE id=?",
             (g.current_user['id'],), one=True)
    if user and isinstance(user.get('domaines'), str):
        try: user['domaines'] = json.loads(user['domaines'])
        except: pass
    return jsonify(user or {})

@app.route('/api/profile/<user_id>', methods=['GET'])
@token_required
@admin_required
def get_user_profile(user_id):
    """Admin: get any user's profile"""
    user = q("SELECT id,nom,prenom,email,role,role_m1,role_m2,role_m3,role_m4,domaines,photo,administration,direction,service,division,fonction,niveau_qualification,signature_data,qr_code,created_at FROM users WHERE id=?",
             (user_id,), one=True)
    if user and isinstance(user.get('domaines'), str):
        try: user['domaines'] = json.loads(user['domaines'])
        except: pass
    return jsonify(user or {})

@app.route('/api/profile/verify-password', methods=['POST'])
@token_required
def verify_profile_password():
    """Vérifie le mot de passe de l'utilisateur courant — utilisé pour déverrouiller
    l'édition du profil sans encore enregistrer les modifications."""
    d = request.get_json() or {}
    password = d.get('password', '')
    if not password:
        return jsonify({'ok': False, 'error': 'Mot de passe requis'}), 400
    if not bcrypt.checkpw(password.encode(), g.current_user['password_hash'].encode()):
        return jsonify({'ok': False, 'error': 'Mot de passe incorrect'}), 403
    return jsonify({'ok': True})


@app.route('/api/profile', methods=['PUT'])
@token_required
def update_profile():
    """Update current user's profile (password confirmation required)"""
    d = request.get_json()
    # Verify password
    password = d.get('password', '')
    if not password:
        return jsonify({'error': 'Mot de passe requis pour enregistrer les modifications'}), 400
    if not bcrypt.checkpw(password.encode(), g.current_user['password_hash'].encode()):
        return jsonify({'error': 'Mot de passe incorrect'}), 403
    # Fields user can modify (NOT email, NOT domaines)
    allowed = ['nom', 'prenom', 'photo', 'administration', 'direction', 'service', 'division', 'fonction', 'niveau_qualification', 'signature_data']
    sets, vals = [], []
    for k in allowed:
        if k in d:
            sets.append(f"{k}=?")
            vals.append(d[k])
    if not sets:
        return jsonify({'error': 'Aucune modification'}), 400
    vals.append(g.current_user['id'])
    q(f"UPDATE users SET {','.join(sets)} WHERE id=?", tuple(vals), commit=True)
    return jsonify({'status': 'ok'})


# ══════════════════════════════════════
#  Dashboard stats (shared)
# ══════════════════════════════════════

@app.route('/api/stats', methods=['GET'])
@token_required
def get_stats():
    evals = q("SELECT * FROM evaluations WHERE statut='valide'")
    prestataires = q("SELECT * FROM prestataires WHERE actif=1")
    domaines = q("SELECT * FROM domaines WHERE actif=1")
    return jsonify({
        'total_evaluations': len(evals),
        'total_prestataires': len(prestataires),
        'total_domaines': len(domaines),
        'evaluations_validees': len([e for e in evals if e.get('statut') == 'valide'])
    })


# ══════════════════════════════════════
#  Shared Inter-Module Endpoints
# ══════════════════════════════════════

@app.route('/api/shared/risk-profiles', methods=['GET'])
@token_required
def shared_risk_profiles():
    """Latest validated risk profiles per prestataire - for use by other modules."""
    evals = q("SELECT * FROM evaluations WHERE statut='valide'")
    latest = {}
    for ev in evals:
        for f in ('resultats',):
            if isinstance(ev.get(f), str):
                try: ev[f] = json.loads(ev[f])
                except: pass
        k = ev.get('prestataire_id')
        ev_date = ev.get('date_validation') or ev.get('date', '')
        cur_date = (latest[k].get('date_validation') or latest[k].get('date', '')) if k in latest else ''
        if k not in latest or ev_date > cur_date:
            latest[k] = ev
    profiles = []
    for pid, ev in latest.items():
        g_res = ev.get('resultats', {}).get('global', {})
        risk = g_res.get('globalRisk', {})
        profiles.append({
            'prestataire_id': pid,
            'evaluation_id': ev['id'],
            'date': ev.get('date', ''),
            'date_validation': ev.get('date_validation', ''),
            'risk_label': risk.get('label', '-'),
            'risk_level': risk.get('risk', '-'),
            'csrbo': g_res.get('csrbo', 0),
            'csn_mod': risk.get('csnMod', 1)
        })
    return jsonify(profiles)


# ══════════════════════════════════════
#  REGISTER MODULE BLUEPRINTS
# ══════════════════════════════════════

from modules.profil_risque.routes import profil_risque_bp
app.register_blueprint(profil_risque_bp, url_prefix='/api/m/profil-risque')

from modules.planification.routes import planification_bp
app.register_blueprint(planification_bp, url_prefix='/api/m/planification')

from modules.execution.routes import execution_bp
app.register_blueprint(execution_bp, url_prefix='/api/m/execution')
from modules.suivi.routes import suivi_bp
app.register_blueprint(suivi_bp, url_prefix='/api/m/suivi')


# ══════════════════════════════════════
#  INIT & RUN
# ══════════════════════════════════════

with app.app_context():
    init_db()

if __name__ == '__main__':
    _debug = os.environ.get('FLASK_ENV') == 'development'
    app.run(host='0.0.0.0', port=int(os.environ.get('PORT', 5050)), debug=_debug)

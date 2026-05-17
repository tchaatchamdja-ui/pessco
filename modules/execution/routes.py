"""
Module Execution de la Surveillance - Blueprint Flask
Routes: plans valides, notifications, echanges, dossiers, constatations (FNC), rapports, dashboard
"""
import json, uuid, datetime, os, io
from flask import Blueprint, request, jsonify, g, send_file
import bcrypt
import sys
from openpyxl import Workbook, load_workbook
from openpyxl.styles import Font, PatternFill, Alignment
from openpyxl.utils import get_column_letter
from openpyxl.worksheet.datavalidation import DataValidation

# Import from core (avoids circular import with app)
sys.path.insert(0, os.path.join(os.path.dirname(__file__), '..', '..'))
from core import q, token_required, admin_required

execution_bp = Blueprint('execution', __name__)

UPLOAD_DIR = os.path.join(os.path.dirname(__file__), '..', '..', 'uploads', 'execution')


# ══════════════════════════════════════
#  Helper: user M3 role
# ══════════════════════════════════════

def _user_m3_role():
    """Get current user's M3 role (Execution module role)."""
    return (g.current_user.get('role_m3') or 'M3_Non Autorisé')


def _can_validate():
    return _user_m3_role() in ('M3_Validateur', 'M3_Administrateur')


def _can_contribute():
    # Prestataires (postulants) can also contribute to PAC fields on the constatations they own.
    return _user_m3_role() in ('M3_Contributeur', 'M3_Validateur', 'M3_Administrateur', 'M3_Prestataire')


def _is_admin():
    return _user_m3_role() == 'M3_Administrateur'


def _is_prestataire():
    return _user_m3_role() == 'M3_Prestataire'


def _serialize_eval(val):
    """Serialize evaluation data to JSON string (or None)."""
    if val is None:
        return None
    if isinstance(val, (dict, list)):
        return json.dumps(val)
    return val


def _parse_json_fields(row, fields):
    """Parse JSON string fields in a row dict."""
    if not row:
        return row
    for f in fields:
        val = row.get(f)
        if val and isinstance(val, str):
            try:
                row[f] = json.loads(val)
            except (json.JSONDecodeError, TypeError):
                pass
    return row


def _next_ref(prefix, table, column='reference'):
    """Generate next sequential reference like PREFIX-YEAR-001."""
    year = datetime.datetime.now().year
    pattern = f"{prefix}-{year}-%"
    last = q(f"SELECT {column} FROM {table} WHERE {column} LIKE ? ORDER BY {column} DESC LIMIT 1",
             (pattern,), one=True)
    if last and last.get(column):
        parts = last[column].split('-')
        try:
            seq = int(parts[-1]) + 1
        except (ValueError, IndexError):
            seq = 1
    else:
        seq = 1
    return f"{prefix}-{year}-{seq:03d}"


# ══════════════════════════════════════
#  Plans Validés (from planification)
# ══════════════════════════════════════

@execution_bp.route('/plans-valides', methods=['GET'])
@token_required
def list_plans_valides():
    """Get all validated plans from planification module.

    For M3_Prestataire users, only activities for their own prestataire are returned.

    For amended plans, activities whose *original* (parent_activite_id) have
    already been triggered on a previous version of the plan (i.e. there is a
    row in exec_notifications referencing them) are excluded from sync.
    The endpoint also returns those excluded rows on each plan under
    `excluded_activites` so the UI can display a red alert listing them.
    """
    prest_scope = None
    if _is_prestataire():
        prest_scope = g.current_user.get('prestataire_id') or ''
        if not prest_scope:
            return jsonify([])

    # Pre-load the set of activity ids that already have a notification in Module 3.
    notif_rows = q("SELECT DISTINCT activite_id FROM exec_notifications WHERE activite_id IS NOT NULL AND activite_id != ''")
    triggered_ids = {r['activite_id'] for r in notif_rows}

    plans = q("SELECT * FROM plans_annuels WHERE statut='valide' ORDER BY annee DESC, date_creation DESC")
    result = []
    for p in plans:
        if prest_scope:
            acts = q("""SELECT a.*, pr.nom as prestataire_nom, pr.trigramme as prestataire_code,
                                ts.type_supervision as type_supervision
                         FROM activites_planifiees a
                         LEFT JOIN prestataires pr ON a.prestataire_id = pr.id
                         LEFT JOIN types_supervision ts ON a.type_supervision_id = ts.id
                         WHERE a.plan_id=? AND a.prestataire_id=?
                         ORDER BY a.ordre, a.date_debut""", (p['id'], prest_scope))
        else:
            acts = q("""SELECT a.*, pr.nom as prestataire_nom, pr.trigramme as prestataire_code,
                                ts.type_supervision as type_supervision
                         FROM activites_planifiees a
                         LEFT JOIN prestataires pr ON a.prestataire_id = pr.id
                         LEFT JOIN types_supervision ts ON a.type_supervision_id = ts.id
                         WHERE a.plan_id=?
                         ORDER BY a.ordre, a.date_debut""", (p['id'],))

        # Split: keep activities that are NOT already triggered on a previous version,
        # exclude the rest and surface them for UI display.
        kept_acts = []
        excluded_acts = []
        for a in acts:
            parent_id = a.get('parent_activite_id') or ''
            # Check the activity itself OR its parent ancestor for a notification.
            if (a.get('id') in triggered_ids) or (parent_id and parent_id in triggered_ids):
                excluded_acts.append({
                    'id': a.get('id'),
                    'parent_activite_id': parent_id,
                    'reference': a.get('reference') or a.get('titre') or a.get('objet') or a.get('id'),
                    'titre': a.get('titre') or a.get('objet') or '',
                    'prestataire_nom': a.get('prestataire_nom') or '',
                    'date_debut': a.get('date_debut') or '',
                    'date_fin': a.get('date_fin') or '',
                })
            else:
                kept_acts.append(a)

        # Skip plans that have no remaining activities for this prestataire
        if prest_scope and not kept_acts and not excluded_acts:
            continue
        p['nb_activites'] = len(kept_acts)
        p['activites'] = kept_acts
        p['excluded_activites'] = excluded_acts
        result.append(p)
    return jsonify(result)


@execution_bp.route('/plans-valides/<plan_id>/activites', methods=['GET'])
@token_required
def list_plan_activites(plan_id):
    """Get all activities for a specific validated plan with full details."""
    plan = q("SELECT * FROM plans_annuels WHERE id=? AND statut='valide'", (plan_id,), one=True)
    if not plan:
        return jsonify({'error': 'Plan validé non trouvé'}), 404
    acts = q("""SELECT a.*, pr.nom as prestataire_nom, pr.trigramme as prestataire_code,
                       s.nom as secteur_nom, ts.type_supervision as type_supervision
                FROM activites_planifiees a
                LEFT JOIN prestataires pr ON a.prestataire_id = pr.id
                LEFT JOIN secteurs s ON a.secteur_id = s.id
                LEFT JOIN types_supervision ts ON a.type_supervision_id = ts.id
                WHERE a.plan_id=?
                ORDER BY a.ordre, a.date_debut""", (plan_id,))
    json_fields = ['inspecteurs', 'exigences', 'themes_couverts', 'sous_activite_ids']
    for a in acts:
        _parse_json_fields(a, json_fields)
    return jsonify(acts)


# ══════════════════════════════════════
#  Notifications CRUD
# ══════════════════════════════════════

@execution_bp.route('/notifications', methods=['GET'])
@token_required
def list_notifications():
    """List all notifications with optional filters."""
    statut = request.args.get('statut')
    prestataire = request.args.get('prestataire_id')
    sql = "SELECT n.*, n.objet_activite as objet, pr.nom as prestataire_nom FROM exec_notifications n LEFT JOIN prestataires pr ON n.prestataire_id = pr.id WHERE 1=1"
    params = []
    # Prestataires only see notifications addressed to their own prestataire and
    # only those that have been sent out (statut='envoye' or later).
    if _is_prestataire():
        scoped_pid = g.current_user.get('prestataire_id') or ''
        if not scoped_pid:
            return jsonify([])
        sql += " AND n.prestataire_id=? AND n.statut='envoye'"
        params.append(scoped_pid)
    if statut:
        sql += " AND n.statut=?"
        params.append(statut)
    if prestataire:
        sql += " AND n.prestataire_id=?"
        params.append(prestataire)
    sql += " ORDER BY n.date_creation DESC"
    rows = q(sql, tuple(params))
    json_fields = ['programme', 'equipe', 'pieces_jointes']
    for r in rows:
        _parse_json_fields(r, json_fields)
    return jsonify(rows)


@execution_bp.route('/notifications/<notif_id>', methods=['GET'])
@token_required
def get_notification(notif_id):
    """Get a single notification with all details.

    M3_Prestataire users may only fetch notifications addressed to their own
    prestataire and only once they have been sent (statut='envoye' or later).
    """
    row = q("""SELECT n.*, n.objet_activite as objet,
                       n.nature_activite as type_supervision,
                       n.date_activite as date_debut_prevue,
                       n.date_fin_effective as date_fin_prevue,
                       n.lieu_activite as lieu,
                       n.perimetre_activite as perimetre,
                       n.prestataire_responsable_fonction as fonction_responsable,
                       n.prestataire_dirigeant_nom as nom_responsable,
                       n.prestataire_interlocuteur as interlocuteur,
                       n.interlocuteur_nom,
                       n.interlocuteur_email,
                       n.date_edition as date_signature,
                       n.equipe_membres as equipe,
                       pr.nom as prestataire_nom, pr.trigramme as prestataire_code
               FROM exec_notifications n
               LEFT JOIN prestataires pr ON n.prestataire_id = pr.id
               WHERE n.id=?""", (notif_id,), one=True)
    if not row:
        return jsonify({'error': 'Notification non trouvée'}), 404
    if _is_prestataire():
        scoped_pid = g.current_user.get('prestataire_id') or ''
        if (row.get('prestataire_id') or '') != scoped_pid or row.get('statut') not in ('envoye', 'acte', 'cloture'):
            return jsonify({'error': 'Non autorisé'}), 403
    _parse_json_fields(row, ['programme', 'equipe', 'equipe_membres', 'pieces_jointes'])
    return jsonify(row)


@execution_bp.route('/notifications', methods=['POST'])
@token_required
def create_notification():
    """Create a notification from activity data."""
    if not _can_contribute():
        return jsonify({'error': 'Non autorisé'}), 403
    data = request.get_json()
    notif_id = f"notif_{uuid.uuid4().hex[:8]}"
    reference = _next_ref('NOTIF', 'exec_notifications')
    now = datetime.datetime.now().isoformat()
    q("""INSERT INTO exec_notifications
         (id, reference, activite_id, plan_id, prestataire_id,
          objet_activite, nature_activite, date_activite, date_fin_effective, lieu_activite,
          perimetre_activite, programme, equipe_membres,
          prestataire_responsable_fonction, prestataire_dirigeant_nom, prestataire_interlocuteur,
          interlocuteur_nom, interlocuteur_email,
          referentiels, documents_requis, fait_a, date_edition, signataire,
          secteur_id, statut, created_by, date_creation)
         VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)""",
      (notif_id, reference, data.get('activite_id', ''), data.get('plan_id', ''),
       data.get('prestataire_id', ''),
       data.get('objet', data.get('objet_activite', '')),
       data.get('type_supervision', data.get('nature_activite', '')),
       data.get('date_debut_prevue', data.get('date_activite', '')),
       data.get('date_fin_prevue', data.get('date_fin_effective', '')),
       data.get('lieu', data.get('lieu_activite', '')),
       data.get('perimetre', data.get('perimetre_activite', '')),
       json.dumps(data.get('programme', [])),
       json.dumps(data.get('equipe', data.get('equipe_membres', []))),
       data.get('fonction_responsable', ''),
       data.get('nom_responsable', data.get('dirigeant', '')),
       data.get('interlocuteur', ''),
       data.get('interlocuteur_nom', ''),
       data.get('interlocuteur_email', ''),
       data.get('referentiels', ''),
       data.get('documents_requis', ''),
       data.get('fait_a', ''),
       data.get('date_signature', ''),
       data.get('signataire', ''),
       data.get('secteur_id', ''),
       'brouillon', g.current_user['id'], now), commit=True)
    return jsonify({'status': 'ok', 'id': notif_id, 'reference': reference}), 201


@execution_bp.route('/notifications/<notif_id>', methods=['PUT'])
@token_required
def update_notification(notif_id):
    """Update notification fields."""
    if not _can_contribute():
        return jsonify({'error': 'Non autorisé'}), 403
    data = request.get_json()
    # Map frontend field names to DB column names
    field_map = {
        'objet': 'objet_activite',
        'type_supervision': 'nature_activite',
        'date_debut_prevue': 'date_activite',
        'date_fin_prevue': 'date_fin_effective',
        'lieu': 'lieu_activite',
        'perimetre': 'perimetre_activite',
        'date_signature': 'date_edition',
        'equipe': 'equipe_membres',
        'fonction_responsable': 'prestataire_responsable_fonction',
        'nom_responsable': 'prestataire_dirigeant_nom',
        'interlocuteur': 'prestataire_interlocuteur'
    }
    mapped = {}
    for k, v in data.items():
        db_key = field_map.get(k, k)
        mapped[db_key] = v
    data = mapped
    # Serialize JSON fields
    for jf in ('programme', 'equipe_membres'):
        if jf in data and isinstance(data[jf], (list, dict)):
            data[jf] = json.dumps(data[jf])
    skip = ('id', 'reference', 'activite_id', 'plan_id')
    sets = ', '.join([f"{k}=?" for k in data.keys() if k not in skip])
    vals = [v for k, v in data.items() if k not in skip]
    if not sets:
        return jsonify({'error': 'Aucun champ à mettre à jour'}), 400
    vals.append(notif_id)
    q(f"UPDATE exec_notifications SET {sets} WHERE id=?", tuple(vals), commit=True)
    return jsonify({'status': 'ok'})


@execution_bp.route('/notifications/<notif_id>/submit', methods=['PUT'])
@token_required
def submit_notification(notif_id):
    """Submit notification for internal validation (brouillon -> soumis)."""
    if not _can_contribute():
        return jsonify({'error': 'Non autorisé'}), 403
    notif = q("SELECT * FROM exec_notifications WHERE id=?", (notif_id,), one=True)
    if not notif:
        return jsonify({'error': 'Notification non trouvée'}), 404
    if notif['statut'] != 'brouillon':
        return jsonify({'error': 'Seule une notification en brouillon peut être soumise'}), 400
    data = request.get_json() or {}
    now = datetime.datetime.now().isoformat()
    validator_id = data.get('validateur_id', '')
    q("UPDATE exec_notifications SET statut='soumis', date_soumission=?, validateur_id=? WHERE id=?",
      (now, validator_id, notif_id), commit=True)
    return jsonify({'status': 'ok', 'statut': 'soumis'})


@execution_bp.route('/notifications/<notif_id>/validate', methods=['PUT'])
@token_required
def validate_notification(notif_id):
    """Validate notification (soumis -> valide)."""
    if not _can_validate():
        return jsonify({'error': 'Non autorisé à valider'}), 403
    notif = q("SELECT * FROM exec_notifications WHERE id=?", (notif_id,), one=True)
    if not notif:
        return jsonify({'error': 'Notification non trouvée'}), 404
    if notif['statut'] != 'soumis':
        return jsonify({'error': 'Seule une notification soumise peut être validée'}), 400
    now = datetime.datetime.now().isoformat()
    q("UPDATE exec_notifications SET statut='valide', validateur_id=?, date_validation=? WHERE id=?",
      (g.current_user['id'], now, notif_id), commit=True)
    return jsonify({'status': 'ok', 'statut': 'valide'})


@execution_bp.route('/notifications/<notif_id>/reject', methods=['PUT'])
@token_required
def reject_notification(notif_id):
    """Reject notification (soumis -> rejete)."""
    if not _can_validate():
        return jsonify({'error': 'Non autorisé à rejeter'}), 403
    notif = q("SELECT * FROM exec_notifications WHERE id=?", (notif_id,), one=True)
    if not notif:
        return jsonify({'error': 'Notification non trouvée'}), 404
    if notif['statut'] != 'soumis':
        return jsonify({'error': 'Seule une notification soumise peut être rejetée'}), 400
    data = request.get_json() or {}
    now = datetime.datetime.now().isoformat()
    q("UPDATE exec_notifications SET statut='brouillon', motif_rejet=?, date_rejet=? WHERE id=?",
      (data.get('motif', ''), now, notif_id), commit=True)
    return jsonify({'status': 'ok', 'statut': 'brouillon'})


@execution_bp.route('/notifications/<notif_id>/send', methods=['PUT'])
@token_required
def send_notification(notif_id):
    """Send notification to operator (valide -> envoye)."""
    if not _can_contribute():
        return jsonify({'error': 'Non autorisé'}), 403
    notif = q("SELECT * FROM exec_notifications WHERE id=?", (notif_id,), one=True)
    if not notif:
        return jsonify({'error': 'Notification non trouvée'}), 404
    if notif['statut'] != 'valide':
        return jsonify({'error': 'Seule une notification validée peut être envoyée'}), 400
    now = datetime.datetime.now().isoformat()
    q("UPDATE exec_notifications SET statut='envoye', date_envoi=? WHERE id=?", (now, notif_id), commit=True)
    return jsonify({'status': 'ok', 'statut': 'envoye'})


@execution_bp.route('/notifications/<notif_id>', methods=['DELETE'])
@token_required
def delete_notification(notif_id):
    """Delete a notification draft (only brouillon status, by creator)."""
    notif = q("SELECT * FROM exec_notifications WHERE id=?", (notif_id,), one=True)
    if not notif:
        return jsonify({'error': 'Notification non trouvée'}), 404
    if notif['statut'] != 'brouillon':
        return jsonify({'error': 'Seul un brouillon peut être supprimé'}), 400
    if notif['created_by'] != g.current_user['id'] and not _is_admin():
        return jsonify({'error': 'Seul l\'initiateur peut supprimer ce brouillon'}), 403
    q("DELETE FROM exec_echanges WHERE notification_id=?", (notif_id,), commit=True)
    q("DELETE FROM exec_notifications WHERE id=?", (notif_id,), commit=True)
    return jsonify({'status': 'ok'})


@execution_bp.route('/notifications/<notif_id>/cancel', methods=['PUT'])
@token_required
def cancel_notification(notif_id):
    """Cancel a notification (any status except brouillon) -> brouillon."""
    if not _can_contribute():
        return jsonify({'error': 'Non autorisé'}), 403
    notif = q("SELECT * FROM exec_notifications WHERE id=?", (notif_id,), one=True)
    if not notif:
        return jsonify({'error': 'Notification non trouvée'}), 404
    data = request.get_json() or {}
    now = datetime.datetime.now().isoformat()
    q("UPDATE exec_notifications SET statut='brouillon', motif_rejet=?, date_rejet=? WHERE id=?",
      (data.get('motif', 'Annulation'), now, notif_id), commit=True)
    return jsonify({'status': 'ok', 'statut': 'brouillon'})


# ══════════════════════════════════════
#  Échanges (négociation)
# ══════════════════════════════════════

@execution_bp.route('/notifications/<notif_id>/echanges', methods=['GET'])
@token_required
def list_echanges(notif_id):
    """List exchanges for a notification."""
    rows = q("""SELECT e.*, u.nom as auteur_nom, u.prenom as auteur_prenom
                FROM exec_echanges e
                LEFT JOIN users u ON e.auteur_id = u.id
                WHERE e.notification_id=?
                ORDER BY e.date_creation ASC""", (notif_id,))
    for r in rows:
        _parse_json_fields(r, ['pieces_jointes'])
    return jsonify(rows)


@execution_bp.route('/notifications/<notif_id>/echanges', methods=['POST'])
@token_required
def create_echange(notif_id):
    """Add exchange message to a notification."""
    if not _can_contribute():
        return jsonify({'error': 'Non autorisé'}), 403
    notif = q("SELECT * FROM exec_notifications WHERE id=?", (notif_id,), one=True)
    if not notif:
        return jsonify({'error': 'Notification non trouvée'}), 404
    data = request.get_json()
    ech_id = f"ech_{uuid.uuid4().hex[:8]}"
    now = datetime.datetime.now().isoformat()
    q("""INSERT INTO exec_echanges
         (id, notification_id, auteur_id, type_message, contenu, pieces_jointes, date_creation)
         VALUES (?,?,?,?,?,?,?)""",
      (ech_id, notif_id, g.current_user['id'],
       data.get('type_message', 'message'),
       data.get('contenu', ''),
       json.dumps(data.get('pieces_jointes', [])),
       now), commit=True)
    return jsonify({'status': 'ok', 'id': ech_id}), 201


@execution_bp.route('/notifications/<notif_id>/validate-accord', methods=['PUT'])
@token_required
def validate_accord(notif_id):
    """Validate agreement and update dates (envoye -> acte).

    Reserved for AAC users — M3_Prestataire accounts can only consult the
    accord fields, never validate them.
    """
    if _is_prestataire():
        return jsonify({'error': "Action reservee a l'AAC"}), 403
    if not _can_contribute():
        return jsonify({'error': 'Non autorisé'}), 403
    notif = q("SELECT * FROM exec_notifications WHERE id=?", (notif_id,), one=True)
    if not notif:
        return jsonify({'error': 'Notification non trouvée'}), 404
    if notif['statut'] != 'envoye':
        return jsonify({'error': "Seule une notification envoyée peut passer en 'acté'"}), 400
    data = request.get_json() or {}
    now = datetime.datetime.now().isoformat()

    # Generate ACT reference: ACT-Etat-Domaine-Année-numéro
    aac = q("SELECT * FROM aac_config LIMIT 1", one=True) or {}
    etat = (aac.get('pays') or aac.get('etat') or 'XX')[:3].upper()
    # Get domaine from prestataire -> secteur -> domaine
    prest = q("SELECT p.*, s.domaine_id FROM prestataires p LEFT JOIN secteurs s ON p.secteur_id = s.id WHERE p.id=?",
              (notif.get('prestataire_id', ''),), one=True) or {}
    domaine_code = ''
    if prest.get('domaine_id'):
        dom = q("SELECT code FROM domaines WHERE id=?", (prest['domaine_id'],), one=True)
        domaine_code = (dom.get('code', '') if dom else '')[:3].upper()
    elif notif.get('secteur_id'):
        sec = q("SELECT s.domaine_id, d.code FROM secteurs s LEFT JOIN domaines d ON s.domaine_id=d.id WHERE s.id=?",
                (notif['secteur_id'],), one=True)
        domaine_code = (sec.get('code', '') if sec else '')[:3].upper()
    act_ref = _next_ref(f"ACT-{etat}-{domaine_code}", 'exec_notifications', 'reference_activite')

    date_debut = data.get('date_debut_effective', notif.get('date_activite', ''))
    date_fin = data.get('date_fin_effective', '')
    q("""UPDATE exec_notifications SET statut='acte',
         date_debut_effective=?, date_fin_effective=?, date_accord=?, reference_activite=?,
         perimetre_valide=?
         WHERE id=?""",
      (date_debut, date_fin, now, act_ref,
       data.get('perimetre_valide', notif.get('perimetre_activite', '')),
       notif_id), commit=True)

    # Auto-create dossier (workflow step: realisation active; notification step pre-closed)
    dossier_id = f"dossier_{uuid.uuid4().hex[:8]}"
    dossier_ref = _next_ref('DOSS', 'exec_dossiers', 'reference')
    # Prefill Réalisation fields from notification (keep as JSON for structured display)
    real_equipe = notif.get('equipe_membres', '[]') or '[]'
    real_activite = notif.get('objet_activite', '') or ''
    real_programme = notif.get('programme', '[]') or '[]'
    q("""INSERT INTO exec_dossiers
         (id, reference, notification_id, prestataire_id,
          date_debut_execution, date_fin_execution, equipe, checklists, annexes,
          introduction, statut, current_step,
          realisation_equipe, realisation_activite, realisation_programme,
          date_maj, created_by, date_creation)
         VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)""",
      (dossier_id, dossier_ref, notif_id, notif.get('prestataire_id', ''),
       date_debut, date_fin,
       json.dumps([]), json.dumps([]), json.dumps([]),
       '', 'ouvert', 'realisation',
       real_equipe, real_activite, real_programme,
       now, g.current_user['id'], now), commit=True)

    return jsonify({'status': 'ok', 'statut': 'acte', 'reference_activite': act_ref,
                    'dossier_id': dossier_id, 'dossier_ref': dossier_ref})


# ══════════════════════════════════════
#  Dossiers d'exécution
# ══════════════════════════════════════

@execution_bp.route('/dossiers', methods=['GET'])
@token_required
def list_dossiers():
    """List all execution dossiers."""
    statut = request.args.get('statut')
    sql = """SELECT d.*, n.reference as notification_ref, n.objet_activite as notification_objet,
                    n.secteur_id as secteur_id, n.date_fin_effective,
                    pr.nom as prestataire_nom
             FROM exec_dossiers d
             LEFT JOIN exec_notifications n ON d.notification_id = n.id
             LEFT JOIN prestataires pr ON d.prestataire_id = pr.id
             WHERE 1=1"""
    params = []
    # Data scoping for M3_Prestataire — they only see their own dossiers,
    # and only those that are closed (visible once inspection is finished).
    if _is_prestataire():
        scoped_pid = g.current_user.get('prestataire_id') or ''
        if not scoped_pid:
            return jsonify([])
        sql += " AND d.prestataire_id=? AND d.statut='cloture'"
        params.append(scoped_pid)
    if statut:
        sql += " AND d.statut=?"
        params.append(statut)
    sql += " ORDER BY d.date_creation DESC"
    rows = q(sql, tuple(params))
    json_fields = ['checklists', 'equipe', 'annexes']
    for r in rows:
        _parse_json_fields(r, json_fields)
    return jsonify(rows)


@execution_bp.route('/dossiers/<dossier_id>', methods=['GET'])
@token_required
def get_dossier(dossier_id):
    """Get dossier with full details."""
    row = q("""SELECT d.*, n.reference as notification_ref, n.objet_activite as notification_objet,
                      n.perimetre_activite as notif_perimetre, n.perimetre_valide as notif_perimetre_valide,
                      n.referentiels as notif_referentiels, n.documents_requis as notif_documents_requis,
                      n.equipe_membres as notif_equipe, n.date_debut_effective as notif_date_debut,
                      n.date_fin_effective as notif_date_fin, n.reference as notif_reference,
                      n.nature_activite as notif_nature, n.lieu_activite as notif_lieu,
                      n.programme as notif_programme,
                      n.prestataire_designation as notif_prestataire_designation,
                      n.prestataire_responsable_fonction as notif_fonction_responsable,
                      n.prestataire_dirigeant_nom as notif_nom_responsable,
                      n.prestataire_interlocuteur as notif_interlocuteur,
                      n.interlocuteur_nom as notif_interlocuteur_nom,
                      n.interlocuteur_email as notif_interlocuteur_email,
                      n.fait_a as notif_fait_a, n.date_edition as notif_date_edition,
                      n.signataire as notif_signataire, n.reference_activite as notif_reference_activite,
                      n.secteur_id as notif_secteur_id,
                      pr.nom as prestataire_nom, pr.trigramme as prestataire_code
               FROM exec_dossiers d
               LEFT JOIN exec_notifications n ON d.notification_id = n.id
               LEFT JOIN prestataires pr ON d.prestataire_id = pr.id
               WHERE d.id=?""", (dossier_id,), one=True)
    if not row:
        return jsonify({'error': 'Dossier non trouvé'}), 404
    _parse_json_fields(row, ['checklists', 'equipe', 'annexes', 'notif_programme',
                              'realisation_equipe', 'realisation_programme'])
    # Attach constatations
    row['constatations'] = q("SELECT * FROM exec_constatations WHERE dossier_id=? ORDER BY date_creation DESC",
                             (dossier_id,))
    for c in row['constatations']:
        _parse_json_fields(c, ['preuves_constatation', 'actions_correctives'])
    # Attach rapports
    row['rapports'] = q("SELECT * FROM exec_rapports WHERE dossier_id=? ORDER BY date_creation DESC",
                        (dossier_id,))
    for rap in row['rapports']:
        _parse_json_fields(rap, ['annexes'])
    # Keep single rapport for backward compat
    row['rapport'] = row['rapports'][0] if row['rapports'] else None
    return jsonify(row)


@execution_bp.route('/dossiers', methods=['POST'])
@token_required
def create_dossier():
    """Create execution dossier from a notification with statut='acte'."""
    if not _can_contribute():
        return jsonify({'error': 'Non autorisé'}), 403
    data = request.get_json()
    notif_id = data.get('notification_id', '')
    # Verify notification is in 'acte' status
    notif = q("SELECT * FROM exec_notifications WHERE id=?", (notif_id,), one=True)
    if not notif:
        return jsonify({'error': 'Notification non trouvée'}), 404
    if notif.get('statut') not in ('envoye', 'acte'):
        return jsonify({'error': "La notification doit être au statut 'envoyé' ou 'acté'"}), 400
    dossier_id = f"dossier_{uuid.uuid4().hex[:8]}"
    dossier_ref = _next_ref('DOSS', 'exec_dossiers', 'reference')
    now = datetime.datetime.now().isoformat()
    q("""INSERT INTO exec_dossiers
         (id, reference, notification_id, prestataire_id,
          date_debut_execution, date_fin_execution, equipe, checklists, annexes,
          introduction, statut, current_step, date_maj, created_by, date_creation)
         VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)""",
      (dossier_id, dossier_ref, notif_id, notif.get('prestataire_id', ''),
       notif.get('date_debut_effective', notif.get('date_activite', '')),
       notif.get('date_fin_effective', ''),
       json.dumps(data.get('equipe', [])),
       json.dumps(data.get('checklists', [])),
       json.dumps(data.get('annexes', [])),
       data.get('introduction', ''),
       'ouvert', 'realisation', now, g.current_user['id'], now), commit=True)
    return jsonify({'status': 'ok', 'id': dossier_id, 'reference': dossier_ref}), 201


@execution_bp.route('/dossiers/<dossier_id>', methods=['PUT'])
@token_required
def update_dossier(dossier_id):
    """Update dossier (introduction, synthese, conclusion, etc.)."""
    if not _can_contribute():
        return jsonify({'error': 'Non autorisé'}), 403
    data = request.get_json()
    # Serialize JSON fields
    for jf in ('checklists', 'equipe', 'annexes'):
        if jf in data and isinstance(data[jf], (list, dict)):
            data[jf] = json.dumps(data[jf])
    keys = [k for k in data.keys() if k not in ('id', 'notification_id')]
    if not keys:
        return jsonify({'error': 'Aucun champ à mettre à jour'}), 400
    now = datetime.datetime.now().isoformat()
    sets = ', '.join([f"{k}=?" for k in keys] + ['date_maj=?'])
    vals = [data[k] for k in keys] + [now, dossier_id]
    q(f"UPDATE exec_dossiers SET {sets} WHERE id=?", tuple(vals), commit=True)
    return jsonify({'status': 'ok'})


@execution_bp.route('/dossiers/<dossier_id>/submit', methods=['PUT'])
@token_required
def submit_dossier(dossier_id):
    """Submit dossier: create first rapport (v1) or new version of existing base reference."""
    if not _can_contribute():
        return jsonify({'error': 'Non autorisé'}), 403
    dossier = q("SELECT * FROM exec_dossiers WHERE id=?", (dossier_id,), one=True)
    if not dossier:
        return jsonify({'error': 'Dossier non trouvé'}), 404
    now = datetime.datetime.now().isoformat()
    # Determine base reference: reuse if already assigned, else generate new
    base_ref = dossier.get('base_reference') or ''
    if not base_ref:
        base_ref = _next_ref('RAP', 'exec_rapports', 'reference')
        # strip any -vN tail if present
        q("UPDATE exec_dossiers SET base_reference=? WHERE id=?", (base_ref, dossier_id), commit=True)
    # Find latest version for this dossier
    existing = q("SELECT version FROM exec_rapports WHERE dossier_id=? ORDER BY version DESC LIMIT 1",
                 (dossier_id,), one=True)
    next_version = int((existing.get('version') or 0) if existing else 0) + 1
    rapport_id = f"rap_{uuid.uuid4().hex[:8]}"
    versioned_ref = f"{base_ref}-v{next_version}"
    notif = q("SELECT * FROM exec_notifications WHERE id=?",
              (dossier.get('notification_id', ''),), one=True) or {}
    q("""INSERT INTO exec_rapports
         (id, reference, dossier_id, notification_id, prestataire_id, titre, contenu,
          date_debut, date_fin, statut, version, created_by, date_creation)
         VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)""",
      (rapport_id, versioned_ref, dossier_id, dossier.get('notification_id', ''),
       dossier.get('prestataire_id', ''),
       f"Rapport - {notif.get('objet_activite', '')}",
       '', dossier.get('date_debut_execution', ''), dossier.get('date_fin_execution', ''),
       'soumis', next_version, g.current_user['id'], now), commit=True)
    # Dossier: mark redaction step closed, move to validation step
    q("""UPDATE exec_dossiers SET statut='soumis', date_soumission=?, date_maj=?,
         redaction_closed=1, current_step='validation', observations_retour=''
         WHERE id=?""",
      (now, now, dossier_id), commit=True)
    return jsonify({'status': 'ok', 'statut': 'soumis', 'rapport_id': rapport_id,
                    'rapport_ref': versioned_ref, 'version': next_version})


@execution_bp.route('/dossiers/<dossier_id>/return', methods=['PUT'])
@token_required
def return_dossier(dossier_id):
    """Return the last submitted rapport for correction (back to Rédaction step)."""
    if not _can_validate():
        return jsonify({'error': 'Non autorisé à renvoyer'}), 403
    dossier = q("SELECT * FROM exec_dossiers WHERE id=?", (dossier_id,), one=True)
    if not dossier:
        return jsonify({'error': 'Dossier non trouvé'}), 404
    data = request.get_json() or {}
    observations = data.get('observations', '')
    now = datetime.datetime.now().isoformat()
    # Mark last submitted rapport as brouillon with observations
    last_rap = q("""SELECT * FROM exec_rapports WHERE dossier_id=? AND statut='soumis'
                    ORDER BY version DESC LIMIT 1""", (dossier_id,), one=True)
    if last_rap:
        q("UPDATE exec_rapports SET statut='brouillon', observations_validation=? WHERE id=?",
          (observations, last_rap['id']), commit=True)
    q("""UPDATE exec_dossiers SET statut='brouillon', observations_retour=?, date_maj=?,
         redaction_closed=0, current_step='redaction' WHERE id=?""",
      (observations, now, dossier_id), commit=True)
    return jsonify({'status': 'ok', 'statut': 'brouillon'})


@execution_bp.route('/dossiers/<dossier_id>/close-realisation', methods=['PUT'])
@token_required
def close_realisation(dossier_id):
    """Close the Réalisation step (field execution) and unlock Rédaction step."""
    if not _can_contribute():
        return jsonify({'error': 'Non autorisé'}), 403
    dossier = q("SELECT * FROM exec_dossiers WHERE id=?", (dossier_id,), one=True)
    if not dossier:
        return jsonify({'error': 'Dossier non trouvé'}), 404
    now = datetime.datetime.now().isoformat()
    q("""UPDATE exec_dossiers SET realisation_closed=1, current_step='redaction', date_maj=?
         WHERE id=?""", (now, dossier_id), commit=True)
    return jsonify({'status': 'ok', 'current_step': 'redaction'})


@execution_bp.route('/rapports/<rapport_id>/validate', methods=['PUT'])
@token_required
def validate_rapport(rapport_id):
    """Validator accepts rapport: assign final reference."""
    if not _can_validate():
        return jsonify({'error': 'Non autorisé'}), 403
    rap = q("SELECT * FROM exec_rapports WHERE id=?", (rapport_id,), one=True)
    if not rap:
        return jsonify({'error': 'Rapport non trouvé'}), 404
    if rap['statut'] != 'soumis':
        return jsonify({'error': 'Seul un rapport soumis peut être validé'}), 400
    now = datetime.datetime.now().isoformat()
    dossier_id = rap['dossier_id']
    dossier = q("SELECT * FROM exec_dossiers WHERE id=?", (dossier_id,), one=True) or {}
    final_ref = dossier.get('final_reference') or _next_ref('RAPF', 'exec_dossiers', 'final_reference')
    q("UPDATE exec_rapports SET statut='valide', reference=? WHERE id=?",
      (final_ref, rapport_id), commit=True)
    q("UPDATE exec_dossiers SET final_reference=?, date_maj=? WHERE id=?",
      (final_ref, now, dossier_id), commit=True)
    # Constatations brouillon → ouvert à la validation du rapport
    q("UPDATE exec_constatations SET statut='ouvert' WHERE dossier_id=? AND statut='brouillon'",
      (dossier_id,), commit=True)
    return jsonify({'status': 'ok', 'final_reference': final_ref})


@execution_bp.route('/rapports/<rapport_id>/amend', methods=['PUT'])
@token_required
def amend_rapport(rapport_id):
    """Amend: send a validated rapport back to brouillon (reactivate Rédaction)."""
    if not _can_validate():
        return jsonify({'error': 'Non autorisé'}), 403
    rap = q("SELECT * FROM exec_rapports WHERE id=?", (rapport_id,), one=True)
    if not rap:
        return jsonify({'error': 'Rapport non trouvé'}), 404
    if rap['statut'] != 'valide':
        return jsonify({'error': 'Seul un rapport validé peut être amendé'}), 400
    data = request.get_json() or {}
    observations = data.get('observations', '')
    now = datetime.datetime.now().isoformat()
    q("UPDATE exec_rapports SET statut='brouillon', observations_validation=? WHERE id=?",
      (observations, rapport_id), commit=True)
    q("""UPDATE exec_dossiers SET statut='brouillon', observations_retour=?, date_maj=?,
         redaction_closed=0, current_step='redaction' WHERE id=?""",
      (observations, now, rap['dossier_id']), commit=True)
    return jsonify({'status': 'ok'})


@execution_bp.route('/rapports/<rapport_id>/apercu-comments', methods=['PUT'])
@token_required
def save_apercu_comments(rapport_id):
    """Save reviewer comments from Aperçu dialog."""
    if not _can_validate():
        return jsonify({'error': 'Non autorisé'}), 403
    data = request.get_json() or {}
    q("UPDATE exec_rapports SET commentaires_apercu=? WHERE id=?",
      (data.get('commentaires', ''), rapport_id), commit=True)
    return jsonify({'status': 'ok'})


@execution_bp.route('/dossiers/<dossier_id>/close', methods=['PUT'])
@token_required
def close_dossier(dossier_id):
    """Close execution dossier."""
    if not _can_validate():
        return jsonify({'error': 'Non autorisé à clôturer'}), 403
    dossier = q("SELECT * FROM exec_dossiers WHERE id=?", (dossier_id,), one=True)
    if not dossier:
        return jsonify({'error': 'Dossier non trouvé'}), 404
    if dossier['statut'] == 'cloture':
        return jsonify({'error': 'Dossier déjà clôturé'}), 400
    # Require a validated rapport
    valid_rap = q("SELECT id FROM exec_rapports WHERE dossier_id=? AND statut IN ('valide','transmis') LIMIT 1",
                  (dossier_id,), one=True)
    if not valid_rap:
        return jsonify({'error': 'Un rapport validé est requis pour clôturer'}), 400
    now = datetime.datetime.now().isoformat()
    q("""UPDATE exec_dossiers SET statut='cloture', date_fin_execution=?, date_maj=?,
         current_step='cloture' WHERE id=?""",
      (now, now, dossier_id), commit=True)
    # Constatations brouillon → ouvert à la clôture du dossier
    q("UPDATE exec_constatations SET statut='ouvert' WHERE dossier_id=? AND statut='brouillon'",
      (dossier_id,), commit=True)
    return jsonify({'status': 'ok', 'statut': 'cloture'})


# ══════════════════════════════════════
#  Constatations (FNC)
# ══════════════════════════════════════

@execution_bp.route('/constatations', methods=['GET'])
@token_required
def list_constatations():
    """List all FNC with optional filters."""
    statut = request.args.get('statut')
    dossier_id = request.args.get('dossier_id')
    criticite = request.args.get('criticite') or request.args.get('gravite')
    sql = """SELECT c.*, d.notification_id, pr.nom as prestataire_nom
             FROM exec_constatations c
             LEFT JOIN exec_dossiers d ON c.dossier_id = d.id
             LEFT JOIN prestataires pr ON c.prestataire_id = pr.id
             WHERE 1=1"""
    params = []
    # Data scoping: M3_Prestataire users only see their own prestataire's FNC
    if _is_prestataire():
        scoped_pid = g.current_user.get('prestataire_id') or ''
        if not scoped_pid:
            return jsonify([])
        sql += " AND c.prestataire_id=?"
        params.append(scoped_pid)
    if statut:
        sql += " AND c.statut=?"
        params.append(statut)
    if dossier_id:
        sql += " AND c.dossier_id=?"
        params.append(dossier_id)
    if criticite:
        sql += " AND c.criticite=?"
        params.append(criticite)
    sql += " ORDER BY c.date_creation DESC"
    rows = q(sql, tuple(params))
    for r in rows:
        _parse_json_fields(r, ['preuves_constatation', 'actions_correctives'])
    return jsonify(rows)


@execution_bp.route('/constatations/<fnc_id>', methods=['GET'])
@token_required
def get_constatation(fnc_id):
    """Get single FNC with details."""
    row = q("""SELECT c.*, d.notification_id, pr.nom as prestataire_nom, pr.trigramme as prestataire_code
               FROM exec_constatations c
               LEFT JOIN exec_dossiers d ON c.dossier_id = d.id
               LEFT JOIN prestataires pr ON d.prestataire_id = pr.id
               WHERE c.id=?""", (fnc_id,), one=True)
    if not row:
        return jsonify({'error': 'Constatation non trouvée'}), 404
    # Data scoping: M3_Prestataire users can only access their own prestataire's FNC
    if _is_prestataire():
        scoped_pid = g.current_user.get('prestataire_id') or ''
        if not scoped_pid or row.get('prestataire_id') != scoped_pid:
            return jsonify({'error': 'Accès refusé à cette constatation'}), 403
    _parse_json_fields(row, ['preuves_constatation', 'actions_correctives', 'commentaire_evaluation'])
    return jsonify(row)


@execution_bp.route('/constatations', methods=['POST'])
@token_required
def create_constatation():
    """Create FNC from dossier context OR directly (direct=true).

    - Normal mode: requires an open dossier_id; statut starts 'brouillon'
      and transitions to 'ouvert' when the dossier rapport is transmitted.
    - Direct mode (data['direct'] = true): no dossier required; statut starts
      'direct_brouillon' (goes through direct_soumis -> direct_valide/rejete
      -> ouvert when transmitted to the postulant).
    """
    if not _can_contribute():
        return jsonify({'error': 'Non autorisé'}), 403
    data = request.get_json()
    is_direct = bool(data.get('direct'))
    dossier_id = data.get('dossier_id', '')
    dossier_row = {}
    if not is_direct:
        dossier_row = q("SELECT * FROM exec_dossiers WHERE id=?", (dossier_id,), one=True)
        if not dossier_row:
            return jsonify({'error': 'Dossier non trouvé'}), 404
        if dossier_row.get('statut') == 'cloture':
            return jsonify({'error': 'Impossible de créer une FNC sur un dossier clôturé'}), 400
    fnc_id = f"fnc_{uuid.uuid4().hex[:8]}"
    domaine = data.get('domaine_id', data.get('domaine', 'GEN'))
    ref_prefix = f"FNC-DIR-{domaine}" if is_direct else f"FNC-{domaine}"
    reference = _next_ref(ref_prefix, 'exec_constatations')
    now = datetime.datetime.now().isoformat()
    initial_statut = 'direct_brouillon' if is_direct else 'brouillon'
    q("""INSERT INTO exec_constatations
         (id, reference, dossier_id, domaine_id, prestataire_id,
          emis_par, adresse_a, date_ouverture, source,
          criticite, cas_type, description, ref_reglementaires,
          delai_solde, date_due_cloture, recommandation,
          preuves_constatation, actions_correctives,
          statut, created_by, date_creation)
         VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)""",
      (fnc_id, reference, dossier_id or '', domaine,
       data.get('prestataire_id', dossier_row.get('prestataire_id', '') if dossier_row else ''),
       data.get('emis_par', ''),
       data.get('adresse_a', ''),
       data.get('date_ouverture', now[:10]),
       data.get('source', 'direct' if is_direct else 'audit'),
       data.get('criticite', data.get('gravite', 'mineur')),
       data.get('cas_type', data.get('titre', '')),
       data.get('description', ''),
       data.get('ref_reglementaires', data.get('exigence_ref', '')),
       data.get('delai_solde', data.get('delai_correction', '30')),
       data.get('date_due_cloture', ''),
       data.get('recommandation', ''),
       json.dumps(data.get('preuves_constatation', [])),
       json.dumps(data.get('actions_correctives', [])),
       initial_statut, g.current_user['id'], now), commit=True)
    return jsonify({'status': 'ok', 'id': fnc_id, 'reference': reference, 'statut': initial_statut}), 201


@execution_bp.route('/constatations/<fnc_id>', methods=['PUT'])
@token_required
def update_constatation(fnc_id):
    """Update FNC fields."""
    if not _can_contribute():
        return jsonify({'error': 'Non autorisé'}), 403
    data = request.get_json()
    for jf in ('preuves_constatation', 'actions_correctives', 'commentaire_evaluation'):
        if jf in data and isinstance(data[jf], (list, dict)):
            data[jf] = json.dumps(data[jf])
    EXCLUDE = {'id', 'reference', 'direct'}
    sets = ', '.join([f"{k}=?" for k in data.keys() if k not in EXCLUDE])
    vals = [v for k, v in data.items() if k not in EXCLUDE]
    if not sets:
        return jsonify({'error': 'Aucun champ à mettre à jour'}), 400
    vals.append(fnc_id)
    q(f"UPDATE exec_constatations SET {sets} WHERE id=?", tuple(vals), commit=True)
    return jsonify({'status': 'ok'})


@execution_bp.route('/constatations/<fnc_id>/submit-pac', methods=['PUT'])
@token_required
def submit_pac(fnc_id):
    """Operator submits PAC (Plan d'Actions Correctives)."""
    fnc = q("SELECT * FROM exec_constatations WHERE id=?", (fnc_id,), one=True)
    if not fnc:
        return jsonify({'error': 'Constatation non trouvée'}), 404
    if fnc['statut'] not in ('ouverte', 'pac_rejetee'):
        return jsonify({'error': "La FNC doit être ouverte ou PAC rejetée pour soumettre un PAC"}), 400
    data = request.get_json() or {}
    now = datetime.datetime.now().isoformat()
    eval_data = data.get('evaluation')
    eval_json = json.dumps(eval_data) if eval_data else None
    if eval_json:
        q("""UPDATE exec_constatations SET statut='pac_soumis',
             actions_correctives=?, commentaire_evaluation=?, date_soumission_pac=?
             WHERE id=?""",
          (json.dumps(data.get('actions_correctives', [])), eval_json, now, fnc_id), commit=True)
    else:
        q("""UPDATE exec_constatations SET statut='pac_soumis',
             actions_correctives=?, date_soumission_pac=?
             WHERE id=?""",
          (json.dumps(data.get('actions_correctives', [])), now, fnc_id), commit=True)
    return jsonify({'status': 'ok', 'statut': 'pac_soumis'})


@execution_bp.route('/constatations/<fnc_id>/validate-pac', methods=['PUT'])
@token_required
def validate_pac(fnc_id):
    """Inspector validates PAC."""
    if not _can_validate():
        return jsonify({'error': 'Non autorisé à valider le PAC'}), 403
    fnc = q("SELECT * FROM exec_constatations WHERE id=?", (fnc_id,), one=True)
    if not fnc:
        return jsonify({'error': 'Constatation non trouvée'}), 404
    if fnc['statut'] != 'pac_soumis':
        return jsonify({'error': "Le PAC doit être soumis pour être validé"}), 400
    data = request.get_json() or {}
    now = datetime.datetime.now().isoformat()
    eval_json = _serialize_eval(data.get('evaluation'))
    q("""UPDATE exec_constatations SET statut='pac_valide', valideur_pac_id=?,
         date_validation_pac=?, commentaire_evaluation=? WHERE id=?""",
      (g.current_user['id'], now, eval_json, fnc_id), commit=True)
    return jsonify({'status': 'ok', 'statut': 'pac_valide'})


@execution_bp.route('/constatations/<fnc_id>/reject-pac', methods=['PUT'])
@token_required
def reject_pac(fnc_id):
    """Inspector returns PAC to postulant (renvoyer au postulant)."""
    if not _can_validate():
        return jsonify({'error': 'Non autorisé à renvoyer le PAC'}), 403
    fnc = q("SELECT * FROM exec_constatations WHERE id=?", (fnc_id,), one=True)
    if not fnc:
        return jsonify({'error': 'Constatation non trouvée'}), 404
    if fnc['statut'] != 'pac_soumis':
        return jsonify({'error': "Le PAC doit être soumis pour être renvoyé"}), 400
    data = request.get_json() or {}
    now = datetime.datetime.now().isoformat()
    eval_json = _serialize_eval(data.get('commentaire_evaluation'))
    q("""UPDATE exec_constatations SET statut='pac_rejetee', motif_rejet_pac=?,
         date_rejet_pac=?, commentaire_evaluation=? WHERE id=?""",
      (data.get('motif', ''), now, eval_json, fnc_id), commit=True)
    return jsonify({'status': 'ok', 'statut': 'pac_rejetee'})


@execution_bp.route('/constatations/<fnc_id>/close', methods=['PUT'])
@token_required
def close_constatation(fnc_id):
    """Close/solder FNC. Allowed from any non-soldée state in the new workflow."""
    if not _can_validate():
        return jsonify({'error': 'Non autorisé à clôturer la FNC'}), 403
    fnc = q("SELECT * FROM exec_constatations WHERE id=?", (fnc_id,), one=True)
    if not fnc:
        return jsonify({'error': 'Constatation non trouvée'}), 404
    if fnc['statut'] == 'soldee':
        return jsonify({'error': "La FNC est déjà soldée"}), 400
    data = request.get_json() or {}
    now = datetime.datetime.now().isoformat()
    eval_data = data.get('evaluation')
    if isinstance(eval_data, (dict, list)):
        eval_json = json.dumps(eval_data)
    elif eval_data:
        eval_json = eval_data
    else:
        eval_json = data.get('commentaire', '')
    q("UPDATE exec_constatations SET statut='soldee', commentaire_evaluation=?, date_solde=? WHERE id=?",
      (eval_json, now, fnc_id), commit=True)
    return jsonify({'status': 'ok', 'statut': 'soldee'})


# ══════════════════════════════════════
#  Rapports
# ══════════════════════════════════════

@execution_bp.route('/rapports', methods=['GET'])
@token_required
def list_rapports():
    """List all reports.

    Access rules:
    - M3_Prestataire users only see rapports for their own prestataire and only
      those that have been transmitted (statut='transmis').
    - AAC users only see reports whose prestataire's domaine is part of the
      user's assigned domaines (when the user has at least one domaine).
    """
    # Resolve user's domaines (list of domain IDs)
    user_doms_raw = g.current_user.get('domaines') or '[]'
    try:
        user_domaines = json.loads(user_doms_raw) if isinstance(user_doms_raw, str) else (user_doms_raw or [])
    except Exception:
        user_domaines = []
    is_admin_user = g.current_user.get('role') == 'Administrateur'
    prest_mode = _is_prestataire()
    scoped_pid = g.current_user.get('prestataire_id') or ''
    if prest_mode and not scoped_pid:
        return jsonify([])

    statut = request.args.get('statut')
    sql = """SELECT r.*, d.notification_id, n.reference as notification_ref,
                    pr.nom as prestataire_nom, pr.trigramme as prestataire_code,
                    s.domaine_id as prestataire_domaine_id,
                    dm.code as prestataire_domaine_code,
                    dm.nom as prestataire_domaine_nom
             FROM exec_rapports r
             LEFT JOIN exec_dossiers d ON r.dossier_id = d.id
             LEFT JOIN exec_notifications n ON d.notification_id = n.id
             LEFT JOIN prestataires pr ON d.prestataire_id = pr.id
             LEFT JOIN secteurs s ON pr.secteur_id = s.id
             LEFT JOIN domaines dm ON s.domaine_id = dm.id
             WHERE 1=1"""
    params = []
    if prest_mode:
        sql += " AND d.prestataire_id=? AND r.statut='transmis'"
        params.append(scoped_pid)
    if statut:
        sql += " AND r.statut=?"
        params.append(statut)
    sql += " ORDER BY r.date_creation DESC"
    rows = q(sql, tuple(params))

    # Filter by user domaines (admins and prestataires are exempt)
    if not is_admin_user and not prest_mode and user_domaines:
        rows = [r for r in rows if (r.get('prestataire_domaine_id') or '') in user_domaines]

    for r in rows:
        _parse_json_fields(r, ['annexes'])
        # Extract only titre from contenu JSON without full parse when possible
        contenu = r.get('contenu') or ''
        if contenu and isinstance(contenu, str) and '"titre"' in contenu:
            try:
                r['titre'] = json.loads(contenu).get('titre', '')
            except (json.JSONDecodeError, TypeError):
                r['titre'] = ''
        else:
            r['titre'] = r.get('titre', '')
        # Drop heavy contenu blob from list response (detail view fetches it)
        r.pop('contenu', None)
    return jsonify(rows)


@execution_bp.route('/rapports/<rapport_id>', methods=['GET'])
@token_required
def get_rapport(rapport_id):
    """Get single report with details."""
    row = q("""SELECT r.*, d.notification_id, d.prestataire_id as dossier_prestataire_id,
                      n.reference as notification_ref,
                      pr.nom as prestataire_nom, pr.trigramme as prestataire_code,
                      s.domaine_id as prestataire_domaine_id
               FROM exec_rapports r
               LEFT JOIN exec_dossiers d ON r.dossier_id = d.id
               LEFT JOIN exec_notifications n ON d.notification_id = n.id
               LEFT JOIN prestataires pr ON d.prestataire_id = pr.id
               LEFT JOIN secteurs s ON pr.secteur_id = s.id
               WHERE r.id=?""", (rapport_id,), one=True)
    if not row:
        return jsonify({'error': 'Rapport non trouvé'}), 404

    # Prestataires only access their own rapports and only if transmitted
    if _is_prestataire():
        scoped_pid = g.current_user.get('prestataire_id') or ''
        if not scoped_pid or row.get('dossier_prestataire_id') != scoped_pid:
            return jsonify({'error': 'Accès refusé à ce rapport'}), 403
        if row.get('statut') != 'transmis':
            return jsonify({'error': 'Accès refusé à ce rapport'}), 403
    # Enforce domaine scope for non-admins
    elif g.current_user.get('role') != 'Administrateur':
        user_doms_raw = g.current_user.get('domaines') or '[]'
        try:
            user_domaines = json.loads(user_doms_raw) if isinstance(user_doms_raw, str) else (user_doms_raw or [])
        except Exception:
            user_domaines = []
        if user_domaines and (row.get('prestataire_domaine_id') or '') not in user_domaines:
            return jsonify({'error': 'Accès refusé à ce rapport'}), 403

    _parse_json_fields(row, ['annexes'])
    return jsonify(row)


@execution_bp.route('/rapports', methods=['POST'])
@token_required
def create_rapport():
    """Generate report from dossier."""
    if not _can_contribute():
        return jsonify({'error': 'Non autorisé'}), 403
    data = request.get_json()
    dossier_id = data.get('dossier_id', '')
    dossier = q("SELECT * FROM exec_dossiers WHERE id=?", (dossier_id,), one=True)
    if not dossier:
        return jsonify({'error': 'Dossier non trouvé'}), 404
    rapport_id = f"rpt_{uuid.uuid4().hex[:8]}"
    reference = _next_ref('RPT', 'exec_rapports')
    now = datetime.datetime.now().isoformat()
    contenu = json.dumps({
        'titre': data.get('titre', ''),
        'introduction': data.get('introduction', ''),
        'synthese': data.get('synthese', ''),
        'conclusion': data.get('conclusion', ''),
        'recommandations': data.get('recommandations', ''),
        'annexes': data.get('annexes', [])
    })
    q("""INSERT INTO exec_rapports
         (id, reference, dossier_id, prestataire_id, contenu,
          statut, created_by, date_creation)
         VALUES (?,?,?,?,?,?,?,?)""",
      (rapport_id, reference, dossier_id,
       dossier.get('prestataire_id', ''), contenu,
       'brouillon', g.current_user['id'], now), commit=True)
    return jsonify({'status': 'ok', 'id': rapport_id, 'reference': reference}), 201


@execution_bp.route('/rapports/<rapport_id>/sign-inspector', methods=['PUT'])
@token_required
def sign_inspector(rapport_id):
    """Inspector signs the report."""
    if not _can_contribute():
        return jsonify({'error': 'Non autorisé'}), 403
    rapport = q("SELECT * FROM exec_rapports WHERE id=?", (rapport_id,), one=True)
    if not rapport:
        return jsonify({'error': 'Rapport non trouvé'}), 404
    now = datetime.datetime.now().isoformat()
    q("UPDATE exec_rapports SET signe_par_inspecteur=?, date_signature_inspecteur=? WHERE id=?",
      (g.current_user['id'], now, rapport_id), commit=True)
    return jsonify({'status': 'ok', 'signe_inspecteur': True})


@execution_bp.route('/rapports/<rapport_id>/sign-director', methods=['PUT'])
@token_required
def sign_director(rapport_id):
    """Director signs the report."""
    if not _can_validate():
        return jsonify({'error': 'Non autorisé à signer en tant que directeur'}), 403
    rapport = q("SELECT * FROM exec_rapports WHERE id=?", (rapport_id,), one=True)
    if not rapport:
        return jsonify({'error': 'Rapport non trouvé'}), 404
    now = datetime.datetime.now().isoformat()
    q("UPDATE exec_rapports SET signe_par_directeur=?, date_signature_directeur=? WHERE id=?",
      (g.current_user['id'], now, rapport_id), commit=True)
    return jsonify({'status': 'ok', 'signe_directeur': True})


@execution_bp.route('/rapports/<rapport_id>/transmit', methods=['PUT'])
@token_required
def transmit_rapport(rapport_id):
    """Transmit report to operator."""
    if not _can_contribute():
        return jsonify({'error': 'Non autorisé'}), 403
    rapport = q("SELECT * FROM exec_rapports WHERE id=?", (rapport_id,), one=True)
    if not rapport:
        return jsonify({'error': 'Rapport non trouvé'}), 404
    if not rapport.get('signe_par_inspecteur') or not rapport.get('signe_par_directeur'):
        return jsonify({'error': 'Le rapport doit être signé par l\'inspecteur et le directeur avant transmission'}), 400
    now = datetime.datetime.now().isoformat()
    dossier_id = rapport['dossier_id']
    q("UPDATE exec_rapports SET statut='transmis', date_transmission=? WHERE id=?",
      (now, rapport_id), commit=True)
    # Constatations liées au dossier passent de 'brouillon' → 'ouvert' à la transmission
    q("UPDATE exec_constatations SET statut='ouvert' WHERE dossier_id=? AND statut='brouillon'",
      (dossier_id,), commit=True)
    return jsonify({'status': 'ok', 'statut': 'transmis'})


# ══════════════════════════════════════
#  Rapport PDF direct download (fpdf2)
# ══════════════════════════════════════

@execution_bp.route('/rapports/<rapport_id>/pdf', methods=['GET'])
@token_required
def download_rapport_pdf(rapport_id):
    """Generate a PDF version of the rapport for direct download."""
    try:
        rapport = q("SELECT * FROM exec_rapports WHERE id=?", (rapport_id,), one=True)
        if not rapport:
            return jsonify({'error': 'Rapport non trouvé'}), 404
        dossier = q("SELECT * FROM exec_dossiers WHERE id=?", (rapport['dossier_id'],), one=True) or {}
        aac = q("SELECT * FROM aac_config WHERE id=1", one=True) or {}
        constatations = q("SELECT * FROM exec_constatations WHERE dossier_id=? ORDER BY date_creation",
                          (rapport['dossier_id'],)) or []

        from fpdf import FPDF
        import io

        def _s(txt):
            if txt is None: return ''
            s = str(txt)
            repl = {'’':"'", '‘':"'", '“':'"', '”':'"',
                    '–':'-', '—':'-', '…':'...', '\xa0':' '}
            for k, v in repl.items():
                s = s.replace(k, v)
            return s.encode('latin-1', 'replace').decode('latin-1')

        class RapportPDF(FPDF):
            def header(self):
                self.set_font('Helvetica', 'B', 9)
                self.cell(0, 5, _s(aac.get('nom', '')), ln=True, align='C')
                self.ln(2)
            def footer(self):
                self.set_y(-15)
                self.set_font('Helvetica', 'I', 7)
                self.cell(0, 10, f'Page {self.page_no()}/{{nb}}', align='C')

        pdf = RapportPDF()
        pdf.alias_nb_pages()
        pdf.set_auto_page_break(auto=True, margin=15)
        pdf.add_page()
        # Helper: safe multi_cell that always returns the cursor to the left margin
        # (fpdf2 >= 2.5 changed the default new_x to RIGHT, which corrupts subsequent layout).
        # Also clamps the available width so a long unbreakable token can't trigger an
        # infinite loop in cell()/multi_cell() when the cursor sits past the right margin.
        def safe_mc(w, h, txt):
            # Reset to left margin if the cursor has drifted beyond a usable width.
            avail = pdf.w - pdf.r_margin - pdf.get_x()
            if avail < 10:
                pdf.ln(h)
            try:
                pdf.multi_cell(w, h, txt, new_x="LMARGIN", new_y="NEXT")
            except Exception:
                try:
                    pdf.multi_cell(w, h, txt, new_x="LMARGIN", new_y="NEXT", wrapmode='CHAR')
                except Exception:
                    # Last resort: chunk text manually on a fresh line
                    pdf.set_x(pdf.l_margin)
                    chunk_size = 80
                    for i in range(0, len(txt), chunk_size):
                        pdf.cell(0, h, txt[i:i+chunk_size], new_x="LMARGIN", new_y="NEXT")

        # Title
        pdf.set_font('Helvetica', 'B', 16)
        pdf.set_text_color(26, 60, 110)
        nature = dossier.get('notif_nature') or 'Inspection'
        pdf.cell(0, 12, _s("RAPPORT D'" + str(nature).upper()), ln=True, align='C')
        pdf.set_text_color(238, 0, 0)
        pdf.set_font('Helvetica', 'B', 11)
        pdf.cell(0, 6, _s(rapport.get('reference', '')), ln=True, align='C')
        pdf.set_text_color(0, 0, 0)
        pdf.ln(4)

        # Info box
        def kv(label, val):
            pdf.set_font('Helvetica', 'B', 9)
            pdf.cell(45, 5, _s(label) + ' :', 0, 0)
            pdf.set_font('Helvetica', '', 9)
            safe_mc(0, 5, _s(val or '-'))

        pdf.set_font('Helvetica', 'B', 11)
        pdf.set_fill_color(232, 232, 232)
        pdf.cell(0, 7, _s('Informations Generales'), ln=True, fill=True)
        pdf.ln(1)
        kv('Prestataire', rapport.get('prestataire_nom') or dossier.get('prestataire_nom'))
        kv('Objet', dossier.get('objet_activite') or dossier.get('notification_objet'))
        kv("Date d'execution", dossier.get('dates_activite'))
        kv('Lieu', dossier.get('notif_lieu'))
        kv('Date transmission', (rapport.get('date_transmission') or '')[:10])
        pdf.ln(3)

        def section(title):
            pdf.set_font('Helvetica', 'B', 11)
            pdf.set_fill_color(232, 232, 232)
            pdf.cell(0, 7, _s(title), ln=True, fill=True)
            pdf.ln(1)

        def para(label, val):
            if not val: return
            if label:
                pdf.set_font('Helvetica', 'B', 9)
                pdf.cell(0, 5, _s(label), ln=True)
            pdf.set_font('Helvetica', '', 9)
            safe_mc(0, 5, _s(val))
            pdf.ln(1)

        section('1. Introduction')
        para('Perimetre', dossier.get('aspects_couverts') or dossier.get('notif_perimetre'))
        para('Referentiel', dossier.get('referentiel'))
        para('Equipe', dossier.get('equipe_inspection'))

        section('2. Synthese et Recommandations')
        para('Points forts', dossier.get('synthese_points_forts'))
        para('Points faibles', dossier.get('synthese_points_faibles'))
        para("Opportunites d'amelioration", dossier.get('opportunites_amelioration'))
        para('Resume global', dossier.get('resume_global_constatations'))

        section('3. Constatations')
        if not constatations:
            pdf.set_font('Helvetica', 'I', 9)
            pdf.cell(0, 5, _s('Aucune constatation.'), ln=True)
        else:
            pdf.set_font('Helvetica', 'B', 8)
            pdf.set_fill_color(220, 220, 220)
            pdf.cell(35, 6, _s('Reference'), 1, 0, 'L', True)
            pdf.cell(25, 6, _s('Criticite'), 1, 0, 'L', True)
            pdf.cell(0, 6, _s('Description'), 1, 1, 'L', True)
            pdf.set_font('Helvetica', '', 8)
            for c in constatations:
                # Reference + Criticite as plain text rows (cell is OK with truncation)
                ref_v = _s(c.get('reference', ''))[:20]
                crit_v = _s(c.get('criticite', ''))[:14]
                desc = _s(c.get('description') or c.get('titre') or '-')
                pdf.set_font('Helvetica', 'B', 8)
                pdf.cell(0, 5, f"{ref_v}  |  {crit_v}", ln=True)
                pdf.set_font('Helvetica', '', 8)
                safe_mc(0, 5, desc)
                pdf.ln(1)

        section('4. Conclusion')
        para('', dossier.get('conclusion'))

        # Output
        buf = io.BytesIO()
        pdf.output(buf)
        buf.seek(0)
        ref = (rapport.get('reference') or rapport_id).replace('/', '_').replace(' ', '_').replace('\\', '_')
        fname = f"Rapport_{ref}.pdf"
        return send_file(buf, mimetype='application/pdf', as_attachment=True, download_name=fname)
    except Exception as e:
        import traceback
        traceback.print_exc()
        return jsonify({'error': f'Erreur génération PDF: {type(e).__name__}: {e}'}), 500


# ══════════════════════════════════════
#  Dashboard Stats
# ══════════════════════════════════════

@execution_bp.route('/dashboard-stats', methods=['GET'])
@token_required
def dashboard_stats():
    """Return KPI counts — consolidated into 4 queries instead of 18."""
    now_dt = datetime.datetime.now()
    year = now_dt.year
    year_start = f"{year}-01-01"
    today = now_dt.strftime('%Y-%m-%d')
    in_30 = (now_dt + datetime.timedelta(days=30)).strftime('%Y-%m-%d')

    is_prest = _is_prestataire()
    scoped_pid = g.current_user.get('prestataire_id') or '' if is_prest else ''
    if is_prest and not scoped_pid:
        return jsonify({})

    pf = ' AND prestataire_id=?' if is_prest else ''
    pp = (scoped_pid,) if is_prest else ()

    # ── Query 1 : notifications (3 counters in 1)
    n = q(f"""SELECT
              COUNT(*) as total,
              COUNT(CASE WHEN statut='envoye' THEN 1 END) as envoyees,
              COUNT(CASE WHEN statut='acte'   THEN 1 END) as actees
           FROM exec_notifications WHERE date_creation >= ?{pf}""",
          (year_start,) + pp, one=True) or {}

    # ── Query 2 : dossiers + constatations (5 counters in 1)
    dc = q(f"""SELECT
               COUNT(CASE WHEN d.statut='ouvert' THEN 1 END) as dos_ouverts,
               COUNT(CASE WHEN d.statut='cloture' AND d.date_fin_execution >= ? THEN 1 END) as dos_clotures,
               COUNT(CASE WHEN c.statut IN ('ouverte','ouvert','pac_soumis','pac_rejetee') THEN 1 END) as fnc_ouvertes,
               COUNT(CASE WHEN c.criticite='critique' AND c.statut != 'soldee' THEN 1 END) as fnc_critiques,
               COUNT(CASE WHEN c.statut='soldee' AND c.date_solde >= ? THEN 1 END) as fnc_soldees
           FROM exec_dossiers d
           LEFT JOIN exec_constatations c ON c.dossier_id = d.id
           WHERE 1=1{pf}""",
          (year_start, year_start) + pp, one=True) or {}

    # ── Query 3 : rapports (2 counters)
    if is_prest:
        rp = q("""SELECT
                  COUNT(*) as total,
                  COUNT(CASE WHEN r.statut='transmis' THEN 1 END) as transmis
               FROM exec_rapports r
               JOIN exec_dossiers d ON r.dossier_id = d.id
               WHERE r.date_creation >= ? AND d.prestataire_id=?""",
               (year_start, scoped_pid), one=True) or {}
    else:
        rp = q("""SELECT
                  COUNT(*) as total,
                  COUNT(CASE WHEN statut='transmis' THEN 1 END) as transmis
               FROM exec_rapports WHERE date_creation >= ?""",
               (year_start,), one=True) or {}

    # ── Query 4 : activités (2 counters — YTD + next 30 days)
    act_pf = ' AND a.prestataire_id=?' if is_prest else ''
    av = q(f"""SELECT
               COUNT(CASE WHEN p.annee=? THEN 1 END) as ytd,
               COUNT(CASE WHEN a.date_debut BETWEEN ? AND ? THEN 1 END) as upcoming
           FROM activites_planifiees a
           JOIN plans_annuels p ON a.plan_id = p.id
           WHERE p.statut='valide'{act_pf}""",
           (year, today, in_30) + pp, one=True) or {}

    return jsonify({
        'activites_ytd':          av.get('ytd', 0),
        'activites_a_venir_30j':  av.get('upcoming', 0),
        'notifications_total':    n.get('total', 0),
        'notifications_envoyees': n.get('envoyees', 0),
        'notifications_actees':   n.get('actees', 0),
        'dossiers_ouverts':       dc.get('dos_ouverts', 0),
        'dossiers_clotures_ytd':  dc.get('dos_clotures', 0),
        'fnc_ouvertes':           dc.get('fnc_ouvertes', 0),
        'fnc_critiques':          dc.get('fnc_critiques', 0),
        'fnc_soldees_ytd':        dc.get('fnc_soldees', 0),
        'rapports_total_ytd':     rp.get('total', 0),
        'rapports_transmis_ytd':  rp.get('transmis', 0),
    })


# ══════════════════════════════════════
#  DELETE (Admin only)
# ══════════════════════════════════════

@execution_bp.route('/constatations/<fnc_id>', methods=['DELETE'])
@token_required
def delete_constatation(fnc_id):
    """Delete a constatation (admin only)."""
    if not _is_admin():
        return jsonify({'error': 'Réservé aux administrateurs'}), 403
    fnc = q("SELECT * FROM exec_constatations WHERE id=?", (fnc_id,), one=True)
    if not fnc:
        return jsonify({'error': 'Constatation non trouvée'}), 404
    q("DELETE FROM exec_constatations WHERE id=?", (fnc_id,), commit=True)
    return jsonify({'status': 'ok'})


@execution_bp.route('/rapports/<rapport_id>', methods=['DELETE'])
@token_required
def delete_rapport(rapport_id):
    """Delete a rapport (admin only)."""
    if not _is_admin():
        return jsonify({'error': 'Réservé aux administrateurs'}), 403
    rapport = q("SELECT * FROM exec_rapports WHERE id=?", (rapport_id,), one=True)
    if not rapport:
        return jsonify({'error': 'Rapport non trouvé'}), 404
    q("DELETE FROM exec_rapports WHERE id=?", (rapport_id,), commit=True)
    return jsonify({'status': 'ok'})


@execution_bp.route('/activites/<activite_id>', methods=['DELETE'])
@token_required
def delete_activite(activite_id):
    """Delete an activity (admin only). Removes associated notification, dossier, constatations, rapports.
    The activity is sent back to declenchement (notification removed so it reappears as 'a_notifier')."""
    if not _is_admin():
        return jsonify({'error': 'Réservé aux administrateurs'}), 403
    # Find notification linked to this activity
    notif = q("SELECT * FROM exec_notifications WHERE activite_id=?", (activite_id,), one=True)
    if notif:
        # Find dossier linked to this notification
        dossier = q("SELECT * FROM exec_dossiers WHERE notification_id=?", (notif['id'],), one=True)
        if dossier:
            # Delete constatations and rapports linked to dossier
            q("DELETE FROM exec_constatations WHERE dossier_id=?", (dossier['id'],), commit=True)
            q("DELETE FROM exec_rapports WHERE dossier_id=?", (dossier['id'],), commit=True)
            q("DELETE FROM exec_dossiers WHERE id=?", (dossier['id'],), commit=True)
        # Delete the notification (sends activity back to 'a_notifier')
        q("DELETE FROM exec_notifications WHERE id=?", (notif['id'],), commit=True)
    return jsonify({'status': 'ok'})


@execution_bp.route('/dossiers/<dossier_id>', methods=['DELETE'])
@token_required
def delete_dossier(dossier_id):
    """Delete a dossier (admin only). Removes associated constatations, rapports.
    The notification is kept but activity returns to declenchement by removing the dossier."""
    if not _is_admin():
        return jsonify({'error': 'Réservé aux administrateurs'}), 403
    dossier = q("SELECT * FROM exec_dossiers WHERE id=?", (dossier_id,), one=True)
    if not dossier:
        return jsonify({'error': 'Dossier non trouvé'}), 404
    # Delete constatations and rapports linked to dossier
    q("DELETE FROM exec_constatations WHERE dossier_id=?", (dossier_id,), commit=True)
    q("DELETE FROM exec_rapports WHERE dossier_id=?", (dossier_id,), commit=True)
    # Delete the notification too (sends activity back to 'a_notifier')
    notif_id = dossier.get('notification_id')
    q("DELETE FROM exec_dossiers WHERE id=?", (dossier_id,), commit=True)
    if notif_id:
        q("DELETE FROM exec_notifications WHERE id=?", (notif_id,), commit=True)
    return jsonify({'status': 'ok'})


# ══════════════════════════════════════
#  Rapport: Send to operator (no signature required)
# ══════════════════════════════════════

@execution_bp.route('/rapports/<rapport_id>/send', methods=['PUT'])
@token_required
def send_rapport(rapport_id):
    """Send report to operator without requiring signatures."""
    if not _can_contribute():
        return jsonify({'error': 'Non autorisé'}), 403
    rapport = q("SELECT * FROM exec_rapports WHERE id=?", (rapport_id,), one=True)
    if not rapport:
        return jsonify({'error': 'Rapport non trouvé'}), 404
    if rapport['statut'] != 'valide':
        return jsonify({'error': 'Seul un rapport validé peut être envoyé'}), 400
    now = datetime.datetime.now().isoformat()
    q("UPDATE exec_rapports SET statut='transmis', date_transmission=? WHERE id=?",
      (now, rapport_id), commit=True)
    q("UPDATE exec_dossiers SET date_maj=? WHERE id=?", (now, rapport['dossier_id']), commit=True)
    return jsonify({'status': 'ok', 'statut': 'transmis'})


# ══════════════════════════════════════
#  File Uploads
# ══════════════════════════════════════

@execution_bp.route('/upload', methods=['POST'])
@token_required
def upload_file():
    """Upload a file (checklist, proof, etc.) and return the path."""
    if not _can_contribute():
        return jsonify({'error': 'Non autorisé'}), 403
    if 'file' not in request.files:
        return jsonify({'error': 'Aucun fichier fourni'}), 400
    f = request.files['file']
    if f.filename == '':
        return jsonify({'error': 'Nom de fichier vide'}), 400
    # H4 — validation du type de fichier
    ext = os.path.splitext(f.filename)[1].lower()
    if ext not in {'.pdf', '.docx', '.xlsx', '.xls', '.png', '.jpg', '.jpeg', '.csv'}:
        return jsonify({'error': 'Type de fichier non autorisé'}), 400
    # Ensure upload directory exists
    os.makedirs(UPLOAD_DIR, exist_ok=True)
    # Generate unique filename
    safe_name = f"{uuid.uuid4().hex[:12]}{ext}"
    filepath = os.path.join(UPLOAD_DIR, safe_name)
    f.save(filepath)
    # Return relative path for storage in DB
    rel_path = f"uploads/execution/{safe_name}"
    return jsonify({
        'status': 'ok',
        'filename': f.filename,
        'path': rel_path,
        'size': os.path.getsize(filepath)
    }), 201


# ══════════════════════════════════════
#  Mes Utilisateurs (prestataire-scoped user management)
#  Visible uniquement pour les utilisateurs M3_Prestataire.
#  Les utilisateurs créés ici héritent automatiquement du
#  prestataire_id du créateur et du rôle M3_Prestataire.
# ══════════════════════════════════════

def _prest_scope_id():
    """Return current user's prestataire_id if (s)he is M3_Prestataire, else None."""
    if not _is_prestataire():
        return None
    return g.current_user.get('prestataire_id') or None


def _mes_utilisateurs_guard():
    """Return (prestataire_id, error_response). If error, prestataire_id is None."""
    if not _is_prestataire():
        return None, (jsonify({'error': 'Accès réservé aux utilisateurs Prestataire'}), 403)
    pid = g.current_user.get('prestataire_id') or ''
    if not pid:
        return None, (jsonify({'error': 'Aucun prestataire rattaché au compte'}), 400)
    return pid, None


@execution_bp.route('/mes-utilisateurs', methods=['GET'])
@token_required
def list_mes_utilisateurs():
    pid, err = _mes_utilisateurs_guard()
    if err:
        return err
    rows = q("""SELECT id,nom,nom_utilisateur,prenom,email,role,role_m3,prestataire_id,actif,
                       must_change_password,temp_password,created_at
                FROM users WHERE prestataire_id=?""", (pid,))
    if not rows:
        return jsonify([])
    # Batch-fetch all logs in one query instead of one per user (avoids N+1)
    user_ids = [r['id'] for r in rows]
    placeholders = ','.join('?' * len(user_ids))
    all_logs = q(f"SELECT user_id,action,date FROM user_logs WHERE user_id IN ({placeholders}) ORDER BY date DESC",
                 tuple(user_ids)) or []
    logs_map = {}
    for log in all_logs:
        logs_map.setdefault(log['user_id'], []).append({'action': log['action'], 'date': log['date']})
    for r in rows:
        r['has_temp_password'] = bool(r.get('temp_password'))
        r.pop('temp_password', None)
        r['logs'] = logs_map.get(r['id'], [])[:20]
    return jsonify(rows)


@execution_bp.route('/mes-utilisateurs', methods=['POST'])
@token_required
def create_mes_utilisateur():
    pid, err = _mes_utilisateurs_guard()
    if err:
        return err
    d = request.get_json() or {}
    uid = f"u_{uuid.uuid4().hex[:8]}"
    temp_pw = uuid.uuid4().hex[:8]
    pw_hash = bcrypt.hashpw(temp_pw.encode(), bcrypt.gensalt()).decode()
    qr_code = f"PESSCO-{uid}-{uuid.uuid4().hex[:6]}"
    q("""INSERT INTO users (id,nom,nom_utilisateur,prenom,email,password_hash,role,
                            role_m1,role_m2,role_m3,role_m4,domaines,prestataire_id,
                            actif,must_change_password,temp_password,qr_code)
         VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)""",
      (uid,
       d.get('nom', ''),
       d.get('nom_utilisateur', d.get('nom', '')),
       d.get('prenom', ''),
       d.get('email', ''),
       pw_hash,
       d.get('role', 'Consultation'),
       'M1_Non Autorisé',
       'M2_Non Autorisé',
       'M3_Prestataire',     # forcé
       'M4_Non Autorisé',
       json.dumps([]),
       pid,                  # forcé au prestataire du créateur
       bool(d.get('actif', True)),
       True,
       temp_pw,
       qr_code),
      commit=True)
    return jsonify({'status': 'ok', 'id': uid, 'temp_password': temp_pw}), 201


def _load_target_user(user_id, pid):
    """Return the target user row only if it belongs to the same prestataire."""
    u = q("SELECT id,prestataire_id FROM users WHERE id=?", (user_id,), one=True)
    if not u:
        return None
    if (u.get('prestataire_id') or '') != pid:
        return None
    return u


@execution_bp.route('/mes-utilisateurs/<user_id>', methods=['PUT'])
@token_required
def update_mes_utilisateur(user_id):
    pid, err = _mes_utilisateurs_guard()
    if err:
        return err
    if not _load_target_user(user_id, pid):
        return jsonify({'error': 'Utilisateur non trouvé ou hors scope'}), 404
    d = request.get_json() or {}
    allowed = {'nom', 'nom_utilisateur', 'prenom', 'email', 'role', 'actif'}
    sets, vals = [], []
    for k, v in d.items():
        if k not in allowed:
            continue
        sets.append(f"{k}=?")
        vals.append(v)
    if not sets:
        return jsonify({'error': 'Aucune modification'}), 400
    # Forcer l'invariant role_m3 / prestataire_id
    sets.append("role_m3=?"); vals.append('M3_Prestataire')
    sets.append("prestataire_id=?"); vals.append(pid)
    vals.append(user_id)
    q(f"UPDATE users SET {','.join(sets)} WHERE id=?", tuple(vals), commit=True)
    return jsonify({'status': 'ok'})


@execution_bp.route('/mes-utilisateurs/<user_id>', methods=['DELETE'])
@token_required
def delete_mes_utilisateur(user_id):
    pid, err = _mes_utilisateurs_guard()
    if err:
        return err
    if user_id == g.current_user['id']:
        return jsonify({'error': 'Impossible de supprimer votre propre compte'}), 400
    if not _load_target_user(user_id, pid):
        return jsonify({'error': 'Utilisateur non trouvé ou hors scope'}), 404
    q("DELETE FROM user_logs WHERE user_id=?", (user_id,), commit=True)
    q("DELETE FROM users WHERE id=?", (user_id,), commit=True)
    return jsonify({'status': 'ok'})


@execution_bp.route('/mes-utilisateurs/<user_id>/reset-password', methods=['POST'])
@token_required
def reset_mes_utilisateur_password(user_id):
    pid, err = _mes_utilisateurs_guard()
    if err:
        return err
    if not _load_target_user(user_id, pid):
        return jsonify({'error': 'Utilisateur non trouvé ou hors scope'}), 404
    new_pw = uuid.uuid4().hex[:8]
    pw_hash = bcrypt.hashpw(new_pw.encode(), bcrypt.gensalt()).decode()
    q("UPDATE users SET password_hash=?, must_change_password=?, temp_password=? WHERE id=?",
      (pw_hash, True, new_pw, user_id), commit=True)
    q("INSERT INTO user_logs (user_id,action) VALUES (?,?)",
      (user_id, f"Password reset by {g.current_user.get('nom', '')}"), commit=True)
    user = q("SELECT nom,email FROM users WHERE id=?", (user_id,), one=True)
    return jsonify({'status': 'ok', 'new_password': new_pw, 'email': (user or {}).get('email', '')})


# ══════════════════════════════════════
#  Paramètres M3 : Niveau de constatations (criticités)
# ══════════════════════════════════════

@execution_bp.route('/criticites', methods=['GET'])
@token_required
def exec_criticites_list():
    rows = q("SELECT id,item,alias,niveau,delai_cloture,ordre,statut FROM exec_criticites ORDER BY ordre,niveau DESC,item") or []
    return jsonify(rows)


@execution_bp.route('/criticites', methods=['POST'])
@token_required
def exec_criticites_create():
    if not _is_admin():
        return jsonify({'error': 'Accès refusé'}), 403
    d = request.get_json() or {}
    item = (d.get('item') or '').strip()
    if not item:
        return jsonify({'error': 'Item requis'}), 400
    new_id = 'CRIT_' + uuid.uuid4().hex[:8].upper()
    q("INSERT INTO exec_criticites (id,item,alias,niveau,delai_cloture,ordre,statut) VALUES (?,?,?,?,?,?,?)",
      (new_id, item, (d.get('alias') or '').strip(), int(d.get('niveau') or 0), int(d.get('delai_cloture') or 0),
       int(d.get('ordre') or 0), d.get('statut') or 'actif'), commit=True)
    return jsonify({'id': new_id, 'status': 'ok'})


@execution_bp.route('/criticites/<crit_id>', methods=['PUT'])
@token_required
def exec_criticites_update(crit_id):
    if not _is_admin():
        return jsonify({'error': 'Accès refusé'}), 403
    d = request.get_json() or {}
    item = (d.get('item') or '').strip()
    if not item:
        return jsonify({'error': 'Item requis'}), 400
    q("UPDATE exec_criticites SET item=?,alias=?,niveau=?,delai_cloture=?,ordre=?,statut=? WHERE id=?",
      (item, (d.get('alias') or '').strip(), int(d.get('niveau') or 0), int(d.get('delai_cloture') or 0),
       int(d.get('ordre') or 0), d.get('statut') or 'actif', crit_id), commit=True)
    return jsonify({'status': 'ok'})


@execution_bp.route('/criticites/<crit_id>', methods=['DELETE'])
@token_required
def exec_criticites_delete(crit_id):
    if not _is_admin():
        return jsonify({'error': 'Accès refusé'}), 403
    q("DELETE FROM exec_criticites WHERE id=?", (crit_id,), commit=True)
    return jsonify({'status': 'ok'})


# ══════════════════════════════════════
#  Paramètres M3 : Types de cas
# ══════════════════════════════════════

@execution_bp.route('/types-cas', methods=['GET'])
@token_required
def exec_types_cas_list():
    rows = q("SELECT id,item,description,ordre,statut FROM exec_types_cas ORDER BY ordre,item") or []
    return jsonify(rows)


@execution_bp.route('/types-cas', methods=['POST'])
@token_required
def exec_types_cas_create():
    if not _is_admin():
        return jsonify({'error': 'Accès refusé'}), 403
    d = request.get_json() or {}
    item = (d.get('item') or '').strip()
    if not item:
        return jsonify({'error': 'Item requis'}), 400
    new_id = 'TC_' + uuid.uuid4().hex[:8].upper()
    q("INSERT INTO exec_types_cas (id,item,description,ordre,statut) VALUES (?,?,?,?,?)",
      (new_id, item, d.get('description') or '', int(d.get('ordre') or 0),
       d.get('statut') or 'actif'), commit=True)
    return jsonify({'id': new_id, 'status': 'ok'})


@execution_bp.route('/types-cas/<tc_id>', methods=['PUT'])
@token_required
def exec_types_cas_update(tc_id):
    if not _is_admin():
        return jsonify({'error': 'Accès refusé'}), 403
    d = request.get_json() or {}
    item = (d.get('item') or '').strip()
    if not item:
        return jsonify({'error': 'Item requis'}), 400
    q("UPDATE exec_types_cas SET item=?,description=?,ordre=?,statut=? WHERE id=?",
      (item, d.get('description') or '', int(d.get('ordre') or 0),
       d.get('statut') or 'actif', tc_id), commit=True)
    return jsonify({'status': 'ok'})


@execution_bp.route('/types-cas/<tc_id>', methods=['DELETE'])
@token_required
def exec_types_cas_delete(tc_id):
    if not _is_admin():
        return jsonify({'error': 'Accès refusé'}), 403
    q("DELETE FROM exec_types_cas WHERE id=?", (tc_id,), commit=True)
    return jsonify({'status': 'ok'})


@execution_bp.route('/mes-utilisateurs/<user_id>/reveal-password', methods=['POST'])
@token_required
def reveal_mes_utilisateur_password(user_id):
    pid, err = _mes_utilisateurs_guard()
    if err:
        return err
    if not _load_target_user(user_id, pid):
        return jsonify({'error': 'Utilisateur non trouvé ou hors scope'}), 404
    d = request.get_json() or {}
    my_pw = d.get('admin_password', '')
    if not my_pw:
        return jsonify({'error': 'Mot de passe requis'}), 400
    me = q("SELECT password_hash FROM users WHERE id=?", (g.current_user['id'],), one=True)
    if not me or not bcrypt.checkpw(my_pw.encode(), me['password_hash'].encode()):
        return jsonify({'error': 'Mot de passe incorrect'}), 403
    user = q("SELECT temp_password FROM users WHERE id=?", (user_id,), one=True)
    if not user or not user.get('temp_password'):
        return jsonify({'error': 'Aucun mot de passe temporaire disponible'}), 404
    return jsonify({'temp_password': user['temp_password']})


# ══════════════════════════════════════════════════════════════════
#  Checklists — Export / Import xlsx (items uniquement)
# ══════════════════════════════════════════════════════════════════

_CHECKLIST_XLSX_HEADERS = [
    'Ordre', 'Réf. Item', 'Thème', 'Sous-thème', 'Réf. Règlement', 'Description', 'Directives'
]

def _checklist_export_resolve_labels():
    """Charge les libellés thèmes/sous-thèmes utiles à l'export."""
    themes = {r['id']: r.get('libelle') or '' for r in (q("SELECT id,libelle FROM themes_supervision") or [])}
    sous_themes = {r['id']: r.get('libelle') or '' for r in (q("SELECT id,libelle FROM exec_checklist_sous_themes") or [])}
    return themes, sous_themes


@execution_bp.route('/checklists/<cl_id>/export-xlsx', methods=['GET'])
@token_required
def export_checklist_xlsx(cl_id):
    try:
        cl = q("SELECT * FROM exec_checklists WHERE id=?", (cl_id,), one=True)
        if not cl:
            return jsonify({'error': 'Checklist introuvable'}), 404
        items = q("SELECT * FROM exec_checklist_items WHERE checklist_id=? ORDER BY ordre, id", (cl_id,)) or []
        themes, sous_themes = _checklist_export_resolve_labels()

        wb = Workbook()
        ws = wb.active
        ws.title = 'Items'
        n_cols = len(_CHECKLIST_XLSX_HEADERS)

        # Métadonnées (ligne 1)
        ws.cell(row=1, column=1, value=f"Checklist : {cl.get('nom') or ''}")
        ws.cell(row=1, column=1).font = Font(bold=True, size=12)
        try:
            ws.merge_cells(start_row=1, start_column=1, end_row=1, end_column=n_cols)
        except Exception:
            pass

        # En-tête colonnes (ligne 3) — ligne 2 d'aération
        hdr_font = Font(bold=True, color='FFFFFF', size=10)
        hdr_fill = PatternFill(start_color='1a365d', end_color='1a365d', fill_type='solid')
        for ci, h in enumerate(_CHECKLIST_XLSX_HEADERS, 1):
            c = ws.cell(row=3, column=ci, value=h)
            c.font = hdr_font; c.fill = hdr_fill
            c.alignment = Alignment(horizontal='center', vertical='center', wrap_text=True)

        # Lignes de données — ordre des colonnes :
        # Ordre | Réf. Item | Thème | Sous-thème | Réf. Règlement | Description | Directives
        for ri, it in enumerate(items, 4):
            ws.cell(row=ri, column=1, value=int(it.get('ordre') or 0))
            ws.cell(row=ri, column=2, value=str(it.get('ref_item') or ''))
            ws.cell(row=ri, column=3, value=themes.get(it.get('theme_id') or '', ''))
            ws.cell(row=ri, column=4, value=sous_themes.get(it.get('sous_theme_id') or '', ''))
            ws.cell(row=ri, column=5, value=str(it.get('ref_reglement') or ''))
            ws.cell(row=ri, column=6, value=str(it.get('description') or ''))
            ws.cell(row=ri, column=7, value=str(it.get('directives') or ''))
            for ci in range(1, n_cols + 1):
                ws.cell(row=ri, column=ci).alignment = Alignment(wrap_text=True, vertical='top')

        # Largeurs de colonnes (Ordre, Réf, Thème, Sous-thème, Réf. Règl., Description, Directives)
        widths = [8, 14, 20, 20, 28, 50, 50]
        for i, w in enumerate(widths, 1):
            ws.column_dimensions[get_column_letter(i)].width = w
        ws.freeze_panes = 'A4'

        buf = io.BytesIO()
        wb.save(buf); buf.seek(0)
        safe_name = (cl.get('nom') or 'checklist').replace('/', '_').replace('\\', '_')[:60]
        return send_file(buf, download_name=f'checklist_{safe_name}.xlsx', as_attachment=True,
                         mimetype='application/vnd.openxmlformats-officedocument.spreadsheetml.sheet')
    except Exception as e:
        import traceback; traceback.print_exc()
        return jsonify({'error': f'Export échoué : {e}'}), 500


@execution_bp.route('/checklists/<cl_id>/import-xlsx', methods=['POST'])
@token_required
@admin_required
def import_checklist_xlsx(cl_id):
    cl = q("SELECT id FROM exec_checklists WHERE id=?", (cl_id,), one=True)
    if not cl:
        return jsonify({'error': 'Checklist introuvable'}), 404
    if 'file' not in request.files:
        return jsonify({'error': 'Aucun fichier fourni'}), 400
    f = request.files['file']
    if not f.filename.lower().endswith('.xlsx'):
        return jsonify({'error': 'Format non supporté — utilisez .xlsx'}), 400

    # Mode : replace (par défaut) supprime les items existants ; append les conserve.
    mode = (request.form.get('mode') or 'replace').lower()

    try:
        wb = load_workbook(f, read_only=True, data_only=True)
        ws = wb.active
    except Exception as e:
        return jsonify({'error': f'Lecture xlsx impossible : {e}'}), 400

    # Détection de la ligne d'en-tête : on cherche une ligne dont la 1re cellule == 'Ordre'
    header_row = None
    for r_idx, row in enumerate(ws.iter_rows(values_only=True, max_row=20), 1):
        if row and str(row[0] or '').strip().lower() == 'ordre':
            header_row = r_idx
            break
    if header_row is None:
        return jsonify({'error': "Format non reconnu — colonne 'Ordre' introuvable dans les 20 premières lignes."}), 400

    # Pré-charge les lookups pour résoudre Thème / Sous-thème par libellé (insensible casse + accents)
    def _norm(s):
        import unicodedata
        s = (s or '').strip().lower()
        return ''.join(c for c in unicodedata.normalize('NFD', s) if unicodedata.category(c) != 'Mn')
    themes_rows = q("SELECT id,libelle FROM themes_supervision") or []
    themes_by_label = { _norm(r.get('libelle')): r['id'] for r in themes_rows if r.get('libelle') }
    sous_themes_rows = q("SELECT id,libelle,theme_id FROM exec_checklist_sous_themes WHERE checklist_id=?", (cl_id,)) or []
    sous_themes_by_label = { _norm(r.get('libelle')): r['id'] for r in sous_themes_rows if r.get('libelle') }

    # En mode replace : supprime tous les items existants de la checklist
    if mode == 'replace':
        q("DELETE FROM exec_checklist_items WHERE checklist_id=?", (cl_id,), commit=True)

    imported = 0
    for row in ws.iter_rows(min_row=header_row + 1, values_only=True):
        if not row or all(c is None or str(c).strip() == '' for c in row):
            continue
        # Mapping positionnel selon _CHECKLIST_XLSX_HEADERS
        # Ordre | Réf. Item | Thème | Sous-thème | Réf. Règlement | Description | Directives
        try:
            ordre = int(row[0]) if row[0] not in (None, '') else 0
        except Exception:
            ordre = 0
        ref_item = str(row[1] or '').strip()
        theme_lbl = str(row[2] or '').strip()
        sous_theme_lbl = str(row[3] or '').strip()
        ref_reglement = str(row[4] or '')
        description = str(row[5] or '').strip()
        directives = str(row[6] or '')
        theme_id = themes_by_label.get(_norm(theme_lbl), '') if theme_lbl else ''
        sous_theme_id = sous_themes_by_label.get(_norm(sous_theme_lbl), '') if sous_theme_lbl else ''
        item_id = f"exe_{uuid.uuid4().hex[:8]}"
        q("""INSERT INTO exec_checklist_items
             (id,checklist_id,ref_item,ref_reglement,description,directives,theme_id,sous_theme_id,statut_id,observations,ordre)
             VALUES (?,?,?,?,?,?,?,?,?,?,?)""",
          (item_id, cl_id, ref_item, ref_reglement, description, directives,
           theme_id, sous_theme_id, '', '', ordre), commit=True)
        imported += 1
    return jsonify({'status': 'ok', 'imported': imported, 'mode': mode})


# ══════════════════════════════════════════════════════════════════
#  Checklist renseignée (dossier) — Export xlsx / Import xlsx
# ══════════════════════════════════════════════════════════════════

_CHECKLIST_FILL_HEADERS = [
    'Ordre', 'Réf. Item', 'Réf. Règlement', 'Thème', 'Sous-thème', 'Description', 'Directives', 'Statut', 'Observations'
]


@execution_bp.route('/checklist-fill/<dossier_id>/<checklist_id>/export-xlsx', methods=['GET'])
@token_required
def export_checklist_fill_xlsx(dossier_id, checklist_id):
    try:
        cl = q("SELECT * FROM exec_checklists WHERE id=?", (checklist_id,), one=True)
        if not cl:
            return jsonify({'error': 'Checklist introuvable'}), 404
        items = q("SELECT * FROM exec_checklist_items WHERE checklist_id=? ORDER BY ordre, id", (checklist_id,)) or []
        themes, sous_themes = _checklist_export_resolve_labels()
        statuts = {r['id']: r.get('libelle') or '' for r in (q("SELECT id,libelle FROM exec_checklist_statuts") or [])}
        resp = q("SELECT * FROM exec_checklist_responses WHERE dossier_id=? AND checklist_id=?",
                 (dossier_id, checklist_id)) or []
        resp_by_item = {r['item_id']: r for r in resp}

        wb = Workbook()
        ws = wb.active
        ws.title = 'Checklist'
        n_cols = len(_CHECKLIST_FILL_HEADERS)
        ws.cell(row=1, column=1, value=f"Checklist : {cl.get('nom') or ''}")
        ws.cell(row=1, column=1).font = Font(bold=True, size=12)
        try:
            ws.merge_cells(start_row=1, start_column=1, end_row=1, end_column=n_cols)
        except Exception:
            pass
        hdr_font = Font(bold=True, color='FFFFFF', size=10)
        hdr_fill = PatternFill(start_color='1a365d', end_color='1a365d', fill_type='solid')
        for ci, h in enumerate(_CHECKLIST_FILL_HEADERS, 1):
            c = ws.cell(row=3, column=ci, value=h)
            c.font = hdr_font; c.fill = hdr_fill
            c.alignment = Alignment(horizontal='center', vertical='center', wrap_text=True)
        # Colonnes : Ordre | Réf. Item | Réf. Règlement | Thème | Sous-thème | Description | Directives | Statut | Observations
        for ri, it in enumerate(items, 4):
            r = resp_by_item.get(it.get('id'), {})
            ws.cell(row=ri, column=1, value=int(it.get('ordre') or 0))
            ws.cell(row=ri, column=2, value=str(it.get('ref_item') or ''))
            ws.cell(row=ri, column=3, value=str(it.get('ref_reglement') or ''))
            ws.cell(row=ri, column=4, value=themes.get(it.get('theme_id') or '', ''))
            ws.cell(row=ri, column=5, value=sous_themes.get(it.get('sous_theme_id') or '', ''))
            ws.cell(row=ri, column=6, value=str(it.get('description') or ''))
            ws.cell(row=ri, column=7, value=str(it.get('directives') or ''))
            ws.cell(row=ri, column=8, value=statuts.get(r.get('statut_id') or '', ''))
            ws.cell(row=ri, column=9, value=str(r.get('observations') or ''))
            for ci in range(1, n_cols + 1):
                ws.cell(row=ri, column=ci).alignment = Alignment(wrap_text=True, vertical='top')
        widths = [8, 14, 28, 20, 20, 44, 44, 22, 40]
        for i, w in enumerate(widths, 1):
            ws.column_dimensions[get_column_letter(i)].width = w
        ws.freeze_panes = 'A4'

        # Liste déroulante (data validation) sur la colonne Statut (H) — re-import facilité.
        statut_labels = [str(v) for v in statuts.values() if v]
        if statut_labels:
            last_row = max(4, 3 + len(items))
            joined = ','.join(lbl.replace(',', ' ') for lbl in statut_labels)
            if len(joined) <= 250:
                dv = DataValidation(type='list', formula1=f'"{joined}"', allow_blank=True, showDropDown=False)
                dv.error = 'Veuillez choisir un statut dans la liste.'
                dv.errorTitle = 'Statut invalide'
                dv.prompt = 'Sélectionnez un statut'
                dv.promptTitle = 'Statut'
                ws.add_data_validation(dv)
                dv.add(f'H4:H{last_row}')

        buf = io.BytesIO()
        wb.save(buf); buf.seek(0)
        safe_name = (cl.get('nom') or 'checklist').replace('/', '_').replace('\\', '_')[:60]
        return send_file(buf, download_name=f'checklist_renseignee_{safe_name}.xlsx', as_attachment=True,
                         mimetype='application/vnd.openxmlformats-officedocument.spreadsheetml.sheet')
    except Exception as e:
        import traceback; traceback.print_exc()
        return jsonify({'error': f'Export échoué : {e}'}), 500


@execution_bp.route('/checklist-fill/<dossier_id>/<checklist_id>/import-xlsx', methods=['POST'])
@token_required
def import_checklist_fill_xlsx(dossier_id, checklist_id):
    if 'file' not in request.files:
        return jsonify({'error': 'Aucun fichier fourni'}), 400
    f = request.files['file']
    if not f.filename.lower().endswith('.xlsx'):
        return jsonify({'error': 'Format non supporté — utilisez .xlsx'}), 400
    try:
        wb = load_workbook(f, read_only=True, data_only=True)
        ws = wb.active
    except Exception as e:
        return jsonify({'error': f'Lecture xlsx impossible : {e}'}), 400

    # Détection ligne d'en-tête
    header_row = None
    for r_idx, row in enumerate(ws.iter_rows(values_only=True, max_row=20), 1):
        if row and str(row[0] or '').strip().lower() == 'ordre':
            header_row = r_idx
            break
    if header_row is None:
        return jsonify({'error': "Format non reconnu — colonne 'Ordre' introuvable."}), 400

    def _norm(s):
        import unicodedata
        s = (s or '').strip().lower()
        return ''.join(c for c in unicodedata.normalize('NFD', s) if unicodedata.category(c) != 'Mn')

    items = q("SELECT id,ref_item FROM exec_checklist_items WHERE checklist_id=?", (checklist_id,)) or []
    items_by_ref = {}
    for it in items:
        items_by_ref.setdefault(_norm(it.get('ref_item')), it['id'])
    statuts = q("SELECT id,libelle FROM exec_checklist_statuts") or []
    statuts_by_lbl = { _norm(s.get('libelle')): s['id'] for s in statuts if s.get('libelle') }
    existing = q("SELECT * FROM exec_checklist_responses WHERE dossier_id=? AND checklist_id=?",
                 (dossier_id, checklist_id)) or []
    existing_by_item = {r['item_id']: r for r in existing}

    now = datetime.datetime.now().strftime('%Y-%m-%d %H:%M:%S')
    imported = 0
    for row in ws.iter_rows(min_row=header_row + 1, values_only=True):
        if not row or all(c is None or str(c).strip() == '' for c in row):
            continue
        # Colonnes : Ordre(0) | Réf. Item(1) | Réf. Règlement(2) | Thème(3) | Sous-thème(4)
        #          | Description(5) | Directives(6) | Statut(7) | Observations(8)
        ref_item = str(row[1] or '').strip()
        statut_lbl = str(row[7] or '').strip() if len(row) > 7 else ''
        observations = str(row[8] or '') if len(row) > 8 else ''
        item_id = items_by_ref.get(_norm(ref_item))
        if not item_id:
            continue
        statut_id = statuts_by_lbl.get(_norm(statut_lbl), '') if statut_lbl else ''
        ex = existing_by_item.get(item_id)
        if ex:
            q("""UPDATE exec_checklist_responses SET statut_id=?,observations=?,statut_resp=?,date_maj=?
                 WHERE id=?""",
              (statut_id, observations, 'brouillon', now, ex['id']), commit=True)
        else:
            q("""INSERT INTO exec_checklist_responses
                 (id,dossier_id,checklist_id,item_id,statut_id,observations,statut_resp,date_maj)
                 VALUES (?,?,?,?,?,?,?,?)""",
              (f"ecr_{uuid.uuid4().hex[:8]}", dossier_id, checklist_id, item_id,
               statut_id, observations, 'brouillon', now), commit=True)
        imported += 1
    return jsonify({'status': 'ok', 'imported': imported})


# ══════════════════════════════════════════════════════════════════
#  Sous-thèmes d'une checklist — Export / Import xlsx
# ══════════════════════════════════════════════════════════════════

@execution_bp.route('/checklists/<cl_id>/sous-themes/export-xlsx', methods=['GET'])
@token_required
def export_checklist_sous_themes_xlsx(cl_id):
    try:
        cl = q("SELECT * FROM exec_checklists WHERE id=?", (cl_id,), one=True)
        if not cl:
            return jsonify({'error': 'Checklist introuvable'}), 404
        rows = q("SELECT * FROM exec_checklist_sous_themes WHERE checklist_id=? ORDER BY ordre, libelle",
                 (cl_id,)) or []
        themes = {r['id']: r.get('libelle') or '' for r in (q("SELECT id,libelle FROM themes_supervision") or [])}

        wb = Workbook()
        ws = wb.active
        ws.title = 'Sous-themes'
        headers = ['Thème', 'Sous-thème', 'Ordre']
        ws.cell(row=1, column=1, value=f"Sous-thèmes — {cl.get('nom') or ''}")
        ws.cell(row=1, column=1).font = Font(bold=True, size=12)
        try:
            ws.merge_cells(start_row=1, start_column=1, end_row=1, end_column=len(headers))
        except Exception:
            pass
        hdr_font = Font(bold=True, color='FFFFFF', size=10)
        hdr_fill = PatternFill(start_color='1a365d', end_color='1a365d', fill_type='solid')
        for ci, h in enumerate(headers, 1):
            c = ws.cell(row=3, column=ci, value=h)
            c.font = hdr_font; c.fill = hdr_fill
            c.alignment = Alignment(horizontal='center', vertical='center')
        for ri, r in enumerate(rows, 4):
            ws.cell(row=ri, column=1, value=themes.get(r.get('theme_id') or '', ''))
            ws.cell(row=ri, column=2, value=str(r.get('libelle') or ''))
            ws.cell(row=ri, column=3, value=int(r.get('ordre') or 0))
        for i, w in enumerate([34, 40, 10], 1):
            ws.column_dimensions[get_column_letter(i)].width = w
        ws.freeze_panes = 'A4'
        buf = io.BytesIO()
        wb.save(buf); buf.seek(0)
        safe_name = (cl.get('nom') or 'checklist').replace('/', '_').replace('\\', '_')[:50]
        return send_file(buf, download_name=f'sous_themes_{safe_name}.xlsx', as_attachment=True,
                         mimetype='application/vnd.openxmlformats-officedocument.spreadsheetml.sheet')
    except Exception as e:
        import traceback; traceback.print_exc()
        return jsonify({'error': f'Export échoué : {e}'}), 500


@execution_bp.route('/checklists/<cl_id>/sous-themes/import-xlsx', methods=['POST'])
@token_required
@admin_required
def import_checklist_sous_themes_xlsx(cl_id):
    cl = q("SELECT id FROM exec_checklists WHERE id=?", (cl_id,), one=True)
    if not cl:
        return jsonify({'error': 'Checklist introuvable'}), 404
    if 'file' not in request.files:
        return jsonify({'error': 'Aucun fichier fourni'}), 400
    f = request.files['file']
    if not f.filename.lower().endswith('.xlsx'):
        return jsonify({'error': 'Format non supporté — utilisez .xlsx'}), 400
    try:
        wb = load_workbook(f, read_only=True, data_only=True)
        ws = wb.active
    except Exception as e:
        return jsonify({'error': f'Lecture xlsx impossible : {e}'}), 400

    # Détection ligne d'en-tête : 1re cellule == 'Thème'
    def _norm(s):
        import unicodedata
        s = (s or '').strip().lower()
        return ''.join(c for c in unicodedata.normalize('NFD', s) if unicodedata.category(c) != 'Mn')
    header_row = None
    for r_idx, row in enumerate(ws.iter_rows(values_only=True, max_row=20), 1):
        if row and _norm(str(row[0] or '')) == 'theme':
            header_row = r_idx
            break
    if header_row is None:
        return jsonify({'error': "Format non reconnu — colonne 'Thème' introuvable."}), 400

    themes_rows = q("SELECT id,libelle FROM themes_supervision") or []
    themes_by_label = { _norm(r.get('libelle')): r['id'] for r in themes_rows if r.get('libelle') }
    existing = q("SELECT * FROM exec_checklist_sous_themes WHERE checklist_id=?", (cl_id,)) or []
    # Clé d'unicité : (theme_id, libellé normalisé)
    existing_by_key = { (r.get('theme_id'), _norm(r.get('libelle'))): r['id'] for r in existing }

    imported = 0
    for row in ws.iter_rows(min_row=header_row + 1, values_only=True):
        if not row or all(c is None or str(c).strip() == '' for c in row):
            continue
        theme_lbl = str(row[0] or '').strip()
        libelle = str(row[1] or '').strip()
        try:
            ordre = int(row[2]) if len(row) > 2 and row[2] not in (None, '') else 0
        except Exception:
            ordre = 0
        if not libelle:
            continue
        theme_id = themes_by_label.get(_norm(theme_lbl), '')
        if not theme_id:
            continue  # thème inconnu → ligne ignorée
        key = (theme_id, _norm(libelle))
        if key in existing_by_key:
            q("UPDATE exec_checklist_sous_themes SET libelle=?,ordre=? WHERE id=?",
              (libelle, ordre, existing_by_key[key]), commit=True)
        else:
            q("""INSERT INTO exec_checklist_sous_themes (id,checklist_id,theme_id,libelle,ordre)
                 VALUES (?,?,?,?,?)""",
              (f"est_{uuid.uuid4().hex[:8]}", cl_id, theme_id, libelle, ordre), commit=True)
        imported += 1
    return jsonify({'status': 'ok', 'imported': imported})

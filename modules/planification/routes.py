"""
Module Planification de la Surveillance - Blueprint Flask
Routes: plans annuels, activités planifiées, workflow, import risques, exports
"""
import json, uuid, io, datetime
from flask import Blueprint, request, jsonify, g, send_file
import sys, os

# Import from core (avoids circular import with app)
sys.path.insert(0, os.path.join(os.path.dirname(__file__), '..', '..'))
from core import q, token_required, admin_required

planification_bp = Blueprint('planification', __name__)


# ══════════════════════════════════════
#  Helper: user M2 role
# ══════════════════════════════════════

def _user_m2_role():
    """Get current user's M2 role (Planification module role)."""
    return (g.current_user.get('role_m2') or 'M2_Non Autorisé')


def _user_domaines():
    """Get list of domaine IDs the current user is assigned to."""
    raw = g.current_user.get('domaines', '[]')
    if isinstance(raw, str):
        try:
            return json.loads(raw)
        except (json.JSONDecodeError, TypeError):
            return []
    return raw if isinstance(raw, list) else []


def _can_validate():
    return _user_m2_role() in ('M2_Validateur', 'M2_Administrateur')


def _can_contribute():
    return _user_m2_role() in ('M2_Contributeur', 'M2_Validateur', 'M2_Administrateur')


def _is_admin():
    return _user_m2_role() == 'M2_Administrateur'


# ══════════════════════════════════════
#  Plans Annuels CRUD
# ══════════════════════════════════════

@planification_bp.route('/plans', methods=['GET'])
@token_required
def list_plans():
    plans = q("SELECT * FROM plans_annuels ORDER BY annee DESC, date_creation DESC")
    # Attach activity count per plan
    for p in plans:
        count = q("SELECT COUNT(*) as cnt FROM activites_planifiees WHERE plan_id=?", (p['id'],), one=True)
        p['nb_activites'] = count['cnt'] if count else 0
    return jsonify(plans)


@planification_bp.route('/plans/<plan_id>', methods=['GET'])
@token_required
def get_plan(plan_id):
    plan = q("SELECT * FROM plans_annuels WHERE id=?", (plan_id,), one=True)
    if not plan:
        return jsonify({'error': 'Plan non trouvé'}), 404
    # Attach activities
    plan['activites'] = q("SELECT * FROM activites_planifiees WHERE plan_id=? ORDER BY ordre, date_debut", (plan_id,))
    return jsonify(plan)


@planification_bp.route('/plans', methods=['POST'])
@token_required
def create_plan():
    if not _can_contribute():
        return jsonify({'error': 'Non autorisé'}), 403
    data = request.get_json()
    plan_id = f"pla_{uuid.uuid4().hex[:8]}"
    q("""INSERT INTO plans_annuels (id, titre, annee, type, domaine_id, secteur_id, createur_id, statut)
         VALUES (?,?,?,?,?,?,?,?)""",
      (plan_id, data.get('titre', ''), data.get('annee', datetime.datetime.now().year),
       data.get('type', 'periodique'), data.get('domaine_id', ''), data.get('secteur_id', ''),
       g.current_user['id'], 'brouillon'), commit=True)
    _log_workflow(plan_id, 'creation', g.current_user['id'], 'Plan créé')
    return jsonify({'status': 'ok', 'id': plan_id}), 201


@planification_bp.route('/plans/<plan_id>', methods=['PUT'])
@token_required
def update_plan(plan_id):
    if not _can_contribute():
        return jsonify({'error': 'Non autorisé'}), 403
    data = request.get_json()
    sets = ', '.join([f"{k}=?" for k in data.keys() if k != 'id'])
    vals = [v for k, v in data.items() if k != 'id']
    vals.append(plan_id)
    q(f"UPDATE plans_annuels SET {sets} WHERE id=?", tuple(vals), commit=True)
    return jsonify({'status': 'ok'})


@planification_bp.route('/plans/<plan_id>', methods=['DELETE'])
@token_required
def delete_plan(plan_id):
    if not _is_admin():
        return jsonify({'error': 'Seul un administrateur peut supprimer un plan'}), 403
    q("DELETE FROM activites_planifiees WHERE plan_id=?", (plan_id,), commit=True)
    q("DELETE FROM plan_commentaires WHERE plan_id=?", (plan_id,), commit=True)
    q("DELETE FROM plan_workflow WHERE plan_id=?", (plan_id,), commit=True)
    q("DELETE FROM plan_versions WHERE plan_id=?", (plan_id,), commit=True)
    q("DELETE FROM plans_annuels WHERE id=?", (plan_id,), commit=True)
    return jsonify({'status': 'ok'})


# ══════════════════════════════════════
#  Phase 7 — Approbation DG + lettre de transmission (4.2.3.e-f)
# ══════════════════════════════════════

@planification_bp.route('/plans/<plan_id>/approuver-dg', methods=['POST'])
@token_required
def approuver_dg(plan_id):
    d = request.get_json() or {}
    user = getattr(g, 'current_user', {}) or {}
    now = datetime.datetime.utcnow().isoformat()
    commentaire = d.get('commentaire', '')
    lettre = d.get('lettre_transmission', '')
    q("""UPDATE plans_annuels SET statut=?, dg_id=?, date_approbation_dg=?, commentaire_dg=?, lettre_transmission=?
         WHERE id=?""",
      ('approuve_dg', user.get('id', ''), now, commentaire, lettre, plan_id), commit=True)
    return jsonify({'status': 'ok'})

@planification_bp.route('/plans/<plan_id>/transmettre', methods=['POST'])
@token_required
def transmettre_plan(plan_id):
    """Marque le plan comme transmis au prestataire (la lettre doit avoir été enregistrée)."""
    now = datetime.datetime.utcnow().isoformat()
    q("UPDATE plans_annuels SET statut=?, date_transmission_prestataire=? WHERE id=?",
      ('transmis', now, plan_id), commit=True)
    return jsonify({'status': 'ok'})


# ══════════════════════════════════════
#  Activités Planifiées CRUD
# ══════════════════════════════════════

@planification_bp.route('/all-activites', methods=['GET'])
@token_required
def all_activites():
    """Return all activities with their plan info for calendar/gantt views."""
    acts = q("""SELECT a.*, p.titre as plan_titre, p.type as plan_type, p.statut as plan_statut,
                       p.annee as plan_annee, p.parent_plan_id as plan_parent_id
                FROM activites_planifiees a
                JOIN plans_annuels p ON a.plan_id = p.id
                WHERE p.statut != 'archive'
                ORDER BY a.date_debut, a.ordre""")
    return jsonify(acts)


@planification_bp.route('/plans/<plan_id>/activites', methods=['GET'])
@token_required
def list_activites(plan_id):
    return jsonify(q("SELECT * FROM activites_planifiees WHERE plan_id=? ORDER BY ordre, date_debut", (plan_id,)))


@planification_bp.route('/plans/<plan_id>/activites', methods=['POST'])
@token_required
def create_activite(plan_id):
    if not _can_contribute():
        return jsonify({'error': 'Non autorisé'}), 403
    data = request.get_json()
    act_id = f"act_{uuid.uuid4().hex[:8]}"
    q("""INSERT INTO activites_planifiees
         (id, plan_id, prestataire_id, secteur_id, sous_activite_id, type_supervision_id,
          titre, date_debut, date_fin, priorite, statut,
          risk_label, risk_level, cycle_mois, frequence, intensite,
          inspecteurs, exigences, notes, ordre,
          objet, description_activite, mode_supervision_id, lieu_activite,
          themes_couverts, responsable_id, nombre_inspecteurs, sous_activite_ids)
         VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)""",
      (act_id, plan_id, data.get('prestataire_id', ''), data.get('secteur_id', ''),
       data.get('sous_activite_id', ''), data.get('type_supervision_id', ''),
       data.get('titre', ''), data.get('date_debut', ''), data.get('date_fin', ''),
       data.get('priorite', 'normale'), data.get('statut', 'planifie'),
       data.get('risk_label', ''), data.get('risk_level', ''),
       data.get('cycle_mois', 0), data.get('frequence', 0), data.get('intensite', ''),
       json.dumps(data.get('inspecteurs', [])), json.dumps(data.get('exigences', [])),
       data.get('notes', ''), data.get('ordre', 0),
       data.get('objet', ''), data.get('description_activite', ''),
       data.get('mode_supervision_id', ''), data.get('lieu_activite', ''),
       json.dumps(data.get('themes_couverts', [])),
       data.get('responsable_id', ''), data.get('nombre_inspecteurs', 1),
       json.dumps(data.get('sous_activite_ids', []))), commit=True)
    return jsonify({'status': 'ok', 'id': act_id}), 201


@planification_bp.route('/activites/<act_id>', methods=['PUT'])
@token_required
def update_activite(act_id):
    if not _can_contribute():
        return jsonify({'error': 'Non autorisé'}), 403
    data = request.get_json()
    # Serialize JSON fields
    for jf in ('inspecteurs', 'exigences', 'themes_couverts', 'sous_activite_ids'):
        if jf in data and isinstance(data[jf], list):
            data[jf] = json.dumps(data[jf])
    sets = ', '.join([f"{k}=?" for k in data.keys() if k != 'id'])
    vals = [v for k, v in data.items() if k != 'id']
    vals.append(act_id)
    q(f"UPDATE activites_planifiees SET {sets} WHERE id=?", tuple(vals), commit=True)
    return jsonify({'status': 'ok'})


@planification_bp.route('/activites/<act_id>', methods=['DELETE'])
@token_required
def delete_activite(act_id):
    if not _can_contribute():
        return jsonify({'error': 'Non autorisé'}), 403
    q("DELETE FROM activites_planifiees WHERE id=?", (act_id,), commit=True)
    return jsonify({'status': 'ok'})


# ══════════════════════════════════════
#  Prestataires Cycle Dates
# ══════════════════════════════════════

@planification_bp.route('/prestataires/<prest_id>/cycle', methods=['PUT'])
@token_required
def update_prestataire_cycle(prest_id):
    if not _can_validate():
        return jsonify({'error': 'Non autorisé - Validateur ou Administrateur requis'}), 403
    data = request.get_json()
    debut = data.get('debut_cycle', '')
    fin = data.get('fin_cycle', '')
    q("UPDATE prestataires SET debut_cycle=?, fin_cycle=? WHERE id=?",
      (debut, fin, prest_id), commit=True)
    return jsonify({'status': 'ok'})


@planification_bp.route('/prestataires-risques', methods=['GET'])
@token_required
def list_prestataires_with_risk():
    """List prestataires that have validated risk profiles (from plans_surveillance)."""
    # Get prestataires with valid evaluations
    evals = q("SELECT * FROM evaluations WHERE statut='valide' ORDER BY date DESC")
    seen = {}
    for ev in evals:
        pid = ev['prestataire_id']
        if pid not in seen:
            seen[pid] = ev

    results = []
    for pid, ev in seen.items():
        prest = q("SELECT * FROM prestataires WHERE id=?", (pid,), one=True)
        if not prest:
            continue
        try:
            resultats = json.loads(ev.get('resultats', '{}')) if isinstance(ev.get('resultats'), str) else ev.get('resultats', {})
        except (json.JSONDecodeError, TypeError):
            resultats = {}
        g_res = resultats.get('global', {})
        risk = g_res.get('globalRisk', {})
        csrbo = g_res.get('csrbo', 0)

        results.append({
            **prest,
            'risk_label': risk.get('label', ''),
            'risk_level': risk.get('risk', ''),
            'csrbo': csrbo,
            'frequence': risk.get('freq', 1),
            'intensite': _intensity_label(risk.get('csnMod', 1)),
            'evaluation_id': ev['id'],
            'evaluation_date': ev.get('date', ''),
            'resultats': resultats
        })

    return jsonify(results)


# ══════════════════════════════════════
#  Create Risk Profile (direct entry)
# ══════════════════════════════════════

@planification_bp.route('/risk-profiles', methods=['POST'])
@token_required
def create_risk_profile():
    """Create a validated risk profile directly (as an evaluation)."""
    data = request.get_json() or {}
    pid = data.get('prestataire_id', '')
    if not pid:
        return jsonify({'error': 'Prestataire requis'}), 400

    prest = q("SELECT * FROM prestataires WHERE id=?", (pid,), one=True)
    if not prest:
        return jsonify({'error': 'Prestataire introuvable'}), 404

    # Build resultats payload compatible with list_prestataires_with_risk reader
    risk_label = data.get('risk_label', '')
    csrbo = data.get('csrbo') or 12
    intensite = data.get('intensite', '')
    # Invert _intensity_label: approximate csnMod from label
    intensite_to_csn = {
        'Reduite': 2, 'Réduite': 2,
        'Moderee': 1.5, 'Modérée': 1.5,
        'Normale': 1,
        'Augmentee': 0.8, 'Augmentée': 0.8,
        'Renforcee': 0.5, 'Renforcée': 0.5,
    }
    csn_mod = intensite_to_csn.get(intensite, 1)

    # Per-sous-activité details
    sous_activites_in = data.get('sous_activites') or {}
    sa_payload = {}
    for sa_id, sa_data in sous_activites_in.items():
        sa_payload[sa_id] = {
            'risk': sa_data.get('risk', ''),
            'freq': sa_data.get('freq', 1),
            'intensite': sa_data.get('intensite', ''),
            'csrbo': csrbo
        }

    resultats = {
        'global': {
            'globalRisk': {
                'label': risk_label,
                'risk': risk_label,
                'freq': 1,
                'csnMod': csn_mod
            },
            'csrbo': csrbo
        },
        'sousActivites': sa_payload
    }

    eval_id = f"eva_{uuid.uuid4().hex[:8]}"
    eval_date = data.get('evaluation_date') or datetime.datetime.now().isoformat()
    # Only include date part if a plain YYYY-MM-DD was provided
    q("""INSERT INTO evaluations (id, prestataire_id, secteur_id, domaine_id, evaluateur_id,
         date, statut, resultats, date_validation)
         VALUES (?,?,?,?,?,?,?,?,?)""",
      (eval_id, pid, data.get('secteur_id', '') or prest.get('secteur_id', ''),
       prest.get('domaine_id', ''), g.current_user['id'],
       eval_date, 'valide', json.dumps(resultats),
       datetime.datetime.now().isoformat()), commit=True)

    # Persist cycle dates on the prestataire (same columns used by the cycle editor)
    debut = data.get('debut_cycle', '')
    fin = data.get('fin_cycle', '')
    if debut or fin:
        try:
            q("UPDATE prestataires SET debut_cycle=?, fin_cycle=? WHERE id=?",
              (debut, fin, pid), commit=True)
        except Exception:
            # Column may not exist — ignore silently
            pass

    return jsonify({'status': 'ok', 'evaluation_id': eval_id})


# ══════════════════════════════════════
#  Import Profils de Risque
# ══════════════════════════════════════

@planification_bp.route('/plans/<plan_id>/import-risques', methods=['POST'])
@token_required
def import_risk_profiles(plan_id):
    """Import validated risk profiles and auto-generate planned activities."""
    plan = q("SELECT * FROM plans_annuels WHERE id=?", (plan_id,), one=True)
    if not plan:
        return jsonify({'error': 'Plan non trouvé'}), 404

    # Get latest validated evaluations per prestataire
    evals = q("SELECT * FROM evaluations WHERE statut='valide' ORDER BY date DESC")
    seen = {}
    for ev in evals:
        pid = ev['prestataire_id']
        if pid not in seen:
            seen[pid] = ev

    annee = plan.get('annee', datetime.datetime.now().year)
    risk_snapshot = []
    created = 0

    # Pre-check: stop if any candidate prestataire already has imported activities in this plan
    for pid, ev in seen.items():
        # Apply same filters to avoid false positives
        if plan.get('domaine_id') and ev.get('domaine_id') != plan['domaine_id']:
            continue
        if plan.get('secteur_id') and ev.get('secteur_id') != plan['secteur_id']:
            continue
        existing = q("SELECT id FROM activites_planifiees WHERE plan_id=? AND prestataire_id=?",
                     (plan_id, pid), one=True)
        if existing:
            prest = q("SELECT nom FROM prestataires WHERE id=?", (pid,), one=True)
            prest_nom = prest['nom'] if prest else pid
            return jsonify({
                'error': f"Importation interrompue : les activités de « {prest_nom} » ont déjà été importées.",
                'code': 'duplicate_import',
                'prestataire_id': pid,
                'prestataire_nom': prest_nom
            }), 409

    for pid, ev in seen.items():
        try:
            resultats = json.loads(ev.get('resultats', '{}')) if isinstance(ev.get('resultats'), str) else ev.get('resultats', {})
        except (json.JSONDecodeError, TypeError):
            resultats = {}

        g_res = resultats.get('global', {})
        risk = g_res.get('globalRisk', {})
        csrbo = g_res.get('csrbo', 0)

        # Filter by plan's domaine/secteur if set
        if plan.get('domaine_id') and ev.get('domaine_id') != plan['domaine_id']:
            continue
        if plan.get('secteur_id') and ev.get('secteur_id') != plan['secteur_id']:
            continue

        prest = q("SELECT * FROM prestataires WHERE id=?", (pid,), one=True)
        prest_nom = prest['nom'] if prest else pid

        # Snapshot
        risk_snapshot.append({
            'prestataire_id': pid,
            'prestataire_nom': prest_nom,
            'evaluation_id': ev['id'],
            'risk_label': risk.get('label', ''),
            'risk_level': risk.get('risk', ''),
            'csrbo': csrbo,
            'csn_mod': risk.get('csnMod', 1),
            'frequence': risk.get('freq', 1),
            'intensite': _intensity_label(risk.get('csnMod', 1)),
            'date': ev.get('date', '')
        })

        # Generate activities based on frequency
        freq = int(risk.get('freq', 1) or 1)
        cycle_months = int(csrbo) if csrbo else 12
        for i in range(freq):
            month_offset = int((12 / freq) * i)
            start_month = 1 + month_offset
            if start_month > 12:
                start_month = 12
            date_debut = f"{annee}-{start_month:02d}-01"
            end_month = start_month + 1 if start_month < 12 else 12
            date_fin = f"{annee}-{end_month:02d}-01"

            act_id = f"act_{uuid.uuid4().hex[:8]}"
            titre = f"Surveillance {prest_nom} ({i+1}/{freq})"
            q("""INSERT INTO activites_planifiees
                 (id, plan_id, prestataire_id, secteur_id, sous_activite_id, titre,
                  date_debut, date_fin, risk_label, risk_level, cycle_mois, frequence, intensite, ordre)
                 VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)""",
              (act_id, plan_id, pid, ev.get('secteur_id', ''), '',
               titre, date_debut, date_fin,
               risk.get('label', ''), risk.get('risk', ''),
               cycle_months, freq, _intensity_label(risk.get('csnMod', 1)),
               created), commit=True)
            created += 1

    # Save snapshot
    q("UPDATE plans_annuels SET risk_snapshot=? WHERE id=?",
      (json.dumps(risk_snapshot), plan_id), commit=True)

    return jsonify({'status': 'ok', 'imported': len(seen), 'activities_created': created, 'snapshot': risk_snapshot})


@planification_bp.route('/plans/<plan_id>/sync-risques', methods=['GET'])
@token_required
def sync_risk_profiles(plan_id):
    """Compare current risk profiles with plan snapshot to detect changes."""
    plan = q("SELECT * FROM plans_annuels WHERE id=?", (plan_id,), one=True)
    if not plan:
        return jsonify({'error': 'Plan non trouvé'}), 404

    try:
        snapshot = json.loads(plan.get('risk_snapshot', '[]')) if isinstance(plan.get('risk_snapshot'), str) else plan.get('risk_snapshot', [])
    except (json.JSONDecodeError, TypeError):
        snapshot = []

    snap_map = {s['prestataire_id']: s for s in snapshot}

    # Current profiles
    evals = q("SELECT * FROM evaluations WHERE statut='valide' ORDER BY date DESC")
    current = {}
    for ev in evals:
        pid = ev['prestataire_id']
        if pid not in current:
            try:
                resultats = json.loads(ev.get('resultats', '{}')) if isinstance(ev.get('resultats'), str) else ev.get('resultats', {})
            except (json.JSONDecodeError, TypeError):
                resultats = {}
            g_res = resultats.get('global', {})
            risk = g_res.get('globalRisk', {})
            current[pid] = {
                'risk_label': risk.get('label', ''),
                'risk_level': risk.get('risk', ''),
                'csrbo': g_res.get('csrbo', 0),
                'csn_mod': risk.get('csnMod', 1),
                'evaluation_id': ev['id']
            }

    # Prestataires with current activities in this plan
    plan_prest_ids = set(
        a['prestataire_id'] for a in
        q("SELECT prestataire_id FROM activites_planifiees WHERE plan_id=?", (plan_id,))
        if a.get('prestataire_id')
    )

    changes = []
    for pid, cur in current.items():
        snap = snap_map.get(pid)
        if not snap:
            # Never imported → nouveau
            changes.append({'prestataire_id': pid, 'type': 'nouveau', 'current': cur})
        elif snap.get('risk_label') != cur.get('risk_label') or snap.get('csrbo') != cur.get('csrbo'):
            # Previously imported, risk profile changed → modifié
            changes.append({
                'prestataire_id': pid, 'type': 'modifie',
                'avant': {'risk_label': snap.get('risk_label'), 'csrbo': snap.get('csrbo')},
                'apres': {'risk_label': cur.get('risk_label'), 'csrbo': cur.get('csrbo')}
            })
        elif pid not in plan_prest_ids:
            # Previously imported, profile unchanged, but activities were deleted → re-import allowed
            changes.append({'prestataire_id': pid, 'type': 'nouveau', 'current': cur})

    return jsonify({'changes': changes, 'has_changes': len(changes) > 0})


@planification_bp.route('/plans/<plan_id>/apply-sync', methods=['POST'])
@token_required
def apply_sync_changes(plan_id):
    """Apply selected sync changes — import only the chosen prestataire profiles.
    If the plan is 'valide', automatically create an amendment (brouillon) first,
    then import the new/modified activities into the amendment plan."""
    if not _can_contribute():
        return jsonify({'error': 'Non autorisé'}), 403
    plan = q("SELECT * FROM plans_annuels WHERE id=?", (plan_id,), one=True)
    if not plan:
        return jsonify({'error': 'Plan non trouvé'}), 404

    data = request.get_json() if request.is_json else {}
    selected_pids = data.get('prestataire_ids', [])
    if not selected_pids:
        return jsonify({'error': 'Aucun prestataire sélectionné'}), 400

    amended = False
    target_plan_id = plan_id

    # If plan is validated, auto-amend: create brouillon copy first
    if plan['statut'] == 'valide':
        old_version = plan.get('version', 1)
        new_version = old_version + 1

        # Save version history
        ver_id = f"ver_{uuid.uuid4().hex[:8]}"
        q("""INSERT INTO plan_versions (id, plan_id, version, modifie_par, motif, statut_avant)
             VALUES (?,?,?,?,?,?)""",
          (ver_id, plan_id, old_version, g.current_user['id'],
           'Amendement automatique — synchronisation des profils de risque', plan['statut']), commit=True)

        # Create amendment plan (brouillon copy)
        new_plan_id = f"pla_{uuid.uuid4().hex[:8]}"
        q("""INSERT INTO plans_annuels (id, titre, annee, type, domaine_id, secteur_id, createur_id,
             statut, version, metadata, risk_snapshot, parent_plan_id)
             VALUES (?,?,?,?,?,?,?,?,?,?,?,?)""",
          (new_plan_id, plan['titre'], plan['annee'], plan['type'],
           plan.get('domaine_id', ''), plan.get('secteur_id', ''),
           g.current_user['id'], 'brouillon', new_version,
           plan.get('metadata', '{}'), plan.get('risk_snapshot', '[]'), plan_id), commit=True)

        # Copy all existing activities to amendment plan
        old_activites = q("SELECT * FROM activites_planifiees WHERE plan_id=?", (plan_id,))
        for act in old_activites:
            new_act_id = f"act_{uuid.uuid4().hex[:8]}"
            root_parent_id = act.get('parent_activite_id') or act.get('id')
            q("""INSERT INTO activites_planifiees (id, plan_id, prestataire_id, secteur_id, sous_activite_id,
                 type_supervision_id, titre, date_debut, date_fin, priorite, statut, risk_label, risk_level,
                 cycle_mois, frequence, intensite, inspecteurs, exigences, notes, ordre, objet,
                 description_activite, mode_supervision_id, lieu_activite, themes_couverts,
                 responsable_id, nombre_inspecteurs, sous_activite_ids, parent_activite_id, reference)
                 VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)""",
              (new_act_id, new_plan_id, act.get('prestataire_id', ''), act.get('secteur_id', ''),
               act.get('sous_activite_id', ''), act.get('type_supervision_id', ''),
               act.get('titre', ''), act.get('date_debut', ''), act.get('date_fin', ''),
               act.get('priorite', 'normale'), act.get('statut', 'planifie'),
               act.get('risk_label', ''), act.get('risk_level', ''),
               act.get('cycle_mois', 0), act.get('frequence', 0), act.get('intensite', ''),
               act.get('inspecteurs', '[]'), act.get('exigences', '[]'),
               act.get('notes', ''), act.get('ordre', 0), act.get('objet', ''),
               act.get('description_activite', ''), act.get('mode_supervision_id', ''),
               act.get('lieu_activite', ''), act.get('themes_couverts', '[]'),
               act.get('responsable_id', ''), act.get('nombre_inspecteurs', 1),
               act.get('sous_activite_ids', '[]'), root_parent_id,
               act.get('reference', '') or ''), commit=True)

        _log_workflow(plan_id, 'amendement', g.current_user['id'],
                      'Amendement automatique — synchronisation des profils de risque', new_version)
        _log_workflow(new_plan_id, 'creation_amendement', g.current_user['id'],
                      'Amendement automatique — synchronisation des profils de risque', new_version)

        target_plan_id = new_plan_id
        amended = True
        plan = q("SELECT * FROM plans_annuels WHERE id=?", (target_plan_id,), one=True)

    annee = plan.get('annee', datetime.datetime.now().year)

    # Get latest validated evaluations per prestataire
    evals = q("SELECT * FROM evaluations WHERE statut='valide' ORDER BY date DESC")
    seen = {}
    for ev in evals:
        pid = ev['prestataire_id']
        if pid not in seen:
            seen[pid] = ev

    # Load existing snapshot from target plan
    try:
        snapshot = json.loads(plan.get('risk_snapshot', '[]')) if isinstance(plan.get('risk_snapshot'), str) else plan.get('risk_snapshot', [])
    except (json.JSONDecodeError, TypeError):
        snapshot = []

    created = 0
    skipped = 0
    for pid in selected_pids:
        ev = seen.get(pid)
        if not ev:
            continue

        try:
            resultats = json.loads(ev.get('resultats', '{}')) if isinstance(ev.get('resultats'), str) else ev.get('resultats', {})
        except (json.JSONDecodeError, TypeError):
            resultats = {}

        g_res = resultats.get('global', {})
        risk = g_res.get('globalRisk', {})
        csrbo = g_res.get('csrbo', 0)

        prest = q("SELECT * FROM prestataires WHERE id=?", (pid,), one=True)
        prest_nom = prest['nom'] if prest else pid

        # Update snapshot
        snap_entry = {
            'prestataire_id': pid,
            'prestataire_nom': prest_nom,
            'evaluation_id': ev['id'],
            'risk_label': risk.get('label', ''),
            'risk_level': risk.get('risk', ''),
            'csrbo': csrbo,
            'csn_mod': risk.get('csnMod', 1),
            'frequence': risk.get('freq', 1),
            'intensite': _intensity_label(risk.get('csnMod', 1)),
            'date': ev.get('date', '')
        }
        snapshot = [s for s in snapshot if s['prestataire_id'] != pid]
        snapshot.append(snap_entry)

        # For modified profiles in amendment: remove old activities for this prestataire, then recreate
        q("DELETE FROM activites_planifiees WHERE plan_id=? AND prestataire_id=?",
          (target_plan_id, pid), commit=True)

        # Generate activities
        freq = int(risk.get('freq', 1) or 1)
        cycle_months = int(csrbo) if csrbo else 12

        for i in range(freq):
            month_offset = int((12 / freq) * i)
            start_month = 1 + month_offset
            if start_month > 12:
                start_month = 12
            date_debut = f"{annee}-{start_month:02d}-01"
            end_month = start_month + 1 if start_month < 12 else 12
            date_fin = f"{annee}-{end_month:02d}-01"

            act_id = f"act_{uuid.uuid4().hex[:8]}"
            titre = f"Surveillance {prest_nom} ({i+1}/{freq})"
            q("""INSERT INTO activites_planifiees
                 (id, plan_id, prestataire_id, secteur_id, sous_activite_id, titre,
                  date_debut, date_fin, risk_label, risk_level, cycle_mois, frequence, intensite, ordre)
                 VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)""",
              (act_id, target_plan_id, pid, ev.get('secteur_id', ''), '',
               titre, date_debut, date_fin,
               risk.get('label', ''), risk.get('risk', ''),
               cycle_months, freq, _intensity_label(risk.get('csnMod', 1)),
               created), commit=True)
            created += 1

    # Save updated snapshot on target plan
    q("UPDATE plans_annuels SET risk_snapshot=? WHERE id=?",
      (json.dumps(snapshot), target_plan_id), commit=True)

    return jsonify({
        'status': 'ok',
        'activities_created': created,
        'skipped': skipped,
        'amended': amended,
        'target_plan_id': target_plan_id
    })


# ══════════════════════════════════════
#  Workflow
# ══════════════════════════════════════

@planification_bp.route('/plans/<plan_id>/soumettre', methods=['POST'])
@token_required
def submit_plan(plan_id):
    if not _can_contribute():
        return jsonify({'error': 'Non autorisé'}), 403
    plan = q("SELECT * FROM plans_annuels WHERE id=?", (plan_id,), one=True)
    if not plan or plan['statut'] not in ('brouillon', 'rejete', 'en_cours_amendement'):
        return jsonify({'error': 'Soumission impossible depuis ce statut'}), 400
    q("UPDATE plans_annuels SET statut='soumis', date_soumission=? WHERE id=?",
      (datetime.datetime.now().isoformat(), plan_id), commit=True)
    _log_workflow(plan_id, 'soumission', g.current_user['id'],
                  request.get_json().get('commentaire', '') if request.is_json else '')
    return jsonify({'status': 'ok'})


@planification_bp.route('/plans/<plan_id>/valider', methods=['POST'])
@token_required
def validate_plan(plan_id):
    if not _can_validate():
        return jsonify({'error': 'Non autorisé'}), 403
    plan = q("SELECT * FROM plans_annuels WHERE id=?", (plan_id,), one=True)
    if not plan or plan['statut'] != 'soumis':
        return jsonify({'error': 'Validation impossible depuis ce statut'}), 400
    data = request.get_json() if request.is_json else {}
    q("""UPDATE plans_annuels SET statut='valide', date_validation=?, validateur_id=?, commentaires_validation=?
         WHERE id=?""",
      (datetime.datetime.now().isoformat(), g.current_user['id'], data.get('commentaire', ''), plan_id), commit=True)

    # If this plan is an amendment (has parent_plan_id), archive the parent
    parent_id = plan.get('parent_plan_id', '')
    if parent_id:
        q("UPDATE plans_annuels SET statut='archive' WHERE id=?", (parent_id,), commit=True)
        _log_workflow(parent_id, 'archive_par_amendement', g.current_user['id'],
                      f"Remplacé par la version {plan.get('version', 1)}")

    _log_workflow(plan_id, 'validation', g.current_user['id'], data.get('commentaire', ''))
    return jsonify({'status': 'ok'})


@planification_bp.route('/plans/<plan_id>/rejeter', methods=['POST'])
@token_required
def reject_plan(plan_id):
    if not _can_validate():
        return jsonify({'error': 'Non autorisé'}), 403
    plan = q("SELECT * FROM plans_annuels WHERE id=?", (plan_id,), one=True)
    if not plan or plan['statut'] != 'soumis':
        return jsonify({'error': 'Rejet impossible depuis ce statut'}), 400
    data = request.get_json() if request.is_json else {}
    q("UPDATE plans_annuels SET statut='rejete', commentaires_validation=? WHERE id=?",
      (data.get('commentaire', ''), plan_id), commit=True)
    _log_workflow(plan_id, 'rejet', g.current_user['id'], data.get('commentaire', ''))
    return jsonify({'status': 'ok'})


@planification_bp.route('/plans/<plan_id>/archiver', methods=['POST'])
@token_required
def archive_plan(plan_id):
    if not _can_validate():
        return jsonify({'error': 'Non autorisé'}), 403
    plan = q("SELECT * FROM plans_annuels WHERE id=?", (plan_id,), one=True)
    if not plan or plan['statut'] == 'archive':
        return jsonify({'error': 'Archivage impossible depuis ce statut'}), 400
    q("UPDATE plans_annuels SET statut='archive' WHERE id=?", (plan_id,), commit=True)
    _log_workflow(plan_id, 'archive', g.current_user['id'], 'Archivé manuellement')
    return jsonify({'status': 'ok'})


@planification_bp.route('/plans/<plan_id>/amender', methods=['POST'])
@token_required
def amend_plan(plan_id):
    """Amendment: create a NEW plan as copy in brouillon. Old plan stays valide until new version is validated."""
    if not _can_contribute():
        return jsonify({'error': 'Non autorisé'}), 403
    plan = q("SELECT * FROM plans_annuels WHERE id=?", (plan_id,), one=True)
    if not plan or plan['statut'] != 'valide':
        return jsonify({'error': 'Amendement impossible depuis ce statut'}), 400
    data = request.get_json() if request.is_json else {}
    old_version = plan.get('version', 1)
    new_version = old_version + 1

    # Save version history for old plan
    ver_id = f"ver_{uuid.uuid4().hex[:8]}"
    q("""INSERT INTO plan_versions (id, plan_id, version, modifie_par, motif, statut_avant)
         VALUES (?,?,?,?,?,?)""",
      (ver_id, plan_id, old_version, g.current_user['id'], data.get('motif', ''), plan['statut']), commit=True)

    # Create NEW plan as copy with parent_plan_id pointing to old plan
    new_plan_id = f"pla_{uuid.uuid4().hex[:8]}"
    q("""INSERT INTO plans_annuels (id, titre, annee, type, domaine_id, secteur_id, createur_id,
         statut, version, metadata, risk_snapshot, parent_plan_id)
         VALUES (?,?,?,?,?,?,?,?,?,?,?,?)""",
      (new_plan_id, plan['titre'], plan['annee'], plan['type'],
       plan.get('domaine_id', ''), plan.get('secteur_id', ''),
       g.current_user['id'], 'brouillon', new_version,
       plan.get('metadata', '{}'), plan.get('risk_snapshot', '[]'), plan_id), commit=True)

    # Copy all activities from old plan to new plan.
    # We preserve the link back to the original activity id via parent_activite_id
    # so that Module 3 (Execution) can exclude already-triggered activities at sync time.
    old_activites = q("SELECT * FROM activites_planifiees WHERE plan_id=?", (plan_id,))
    for act in old_activites:
        new_act_id = f"act_{uuid.uuid4().hex[:8]}"
        # Walk back to the root ancestor id so nested amendments keep pointing
        # to the original (earliest) activity — matches the notifications chain.
        root_parent_id = act.get('parent_activite_id') or act.get('id')
        q("""INSERT INTO activites_planifiees (id, plan_id, prestataire_id, secteur_id, sous_activite_id,
             type_supervision_id, titre, date_debut, date_fin, priorite, statut, risk_label, risk_level,
             cycle_mois, frequence, intensite, inspecteurs, exigences, notes, ordre, objet,
             description_activite, mode_supervision_id, lieu_activite, themes_couverts,
             responsable_id, nombre_inspecteurs, sous_activite_ids, parent_activite_id, reference)
             VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)""",
          (new_act_id, new_plan_id, act.get('prestataire_id', ''), act.get('secteur_id', ''),
           act.get('sous_activite_id', ''), act.get('type_supervision_id', ''),
           act.get('titre', ''), act.get('date_debut', ''), act.get('date_fin', ''),
           act.get('priorite', 'normale'), act.get('statut', 'planifie'),
           act.get('risk_label', ''), act.get('risk_level', ''),
           act.get('cycle_mois', 0), act.get('frequence', 0), act.get('intensite', ''),
           act.get('inspecteurs', '[]'), act.get('exigences', '[]'),
           act.get('notes', ''), act.get('ordre', 0), act.get('objet', ''),
           act.get('description_activite', ''), act.get('mode_supervision_id', ''),
           act.get('lieu_activite', ''), act.get('themes_couverts', '[]'),
           act.get('responsable_id', ''), act.get('nombre_inspecteurs', 1),
           act.get('sous_activite_ids', '[]'), root_parent_id,
           act.get('reference', '') or ''), commit=True)

    _log_workflow(plan_id, 'amendement', g.current_user['id'], data.get('motif', ''), new_version)
    _log_workflow(new_plan_id, 'creation_amendement', g.current_user['id'], data.get('motif', ''), new_version)
    return jsonify({'status': 'ok', 'version': new_version, 'new_plan_id': new_plan_id})


@planification_bp.route('/plans/<plan_id>/annuler-amendement', methods=['POST'])
@token_required
def cancel_amendment(plan_id):
    """Cancel amendment: delete the new amendment plan (brouillon copy). Parent stays valide."""
    if not _can_contribute():
        return jsonify({'error': 'Non autorisé'}), 403
    plan = q("SELECT * FROM plans_annuels WHERE id=?", (plan_id,), one=True)
    if not plan:
        return jsonify({'error': 'Plan non trouvé'}), 404

    # This plan must be a brouillon amendment (has parent_plan_id)
    parent_id = plan.get('parent_plan_id', '')
    if not parent_id or plan['statut'] not in ('brouillon', 'rejete'):
        return jsonify({'error': 'Annulation impossible depuis ce statut'}), 400

    comment = ''
    if request.is_json:
        comment = request.get_json().get('commentaire', '')

    # Delete amendment activities and the plan itself
    q("DELETE FROM activites_planifiees WHERE plan_id=?", (plan_id,), commit=True)
    q("DELETE FROM plan_commentaires WHERE plan_id=?", (plan_id,), commit=True)
    q("DELETE FROM plan_workflow WHERE plan_id=?", (plan_id,), commit=True)
    q("DELETE FROM plans_annuels WHERE id=?", (plan_id,), commit=True)

    _log_workflow(parent_id, 'annulation_amendement', g.current_user['id'], comment)
    return jsonify({'status': 'ok', 'parent_plan_id': parent_id})


# ══════════════════════════════════════
#  Commentaires
# ══════════════════════════════════════

@planification_bp.route('/plans/<plan_id>/commentaires', methods=['GET'])
@token_required
def list_commentaires(plan_id):
    comments = q("SELECT * FROM plan_commentaires WHERE plan_id=? ORDER BY date_creation ASC", (plan_id,))
    workflows = q("SELECT * FROM plan_workflow WHERE plan_id=? ORDER BY date_action ASC", (plan_id,))

    # Build user name cache
    user_ids = set()
    for c in comments:
        if c.get('user_id'): user_ids.add(c['user_id'])
    for w in workflows:
        if w.get('user_id'): user_ids.add(w['user_id'])

    user_names = {}
    for uid in user_ids:
        u = q("SELECT nom, prenom FROM users WHERE id=?", (uid,), one=True)
        if u:
            user_names[uid] = f"{u['prenom'] or ''} {u['nom'] or ''}".strip()
        else:
            user_names[uid] = uid

    # Merge into timeline
    timeline = []
    for c in comments:
        c['timeline_type'] = 'comment'
        c['timeline_date'] = c.get('date_creation', '')
        c['user_display_name'] = user_names.get(c.get('user_id', ''), c.get('user_id', ''))
        timeline.append(c)
    for w in workflows:
        w['timeline_type'] = 'workflow'
        w['timeline_date'] = w.get('date_action', '')
        w['user_display_name'] = user_names.get(w.get('user_id', ''), w.get('user_id', ''))
        timeline.append(w)
    timeline.sort(key=lambda x: x.get('timeline_date', ''))
    return jsonify(timeline)


@planification_bp.route('/plans/<plan_id>/commentaires', methods=['POST'])
@token_required
def create_commentaire(plan_id):
    data = request.get_json()
    com_id = f"com_{uuid.uuid4().hex[:8]}"
    q("""INSERT INTO plan_commentaires (id, plan_id, activite_id, user_id, contenu, type)
         VALUES (?,?,?,?,?,?)""",
      (com_id, plan_id, data.get('activite_id', ''), g.current_user['id'],
       data.get('contenu', ''), data.get('type', 'commentaire')), commit=True)
    return jsonify({'status': 'ok', 'id': com_id}), 201


@planification_bp.route('/commentaires/<com_id>', methods=['DELETE'])
@token_required
def delete_commentaire(com_id):
    q("DELETE FROM plan_commentaires WHERE id=?", (com_id,), commit=True)
    return jsonify({'status': 'ok'})


# ══════════════════════════════════════
#  Versions & Workflow History
# ══════════════════════════════════════

@planification_bp.route('/plans/<plan_id>/versions', methods=['GET'])
@token_required
def list_versions(plan_id):
    return jsonify(q("SELECT * FROM plan_versions WHERE plan_id=? ORDER BY version DESC", (plan_id,)))


@planification_bp.route('/plans/<plan_id>/workflow', methods=['GET'])
@token_required
def list_workflow(plan_id):
    rows = q("SELECT * FROM plan_workflow WHERE plan_id=? ORDER BY date_action DESC", (plan_id,))
    # Resolve user display names (prenom + nom) so the UI can show the full name
    # instead of the internal user id (e.g. "u1").
    uids = {w['user_id'] for w in rows if w.get('user_id')}
    name_map = {}
    for uid in uids:
        u = q("SELECT nom, prenom FROM users WHERE id=?", (uid,), one=True)
        name_map[uid] = (f"{u['prenom'] or ''} {u['nom'] or ''}".strip() or uid) if u else uid
    for w in rows:
        w['user_display_name'] = name_map.get(w.get('user_id', ''), w.get('user_id', ''))
    return jsonify(rows)


# ══════════════════════════════════════
#  Dashboard Stats
# ══════════════════════════════════════

@planification_bp.route('/stats', methods=['GET'])
@token_required
def get_stats():
    total = q("SELECT COUNT(*) as cnt FROM plans_annuels", one=True)
    by_status = {}
    for s in ('brouillon', 'soumis', 'en_revue', 'valide', 'rejete', 'en_cours_amendement'):
        r = q("SELECT COUNT(*) as cnt FROM plans_annuels WHERE statut=?", (s,), one=True)
        by_status[s] = r['cnt'] if r else 0
    total_act = q("SELECT COUNT(*) as cnt FROM activites_planifiees", one=True)
    return jsonify({
        'total_plans': total['cnt'] if total else 0,
        'par_statut': by_status,
        'total_activites': total_act['cnt'] if total_act else 0
    })


# ══════════════════════════════════════
#  Export PDF
# ══════════════════════════════════════

@planification_bp.route('/plans/<plan_id>/export-pdf', methods=['GET'])
@token_required
def export_plan_pdf(plan_id):
    from fpdf import FPDF
    import base64, tempfile

    plan = q("SELECT * FROM plans_annuels WHERE id=?", (plan_id,), one=True)
    if not plan:
        return jsonify({'error': 'Plan non trouvé'}), 404

    activites = q("SELECT * FROM activites_planifiees WHERE plan_id=? ORDER BY date_debut, ordre", (plan_id,))
    aac = q("SELECT * FROM aac_config LIMIT 1", one=True) or {}

    pdf = FPDF()
    pdf.add_page('L')  # Landscape for more columns
    pdf.set_auto_page_break(auto=True, margin=15)

    # Header with logo
    logo_path = None
    if aac.get('logo_data') and aac['logo_data'].startswith('data:image'):
        try:
            header_data = aac['logo_data'].split(',', 1)[1]
            img_bytes = base64.b64decode(header_data)
            ext = 'png' if 'png' in aac['logo_data'] else 'jpg'
            logo_path = tempfile.NamedTemporaryFile(suffix=f'.{ext}', delete=False).name
            with open(logo_path, 'wb') as f:
                f.write(img_bytes)
            pdf.image(logo_path, x=10, y=8, w=20)
        except Exception:
            logo_path = None

    pdf.set_font('Helvetica', 'B', 10)
    pdf.cell(0, 5, _safe(aac.get('nom', '')), ln=True, align='C')
    pdf.set_font('Helvetica', '', 9)
    pdf.cell(0, 5, _safe(aac.get('sigle', 'AAC')), ln=True, align='C')
    pdf.ln(3)

    pdf.set_font('Helvetica', 'B', 14)
    pdf.cell(0, 8, _safe(plan.get('titre', 'Plan de Surveillance')), ln=True, align='C')
    pdf.set_font('Helvetica', '', 9)
    pdf.cell(0, 5, f"Annee: {plan.get('annee', '')} | Statut: {plan.get('statut', '').upper()} | Version: {plan.get('version', 1)}", ln=True, align='C')
    pdf.ln(5)

    # Group activities by prestataire
    if activites:
        grouped = {}
        for act in activites:
            pid = act.get('prestataire_id', '')
            if pid not in grouped:
                grouped[pid] = []
            grouped[pid].append(act)

        page_w = pdf.w - 20  # Landscape width minus margins

        for pid, acts in grouped.items():
            prest = q("SELECT nom FROM prestataires WHERE id=?", (pid,), one=True)
            prest_nom = _safe(prest['nom']) if prest else 'Sans prestataire'

            # Prestataire header — blue background
            pdf.set_fill_color(41, 98, 255)
            pdf.set_text_color(255, 255, 255)
            pdf.set_font('Helvetica', 'B', 10)
            pdf.cell(0, 8, f"  {prest_nom} ({len(acts)} activite(s))", ln=True, fill=True)
            pdf.set_text_color(0, 0, 0)

            for idx, act in enumerate(acts, 1):
                # Resolve references
                sect = q("SELECT code, nom FROM secteurs WHERE id=?", (act.get('secteur_id', ''),), one=True)
                sect_label = _safe(f"{sect['code']} - {sect['nom']}"[:50]) if sect else ''
                ts = q("SELECT type_supervision FROM types_supervision WHERE id=?", (act.get('type_supervision_id', ''),), one=True)
                ts_label = _safe(ts['type_supervision']) if ts else ''
                ms = q("SELECT mode FROM modes_supervision WHERE id=?", (act.get('mode_supervision_id', ''),), one=True)
                ms_label = _safe(ms['mode']) if ms else ''
                resp = q("SELECT nom, prenom FROM inspecteurs WHERE id=?", (act.get('responsable_id', ''),), one=True)
                resp_label = _safe(f"{resp['nom']} {resp['prenom']}") if resp else ''

                # Activity header — light blue
                pdf.set_fill_color(230, 238, 255)
                pdf.set_font('Helvetica', 'B', 8)
                objet = _safe(act.get('objet') or act.get('titre', ''))
                pdf.cell(0, 6, f"  Activite {idx}: {objet}", ln=True, fill=True, border='LRT')

                # Description if any
                desc = _safe(act.get('description_activite', ''))
                if desc:
                    pdf.set_font('Helvetica', 'I', 7)
                    pdf.cell(0, 5, f"    {desc[:120]}", ln=True, border='LR')

                # Activity details in 2-column grid
                pdf.set_font('Helvetica', '', 7)
                half = page_w / 2
                details = [
                    ('Secteur', sect_label),
                    ('Type de Supervision', ts_label),
                    ('Mode de Supervision', ms_label),
                    ('Lieu', _safe(act.get('lieu_activite', ''))),
                    ('Date Debut', act.get('date_debut', '')[:10]),
                    ('Date Fin', act.get('date_fin', '')[:10]),
                    ('Responsable', resp_label),
                    ('Nb Inspecteurs', str(act.get('nombre_inspecteurs', 1))),
                ]
                for i in range(0, len(details), 2):
                    lbl1, val1 = details[i]
                    pdf.set_font('Helvetica', 'B', 6.5)
                    pdf.cell(28, 4.5, f"  {lbl1}:", border=0)
                    pdf.set_font('Helvetica', '', 6.5)
                    pdf.cell(half - 28, 4.5, val1, border=0)
                    if i + 1 < len(details):
                        lbl2, val2 = details[i + 1]
                        pdf.set_font('Helvetica', 'B', 6.5)
                        pdf.cell(28, 4.5, f"  {lbl2}:", border=0)
                        pdf.set_font('Helvetica', '', 6.5)
                        pdf.cell(half - 28, 4.5, val2, border=0)
                    pdf.ln()

                # Sous-activites / Themes couverts as TABLE (columns = sous-activites)
                sa_ids = []
                try:
                    raw_sa = act.get('sous_activite_ids', '[]')
                    sa_ids = json.loads(raw_sa) if isinstance(raw_sa, str) else (raw_sa or [])
                except (json.JSONDecodeError, TypeError):
                    if act.get('sous_activite_id'):
                        sa_ids = [act['sous_activite_id']]

                theme_ids = []
                try:
                    raw_th = act.get('themes_couverts', '[]')
                    theme_ids = json.loads(raw_th) if isinstance(raw_th, str) else (raw_th or [])
                except (json.JSONDecodeError, TypeError):
                    pass

                # Build SA -> themes mapping
                sa_list = []
                for sa_id in sa_ids:
                    sa = q("SELECT id, code, nom FROM sous_activites WHERE id=?", (sa_id,), one=True)
                    if sa:
                        sa_themes = []
                        for th_id in theme_ids:
                            th = q("SELECT libelle, sous_activite_id FROM themes_supervision WHERE id=?", (th_id,), one=True)
                            if th and th.get('sous_activite_id') == sa_id:
                                sa_themes.append(_safe(th['libelle']))
                        sa_list.append({
                            'code': _safe(sa['code']),
                            'nom': _safe(sa['nom']),
                            'themes': sa_themes
                        })

                if sa_list:
                    pdf.set_font('Helvetica', 'B', 7)
                    pdf.cell(0, 5, '  Sous-activites / Themes couverts:', ln=True)

                    n_cols = len(sa_list)
                    table_margin = 3
                    table_w = page_w - table_margin
                    col_w = max(35.0, table_w / n_cols)
                    start_x = pdf.l_margin + table_margin
                    line_h = 3.5
                    y_top = pdf.get_y()

                    # Header row: SA code + nom (single line, truncated to fit col_w)
                    pdf.set_font('Helvetica', 'B', 6.5)
                    pdf.set_fill_color(235, 235, 235)
                    header_h = 5
                    for i, sa in enumerate(sa_list):
                        x = start_x + i * col_w
                        pdf.set_xy(x, y_top)
                        text = f"{sa['code']} - {sa['nom']}"
                        while pdf.get_string_width(text) > col_w - 2 and len(text) > 4:
                            text = text[:-1]
                        if text != f"{sa['code']} - {sa['nom']}":
                            text = text[:-3] + '...'
                        pdf.cell(col_w, header_h, f" {text}", border=1, fill=True, align='L')

                    # Body row: themes list per column — equal height per column
                    body_y = y_top + header_h
                    pdf.set_font('Helvetica', '', 6.5)
                    max_themes = max((max(len(sa['themes']), 1) for sa in sa_list), default=1)
                    body_h = line_h * max_themes + 1

                    # Page-break guard
                    if body_y + body_h > pdf.h - pdf.b_margin:
                        pdf.add_page('L')
                        y_top = pdf.get_y()
                        body_y = y_top + header_h
                        # Re-draw headers on new page
                        pdf.set_font('Helvetica', 'B', 6.5)
                        pdf.set_fill_color(235, 235, 235)
                        for i, sa in enumerate(sa_list):
                            x = start_x + i * col_w
                            pdf.set_xy(x, y_top)
                            text = f"{sa['code']} - {sa['nom']}"
                            while pdf.get_string_width(text) > col_w - 2 and len(text) > 4:
                                text = text[:-1]
                            if text != f"{sa['code']} - {sa['nom']}":
                                text = text[:-3] + '...'
                            pdf.cell(col_w, header_h, f" {text}", border=1, fill=True, align='L')
                        pdf.set_font('Helvetica', '', 6.5)

                    pdf.set_fill_color(255, 255, 255)
                    for i, sa in enumerate(sa_list):
                        x = start_x + i * col_w
                        # Outer border rectangle
                        pdf.rect(x, body_y, col_w, body_h, 'D')
                        # Write themes inside
                        if sa['themes']:
                            for j, t in enumerate(sa['themes']):
                                text = f"- {t}"
                                while pdf.get_string_width(text) > col_w - 2 and len(text) > 4:
                                    text = text[:-1]
                                if text != f"- {t}":
                                    text = text[:-3] + '...'
                                pdf.set_xy(x + 0.6, body_y + 0.5 + j * line_h)
                                pdf.cell(col_w - 1.2, line_h, text, border=0, align='L')
                        else:
                            pdf.set_xy(x + 0.6, body_y + 0.5)
                            pdf.cell(col_w - 1.2, line_h, '-', border=0, align='L')

                    pdf.set_xy(pdf.l_margin, body_y + body_h + 1)

                # Bottom border of activity block
                pdf.cell(0, 1, '', ln=True, border='T')

            pdf.ln(4)
    else:
        pdf.cell(0, 10, 'Aucune activite planifiee', ln=True, align='C')

    # Cleanup temp logo file
    if logo_path:
        try:
            import os
            os.unlink(logo_path)
        except Exception:
            pass

    buf = io.BytesIO(pdf.output())
    buf.seek(0)
    return send_file(buf, mimetype='application/pdf',
                     download_name=f"plan_{plan.get('annee', '')}_{plan_id[:8]}.pdf")


# ══════════════════════════════════════
#  Helpers
# ══════════════════════════════════════

def _safe(text):
    """Remove non-latin1 characters for FPDF."""
    if not text:
        return ''
    return text.encode('latin-1', 'replace').decode('latin-1')


def _intensity_label(csn_mod):
    if not csn_mod:
        return ''
    csn_mod = float(csn_mod)
    if csn_mod >= 2:
        return 'Reduite'
    elif csn_mod >= 1.5:
        return 'Moderee'
    elif csn_mod == 1:
        return 'Normale'
    elif csn_mod >= 0.75:
        return 'Augmentee'
    else:
        return 'Renforcee'


def _log_workflow(plan_id, action, user_id, commentaire='', version=1):
    wfl_id = f"wfl_{uuid.uuid4().hex[:8]}"
    q("""INSERT INTO plan_workflow (id, plan_id, action, user_id, commentaire, version)
         VALUES (?,?,?,?,?,?)""",
      (wfl_id, plan_id, action, user_id, commentaire, version), commit=True)

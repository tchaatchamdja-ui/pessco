"""
Module Profils de Risque - Blueprint Flask
Routes: évaluations, profils, plans, statistiques, indicateurs, exports
"""
import json, uuid, io, base64, datetime
from flask import Blueprint, request, jsonify, g, send_file
import sys, os

# Add parent to path so we can import from core (avoids circular import with app)
sys.path.insert(0, os.path.join(os.path.dirname(__file__), '..', '..'))
from core import q, token_required, admin_required, register_crud

profil_risque_bp = Blueprint('profil_risque', __name__)


# ══════════════════════════════════════
#  Module-specific CRUD (Indicateurs)
# ══════════════════════════════════════

register_crud(profil_risque_bp, 'indicateurs_conf', 'indicateurs-conf', is_blueprint=True)
register_crud(profil_risque_bp, 'indicateurs_perf', 'indicateurs-perf', is_blueprint=True)
register_crud(profil_risque_bp, 'indicateurs_complex', 'indicateurs-complex', is_blueprint=True)


# ══════════════════════════════════════
#  Evaluations
# ══════════════════════════════════════

@profil_risque_bp.route('/evaluations', methods=['GET'])
@token_required
def list_evaluations():
    rows = q("SELECT * FROM evaluations ORDER BY date DESC")
    for r in rows:
        for f in ('notes_conf','notes_perf','notes_comp','resultats','snapshot','generalites','evaluateurs_designes','notes_per_evaluator','notes_per_evaluator_draft','commentaires_indicateurs'):
            if isinstance(r.get(f), str):
                try: r[f] = json.loads(r[f])
                except: pass
    return jsonify(rows)

@profil_risque_bp.route('/evaluations/<item_id>', methods=['GET'])
@token_required
def get_evaluation(item_id):
    r = q("SELECT * FROM evaluations WHERE id=?", (item_id,), one=True)
    if not r:
        return jsonify({'error': 'Non trouvé'}), 404
    for f in ('notes_conf','notes_perf','notes_comp','resultats','snapshot','generalites','evaluateurs_designes','notes_per_evaluator','notes_per_evaluator_draft','commentaires_indicateurs'):
        if isinstance(r.get(f), str):
            try: r[f] = json.loads(r[f])
            except: pass
    return jsonify(r)

@profil_risque_bp.route('/evaluations', methods=['POST'])
@token_required
def create_evaluation():
    d = request.get_json()
    eid = d.get('id') or f"eval_{uuid.uuid4().hex[:8]}"
    q("""INSERT INTO evaluations (id,prestataire_id,secteur_id,domaine_id,evaluateur_id,statut,
         notes_conf,notes_perf,notes_comp,resultats,snapshot,commentaires)
         VALUES (?,?,?,?,?,?,?,?,?,?,?,?)""",
      (eid, d.get('prestataire_id',''), d.get('secteur_id',''), d.get('domaine_id',''),
       g.current_user['id'], d.get('statut','brouillon'),
       json.dumps(d.get('notes_conf',{})), json.dumps(d.get('notes_perf',{})),
       json.dumps(d.get('notes_comp',{})), json.dumps(d.get('resultats',{})),
       json.dumps(d.get('snapshot',{})), d.get('commentaires','')), commit=True)
    return jsonify({'status':'ok','id':eid}), 201

@profil_risque_bp.route('/evaluations/<item_id>', methods=['PUT'])
@token_required
def update_evaluation(item_id):
    d = request.get_json()
    sets, vals = [], []
    for k,v in d.items():
        if k == 'id': continue
        if k in ('notes_conf','notes_perf','notes_comp','resultats','snapshot','generalites','evaluateurs_designes','notes_per_evaluator','notes_per_evaluator_draft','commentaires_indicateurs'):
            v = json.dumps(v)
        sets.append(f"{k}=?")
        vals.append(v)
    vals.append(item_id)
    q(f"UPDATE evaluations SET {','.join(sets)} WHERE id=?", tuple(vals), commit=True)
    return jsonify({'status':'ok'})

@profil_risque_bp.route('/evaluations/<item_id>', methods=['DELETE'])
@token_required
def delete_evaluation(item_id):
    q("DELETE FROM evaluations WHERE id=?", (item_id,), commit=True)
    return jsonify({'status':'ok'})


# ══════════════════════════════════════
#  Phase 4 — Workflow validation directeur (4.2.2.f)
# ══════════════════════════════════════

@profil_risque_bp.route('/evaluations/<eval_id>/soumettre-directeur', methods=['POST'])
@token_required
def soumettre_directeur(eval_id):
    now = datetime.datetime.utcnow().isoformat()
    q("UPDATE evaluations SET statut=?, date_soumission_directeur=? WHERE id=?",
      ('soumis_directeur', now, eval_id), commit=True)
    return jsonify({'status': 'ok'})

@profil_risque_bp.route('/evaluations/<eval_id>/decision-directeur', methods=['POST'])
@token_required
def decision_directeur(eval_id):
    """Director validates or returns the evaluation with comments."""
    d = request.get_json() or {}
    decision = d.get('decision', '')  # 'valider' | 'renvoyer'
    commentaire = d.get('commentaire', '')
    now = datetime.datetime.utcnow().isoformat()
    user = getattr(g, 'current_user', {}) or {}
    if decision == 'valider':
        q("UPDATE evaluations SET statut=?, directeur_id=?, commentaire_directeur=?, date_revue_directeur=?, date_validation=? WHERE id=?",
          ('valide', user.get('id', ''), commentaire, now, now, eval_id), commit=True)
    elif decision == 'renvoyer':
        q("UPDATE evaluations SET statut=?, directeur_id=?, commentaire_directeur=?, date_revue_directeur=? WHERE id=?",
          ('renvoyee', user.get('id', ''), commentaire, now, eval_id), commit=True)
    elif decision == 'accepter':
        q("UPDATE evaluations SET statut=?, directeur_id=?, date_revue_directeur=? WHERE id=?",
          ('acceptee', user.get('id', ''), now, eval_id), commit=True)
    elif decision == 'rejeter':
        q("UPDATE evaluations SET statut=?, directeur_id=?, commentaire_directeur=?, date_revue_directeur=? WHERE id=?",
          ('rejetee', user.get('id', ''), commentaire, now, eval_id), commit=True)
    elif decision == 'cloturer':
        q("UPDATE evaluations SET statut=?, directeur_id=?, date_revue_directeur=? WHERE id=?",
          ('cloturee', user.get('id', ''), now, eval_id), commit=True)
    else:
        return jsonify({'error': "Décision invalide"}), 400
    return jsonify({'status': 'ok'})


# ══════════════════════════════════════
#  Phase 8 — Révision (4.3)
# ══════════════════════════════════════

@profil_risque_bp.route('/evaluations/<eval_id>/reevaluer', methods=['POST'])
@token_required
def reevaluer(eval_id):
    src = q("SELECT * FROM evaluations WHERE id=?", (eval_id,), one=True)
    if not src: return jsonify({'error': 'Non trouvé'}), 404
    d = request.get_json() or {}
    motif = d.get('motif', 'fin_cycle')
    new_id = f"eval_{uuid.uuid4().hex[:8]}"
    q("""INSERT INTO evaluations (id, prestataire_id, secteur_id, domaine_id, evaluateur_id, statut,
         notes_conf, notes_perf, notes_comp, generalites, parent_eval_id, motif_revision, date)
         VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)""",
      (new_id, src.get('prestataire_id',''), src.get('secteur_id',''), src.get('domaine_id',''),
       getattr(g, 'current_user', {}).get('id',''), 'brouillon',
       src.get('notes_conf','{}'), src.get('notes_perf','{}'), src.get('notes_comp','{}'),
       src.get('generalites','{}'), eval_id, motif, datetime.datetime.utcnow().isoformat()), commit=True)
    return jsonify({'status': 'ok', 'id': new_id})


# ══════════════════════════════════════
#  Phase 3 — Réunions évaluateurs (4.2.2.e)
# ══════════════════════════════════════

@profil_risque_bp.route('/eval-reunions', methods=['GET'])
@token_required
def list_eval_reunions():
    eval_id = request.args.get('eval_id', '')
    if eval_id:
        rows = q("SELECT * FROM eval_reunions WHERE eval_id=? ORDER BY date DESC", (eval_id,))
    else:
        rows = q("SELECT * FROM eval_reunions ORDER BY date DESC")
    for r in rows:
        for f in ('participants', 'notes_finales', 'consolidation_data'):
            if isinstance(r.get(f), str):
                try: r[f] = json.loads(r[f])
                except: pass
    return jsonify(rows)

@profil_risque_bp.route('/eval-reunions', methods=['POST'])
@token_required
def create_eval_reunion():
    d = request.get_json() or {}
    rid = d.get('id') or f"reun_{uuid.uuid4().hex[:8]}"
    user = getattr(g, 'current_user', {}) or {}
    q("""INSERT INTO eval_reunions (id, eval_id, date, participants, ordre_du_jour, compte_rendu, notes_finales, consolidation_data, created_by)
         VALUES (?,?,?,?,?,?,?,?,?)""",
      (rid, d.get('eval_id',''), d.get('date',''),
       json.dumps(d.get('participants', [])), d.get('ordre_du_jour',''),
       d.get('compte_rendu',''), json.dumps(d.get('notes_finales', {})),
       json.dumps(d.get('consolidation_data', {})), user.get('id','')), commit=True)
    return jsonify({'status':'ok','id':rid}), 201

@profil_risque_bp.route('/eval-reunions/<rid>', methods=['PUT'])
@token_required
def update_eval_reunion(rid):
    d = request.get_json() or {}
    sets, vals = [], []
    for k, v in d.items():
        if k == 'id': continue
        if k in ('participants','notes_finales','consolidation_data'): v = json.dumps(v)
        sets.append(f"{k}=?"); vals.append(v)
    vals.append(rid)
    q(f"UPDATE eval_reunions SET {','.join(sets)} WHERE id=?", tuple(vals), commit=True)
    return jsonify({'status':'ok'})

@profil_risque_bp.route('/eval-reunions/<rid>', methods=['DELETE'])
@token_required
def delete_eval_reunion(rid):
    q("DELETE FROM eval_reunions WHERE id=?", (rid,), commit=True)
    return jsonify({'status':'ok'})

@profil_risque_bp.route('/eval-reunions/<rid>/pdf', methods=['GET'])
@token_required
def export_eval_reunion_pdf(rid):
    """Export a meeting compte-rendu PDF with the consolidation as annex."""
    r = q("SELECT * FROM eval_reunions WHERE id=?", (rid,), one=True)
    if not r:
        return jsonify({'error': 'Réunion non trouvée'}), 404
    for f in ('participants', 'notes_finales', 'consolidation_data'):
        if isinstance(r.get(f), str):
            try: r[f] = json.loads(r[f])
            except: r[f] = {}
    eval_id = r.get('eval_id', '')
    ev = q("SELECT * FROM evaluations WHERE id=?", (eval_id,), one=True) or {}
    prest = q("SELECT * FROM prestataires WHERE id=?", (ev.get('prestataire_id', ''),), one=True) or {}
    sect = q("SELECT * FROM secteurs WHERE id=?", (ev.get('secteur_id', ''),), one=True) or {}

    from fpdf import FPDF
    pdf = FPDF()
    def _s(txt):
        if not txt: return ''
        s = str(txt)
        for k, v in {'’':"'", '‘':"'", '“':'"', '”':'"',
                     '–':'-', '—':'-', '…':'...', ' ':' '}.items():
            s = s.replace(k, v)
        return s.encode('latin-1', 'replace').decode('latin-1')

    pdf.alias_nb_pages(); pdf.set_auto_page_break(auto=True, margin=15); pdf.add_page()

    pdf.set_font('Helvetica', 'B', 16); pdf.set_text_color(26, 60, 110)
    pdf.cell(0, 10, _s('Compte-rendu de la réunion de consolidation'), ln=True, align='C')
    pdf.set_text_color(0, 0, 0); pdf.ln(4)

    pdf.set_font('Helvetica', '', 10)
    pdf.cell(40, 6, _s('Prestataire :'), 0, 0); pdf.set_font('Helvetica', 'B', 10)
    pdf.cell(0, 6, _s(prest.get('nom', '-')), ln=True)
    pdf.set_font('Helvetica', '', 10)
    pdf.cell(40, 6, _s('Secteur :'), 0, 0); pdf.set_font('Helvetica', 'B', 10)
    pdf.cell(0, 6, _s(f"{sect.get('code','')} - {sect.get('nom','-')}"), ln=True)
    pdf.set_font('Helvetica', '', 10)
    pdf.cell(40, 6, _s('Date de la réunion :'), 0, 0); pdf.set_font('Helvetica', 'B', 10)
    pdf.cell(0, 6, _s(r.get('date', '-') or '-'), ln=True)
    pdf.ln(4)

    pdf.set_font('Helvetica', 'B', 11); pdf.set_fill_color(232, 232, 232)
    pdf.cell(0, 7, _s('Participants'), ln=True, fill=True); pdf.ln(1)
    pdf.set_font('Helvetica', '', 9)
    parts = r.get('participants') if isinstance(r.get('participants'), list) else []
    if parts:
        for p in parts:
            pdf.cell(5); pdf.cell(0, 5, _s('- ' + str(p)), ln=True)
    else:
        pdf.cell(0, 5, _s('-'), ln=True)
    pdf.ln(3)

    if r.get('ordre_du_jour'):
        pdf.set_font('Helvetica', 'B', 11); pdf.cell(0, 7, _s("Ordre du jour"), ln=True, fill=True); pdf.ln(1)
        pdf.set_font('Helvetica', '', 9)
        for line in str(r.get('ordre_du_jour') or '').split('\n'):
            try: pdf.multi_cell(0, 5, _s(line), new_x='LMARGIN', new_y='NEXT')
            except Exception: pdf.cell(0, 5, _s(line[:100]), ln=True)
        pdf.ln(2)

    pdf.set_font('Helvetica', 'B', 11); pdf.cell(0, 7, _s('Compte rendu'), ln=True, fill=True); pdf.ln(1)
    pdf.set_font('Helvetica', '', 9)
    cr = str(r.get('compte_rendu') or '').strip() or '-'
    for line in cr.split('\n'):
        try: pdf.multi_cell(0, 5, _s(line), new_x='LMARGIN', new_y='NEXT')
        except Exception: pdf.cell(0, 5, _s(line[:100]), ln=True)
    pdf.ln(4)

    # Annexe : Consolidation des évaluations associée
    consol = r.get('consolidation_data') or {}
    changes = consol.get('cumulative_changes') or []
    if changes:
        pdf.add_page()
        pdf.set_font('Helvetica', 'B', 13); pdf.set_text_color(26, 60, 110)
        pdf.cell(0, 9, _s('Annexe : Consolidation des évaluations'), ln=True, align='C')
        pdf.set_text_color(0, 0, 0); pdf.ln(3)
        pdf.set_font('Helvetica', '', 9)
        pdf.cell(0, 5, _s(f"Total : {len(changes)} changement(s) consolidé(s)"), ln=True)
        pdf.ln(2)
        pdf.set_font('Helvetica', 'B', 8); pdf.set_fill_color(230, 230, 250)
        # Headers
        cols = [22, 30, 65, 25, 18, 18]
        for i, h in enumerate(['Type', 'Sous-activité', 'Indicateur', 'Code', 'Ancien', 'Nouveau']):
            pdf.cell(cols[i], 6, _s(h), 1, 0, 'L', True)
        pdf.ln()
        pdf.set_font('Helvetica', '', 7)
        for c in changes:
            pdf.cell(cols[0], 5, _s((c.get('type') or '')[:12]), 1)
            pdf.cell(cols[1], 5, _s((str(c.get('sa_code') or '') + ' ' + str(c.get('sa_nom') or ''))[:22]), 1)
            pdf.cell(cols[2], 5, _s((c.get('ind_label') or '')[:50]), 1)
            pdf.cell(cols[3], 5, _s(str(c.get('ind_code') or '')[:18]), 1)
            pdf.cell(cols[4], 5, _s(str(c.get('old') or '-')), 1, 0, 'C')
            pdf.cell(cols[5], 5, _s(str(c.get('new') or '-')), 1, 1, 'C')

    buf = io.BytesIO(); pdf.output(buf); buf.seek(0)
    safe_ref = (prest.get('nom') or 'reunion').replace(' ', '_').replace('/', '_')
    date_part = (r.get('date') or '').replace('/', '-') or 'sans_date'
    fname = f'Compte_rendu_consolidation_{safe_ref}_{date_part}.pdf'
    return send_file(buf, mimetype='application/pdf', as_attachment=True, download_name=fname)


# ══════════════════════════════════════
#  Phase 5 — Réunions avec prestataires (4.2.2.g)
# ══════════════════════════════════════

@profil_risque_bp.route('/eval-reunions-prest', methods=['GET'])
@token_required
def list_reunions_prest():
    eval_id = request.args.get('eval_id', '')
    if eval_id:
        rows = q("SELECT * FROM eval_reunions_prestataires WHERE eval_id=? ORDER BY date DESC", (eval_id,))
    else:
        rows = q("SELECT * FROM eval_reunions_prestataires ORDER BY date DESC")
    for r in rows:
        for f in ('participants_aac', 'participants_prestataire'):
            if isinstance(r.get(f), str):
                try: r[f] = json.loads(r[f])
                except: pass
    return jsonify(rows)

@profil_risque_bp.route('/eval-reunions-prest', methods=['POST'])
@token_required
def create_reunion_prest():
    d = request.get_json() or {}
    rid = d.get('id') or f"rprest_{uuid.uuid4().hex[:8]}"
    user = getattr(g, 'current_user', {}) or {}
    q("""INSERT INTO eval_reunions_prestataires (id, eval_id, prestataire_id, date,
         participants_aac, participants_prestataire, resume_echanges, recommandations,
         signature_aac, signature_prestataire, statut, created_by)
         VALUES (?,?,?,?,?,?,?,?,?,?,?,?)""",
      (rid, d.get('eval_id',''), d.get('prestataire_id',''), d.get('date',''),
       json.dumps(d.get('participants_aac', [])), json.dumps(d.get('participants_prestataire', [])),
       d.get('resume_echanges',''), d.get('recommandations',''),
       d.get('signature_aac',''), d.get('signature_prestataire',''),
       d.get('statut','brouillon'), user.get('id','')), commit=True)
    return jsonify({'status':'ok','id':rid}), 201

@profil_risque_bp.route('/eval-reunions-prest/<rid>', methods=['PUT'])
@token_required
def update_reunion_prest(rid):
    d = request.get_json() or {}
    sets, vals = [], []
    for k, v in d.items():
        if k == 'id': continue
        if k in ('participants_aac', 'participants_prestataire'): v = json.dumps(v)
        sets.append(f"{k}=?"); vals.append(v)
    vals.append(rid)
    q(f"UPDATE eval_reunions_prestataires SET {','.join(sets)} WHERE id=?", tuple(vals), commit=True)
    return jsonify({'status':'ok'})

@profil_risque_bp.route('/eval-reunions-prest/<rid>', methods=['DELETE'])
@token_required
def delete_reunion_prest(rid):
    q("DELETE FROM eval_reunions_prestataires WHERE id=?", (rid,), commit=True)
    return jsonify({'status':'ok'})

@profil_risque_bp.route('/eval-reunions-prest/<rid>/pdf', methods=['GET'])
@token_required
def export_reunion_prest_pdf(rid):
    """Export a prestataire meeting compte-rendu as PDF."""
    r = q("SELECT * FROM eval_reunions_prestataires WHERE id=?", (rid,), one=True)
    if not r:
        return jsonify({'error': 'Réunion non trouvée'}), 404
    for f in ('participants_aac', 'participants_prestataire'):
        if isinstance(r.get(f), str):
            try: r[f] = json.loads(r[f])
            except: r[f] = []
    prest = q("SELECT * FROM prestataires WHERE id=?", (r.get('prestataire_id', ''),), one=True) or {}
    ev = q("SELECT * FROM evaluations WHERE id=?", (r.get('eval_id', ''),), one=True) or {}
    sect = q("SELECT * FROM secteurs WHERE id=?", (ev.get('secteur_id', ''),), one=True) or {}

    from fpdf import FPDF
    pdf = FPDF()
    def _s(txt):
        if not txt: return ''
        s = str(txt)
        for k, v in {'’':"'", '‘':"'", '“':'"', '”':'"',
                     '–':'-', '—':'-', '…':'...', ' ':' '}.items():
            s = s.replace(k, v)
        return s.encode('latin-1', 'replace').decode('latin-1')

    pdf.alias_nb_pages(); pdf.set_auto_page_break(auto=True, margin=15); pdf.add_page()
    pdf.set_font('Helvetica', 'B', 16); pdf.set_text_color(26, 60, 110)
    pdf.cell(0, 10, _s('Compte-rendu de la réunion avec le prestataire'), ln=True, align='C')
    pdf.set_text_color(0, 0, 0); pdf.ln(4)

    pdf.set_font('Helvetica', '', 10)
    pdf.cell(40, 6, _s('Prestataire :'), 0, 0); pdf.set_font('Helvetica', 'B', 10)
    pdf.cell(0, 6, _s(prest.get('nom', '-')), ln=True)
    pdf.set_font('Helvetica', '', 10)
    pdf.cell(40, 6, _s('Secteur :'), 0, 0); pdf.set_font('Helvetica', 'B', 10)
    pdf.cell(0, 6, _s(f"{sect.get('code','')} - {sect.get('nom','-')}"), ln=True)
    pdf.set_font('Helvetica', '', 10)
    pdf.cell(40, 6, _s('Date de la réunion :'), 0, 0); pdf.set_font('Helvetica', 'B', 10)
    pdf.cell(0, 6, _s(r.get('date', '-') or '-'), ln=True)
    pdf.ln(4)

    def _section(title, body, multi=True):
        pdf.set_font('Helvetica', 'B', 11); pdf.set_fill_color(232, 232, 232)
        pdf.cell(0, 7, _s(title), ln=True, fill=True); pdf.ln(1)
        pdf.set_font('Helvetica', '', 9)
        body = str(body or '').strip() or '-'
        if multi:
            for line in body.split('\n'):
                try: pdf.multi_cell(0, 5, _s(line), new_x='LMARGIN', new_y='NEXT')
                except Exception: pdf.cell(0, 5, _s(line[:100]), ln=True)
        else:
            pdf.cell(0, 5, _s(body), ln=True)
        pdf.ln(2)

    # Participants
    pdf.set_font('Helvetica', 'B', 11); pdf.set_fill_color(232, 232, 232)
    pdf.cell(0, 7, _s('Participants'), ln=True, fill=True); pdf.ln(1)
    pdf.set_font('Helvetica', 'B', 9); pdf.cell(0, 5, _s('AAC :'), ln=True)
    pdf.set_font('Helvetica', '', 9)
    aac_parts = r.get('participants_aac') if isinstance(r.get('participants_aac'), list) else []
    for p in aac_parts: pdf.cell(5); pdf.cell(0, 5, _s('- ' + str(p)), ln=True)
    if not aac_parts: pdf.cell(5); pdf.cell(0, 5, _s('-'), ln=True)
    pdf.set_font('Helvetica', 'B', 9); pdf.cell(0, 5, _s('Prestataire :'), ln=True)
    pdf.set_font('Helvetica', '', 9)
    p_parts = r.get('participants_prestataire') if isinstance(r.get('participants_prestataire'), list) else []
    for p in p_parts: pdf.cell(5); pdf.cell(0, 5, _s('- ' + str(p)), ln=True)
    if not p_parts: pdf.cell(5); pdf.cell(0, 5, _s('-'), ln=True)
    pdf.ln(2)

    _section('Résumé des échanges', r.get('resume_echanges'))
    _section('Recommandations', r.get('recommandations'))

    # Signatures
    pdf.set_font('Helvetica', 'B', 11); pdf.set_fill_color(232, 232, 232)
    pdf.cell(0, 7, _s('Signatures'), ln=True, fill=True); pdf.ln(2)
    pdf.set_font('Helvetica', '', 9)
    pdf.cell(60, 6, _s('Représentant prestataire :'), 0, 0)
    pdf.set_font('Helvetica', 'B', 9); pdf.cell(0, 6, _s(r.get('signature_prestataire', '') or '_______________'), ln=True)
    pdf.set_font('Helvetica', '', 9); pdf.cell(60, 6, _s('Représentant AAC :'), 0, 0)
    pdf.set_font('Helvetica', 'B', 9); pdf.cell(0, 6, _s(r.get('signature_aac', '') or '_______________'), ln=True)

    buf = io.BytesIO(); pdf.output(buf); buf.seek(0)
    safe_ref = (prest.get('nom') or 'prestataire').replace(' ', '_').replace('/', '_')
    date_part = (r.get('date') or '').replace('/', '-') or 'sans_date'
    fname = f'Compte_rendu_reunion_prestataire_{safe_ref}_{date_part}.pdf'
    return send_file(buf, mimetype='application/pdf', as_attachment=True, download_name=fname)


# ══════════════════════════════════════
#  Phase 1 — Date butoir auto (4.2.1.b)
# ══════════════════════════════════════

@profil_risque_bp.route('/prestataires/<pid>/date-butoir', methods=['POST'])
@token_required
def set_date_butoir(pid):
    """Calcule et fixe la date butoir : 1 an si existant, 2 ans si nouveau."""
    d = request.get_json() or {}
    date_cert = d.get('date_certification', '')
    is_nouveau = 1 if d.get('is_nouveau') else 0
    date_butoir = d.get('date_butoir', '')
    if not date_butoir and date_cert:
        try:
            base = datetime.datetime.fromisoformat(date_cert[:10])
            years = 2 if is_nouveau else 1
            date_butoir = (base.replace(year=base.year + years)).strftime('%Y-%m-%d')
        except Exception:
            pass
    q("UPDATE prestataires SET date_certification=?, date_butoir=?, is_nouveau=? WHERE id=?",
      (date_cert, date_butoir, is_nouveau, pid), commit=True)
    return jsonify({'status': 'ok', 'date_butoir': date_butoir})


# ══════════════════════════════════════
#  Plans Surveillance
# ══════════════════════════════════════

@profil_risque_bp.route('/plans', methods=['GET'])
@token_required
def list_plans():
    rows = q("SELECT * FROM plans_surveillance ORDER BY date_creation DESC")
    for r in rows:
        if isinstance(r.get('data'), str):
            try: r['data'] = json.loads(r['data'])
            except: pass
    return jsonify(rows)

@profil_risque_bp.route('/plans', methods=['POST'])
@token_required
def create_plan():
    d = request.get_json()
    pid = d.get('id') or f"plan_{uuid.uuid4().hex[:8]}"
    q("INSERT INTO plans_surveillance (id,evaluation_id,prestataire_id,data) VALUES (?,?,?,?)",
      (pid, d.get('evaluation_id',''), d.get('prestataire_id',''), json.dumps(d.get('data',{}))), commit=True)
    return jsonify({'status':'ok','id':pid}), 201

@profil_risque_bp.route('/plans/<item_id>', methods=['DELETE'])
@token_required
def delete_plan(item_id):
    q("DELETE FROM plans_surveillance WHERE id=?", (item_id,), commit=True)
    return jsonify({'status':'ok'})


# ══════════════════════════════════════
#  EXPORT / IMPORT
# ══════════════════════════════════════

def _safe(txt):
    """Encode text safely for fpdf2 Helvetica (latin-1)."""
    if not txt: return ''
    txt = str(txt)
    replacements = {'\u2019': "'", '\u2018': "'", '\u201c': '"', '\u201d': '"',
                   '\u2013': '-', '\u2014': '-', '\u2026': '...'}
    for k, v in replacements.items():
        txt = txt.replace(k, v)
    return txt.encode('latin-1', 'replace').decode('latin-1')

def _risk_label(risk):
    labels = {
        '1A':'Tres Faible','2A':'Faible','1B':'Faible',
        '3A':'Modere','2B':'Modere','1C':'Modere',
        '3B':'Eleve','2C':'Eleve','1D':'Eleve',
        '3C':'Tres Eleve','2D':'Tres Eleve','3D':'Tres Eleve',
        '1a':'Faible','2a':'Faible','1b':'Faible',
        '3a':'Modere','2b':'Modere','1c':'Modere',
        '3b':'Eleve','2c':'Eleve','1d':'Eleve',
        '3c':'Tres Eleve','2d':'Tres Eleve','3d':'Tres Eleve',
    }
    return labels.get(str(risk), str(risk) if risk else '-')

def _intensity_label(csnMod):
    try:
        m = float(csnMod)
        if m >= 2: return 'Reduite'
        if m >= 1.5: return 'Moderee'
        if m == 1: return 'Normale'
        if m >= 0.75: return 'Augmentee'
        if m > 0: return 'Renforcee'
    except: pass
    return '-'

def _security_label(ids):
    labels = {
        'A': 'Performance elevee', 'B': 'Performance moyen',
        'C': 'Performance faible', 'D': 'Performance tres faible',
        'a': 'Performance elevee', 'b': 'Performance moyen',
        'c': 'Performance faible', 'd': 'Performance tres faible',
    }
    if str(ids).startswith('Incoh'): return 'Incoherant'
    return labels.get(str(ids), str(ids) if ids else '-')

def _freq_label(freq):
    try:
        f = float(freq) if freq else 0
        if f >= 1: return f"{int(f)}x / cycle"
    except (TypeError, ValueError):
        pass
    return '-'

def _get_eval_report_data(eval_id):
    ev = q("SELECT * FROM evaluations WHERE id=?", (eval_id,), one=True)
    if not ev:
        return None
    for fld in ['notes_conf', 'notes_perf', 'notes_comp', 'resultats', 'generalites', 'evaluateurs_designes', 'notes_per_evaluator', 'notes_per_evaluator_draft', 'commentaires_indicateurs']:
        if isinstance(ev.get(fld), str):
            try: ev[fld] = json.loads(ev[fld])
            except: ev[fld] = {}
    prest = q("SELECT * FROM prestataires WHERE id=?", (ev.get('prestataire_id', ''),), one=True) or {}
    sect = q("SELECT * FROM secteurs WHERE id=?", (ev.get('secteur_id', ''),), one=True) or {}
    dom = q("SELECT * FROM domaines WHERE id=?", (sect.get('domaine_id', ''),), one=True) or {}
    sas = q("SELECT * FROM sous_activites WHERE secteur_id=?", (ev.get('secteur_id', ''),))
    aac = q("SELECT * FROM aac_config WHERE id=1", one=True) or {}
    user = q("SELECT nom FROM users WHERE id=?", (ev.get('evaluateur_id', ev.get('created_by', '')),), one=True) or {}
    inds_conf = q("SELECT * FROM indicateurs_conf WHERE secteur_id=? AND actif=1", (ev.get('secteur_id', ''),))
    inds_perf = q("SELECT * FROM indicateurs_perf WHERE actif=1")
    inds_comp_all = []
    for sa in sas:
        inds = q("SELECT * FROM indicateurs_complex WHERE sous_activite_id=? AND actif=1", (sa['id'],))
        inds_comp_all.append({'sa': sa, 'inds': inds})
    g_res = ev.get('resultats', {}).get('global', {})
    sa_res = ev.get('resultats', {}).get('sousActivites', {})
    return {
        'ev': ev, 'prest': prest, 'sect': sect, 'dom': dom, 'sas': sas,
        'aac': aac, 'user': user,
        'inds_conf': inds_conf, 'inds_perf': inds_perf, 'inds_comp_all': inds_comp_all,
        'g_res': g_res, 'sa_res': sa_res
    }


# ── Indicateurs Export Excel ──

@profil_risque_bp.route('/indicateurs/export', methods=['GET'])
@token_required
def export_indicateurs():
    from openpyxl import Workbook
    from openpyxl.styles import Font, PatternFill
    wb = Workbook()
    header_font = Font(bold=True, color='FFFFFF')
    header_fill = PatternFill(start_color='1A365D', end_color='1A365D', fill_type='solid')
    ws1 = wb.active
    ws1.title = 'Conformite'
    ws1.append(['Code', 'Label', 'Secteur_ID', 'Critere 1', 'Critere 2', 'Critere 3'])
    for cell in ws1[1]:
        cell.font = header_font; cell.fill = header_fill
    for r in q("SELECT * FROM indicateurs_conf"):
        ws1.append([r['code'], r['label'], r.get('secteur_id',''), r.get('c1',''), r.get('c2',''), r.get('c3','')])
    ws2 = wb.create_sheet('Performance')
    ws2.append(['Code', 'Label', 'Critere 1', 'Critere 2', 'Critere 3'])
    for cell in ws2[1]:
        cell.font = header_font; cell.fill = header_fill
    for r in q("SELECT * FROM indicateurs_perf"):
        ws2.append([r['code'], r['label'], r.get('c1',''), r.get('c2',''), r.get('c3','')])
    ws3 = wb.create_sheet('Complexite')
    ws3.append(['Code', 'Label', 'SousActivite_ID', 'Critere 1', 'Critere 2', 'Critere 3'])
    for cell in ws3[1]:
        cell.font = header_font; cell.fill = header_fill
    for r in q("SELECT * FROM indicateurs_complex"):
        ws3.append([r['code'], r['label'], r.get('sous_activite_id',''), r.get('c1',''), r.get('c2',''), r.get('c3','')])
    buf = io.BytesIO()
    wb.save(buf); buf.seek(0)
    return send_file(buf, mimetype='application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
                     as_attachment=True, download_name='indicateurs.xlsx')

# ── Indicateurs Import Excel ──

@profil_risque_bp.route('/indicateurs/import', methods=['POST'])
@token_required
@admin_required
def import_indicateurs():
    from openpyxl import load_workbook
    file = request.files.get('file')
    if not file:
        return jsonify({'error': 'Fichier requis'}), 400
    try:
        wb = load_workbook(file, data_only=True)
    except Exception as e:
        return jsonify({'error': f'Erreur de lecture du fichier: {str(e)}'}), 400

    added = 0
    updated = 0
    errors = []

    def safe(row, idx, default=''):
        try:
            return str(row[idx] or '') if idx < len(row) else default
        except:
            return default

    if 'Conformite' in wb.sheetnames:
        ws = wb['Conformite']
        for row_idx, row in enumerate(ws.iter_rows(min_row=2, values_only=True), 2):
            try:
                if not row[0]: continue
                code = str(row[0]).strip(); iid = code
                existing = q("SELECT id FROM indicateurs_conf WHERE id=?", (iid,), one=True)
                if existing:
                    q("UPDATE indicateurs_conf SET label=?,secteur_id=?,c1=?,c2=?,c3=? WHERE id=?",
                      (safe(row,1), safe(row,2), safe(row,3), safe(row,4), safe(row,5), iid), commit=True)
                    updated += 1
                else:
                    q("INSERT INTO indicateurs_conf (id,code,label,secteur_id,c1,c2,c3) VALUES (?,?,?,?,?,?,?)",
                      (iid, code, safe(row,1), safe(row,2), safe(row,3), safe(row,4), safe(row,5)), commit=True)
                    added += 1
            except Exception as e:
                errors.append(f"Conformite L{row_idx}: {str(e)}")

    if 'Performance' in wb.sheetnames:
        ws = wb['Performance']
        for row_idx, row in enumerate(ws.iter_rows(min_row=2, values_only=True), 2):
            try:
                if not row[0]: continue
                code = str(row[0]).strip(); iid = code
                existing = q("SELECT id FROM indicateurs_perf WHERE id=?", (iid,), one=True)
                if existing:
                    q("UPDATE indicateurs_perf SET label=?,c1=?,c2=?,c3=? WHERE id=?",
                      (safe(row,1), safe(row,2), safe(row,3), safe(row,4), iid), commit=True)
                    updated += 1
                else:
                    q("INSERT INTO indicateurs_perf (id,code,label,c1,c2,c3) VALUES (?,?,?,?,?,?)",
                      (iid, code, safe(row,1), safe(row,2), safe(row,3), safe(row,4)), commit=True)
                    added += 1
            except Exception as e:
                errors.append(f"Performance L{row_idx}: {str(e)}")

    if 'Complexite' in wb.sheetnames:
        ws = wb['Complexite']
        for row_idx, row in enumerate(ws.iter_rows(min_row=2, values_only=True), 2):
            try:
                if not row[0]: continue
                code = str(row[0]).strip(); iid = code
                existing = q("SELECT id FROM indicateurs_complex WHERE id=?", (iid,), one=True)
                if existing:
                    q("UPDATE indicateurs_complex SET label=?,sous_activite_id=?,c1=?,c2=?,c3=? WHERE id=?",
                      (safe(row,1), safe(row,2), safe(row,3), safe(row,4), safe(row,5), iid), commit=True)
                    updated += 1
                else:
                    q("INSERT INTO indicateurs_complex (id,code,sous_activite_id,label,c1,c2,c3) VALUES (?,?,?,?,?,?,?)",
                      (iid, code, safe(row,2), safe(row,1), safe(row,3), safe(row,4), safe(row,5)), commit=True)
                    added += 1
            except Exception as e:
                errors.append(f"Complexite L{row_idx}: {str(e)}")

    imported = added + updated
    if not imported and not errors:
        sheets = wb.sheetnames
        return jsonify({'error': f'Aucun onglet reconnu. Onglets trouvés: {sheets}. Attendus: Conformite, Performance, Complexite'}), 400

    return jsonify({'status': 'ok', 'imported': imported, 'added': added, 'updated': updated, 'errors': errors})


# ── Profils Export PDF ──

@profil_risque_bp.route('/profils/export-pdf', methods=['GET'])
@token_required
def export_profils_pdf():
    from fpdf import FPDF
    evals = q("SELECT * FROM evaluations WHERE statut='valide'")
    for r in evals:
        for f in ('notes_conf','notes_perf','notes_comp','resultats','snapshot','generalites','evaluateurs_designes','notes_per_evaluator','notes_per_evaluator_draft','commentaires_indicateurs'):
            if isinstance(r.get(f), str):
                try: r[f] = json.loads(r[f])
                except: pass
    prestataires = q("SELECT * FROM prestataires")
    secteurs = q("SELECT * FROM secteurs")
    f_dom = request.args.get('domaine', '')
    f_sec = request.args.get('secteur', '')
    f_prest = request.args.get('prestataire', '')
    f_search = request.args.get('search', '').lower()
    prest_map = {p['id']: p for p in prestataires}
    sect_map = {s['id']: s for s in secteurs}
    filtered = []
    for ev in evals:
        p = prest_map.get(ev.get('prestataire_id'))
        s = sect_map.get(ev.get('secteur_id'))
        if f_dom and (p or {}).get('domaine_id') != f_dom: continue
        if f_sec and (s or {}).get('id') != f_sec: continue
        if f_prest and (p or {}).get('id') != f_prest: continue
        if f_search and f_search not in (p or {}).get('nom', '').lower(): continue
        filtered.append((ev, p, s))
    pdf = FPDF()
    pdf.add_page()
    pdf.set_auto_page_break(auto=True, margin=15)
    pdf.set_font('Helvetica', 'B', 16)
    pdf.cell(0, 12, 'Profils de Risque', new_x='LMARGIN', new_y='NEXT', align='C')
    pdf.set_font('Helvetica', '', 9)
    pdf.cell(0, 6, f'Date: {datetime.datetime.now().strftime("%d/%m/%Y")}', new_x='LMARGIN', new_y='NEXT', align='C')
    pdf.ln(8)
    pdf.set_font('Helvetica', 'B', 8)
    pdf.set_fill_color(26, 54, 93)
    pdf.set_text_color(255, 255, 255)
    col_w = [15, 50, 35, 35, 25, 30]
    headers = ['Ref.', 'Prestataire', 'Secteur', 'Risque', 'Cycle', 'Date']
    for i, h in enumerate(headers):
        pdf.cell(col_w[i], 7, h, border=1, fill=True)
    pdf.ln()
    pdf.set_font('Helvetica', '', 7)
    pdf.set_text_color(0, 0, 0)
    for ev, p, s in filtered:
        risk = ev.get('resultats', {}).get('global', {}).get('globalRisk', {})
        csn = s.get('csn', 12) if s else 12
        cycle = round(csn * risk.get('csnMod', 1))
        date_str = ''
        try: date_str = datetime.datetime.fromisoformat(ev.get('date', '')[:19]).strftime('%d/%m/%Y')
        except: date_str = str(ev.get('date', ''))[:10]
        pdf.cell(col_w[0], 6, str(ev['id'])[-8:], border=1)
        pdf.cell(col_w[1], 6, (p or {}).get('nom', '-')[:30], border=1)
        pdf.cell(col_w[2], 6, (s or {}).get('nom', '-')[:20], border=1)
        pdf.cell(col_w[3], 6, f"{risk.get('label', '-')} ({risk.get('risk', '-')})", border=1)
        pdf.cell(col_w[4], 6, f"{cycle} mois", border=1)
        pdf.cell(col_w[5], 6, date_str, border=1)
        pdf.ln()
    buf = io.BytesIO(); pdf.output(buf); buf.seek(0)
    return send_file(buf, mimetype='application/pdf', as_attachment=True, download_name='profils_risque.pdf')


# ── Profils Export Word ──

@profil_risque_bp.route('/profils/export-word', methods=['GET'])
@token_required
def export_profils_word():
    from docx import Document
    from docx.shared import Inches, Pt, RGBColor
    from docx.enum.table import WD_TABLE_ALIGNMENT
    evals = q("SELECT * FROM evaluations WHERE statut='valide'")
    for r in evals:
        for f in ('notes_conf','notes_perf','notes_comp','resultats','snapshot','generalites','evaluateurs_designes','notes_per_evaluator','notes_per_evaluator_draft','commentaires_indicateurs'):
            if isinstance(r.get(f), str):
                try: r[f] = json.loads(r[f])
                except: pass
    prestataires = q("SELECT * FROM prestataires")
    secteurs = q("SELECT * FROM secteurs")
    prest_map = {p['id']: p for p in prestataires}
    sect_map = {s['id']: s for s in secteurs}
    f_dom = request.args.get('domaine', '')
    f_sec = request.args.get('secteur', '')
    f_prest = request.args.get('prestataire', '')
    f_search = request.args.get('search', '').lower()
    filtered = []
    for ev in evals:
        p = prest_map.get(ev.get('prestataire_id'))
        s = sect_map.get(ev.get('secteur_id'))
        if f_dom and (p or {}).get('domaine_id') != f_dom: continue
        if f_sec and (s or {}).get('id') != f_sec: continue
        if f_prest and (p or {}).get('id') != f_prest: continue
        if f_search and f_search not in (p or {}).get('nom', '').lower(): continue
        filtered.append((ev, p, s))
    doc = Document()
    doc.add_heading('Profils de Risque', level=0)
    doc.add_paragraph(f'Date: {datetime.datetime.now().strftime("%d/%m/%Y")}')
    if filtered:
        table = doc.add_table(rows=1, cols=6)
        table.style = 'Light Grid Accent 1'
        table.alignment = WD_TABLE_ALIGNMENT.CENTER
        headers = ['Ref.', 'Prestataire', 'Secteur', 'Risque', 'Cycle', 'Date']
        for i, h in enumerate(headers):
            table.rows[0].cells[i].text = h
        for ev, p, s in filtered:
            risk = ev.get('resultats', {}).get('global', {}).get('globalRisk', {})
            csn = s.get('csn', 12) if s else 12
            cycle = round(csn * risk.get('csnMod', 1))
            date_str = ''
            try: date_str = datetime.datetime.fromisoformat(ev.get('date', '')[:19]).strftime('%d/%m/%Y')
            except: date_str = str(ev.get('date', ''))[:10]
            row = table.add_row()
            row.cells[0].text = str(ev['id'])[-8:]
            row.cells[1].text = (p or {}).get('nom', '-')
            row.cells[2].text = (s or {}).get('nom', '-')
            row.cells[3].text = f"{risk.get('label', '-')} ({risk.get('risk', '-')})"
            row.cells[4].text = f"{cycle} mois"
            row.cells[5].text = date_str
    else:
        doc.add_paragraph('Aucune donnee.')
    buf = io.BytesIO(); doc.save(buf); buf.seek(0)
    return send_file(buf, mimetype='application/vnd.openxmlformats-officedocument.wordprocessingml.document',
                     as_attachment=True, download_name='profils_risque.docx')


# ── Plans Export PDF ──

@profil_risque_bp.route('/plans/export-pdf', methods=['GET'])
@token_required
def export_plans_pdf():
    from fpdf import FPDF
    evals = q("SELECT * FROM evaluations WHERE statut='valide'")
    for r in evals:
        for f in ('notes_conf','notes_perf','notes_comp','resultats','snapshot','generalites','evaluateurs_designes','notes_per_evaluator','notes_per_evaluator_draft','commentaires_indicateurs'):
            if isinstance(r.get(f), str):
                try: r[f] = json.loads(r[f])
                except: pass
    prestataires = q("SELECT * FROM prestataires")
    secteurs = q("SELECT * FROM secteurs")
    sous_activites = q("SELECT * FROM sous_activites")
    prest_map = {p['id']: p for p in prestataires}
    sect_map = {s['id']: s for s in secteurs}
    f_dom = request.args.get('domaine', '')
    f_sec = request.args.get('secteur', '')
    f_prest = request.args.get('prestataire', '')
    f_search = request.args.get('search', '').lower()
    filtered = []
    for ev in evals:
        p = prest_map.get(ev.get('prestataire_id'))
        s = sect_map.get(ev.get('secteur_id'))
        if f_dom and (p or {}).get('domaine_id') != f_dom: continue
        if f_sec and (s or {}).get('id') != f_sec: continue
        if f_prest and (p or {}).get('id') != f_prest: continue
        if f_search and f_search not in (p or {}).get('nom', '').lower(): continue
        filtered.append((ev, p, s))
    pdf = FPDF()
    pdf.add_page()
    pdf.set_auto_page_break(auto=True, margin=15)
    pdf.set_font('Helvetica', 'B', 16)
    pdf.cell(0, 12, 'Plans de Surveillance', new_x='LMARGIN', new_y='NEXT', align='C')
    pdf.set_font('Helvetica', '', 9)
    pdf.cell(0, 6, f'Date: {datetime.datetime.now().strftime("%d/%m/%Y")}', new_x='LMARGIN', new_y='NEXT', align='C')
    pdf.ln(8)
    page_w = pdf.w - pdf.l_margin - pdf.r_margin
    for ev, p, s in filtered:
        g_res = ev.get('resultats', {}).get('global', {})
        risk = g_res.get('globalRisk', {})
        csrbo = g_res.get('csrbo', round(int(s.get('csn', 12) or 12) * float(risk.get('csnMod', 1) or 1))) if s else '-'
        pdf.set_font('Helvetica', 'B', 10)
        pdf.cell(0, 8, _safe(f"{(p or {}).get('nom', '-')} - {(s or {}).get('nom', '-')}"), new_x='LMARGIN', new_y='NEXT')
        pdf.set_font('Helvetica', '', 8)
        pdf.cell(0, 5, _safe(f"Risque: {risk.get('label', '-')} ({risk.get('risk', '-')}) | Cycle CSRBO: {csrbo} mois"), new_x='LMARGIN', new_y='NEXT')
        ev_sas = [sa for sa in sous_activites if sa.get('secteur_id') == ev.get('secteur_id')]
        if ev_sas:
            col_w = [page_w * 0.35, page_w * 0.25, page_w * 0.2, page_w * 0.2]
            pdf.set_font('Helvetica', 'B', 7)
            pdf.set_fill_color(26, 54, 93)
            pdf.set_text_color(255, 255, 255)
            pdf.cell(col_w[0], 6, 'Sous-activite', border=1, fill=True)
            pdf.cell(col_w[1], 6, 'Index Risque', border=1, fill=True)
            pdf.cell(col_w[2], 6, 'Frequence', border=1, fill=True)
            pdf.cell(col_w[3], 6, 'Cycle (mois)', border=1, fill=True)
            pdf.ln()
            pdf.set_text_color(0, 0, 0)
            pdf.set_font('Helvetica', '', 7)
            for sa in ev_sas:
                sa_res = ev.get('resultats', {}).get('sousActivites', {}).get(sa['id'], {})
                sa_risk_label = sa_res.get('risk', '-')
                freq = sa_res.get('freq', '-')
                pdf.cell(col_w[0], 5, _safe(f"{sa.get('code', '-')} - {sa.get('nom', '')}"), border=1)
                pdf.cell(col_w[1], 5, str(sa_risk_label), border=1)
                pdf.cell(col_w[2], 5, f"{freq}x/cycle" if freq and freq != '-' else '-', border=1)
                pdf.cell(col_w[3], 5, str(csrbo), border=1)
                pdf.ln()
        pdf.ln(6)
    buf = io.BytesIO(); pdf.output(buf); buf.seek(0)
    return send_file(buf, mimetype='application/pdf', as_attachment=True, download_name='plans_surveillance.pdf')


# ── Domaines Export PDF ──

@profil_risque_bp.route('/domaines/export-pdf', methods=['GET'])
@token_required
def export_domaines_pdf():
    from fpdf import FPDF
    domaines = q("SELECT * FROM domaines")
    secteurs = q("SELECT * FROM secteurs")
    sous_activites = q("SELECT * FROM sous_activites")
    pdf = FPDF()
    pdf.add_page()
    pdf.set_auto_page_break(auto=True, margin=15)
    pw = pdf.w - pdf.l_margin - pdf.r_margin
    pdf.set_font('Helvetica', 'B', 16)
    pdf.cell(0, 12, 'Domaines & Secteurs', new_x='LMARGIN', new_y='NEXT', align='C')
    pdf.set_font('Helvetica', '', 9)
    pdf.cell(0, 6, f'Date: {datetime.datetime.now().strftime("%d/%m/%Y")}', new_x='LMARGIN', new_y='NEXT', align='C')
    pdf.ln(6)
    for dom in domaines:
        pdf.set_font('Helvetica', 'B', 11)
        pdf.cell(0, 8, _safe(f"{dom.get('code','')} - {dom.get('nom','')}"), new_x='LMARGIN', new_y='NEXT')
        dom_sects = [s for s in secteurs if s.get('domaine_id') == dom['id']]
        for sec in dom_sects:
            pdf.set_font('Helvetica', 'B', 9)
            pdf.cell(10)
            pdf.cell(0, 6, _safe(f"{sec.get('code','')} - {sec.get('nom','')} (CSN: {sec.get('csn','')} mois)"), new_x='LMARGIN', new_y='NEXT')
            sec_sas = [sa for sa in sous_activites if sa.get('secteur_id') == sec['id']]
            if sec_sas:
                col_w = [pw * 0.2, pw * 0.8]
                pdf.set_font('Helvetica', '', 8)
                for sa in sec_sas:
                    pdf.cell(20)
                    pdf.cell(col_w[0] - 20, 5, _safe(sa.get('code', '')), border=0)
                    pdf.cell(col_w[1], 5, _safe(sa.get('nom', '')), border=0)
                    pdf.ln()
        pdf.ln(4)
    buf = io.BytesIO(); pdf.output(buf); buf.seek(0)
    return send_file(buf, mimetype='application/pdf', as_attachment=True, download_name='domaines_secteurs.pdf')


# ── Indicateurs Export PDF ──

@profil_risque_bp.route('/indicateurs/export-pdf', methods=['GET'])
@token_required
def export_indicateurs_pdf():
    from fpdf import FPDF
    secteurs = q("SELECT * FROM secteurs")
    sous_activites = q("SELECT * FROM sous_activites")
    inds_conf = q("SELECT * FROM indicateurs_conf WHERE actif=1")
    inds_perf = q("SELECT * FROM indicateurs_perf WHERE actif=1")
    inds_comp = q("SELECT * FROM indicateurs_complex WHERE actif=1")
    f_type = request.args.get('type', '')
    f_secteur = request.args.get('secteur', '')
    pdf = FPDF()
    pdf.add_page()
    pdf.set_auto_page_break(auto=True, margin=15)
    pw = pdf.w - pdf.l_margin - pdf.r_margin
    pdf.set_font('Helvetica', 'B', 16)
    pdf.cell(0, 12, 'Indicateurs', new_x='LMARGIN', new_y='NEXT', align='C')
    pdf.set_font('Helvetica', '', 9)
    pdf.cell(0, 6, f'Date: {datetime.datetime.now().strftime("%d/%m/%Y")}', new_x='LMARGIN', new_y='NEXT', align='C')
    pdf.ln(6)
    def add_ind_table(title, inds, cols_w):
        pdf.set_font('Helvetica', 'B', 11)
        pdf.cell(0, 8, title, new_x='LMARGIN', new_y='NEXT')
        if not inds:
            pdf.set_font('Helvetica', 'I', 8)
            pdf.cell(0, 5, 'Aucun indicateur', new_x='LMARGIN', new_y='NEXT')
            return
        pdf.set_font('Helvetica', 'B', 7)
        pdf.set_fill_color(230, 230, 250)
        headers = ['Code', 'Libelle', 'C1', 'C2', 'C3']
        for i, h in enumerate(headers):
            pdf.cell(cols_w[i], 6, h, border=1, fill=True)
        pdf.ln()
        pdf.set_font('Helvetica', '', 6)
        for ind in inds:
            pdf.cell(cols_w[0], 5, _safe(ind.get('code', '')), border=1)
            pdf.cell(cols_w[1], 5, _safe((ind.get('label', '') or '')[:50]), border=1)
            pdf.cell(cols_w[2], 5, _safe((ind.get('c1', '') or '')[:25]), border=1)
            pdf.cell(cols_w[3], 5, _safe((ind.get('c2', '') or '')[:25]), border=1)
            pdf.cell(cols_w[4], 5, _safe((ind.get('c3', '') or '')[:25]), border=1)
            pdf.ln()
        pdf.ln(4)
    cols = [pw*0.1, pw*0.3, pw*0.2, pw*0.2, pw*0.2]
    if not f_type or f_type == 'conf':
        c = inds_conf
        if f_secteur: c = [i for i in c if i.get('secteur_id') == f_secteur]
        add_ind_table('Conformite', c, cols)
    if not f_type or f_type == 'perf':
        add_ind_table('Performance', inds_perf, cols)
    if not f_type or f_type == 'complex':
        c = inds_comp
        if f_secteur:
            sa_ids = [sa['id'] for sa in sous_activites if sa.get('secteur_id') == f_secteur]
            c = [i for i in c if i.get('sous_activite_id') in sa_ids]
        add_ind_table('Complexite', c, cols)
    buf = io.BytesIO(); pdf.output(buf); buf.seek(0)
    return send_file(buf, mimetype='application/pdf', as_attachment=True, download_name='indicateurs.pdf')


# ── Evaluations List PDF ──

@profil_risque_bp.route('/evaluations/export-list-pdf', methods=['GET'])
@token_required
def export_eval_list_pdf():
    from fpdf import FPDF
    eval_type = request.args.get('type', 'conformite')
    f_dom = request.args.get('domaine', '')
    f_sec = request.args.get('secteur', '')
    f_stat = request.args.get('statut', '')
    f_search = request.args.get('search', '').lower()
    evals = q("SELECT * FROM evaluations")
    for r in evals:
        for f in ('notes_conf','notes_perf','notes_comp','resultats'):
            if isinstance(r.get(f), str):
                try: r[f] = json.loads(r[f])
                except: pass
    prestataires = q("SELECT * FROM prestataires")
    secteurs = q("SELECT * FROM secteurs")
    domaines = q("SELECT * FROM domaines")
    prest_map = {p['id']: p for p in prestataires}
    sect_map = {s['id']: s for s in secteurs}
    dom_map = {d['id']: d for d in domaines}
    filtered = []
    for ev in evals:
        p = prest_map.get(ev.get('prestataire_id'))
        s = sect_map.get(ev.get('secteur_id'))
        d = dom_map.get((s or {}).get('domaine_id', ''))
        if f_dom and (d or {}).get('id') != f_dom: continue
        if f_sec and (s or {}).get('id') != f_sec: continue
        if f_stat and ev.get('statut') != f_stat: continue
        if f_search and f_search not in (p or {}).get('nom', '').lower(): continue
        filtered.append((ev, p, s))
    pdf = FPDF()
    pdf.add_page()
    pdf.set_auto_page_break(auto=True, margin=15)
    pw = pdf.w - pdf.l_margin - pdf.r_margin
    title_map = {'conformite': 'Conformite', 'performance': 'Performance', 'complexite': 'Complexite', 'resultats': 'Resultats'}
    pdf.set_font('Helvetica', 'B', 16)
    pdf.cell(0, 12, _safe(f"Evaluations - {title_map.get(eval_type, eval_type)}"), new_x='LMARGIN', new_y='NEXT', align='C')
    pdf.set_font('Helvetica', '', 9)
    pdf.cell(0, 6, f'Date: {datetime.datetime.now().strftime("%d/%m/%Y")}', new_x='LMARGIN', new_y='NEXT', align='C')
    pdf.ln(6)
    cols = [pw*0.25, pw*0.25, pw*0.12, pw*0.12, pw*0.13, pw*0.13]
    pdf.set_font('Helvetica', 'B', 7)
    pdf.set_fill_color(230, 230, 250)
    headers = ['Prestataire', 'Secteur', 'Statut', 'Date', 'Taux', 'Indice']
    for i, h in enumerate(headers):
        pdf.cell(cols[i], 6, h, border=1, fill=True)
    pdf.ln()
    pdf.set_font('Helvetica', '', 7)
    for ev, p, s in filtered:
        g_r = ev.get('resultats', {}).get('global', {})
        if eval_type == 'conformite':
            taux = f"{(g_r.get('tauxConf',0)*100):.1f}%" if g_r.get('tauxConf') is not None else '-'
            indice = f"IDC: {g_r.get('idc_g','-')}"
        elif eval_type == 'performance':
            taux = f"{(g_r.get('tauxPerf',0)*100):.1f}%" if g_r.get('tauxPerf') is not None else '-'
            indice = f"IDP: {g_r.get('idp_g','-')}"
        elif eval_type == 'complexite':
            taux = f"{(g_r.get('tauxComp',0)*100):.1f}%" if g_r.get('tauxComp') is not None else '-'
            indice = f"IDE: {g_r.get('ide_g','-')}"
        else:
            risk = g_r.get('globalRisk', {})
            taux = risk.get('label', '-')
            indice = f"IDS: {g_r.get('ids_g','-')}"
        pdf.cell(cols[0], 5, _safe((p or {}).get('nom', '-')[:30]), border=1)
        pdf.cell(cols[1], 5, _safe((s or {}).get('nom', '-')[:30]), border=1)
        pdf.cell(cols[2], 5, ev.get('statut', '-'), border=1)
        pdf.cell(cols[3], 5, ev.get('date', '-'), border=1)
        pdf.cell(cols[4], 5, taux, border=1)
        pdf.cell(cols[5], 5, indice, border=1)
        pdf.ln()
    buf = io.BytesIO(); pdf.output(buf); buf.seek(0)
    return send_file(buf, mimetype='application/pdf', as_attachment=True, download_name=f'evaluations_{eval_type}.pdf')


# ── Statistiques Export PDF ──

@profil_risque_bp.route('/statistiques/export-pdf', methods=['GET'])
@token_required
def export_statistiques_pdf():
    from fpdf import FPDF
    evals = q("SELECT * FROM evaluations WHERE statut='valide'")
    for r in evals:
        if isinstance(r.get('resultats'), str):
            try: r['resultats'] = json.loads(r['resultats'])
            except: r['resultats'] = {}
    prestataires = q("SELECT * FROM prestataires")
    secteurs = q("SELECT * FROM secteurs")
    latest = {}
    for ev in evals:
        k = ev.get('prestataire_id')
        if k not in latest or ev.get('date', '') > latest[k].get('date', ''):
            latest[k] = ev
    pdf = FPDF()
    pdf.add_page()
    pdf.set_auto_page_break(auto=True, margin=15)
    pw = pdf.w - pdf.l_margin - pdf.r_margin
    pdf.set_font('Helvetica', 'B', 16)
    pdf.cell(0, 12, 'Statistiques', new_x='LMARGIN', new_y='NEXT', align='C')
    pdf.set_font('Helvetica', '', 9)
    pdf.cell(0, 6, f'Date: {datetime.datetime.now().strftime("%d/%m/%Y")}', new_x='LMARGIN', new_y='NEXT', align='C')
    pdf.ln(6)
    pdf.set_font('Helvetica', 'B', 10)
    pdf.cell(0, 8, f"Profils analyses: {len(latest)}", new_x='LMARGIN', new_y='NEXT')
    risk_counts = {'Tres Faible': 0, 'Faible': 0, 'Modere': 0, 'Eleve': 0, 'Tres Eleve': 0}
    for ev in latest.values():
        r = ev.get('resultats', {}).get('global', {}).get('globalRisk', {}).get('risk', '')
        if 'Très élevé' in r or 'Tres' in r: risk_counts['Tres Eleve'] += 1
        elif 'Élevé' in r or 'Eleve' in r or 'High' in r: risk_counts['Eleve'] += 1
        elif 'Modéré' in r or 'Modere' in r or 'Moderate' in r: risk_counts['Modere'] += 1
        elif 'Faible' in r or 'Low' in r:
            if 'Très' in r or 'Very' in r or 'Tres' in r: risk_counts['Tres Faible'] += 1
            else: risk_counts['Faible'] += 1
    cols = [pw*0.5, pw*0.5]
    pdf.set_font('Helvetica', 'B', 8)
    pdf.set_fill_color(230, 230, 250)
    pdf.cell(cols[0], 6, 'Niveau de risque', border=1, fill=True)
    pdf.cell(cols[1], 6, 'Nombre', border=1, fill=True)
    pdf.ln()
    pdf.set_font('Helvetica', '', 8)
    for label, count in risk_counts.items():
        pdf.cell(cols[0], 5, label, border=1)
        pdf.cell(cols[1], 5, str(count), border=1)
        pdf.ln()
    buf = io.BytesIO(); pdf.output(buf); buf.seek(0)
    return send_file(buf, mimetype='application/pdf', as_attachment=True, download_name='statistiques.pdf')


# ── Evaluation Excel Export/Import ──

@profil_risque_bp.route('/evaluations/<eval_id>/export-excel', methods=['GET'])
@token_required
def export_eval_excel(eval_id):
    ev = q("SELECT * FROM evaluations WHERE id=?", (eval_id,), one=True)
    if not ev: return jsonify({'error': 'Non trouvé'}), 404
    for fld in ['notes_conf', 'notes_perf', 'notes_comp', 'resultats', 'generalites', 'evaluateurs_designes', 'notes_per_evaluator', 'notes_per_evaluator_draft', 'commentaires_indicateurs']:
        if isinstance(ev.get(fld), str):
            try: ev[fld] = json.loads(ev[fld])
            except: ev[fld] = {}
    prest = q("SELECT nom FROM prestataires WHERE id=?", (ev.get('prestataire_id', ''),), one=True)
    sect = q("SELECT code,nom FROM secteurs WHERE id=?", (ev.get('secteur_id', ''),), one=True)
    from openpyxl import Workbook
    from openpyxl.styles import PatternFill, Font, Alignment
    wb = Workbook()
    red_fill = PatternFill('solid', fgColor='FEE2E2')
    yellow_fill = PatternFill('solid', fgColor='FEF3C7')
    green_fill = PatternFill('solid', fgColor='DCFCE7')
    header_fill = PatternFill('solid', fgColor='1A365D')
    header_font = Font(color='FFFFFF', bold=True)
    def write_header(ws, cols):
        for c, val in enumerate(cols, 1):
            cell = ws.cell(row=1, column=c, value=val)
            cell.fill = header_fill; cell.font = header_font; cell.alignment = Alignment(horizontal='center')
    sas = q("SELECT * FROM sous_activites WHERE secteur_id=?", (ev.get('secteur_id', ''),))
    inds_conf = q("SELECT * FROM indicateurs_conf WHERE secteur_id=? AND actif=1", (ev.get('secteur_id', ''),))
    ws_conf = wb.active; ws_conf.title = 'Conformité'
    write_header(ws_conf, ['Sous-activité', 'Code Indicateur', 'Libellé', 'Score', 'C1', 'C2', 'C3'])
    row = 2
    for sa in sas:
        for ind in inds_conf:
            key = f"{sa['id']}_{ind['id']}"
            score = (ev.get('notes_conf') or {}).get(key, 0)
            ws_conf.cell(row=row, column=1, value=f"{sa.get('code','')} - {sa.get('nom','')}")
            ws_conf.cell(row=row, column=2, value=ind.get('code', ''))
            ws_conf.cell(row=row, column=3, value=ind.get('label', ''))
            sc = ws_conf.cell(row=row, column=4, value=score)
            if score == 1: sc.fill = red_fill
            elif score == 2: sc.fill = yellow_fill
            elif score == 3: sc.fill = green_fill
            ws_conf.cell(row=row, column=5, value=ind.get('c1', ''))
            ws_conf.cell(row=row, column=6, value=ind.get('c2', ''))
            ws_conf.cell(row=row, column=7, value=ind.get('c3', ''))
            row += 1
    for col in range(1, 8):
        ws_conf.column_dimensions[chr(64+col)].width = 20 if col <= 3 else 12
    ws_perf = wb.create_sheet('Performance')
    write_header(ws_perf, ['Code Indicateur', 'Libellé', 'Score', 'C1', 'C2', 'C3'])
    inds_perf = q("SELECT * FROM indicateurs_perf WHERE actif=1")
    row = 2
    for ind in inds_perf:
        score = (ev.get('notes_perf') or {}).get(ind['id'], 0)
        ws_perf.cell(row=row, column=1, value=ind.get('code', ''))
        ws_perf.cell(row=row, column=2, value=ind.get('label', ''))
        sc = ws_perf.cell(row=row, column=3, value=score)
        if score == 1: sc.fill = red_fill
        elif score == 2: sc.fill = yellow_fill
        elif score == 3: sc.fill = green_fill
        ws_perf.cell(row=row, column=4, value=ind.get('c1', ''))
        ws_perf.cell(row=row, column=5, value=ind.get('c2', ''))
        ws_perf.cell(row=row, column=6, value=ind.get('c3', ''))
        row += 1
    ws_comp = wb.create_sheet('Complexité')
    write_header(ws_comp, ['Sous-activité', 'Code Indicateur', 'Libellé', 'Score', 'C1', 'C2', 'C3'])
    row = 2
    for sa in sas:
        inds_comp = q("SELECT * FROM indicateurs_complex WHERE sous_activite_id=? AND actif=1", (sa['id'],))
        for ind in inds_comp:
            score = (ev.get('notes_comp') or {}).get(ind['id'], 0)
            ws_comp.cell(row=row, column=1, value=f"{sa.get('code','')} - {sa.get('nom','')}")
            ws_comp.cell(row=row, column=2, value=ind.get('code', ''))
            ws_comp.cell(row=row, column=3, value=ind.get('label', ''))
            sc = ws_comp.cell(row=row, column=4, value=score)
            if score == 3: sc.fill = red_fill
            elif score == 2: sc.fill = yellow_fill
            elif score == 1: sc.fill = green_fill
            ws_comp.cell(row=row, column=5, value=ind.get('c1', ''))
            ws_comp.cell(row=row, column=6, value=ind.get('c2', ''))
            ws_comp.cell(row=row, column=7, value=ind.get('c3', ''))
            row += 1
    buf = io.BytesIO(); wb.save(buf); buf.seek(0)
    pname = (prest or {}).get('nom', 'eval')
    return send_file(buf, mimetype='application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
                     as_attachment=True, download_name=f'evaluation_{pname}.xlsx')

@profil_risque_bp.route('/evaluations/<eval_id>/import-excel', methods=['POST'])
@token_required
def import_eval_excel(eval_id):
    ev = q("SELECT * FROM evaluations WHERE id=?", (eval_id,), one=True)
    if not ev: return jsonify({'error': 'Non trouvé'}), 404
    for fld in ['notes_conf', 'notes_perf', 'notes_comp']:
        if isinstance(ev.get(fld), str):
            try: ev[fld] = json.loads(ev[fld])
            except: ev[fld] = {}
    file = request.files.get('file')
    if not file: return jsonify({'error': 'Fichier requis'}), 400
    from openpyxl import load_workbook
    wb = load_workbook(file)
    notes_conf = ev.get('notes_conf') or {}
    notes_perf = ev.get('notes_perf') or {}
    notes_comp = ev.get('notes_comp') or {}
    sas = q("SELECT * FROM sous_activites WHERE secteur_id=?", (ev.get('secteur_id', ''),))
    inds_conf = q("SELECT * FROM indicateurs_conf WHERE secteur_id=?", (ev.get('secteur_id', ''),))
    inds_perf = q("SELECT * FROM indicateurs_perf")
    sa_map = {f"{sa.get('code','')}": sa['id'] for sa in sas}
    conf_map = {ind.get('code', ''): ind['id'] for ind in inds_conf}
    perf_map = {ind.get('code', ''): ind['id'] for ind in inds_perf}
    if 'Conformité' in wb.sheetnames:
        ws = wb['Conformité']
        for row in ws.iter_rows(min_row=2, values_only=True):
            if not row or len(row) < 4: continue
            sa_text = str(row[0] or '').split(' - ')[0].strip()
            ind_code = str(row[1] or '').strip()
            score = row[3]
            sa_id = sa_map.get(sa_text); ind_id = conf_map.get(ind_code)
            if sa_id and ind_id and score in (1, 2, 3): notes_conf[f"{sa_id}_{ind_id}"] = int(score)
    if 'Performance' in wb.sheetnames:
        ws = wb['Performance']
        for row in ws.iter_rows(min_row=2, values_only=True):
            if not row or len(row) < 3: continue
            ind_code = str(row[0] or '').strip()
            score = row[2]; ind_id = perf_map.get(ind_code)
            if ind_id and score in (1, 2, 3): notes_perf[ind_id] = int(score)
    if 'Complexité' in wb.sheetnames:
        ws = wb['Complexité']
        comp_inds = {}
        for sa in sas:
            for ind in q("SELECT * FROM indicateurs_complex WHERE sous_activite_id=?", (sa['id'],)):
                comp_inds[ind.get('code', '')] = ind['id']
        for row in ws.iter_rows(min_row=2, values_only=True):
            if not row or len(row) < 4: continue
            ind_code = str(row[1] or '').strip()
            score = row[3]; ind_id = comp_inds.get(ind_code)
            if ind_id and score in (1, 2, 3): notes_comp[ind_id] = int(score)
    q("UPDATE evaluations SET notes_conf=?, notes_perf=?, notes_comp=? WHERE id=?",
      (json.dumps(notes_conf), json.dumps(notes_perf), json.dumps(notes_comp), eval_id), commit=True)
    return jsonify({'status': 'ok'})


# ── Evaluation Rapport Word ──

@profil_risque_bp.route('/evaluations/<eval_id>/rapport-word', methods=['GET'])
@token_required
def export_eval_rapport_word(eval_id):
    data = _get_eval_report_data(eval_id)
    if not data: return jsonify({'error': 'Non trouve'}), 404
    ev = data['ev']; prest = data['prest']; sect = data['sect']; dom = data['dom']
    sas = data['sas']; aac = data['aac']; user = data['user']
    inds_conf = data['inds_conf']; inds_perf = data['inds_perf']; inds_comp_all = data['inds_comp_all']
    g_res = data['g_res']; sa_res = data['sa_res']
    from docx import Document
    from docx.shared import Inches, Pt, Cm, RGBColor
    from docx.enum.text import WD_ALIGN_PARAGRAPH
    from docx.enum.table import WD_TABLE_ALIGNMENT
    doc = Document()
    for section in doc.sections:
        section.top_margin = Cm(2); section.bottom_margin = Cm(2)
        section.left_margin = Cm(2.5); section.right_margin = Cm(2.5)
    style = doc.styles['Normal']; style.font.name = 'Arial'; style.font.size = Pt(10)
    logo_data = aac.get('logo_data', '')
    if logo_data and ',' in logo_data:
        try:
            img_bytes = base64.b64decode(logo_data.split(',')[1])
            img_buf = io.BytesIO(img_bytes)
            doc.add_picture(img_buf, width=Cm(3))
            doc.paragraphs[-1].alignment = WD_ALIGN_PARAGRAPH.CENTER
        except: pass
    title_p = doc.add_paragraph()
    title_p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    title_run = title_p.add_run("Rapport d'Evaluation du Profil de Risque")
    title_run.bold = True; title_run.font.size = Pt(16); title_run.font.color.rgb = RGBColor(0x1A, 0x3C, 0x6E)
    doc.add_paragraph()
    header_data = [
        ("Nom du Prestataire", prest.get('nom', '-')),
        ("Secteur", f"{sect.get('code', '')} - {sect.get('nom', '-')}"),
        ("Date d'evaluation", ev.get('date', '-')),
        ("Reference", ev.get('id', '-')[:8]),
        ("Prepare par", user.get('nom', '-')),
    ]
    tbl = doc.add_table(rows=len(header_data), cols=2)
    tbl.style = 'Table Grid'
    for i, (label, value) in enumerate(header_data):
        tbl.rows[i].cells[0].text = label
        tbl.rows[i].cells[1].text = str(value)
        tbl.rows[i].cells[0].paragraphs[0].runs[0].bold = True if tbl.rows[i].cells[0].paragraphs[0].runs else None
    doc.add_paragraph()
    # ── Generalites (free-text fields filled in by the evaluator) ──
    gen = ev.get('generalites', {}) or {}
    def _add_text_block(heading, text):
        doc.add_heading(heading, level=2)
        body = (text or '').strip()
        if body:
            for para in body.split('\n'):
                doc.add_paragraph(para)
        else:
            p = doc.add_paragraph('—')
            for r in p.runs: r.italic = True
        doc.add_paragraph()

    # ── Section 1 : Introduction et résumé analytique ──
    doc.add_heading('Section 1 : Introduction et résumé analytique', level=1)
    _add_text_block('Introduction', gen.get('introduction', ''))
    _add_text_block('Résumé analytique', gen.get('resume', ''))

    # ── Section 2 : Liste des évaluateurs et parties prenantes ──
    doc.add_heading('Section 2 : Liste des évaluateurs et parties prenantes', level=1)
    _add_text_block('Liste des évaluateurs', gen.get('evaluateurs', ''))
    _add_text_block('Parties prenantes', gen.get('parties', ''))

    # ── Section 3 : Sources de données pour les évaluations ──
    doc.add_heading('Section 3 : Sources de données pour les évaluations', level=1)
    _add_text_block('', gen.get('sources', ''))

    # ── Section 4 : Profil de risque du prestataire (incl. sous-secteurs) ──
    doc.add_heading('Section 4 : Profil de risque du prestataire de service', level=1)
    doc.add_heading('4.1 Sous-secteurs d\'activités du prestataire', level=2)
    for sa in sas:
        doc.add_paragraph(f"{sa.get('code', '')} - {sa.get('nom', '')}", style='List Bullet')
    doc.add_paragraph()
    doc.add_heading('4.2 Synthèse globale du profil de risque', level=2)
    tbl2 = doc.add_table(rows=2, cols=4)
    tbl2.style = 'Table Grid'; tbl2.alignment = WD_TABLE_ALIGNMENT.CENTER
    headers2 = ['Indice Conformite (IDC)', 'Indice Performance (IDP)', 'Indice Securite (IDS)', 'Indice Complexite (IDE)']
    for i, h in enumerate(headers2):
        tbl2.rows[0].cells[i].text = h
        for p in tbl2.rows[0].cells[i].paragraphs:
            for r in p.runs: r.bold = True; r.font.size = Pt(8)
    idc_g = g_res.get('idc_g', '-'); idp_g = g_res.get('idp_g', '-')
    ids_g = g_res.get('ids_g', g_res.get('globalRisk', {}).get('ids', '-') if isinstance(g_res.get('globalRisk'), dict) else '-')
    ide_g = g_res.get('ide_g', '-')
    for i, v in enumerate([str(idc_g), str(idp_g), str(ids_g), str(ide_g)]):
        tbl2.rows[1].cells[i].text = v
        tbl2.rows[1].cells[i].paragraphs[0].alignment = WD_ALIGN_PARAGRAPH.CENTER
    doc.add_paragraph()
    risk_label = g_res.get('globalRisk', {}).get('label', '-') if isinstance(g_res.get('globalRisk'), dict) else '-'
    csn = int(sect.get('csn', 12) or 12)
    csn_mod = float(g_res.get('globalRisk', {}).get('csnMod', 1) or 1) if isinstance(g_res.get('globalRisk'), dict) else 1
    csrbo = g_res.get('csrbo', round(csn * csn_mod))
    doc.add_heading('4.3 Synthèse par sous-activité', level=2)
    for sa in sas:
        sa_data = sa_res.get(sa['id'], {})
        doc.add_heading(f"{sa.get('code', '')} - {sa.get('nom', '')}", level=3)
        tbl_sa = doc.add_table(rows=2, cols=6); tbl_sa.style = 'Table Grid'; tbl_sa.alignment = WD_TABLE_ALIGNMENT.CENTER
        sa_headers = ['idc', 'idp', 'ids', 'ide', 'Index Risque', 'Periodicite']
        for i, h in enumerate(sa_headers):
            tbl_sa.rows[0].cells[i].text = h
            for p in tbl_sa.rows[0].cells[i].paragraphs:
                for r in p.runs: r.bold = True; r.font.size = Pt(8)
        sa_vals = [str(sa_data.get('idc_s', '-')), str(sa_data.get('idp_s', '-')), str(sa_data.get('ids_s', '-')),
                   str(sa_data.get('ide_s', '-')), str(sa_data.get('risk', '-')), _freq_label(sa_data.get('freq', '-'))]
        for i, v in enumerate(sa_vals):
            tbl_sa.rows[1].cells[i].text = v
            tbl_sa.rows[1].cells[i].paragraphs[0].alignment = WD_ALIGN_PARAGRAPH.CENTER
        doc.add_paragraph()

    # ── Section 5 : Cycle de surveillance actuel et proposé ──
    doc.add_heading('Section 5 : Cycle de surveillance actuel et proposé', level=1)
    tbl_cyc = doc.add_table(rows=2, cols=4); tbl_cyc.style = 'Table Grid'; tbl_cyc.alignment = WD_TABLE_ALIGNMENT.CENTER
    for i, h in enumerate(['Cycle de surveillance actuel (CSn)', 'Index Risque Sécurité', 'Intensité de surveillance', 'Cycle proposé (CSRBO)']):
        tbl_cyc.rows[0].cells[i].text = h
        for p in tbl_cyc.rows[0].cells[i].paragraphs:
            for r in p.runs: r.bold = True; r.font.size = Pt(8)
    cyc_vals = [f"{csn} mois", f"{risk_label} ({_risk_label(risk_label)})", _intensity_label(csn_mod), f"{csrbo} mois"]
    for i, v in enumerate(cyc_vals):
        tbl_cyc.rows[1].cells[i].text = v
        tbl_cyc.rows[1].cells[i].paragraphs[0].alignment = WD_ALIGN_PARAGRAPH.CENTER
    doc.add_paragraph()
    doc.add_paragraph('Périodicité par sous-activité :')
    tbl_freq = doc.add_table(rows=1, cols=4); tbl_freq.style = 'Table Grid'
    for i, h in enumerate(['Sous-activité', 'Index Risque', 'Périodicité', 'Cycle (mois)']):
        tbl_freq.rows[0].cells[i].text = h
        for p in tbl_freq.rows[0].cells[i].paragraphs:
            for r in p.runs: r.bold = True; r.font.size = Pt(8)
    for sa in sas:
        sa_d = sa_res.get(sa['id'], {})
        row = tbl_freq.add_row()
        row.cells[0].text = f"{sa.get('code', '')} - {sa.get('nom', '')}"
        row.cells[1].text = str(sa_d.get('risk', '-'))
        row.cells[2].text = _freq_label(sa_d.get('freq', 0))
        row.cells[3].text = str(csrbo)
    doc.add_paragraph()

    # ── Section 6 : Actions d'améliorations proposées ──
    doc.add_heading("Section 6 : Actions d'améliorations proposées suite aux échanges avec les prestataires", level=1)
    _add_text_block('', gen.get('actions', ''))

    # ── Section 7 : Conclusion ──
    doc.add_heading('Section 7 : Conclusion', level=1)
    _add_text_block('', gen.get('conclusion', ''))

    # ══════════════════════════════════════
    #  APPENDICES : Tableaux d'évaluations
    # ══════════════════════════════════════
    doc.add_page_break()
    doc.add_heading('Appendices : Tableaux d\'évaluations', level=1)
    doc.add_heading('Appendice 1 : Détails évaluations indicateurs Conformité', level=2)
    if inds_conf:
        tbl_c = doc.add_table(rows=1, cols=5); tbl_c.style = 'Table Grid'
        for i, h in enumerate(['Sous-activite', 'Code', 'Libelle', 'Score', 'Critere']):
            tbl_c.rows[0].cells[i].text = h
            for p in tbl_c.rows[0].cells[i].paragraphs:
                for r in p.runs: r.bold = True; r.font.size = Pt(8)
        notes_conf = ev.get('notes_conf', {}) or {}
        for sa in sas:
            for ind in inds_conf:
                key = f"{sa['id']}_{ind['id']}"; score = notes_conf.get(key, 0)
                row = tbl_c.add_row()
                row.cells[0].text = sa.get('code', ''); row.cells[1].text = ind.get('code', '')
                row.cells[2].text = (ind.get('label', '') or '')
                row.cells[3].text = str(score) if score else '-'
                row.cells[4].text = (ind.get(f'c{score}', '') or '') if score else ''
                for cell in row.cells:
                    for p in cell.paragraphs:
                        for r in p.runs: r.font.size = Pt(7)
    doc.add_page_break()
    doc.add_heading('Appendice 2 : Détails évaluations indicateurs Performance', level=2)
    if inds_perf:
        tbl_p = doc.add_table(rows=1, cols=4); tbl_p.style = 'Table Grid'
        for i, h in enumerate(['Code', 'Libelle', 'Score', 'Critere']):
            tbl_p.rows[0].cells[i].text = h
            for p in tbl_p.rows[0].cells[i].paragraphs:
                for r in p.runs: r.bold = True; r.font.size = Pt(8)
        notes_perf = ev.get('notes_perf', {}) or {}
        for ind in inds_perf:
            score = notes_perf.get(ind['id'], 0)
            row = tbl_p.add_row()
            row.cells[0].text = ind.get('code', ''); row.cells[1].text = (ind.get('label', '') or '')
            row.cells[2].text = str(score) if score else '-'
            row.cells[3].text = (ind.get(f'c{score}', '') or '') if score else ''
            for cell in row.cells:
                for p in cell.paragraphs:
                    for r in p.runs: r.font.size = Pt(7)
    doc.add_page_break()
    doc.add_heading('Appendice 3 : Détails évaluations indicateurs Complexité', level=2)
    if inds_comp_all:
        tbl_cx = doc.add_table(rows=1, cols=5); tbl_cx.style = 'Table Grid'
        for i, h in enumerate(['Sous-activite', 'Code', 'Libelle', 'Score', 'Critere']):
            tbl_cx.rows[0].cells[i].text = h
            for p in tbl_cx.rows[0].cells[i].paragraphs:
                for r in p.runs: r.bold = True; r.font.size = Pt(8)
        notes_comp = ev.get('notes_comp', {}) or {}
        for item in inds_comp_all:
            sa = item['sa']
            for ind in item['inds']:
                score = notes_comp.get(ind['id'], 0)
                row = tbl_cx.add_row()
                row.cells[0].text = sa.get('code', ''); row.cells[1].text = ind.get('code', '')
                row.cells[2].text = (ind.get('label', '') or '')
                row.cells[3].text = str(score) if score else '-'
                row.cells[4].text = (ind.get(f'c{score}', '') or '') if score else ''
                for cell in row.cells:
                    for p in cell.paragraphs:
                        for r in p.runs: r.font.size = Pt(7)
    buf = io.BytesIO(); doc.save(buf); buf.seek(0)
    fname = f"rapport_{prest.get('nom', 'evaluation').replace(' ', '_')}.docx"
    return send_file(buf, mimetype='application/vnd.openxmlformats-officedocument.wordprocessingml.document',
                     as_attachment=True, download_name=fname)


# ── Evaluation Rapport PDF ──

@profil_risque_bp.route('/evaluations/<eval_id>/rapport-pdf', methods=['GET'])
@token_required
def export_eval_rapport_pdf(eval_id):
    data = _get_eval_report_data(eval_id)
    if not data: return jsonify({'error': 'Non trouve'}), 404
    ev = data['ev']; prest = data['prest']; sect = data['sect']
    sas = data['sas']; aac = data['aac']; user = data['user']
    inds_conf = data['inds_conf']; inds_perf = data['inds_perf']; inds_comp_all = data['inds_comp_all']
    g_res = data['g_res']; sa_res = data['sa_res']
    from fpdf import FPDF
    class ReportPDF(FPDF):
        def header(self):
            self.set_font('Helvetica', 'B', 9)
            self.cell(0, 5, aac.get('nom', ''), ln=True, align='C')
            self.ln(2)
        def footer(self):
            self.set_y(-15); self.set_font('Helvetica', 'I', 7)
            self.cell(0, 10, f'Page {self.page_no()}/{{nb}}', align='C')
        def section_title(self, title):
            self.set_font('Helvetica', 'B', 12); self.set_text_color(26, 60, 110)
            self.cell(0, 8, title, ln=True); self.set_text_color(0, 0, 0); self.ln(2)
        def sub_title(self, title):
            self.set_font('Helvetica', 'B', 10); self.cell(0, 7, title, ln=True); self.ln(1)
        def _wrap_row(self, widths, values, line_h=4, header=False):
            """Render a row with text wrapping and adaptive row height.
            Each cell uses multi_cell so long text wraps onto multiple lines;
            the row height is computed as max(lines) * line_h across cells."""
            cells = []
            max_lines = 1
            for w, val in zip(widths, values):
                s = self._s(str(val) if val is not None else '')
                try:
                    lines = self.multi_cell(w - 2, line_h, s, dry_run=True, output='LINES')
                    n = max(1, len(lines) if lines else 1)
                except Exception:
                    # Fallback: estimate from string width
                    sw = self.get_string_width(s) if s else 0
                    n = max(1, int(sw // max(1, w - 2)) + 1)
                cells.append((w, s, n))
                max_lines = max(max_lines, n)
            row_h = max_lines * line_h + 1  # small vertical padding

            # Page break if the row wouldn't fit
            if self.get_y() + row_h > self.h - self.b_margin:
                self.add_page()
                if header is False:
                    # Re-emit nothing here; caller may re-emit headers if desired
                    pass

            x0 = self.get_x()
            y0 = self.get_y()
            cx = x0
            for w, s, _n in cells:
                if header:
                    self.set_fill_color(230, 230, 250)
                    self.rect(cx, y0, w, row_h, style='FD')
                else:
                    self.rect(cx, y0, w, row_h)
                # Render wrapped text top-aligned with 1mm padding
                self.set_xy(cx + 1, y0 + 0.5)
                try:
                    self.multi_cell(w - 2, line_h, s, border=0, align='L',
                                    new_x='RIGHT', new_y='TOP')
                except Exception:
                    self.set_xy(cx + 1, y0 + 0.5)
                    self.cell(w - 2, line_h, s, border=0)
                cx += w
            self.set_xy(x0, y0 + row_h)

        def add_table(self, headers, rows, col_widths=None):
            if not col_widths:
                total = 190; col_widths = [total // len(headers)] * len(headers)
            # Header
            self.set_font('Helvetica', 'B', 7)
            self._wrap_row(col_widths, headers, line_h=4, header=True)
            # Data rows
            self.set_font('Helvetica', '', 7)
            for r in rows:
                self._wrap_row(col_widths, r, line_h=4, header=False)
            self.ln(3)
        def _s(self, txt):
            if not txt: return ''
            replacements = {'\u2019': "'", '\u2018': "'", '\u201c': '"', '\u201d': '"',
                           '\u2013': '-', '\u2014': '-', '\u2026': '...'}
            for k, v in replacements.items():
                txt = txt.replace(k, v)
            return txt.encode('latin-1', 'replace').decode('latin-1')
    pdf = ReportPDF(); pdf.alias_nb_pages(); pdf.add_page()
    pdf.set_font('Helvetica', 'B', 16); pdf.set_text_color(26, 60, 110)
    pdf.cell(0, 12, pdf._s("Rapport d'Evaluation du Profil de Risque"), ln=True, align='C')
    pdf.set_text_color(0, 0, 0); pdf.ln(6)
    pdf.set_font('Helvetica', '', 10)
    for label, val in [("Nom du Prestataire", prest.get('nom', '-')),
                       ("Secteur", f"{sect.get('code', '')} - {sect.get('nom', '-')}"),
                       ("Date d'evaluation", ev.get('date', '-')),
                       ("Reference", ev.get('id', '-')[:8]),
                       ("Prepare par", user.get('nom', '-'))]:
        pdf.set_font('Helvetica', 'B', 9); pdf.cell(50, 6, pdf._s(label + ' :'))
        pdf.set_font('Helvetica', '', 9); pdf.cell(0, 6, pdf._s(str(val)), ln=True)
    pdf.ln(4)
    gen = ev.get('generalites', {}) or {}

    def _add_pdf_text(text, default='-'):
        body = (text or '').strip() or default
        pdf.set_font('Helvetica', '', 9)
        for para in body.split('\n'):
            try:
                pdf.multi_cell(0, 5, pdf._s(para), new_x='LMARGIN', new_y='NEXT')
            except Exception:
                pdf.cell(0, 5, pdf._s(para[:100]), ln=True)
        pdf.ln(2)

    # ── Section 1 : Introduction et résumé analytique ──
    pdf.section_title('Section 1 : Introduction et resume analytique')
    pdf.sub_title('Introduction')
    _add_pdf_text(gen.get('introduction'))
    pdf.sub_title('Resume analytique')
    _add_pdf_text(gen.get('resume'))

    # ── Section 2 : Liste des évaluateurs et parties prenantes ──
    pdf.section_title('Section 2 : Liste des evaluateurs et parties prenantes')
    pdf.sub_title('Liste des evaluateurs')
    _add_pdf_text(gen.get('evaluateurs'))
    pdf.sub_title('Parties prenantes')
    _add_pdf_text(gen.get('parties'))

    # ── Section 3 : Sources de données pour les évaluations ──
    pdf.section_title('Section 3 : Sources de donnees pour les evaluations')
    _add_pdf_text(gen.get('sources'))

    # ── Section 4 : Profil de risque du prestataire de service ──
    pdf.section_title('Section 4 : Profil de risque du prestataire de service')
    pdf.sub_title("4.1 Sous-secteurs d'activites du prestataire")
    pdf.set_font('Helvetica', '', 9)
    for sa in sas:
        pdf.cell(5); pdf.cell(0, 5, pdf._s(f"- {sa.get('code', '')} - {sa.get('nom', '')}"), ln=True)
    pdf.ln(2)
    pdf.sub_title('4.2 Synthese globale du profil de risque')
    idc_g = g_res.get('idc_g', '-'); idp_g = g_res.get('idp_g', '-')
    ids_g = g_res.get('ids_g', g_res.get('globalRisk', {}).get('ids', '-') if isinstance(g_res.get('globalRisk'), dict) else '-')
    ide_g = g_res.get('ide_g', '-')
    pdf.add_table(['Indice Conformite (IDC)', 'Indice Performance (IDP)', 'Indice Securite (IDS)', 'Indice Complexite (IDE)'],
                  [[str(idc_g), str(idp_g), str(ids_g), str(ide_g)]], [47, 47, 48, 48])
    risk_label = g_res.get('globalRisk', {}).get('label', '-') if isinstance(g_res.get('globalRisk'), dict) else '-'
    csn = int(sect.get('csn', 12) or 12)
    csn_mod = float(g_res.get('globalRisk', {}).get('csnMod', 1) or 1) if isinstance(g_res.get('globalRisk'), dict) else 1
    csrbo = g_res.get('csrbo', round(csn * csn_mod))
    pdf.sub_title('4.3 Synthese par sous-activite')
    for sa in sas:
        sa_data = sa_res.get(sa['id'], {})
        pdf.set_font('Helvetica', 'B', 9)
        pdf.cell(0, 6, pdf._s(f"{sa.get('code', '')} - {sa.get('nom', '')}"), ln=True)
        sa_vals = [str(sa_data.get('idc_s', '-')), str(sa_data.get('idp_s', '-')), str(sa_data.get('ids_s', '-')),
                   str(sa_data.get('ide_s', '-')), str(sa_data.get('risk', '-')), _freq_label(sa_data.get('freq', 0))]
        pdf.add_table(['idc', 'idp', 'ids', 'ide', 'Index Risque', 'Periodicite'], [sa_vals], [30, 30, 30, 30, 35, 35])

    # ── Section 5 : Cycle de surveillance actuel et propose ──
    pdf.section_title('Section 5 : Cycle de surveillance actuel et propose')
    pdf.add_table(['Cycle actuel (CSn)', 'Index Risque Securite', 'Intensite surveillance', 'Cycle propose (CSRBO)'],
                  [[f"{csn} mois", f"{risk_label} ({_risk_label(risk_label)})", _intensity_label(csn_mod), f"{csrbo} mois"]], [40, 50, 50, 50])
    pdf.set_font('Helvetica', 'B', 9); pdf.cell(0, 6, pdf._s('Periodicite par sous-activite :'), ln=True)
    freq_rows = []
    for sa in sas:
        sa_d = sa_res.get(sa['id'], {})
        freq_rows.append([f"{sa.get('code', '')} - {sa.get('nom', '')}", str(sa_d.get('risk', '-')),
                          _freq_label(sa_d.get('freq', 0)), str(csrbo)])
    if freq_rows:
        pdf.add_table(['Sous-activite', 'Index Risque', 'Periodicite', 'Cycle CSRBO (mois)'], freq_rows, [70, 40, 40, 40])

    # ── Section 6 : Actions d'améliorations proposées ──
    pdf.section_title("Section 6 : Actions d'ameliorations proposees suite aux echanges avec les prestataires")
    _add_pdf_text(gen.get('actions'))

    # ── Section 7 : Conclusion ──
    pdf.section_title('Section 7 : Conclusion')
    _add_pdf_text(gen.get('conclusion'))

    # ══════════════════════════════════════
    #  APPENDICES : Tableaux d'evaluations
    # ══════════════════════════════════════
    pdf.add_page(); pdf.section_title("Appendices : Tableaux d'evaluations")
    pdf.sub_title('Appendice 1 : Details indicateurs Conformite')
    notes_conf = ev.get('notes_conf', {}) or {}
    conf_rows = []
    for sa in sas:
        for ind in inds_conf:
            key = f"{sa['id']}_{ind['id']}"; score = notes_conf.get(key, 0)
            conf_rows.append([sa.get('code', ''), ind.get('code', ''), (ind.get('label', '') or ''),
                              str(score) if score else '-', (ind.get(f'c{score}', '') or '') if score else ''])
    if conf_rows: pdf.add_table(['S.A.', 'Code', 'Libelle', 'Score', 'Critere'], conf_rows, [20, 25, 60, 15, 70])
    pdf.add_page(); pdf.sub_title('Appendice 2 : Details indicateurs Performance')
    notes_perf = ev.get('notes_perf', {}) or {}
    perf_rows = []
    for ind in inds_perf:
        score = notes_perf.get(ind['id'], 0)
        perf_rows.append([ind.get('code', ''), (ind.get('label', '') or ''), str(score) if score else '-',
                          (ind.get(f'c{score}', '') or '') if score else ''])
    if perf_rows: pdf.add_table(['Code', 'Libelle', 'Score', 'Critere'], perf_rows, [25, 75, 15, 75])
    pdf.add_page(); pdf.sub_title('Appendice 3 : Details indicateurs Complexite')
    notes_comp = ev.get('notes_comp', {}) or {}
    comp_rows = []
    for item in inds_comp_all:
        sa = item['sa']
        for ind in item['inds']:
            score = notes_comp.get(ind['id'], 0)
            comp_rows.append([sa.get('code', ''), ind.get('code', ''), (ind.get('label', '') or ''),
                              str(score) if score else '-', (ind.get(f'c{score}', '') or '') if score else ''])
    if comp_rows: pdf.add_table(['S.A.', 'Code', 'Libelle', 'Score', 'Critere'], comp_rows, [20, 25, 60, 15, 70])
    buf = io.BytesIO(); pdf.output(buf); buf.seek(0)
    fname = f"rapport_{prest.get('nom', 'evaluation').replace(' ', '_')}.pdf"
    return send_file(buf, mimetype='application/pdf', as_attachment=True, download_name=fname)

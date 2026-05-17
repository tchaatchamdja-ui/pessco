"""
Module Suivi des Constatations - Blueprint Flask (M4)
Routes: dashboard, constatations, PAC, export, indicateurs
"""
import json, uuid, datetime, io
from flask import Blueprint, request, jsonify, g, send_file
import sys, os

sys.path.insert(0, os.path.join(os.path.dirname(__file__), '..', '..'))
from core import q, token_required, admin_required
from openpyxl import Workbook
from openpyxl.styles import Font, PatternFill, Alignment

suivi_bp = Blueprint('suivi', __name__)


# ══════════════════════════════════════
#  Helpers
# ══════════════════════════════════════

def _user_m4_role():
    return (g.current_user.get('role_m4') or 'M4_Non Autorisé')

def _can_validate():
    return _user_m4_role() in ('M4_Validateur', 'M4_Administrateur')

def _can_contribute():
    return _user_m4_role() in ('M4_Contributeur', 'M4_Validateur', 'M4_Administrateur')

def _is_admin():
    return _user_m4_role() == 'M4_Administrateur'

def _parse_json_fields(row, fields):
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

def _enrich_constatation(c):
    """Enrich a constatation row with related data."""
    if not c:
        return c
    _parse_json_fields(c, ['actions_correctives', 'preuves_constatation', 'preuves_pac'])
    pre = q("SELECT nom, trigramme FROM prestataires WHERE id=?", (c.get('prestataire_id',''),), one=True)
    c['prestataire_nom'] = (pre.get('nom','') if pre else '')
    c['prestataire_trigramme'] = (pre.get('trigramme','') if pre else '')
    dossier = q("SELECT reference FROM exec_dossiers WHERE id=?", (c.get('dossier_id',''),), one=True)
    c['dossier_reference'] = (dossier.get('reference','') if dossier else '')
    dom = q("SELECT nom FROM domaines WHERE id=?", (c.get('domaine_id',''),), one=True)
    c['domaine_nom'] = (dom.get('nom','') if dom else '')
    emetteur = q("SELECT nom, prenom FROM users WHERE id=?", (c.get('emis_par',''),), one=True)
    c['emetteur_nom'] = (f"{emetteur.get('prenom','')} {emetteur.get('nom','')}".strip() if emetteur else '')
    return c


# ══════════════════════════════════════
#  Dashboard
# ══════════════════════════════════════

@suivi_bp.route('/dashboard', methods=['GET'])
@token_required
def get_dashboard():
    consts = q("SELECT * FROM exec_constatations")
    total = len(consts)
    ouvertes = [c for c in consts if c.get('statut') in ('ouverte', 'pac_soumis', 'pac_en_attente')]
    soldees = [c for c in consts if c.get('statut') == 'soldee']
    en_retard = []
    today = datetime.date.today().isoformat()
    for c in ouvertes:
        due = c.get('date_due_cloture', '')
        if due and due < today:
            en_retard.append(c)

    par_criticite = {}
    for c in consts:
        crit = c.get('criticite', 'mineur')
        par_criticite[crit] = par_criticite.get(crit, 0) + 1

    par_statut = {}
    for c in consts:
        s = c.get('statut', 'ouverte')
        par_statut[s] = par_statut.get(s, 0) + 1

    # Constatations par prestataire (top 10)
    par_prest = {}
    for c in consts:
        pid = c.get('prestataire_id', '')
        par_prest[pid] = par_prest.get(pid, 0) + 1
    top_prest = []
    for pid, cnt in sorted(par_prest.items(), key=lambda x: -x[1])[:10]:
        pre = q("SELECT nom FROM prestataires WHERE id=?", (pid,), one=True)
        top_prest.append({'prestataire_id': pid, 'nom': pre.get('nom', pid) if pre else pid, 'count': cnt})

    # PAC en attente de validation
    pac_attente = len([c for c in consts if c.get('statut') == 'pac_soumis'])

    return jsonify({
        'total': total,
        'ouvertes': len(ouvertes),
        'soldees': len(soldees),
        'en_retard': len(en_retard),
        'pac_attente': pac_attente,
        'par_criticite': par_criticite,
        'par_statut': par_statut,
        'top_prestataires': top_prest,
        'taux_cloture': round(len(soldees) / total * 100, 1) if total else 0
    })


# ══════════════════════════════════════
#  Constatations
# ══════════════════════════════════════

@suivi_bp.route('/constatations', methods=['GET'])
@token_required
def list_constatations():
    filters = []
    params = []
    statut = request.args.get('statut', '')
    criticite = request.args.get('criticite', '')
    prestataire_id = request.args.get('prestataire_id', '')
    domaine_id = request.args.get('domaine_id', '')
    search = request.args.get('search', '')
    annee = request.args.get('annee', '')

    if statut:
        filters.append("statut=?"); params.append(statut)
    if criticite:
        filters.append("criticite=?"); params.append(criticite)
    if prestataire_id:
        filters.append("prestataire_id=?"); params.append(prestataire_id)
    if domaine_id:
        filters.append("domaine_id=?"); params.append(domaine_id)
    if search:
        filters.append("(titre LIKE ? OR reference LIKE ? OR description LIKE ?)")
        params += [f'%{search}%', f'%{search}%', f'%{search}%']
    if annee:
        filters.append("strftime('%Y', date_ouverture)=?"); params.append(annee)

    where = ("WHERE " + " AND ".join(filters)) if filters else ""
    rows = q(f"SELECT * FROM exec_constatations {where} ORDER BY date_creation DESC", tuple(params))
    result = []
    for c in rows:
        _parse_json_fields(c, ['actions_correctives', 'preuves_constatation', 'preuves_pac'])
        pre = q("SELECT nom FROM prestataires WHERE id=?", (c.get('prestataire_id',''),), one=True)
        c['prestataire_nom'] = pre.get('nom','') if pre else ''
        result.append(c)
    return jsonify(result)


@suivi_bp.route('/constatations/<cid>', methods=['GET'])
@token_required
def get_constatation(cid):
    c = q("SELECT * FROM exec_constatations WHERE id=?", (cid,), one=True)
    if not c:
        return jsonify({'error': 'Non trouvée'}), 404
    return jsonify(_enrich_constatation(c))


@suivi_bp.route('/constatations/<cid>/valider-pac', methods=['POST'])
@token_required
def valider_pac(cid):
    if not _can_validate():
        return jsonify({'error': 'Accès refusé'}), 403
    c = q("SELECT * FROM exec_constatations WHERE id=?", (cid,), one=True)
    if not c:
        return jsonify({'error': 'Non trouvée'}), 404
    if c.get('statut') != 'pac_soumis':
        return jsonify({'error': 'Statut invalide pour validation'}), 400
    now = datetime.datetime.utcnow().isoformat()
    q("UPDATE exec_constatations SET statut='pac_valide', date_validation_pac=?, valideur_pac_id=? WHERE id=?",
      (now, g.current_user['id'], cid), commit=True)
    return jsonify({'status': 'ok'})


@suivi_bp.route('/constatations/<cid>/rejeter-pac', methods=['POST'])
@token_required
def rejeter_pac(cid):
    if not _can_validate():
        return jsonify({'error': 'Accès refusé'}), 403
    c = q("SELECT * FROM exec_constatations WHERE id=?", (cid,), one=True)
    if not c:
        return jsonify({'error': 'Non trouvée'}), 404
    data = request.get_json() or {}
    motif = data.get('motif', '')
    now = datetime.datetime.utcnow().isoformat()
    q("UPDATE exec_constatations SET statut='pac_rejete', motif_rejet_pac=?, date_rejet_pac=? WHERE id=?",
      (motif, now, cid), commit=True)
    return jsonify({'status': 'ok'})


@suivi_bp.route('/constatations/<cid>/solder', methods=['POST'])
@token_required
def solder_constatation(cid):
    if not _can_validate():
        return jsonify({'error': 'Accès refusé'}), 403
    c = q("SELECT * FROM exec_constatations WHERE id=?", (cid,), one=True)
    if not c:
        return jsonify({'error': 'Non trouvée'}), 404
    data = request.get_json() or {}
    commentaire = data.get('commentaire', '')
    now = datetime.date.today().isoformat()
    q("UPDATE exec_constatations SET statut='soldee', date_solde=?, solde_par=?, commentaire_evaluation=? WHERE id=?",
      (now, g.current_user['id'], commentaire, cid), commit=True)
    return jsonify({'status': 'ok'})


@suivi_bp.route('/constatations/<cid>/rouvrir', methods=['POST'])
@token_required
def rouvrir_constatation(cid):
    if not _is_admin():
        return jsonify({'error': 'Accès refusé'}), 403
    c = q("SELECT * FROM exec_constatations WHERE id=?", (cid,), one=True)
    if not c:
        return jsonify({'error': 'Non trouvée'}), 404
    q("UPDATE exec_constatations SET statut='ouverte', date_solde='', solde_par='' WHERE id=?",
      (cid,), commit=True)
    return jsonify({'status': 'ok'})


# ══════════════════════════════════════
#  Indicateurs de performance prestataire
# ══════════════════════════════════════

@suivi_bp.route('/indicateurs', methods=['GET'])
@token_required
def get_indicateurs():
    prestataire_id = request.args.get('prestataire_id', '')
    if not prestataire_id:
        return jsonify({'error': 'prestataire_id requis'}), 400

    consts = q("SELECT * FROM exec_constatations WHERE prestataire_id=?", (prestataire_id,))
    total = len(consts)
    soldees = [c for c in consts if c.get('statut') == 'soldee']
    en_retard = []
    today = datetime.date.today().isoformat()
    for c in consts:
        if c.get('statut') not in ('soldee',):
            due = c.get('date_due_cloture', '')
            if due and due < today:
                en_retard.append(c)

    par_criticite = {}
    for c in consts:
        crit = c.get('criticite', 'mineur')
        par_criticite[crit] = par_criticite.get(crit, 0) + 1

    par_annee = {}
    for c in consts:
        annee = (c.get('date_ouverture') or '')[:4]
        if annee:
            par_annee[annee] = par_annee.get(annee, 0) + 1

    dossiers = q("SELECT * FROM exec_dossiers WHERE prestataire_id=?", (prestataire_id,))

    return jsonify({
        'total_constatations': total,
        'soldees': len(soldees),
        'en_retard': len(en_retard),
        'taux_cloture': round(len(soldees) / total * 100, 1) if total else 0,
        'par_criticite': par_criticite,
        'par_annee': par_annee,
        'total_dossiers': len(dossiers)
    })


# ══════════════════════════════════════
#  Export Excel
# ══════════════════════════════════════

@suivi_bp.route('/export', methods=['GET'])
@token_required
def export_constatations():
    statut = request.args.get('statut', '')
    criticite = request.args.get('criticite', '')
    prestataire_id = request.args.get('prestataire_id', '')

    filters, params = [], []
    if statut:
        filters.append("statut=?"); params.append(statut)
    if criticite:
        filters.append("criticite=?"); params.append(criticite)
    if prestataire_id:
        filters.append("prestataire_id=?"); params.append(prestataire_id)

    where = ("WHERE " + " AND ".join(filters)) if filters else ""
    rows = q(f"SELECT * FROM exec_constatations {where} ORDER BY date_ouverture DESC", tuple(params))

    wb = Workbook()
    ws = wb.active
    ws.title = "Constatations"

    headers = ['Référence', 'Titre', 'Criticité', 'Statut', 'Prestataire', 'Date ouverture',
               'Date due clôture', 'Date clôture', 'Domaine', 'Source']
    hf = Font(bold=True, color="FFFFFF", size=11)
    hfill = PatternFill(start_color="1a365d", end_color="1a365d", fill_type="solid")
    for ci, h in enumerate(headers, 1):
        cell = ws.cell(row=1, column=ci, value=h)
        cell.font = hf; cell.fill = hfill
        cell.alignment = Alignment(horizontal='center')

    for ri, c in enumerate(rows, 2):
        pre = q("SELECT nom FROM prestataires WHERE id=?", (c.get('prestataire_id',''),), one=True)
        dom = q("SELECT nom FROM domaines WHERE id=?", (c.get('domaine_id',''),), one=True)
        ws.cell(row=ri, column=1, value=c.get('reference',''))
        ws.cell(row=ri, column=2, value=c.get('titre',''))
        ws.cell(row=ri, column=3, value=c.get('criticite',''))
        ws.cell(row=ri, column=4, value=c.get('statut',''))
        ws.cell(row=ri, column=5, value=pre.get('nom','') if pre else '')
        ws.cell(row=ri, column=6, value=c.get('date_ouverture',''))
        ws.cell(row=ri, column=7, value=c.get('date_due_cloture',''))
        ws.cell(row=ri, column=8, value=c.get('date_solde',''))
        ws.cell(row=ri, column=9, value=dom.get('nom','') if dom else '')
        ws.cell(row=ri, column=10, value=c.get('source',''))

    for ci in range(1, len(headers) + 1):
        max_len = max(len(str(ws.cell(row=r, column=ci).value or '')) for r in range(1, len(rows) + 2))
        ws.column_dimensions[ws.cell(row=1, column=ci).column_letter].width = min(max_len + 4, 50)

    buf = io.BytesIO()
    wb.save(buf); buf.seek(0)
    return send_file(buf, download_name='suivi_constatations.xlsx', as_attachment=True,
                     mimetype='application/vnd.openxmlformats-officedocument.spreadsheetml.sheet')

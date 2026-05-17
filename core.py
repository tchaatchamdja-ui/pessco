"""
PESSCO - Core helpers shared between shell (app.py) and module blueprints
Database access, authentication decorators, generic CRUD registration
"""
import os, uuid, sqlite3
from functools import wraps
from flask import Flask, request, jsonify, g
import jwt as pyjwt
from dotenv import load_dotenv

load_dotenv()

# ── Flask App (single instance) ──
app = Flask(__name__, static_folder='static', template_folder='templates')
_secret = os.environ.get('SECRET_KEY', '')
if os.environ.get('FLASK_ENV') != 'development' and (not _secret or len(_secret) < 32):
    raise RuntimeError("SECRET_KEY absente ou trop faible (>= 32 caracteres requis)")
app.config['SECRET_KEY'] = _secret or 'dev-only-insecure-key'

DATABASE_URL = os.environ.get('DATABASE_URL', '')
USE_POSTGRES = DATABASE_URL.startswith('postgres')


# ══════════════════════════════════════
#  DATABASE HELPERS
# ══════════════════════════════════════

def get_db():
    if 'db' not in g:
        if USE_POSTGRES:
            import psycopg2, psycopg2.extras
            url = DATABASE_URL.replace('postgres://', 'postgresql://', 1)
            g.db = psycopg2.connect(url)
            g.db.autocommit = False
        else:
            db_path = os.path.join(os.path.dirname(__file__), 'pessco.db')
            g.db = sqlite3.connect(db_path)
            g.db.row_factory = sqlite3.Row
            g.db.execute("PRAGMA journal_mode=WAL")
            g.db.execute("PRAGMA foreign_keys=ON")
    return g.db


@app.teardown_appcontext
def close_db(exc):
    db = g.pop('db', None)
    if db:
        if not exc:
            db.commit()
        db.close()


def q(sql, params=(), one=False, commit=False):
    db = get_db()
    if USE_POSTGRES:
        import psycopg2.extras
        cur = db.cursor(cursor_factory=psycopg2.extras.RealDictCursor)
        sql_pg = sql.replace('?', '%s').replace('AUTOINCREMENT', '')
        cur.execute(sql_pg, params)
        if commit:
            db.commit()
        if sql_pg.strip().upper().startswith(('INSERT', 'UPDATE', 'DELETE', 'CREATE', 'DROP', 'ALTER')):
            if commit:
                db.commit()
            return cur.rowcount
        rows = cur.fetchall()
        return dict(rows[0]) if one and rows else [dict(r) for r in rows] if rows else (None if one else [])
    else:
        cur = db.execute(sql, params)
        if commit:
            db.commit()
        if sql.strip().upper().startswith(('INSERT', 'UPDATE', 'DELETE', 'CREATE', 'DROP', 'ALTER')):
            if commit:
                db.commit()
            return cur.rowcount
        rows = cur.fetchall()
        if one:
            return dict(rows[0]) if rows else None
        return [dict(r) for r in rows]


# ══════════════════════════════════════
#  AUTH DECORATORS
# ══════════════════════════════════════

def token_required(f):
    @wraps(f)
    def decorated(*args, **kwargs):
        token = request.headers.get('Authorization', '').replace('Bearer ', '')
        if not token:
            return jsonify({'error': 'Token manquant'}), 401
        try:
            data = pyjwt.decode(token, app.config['SECRET_KEY'], algorithms=['HS256'])
            user = q("SELECT * FROM users WHERE id=?", (data['user_id'],), one=True)
            if not user or not user.get('actif', True):
                return jsonify({'error': 'Utilisateur invalide'}), 401
            g.current_user = user
        except pyjwt.ExpiredSignatureError:
            return jsonify({'error': 'Token expiré'}), 401
        except pyjwt.InvalidTokenError:
            return jsonify({'error': 'Token invalide'}), 401
        return f(*args, **kwargs)
    return decorated


def admin_required(f):
    @wraps(f)
    def decorated(*args, **kwargs):
        if g.current_user.get('role') != 'Administrateur':
            return jsonify({'error': 'Accès refusé'}), 403
        return f(*args, **kwargs)
    return decorated


# ══════════════════════════════════════
#  GENERIC CRUD REGISTRATION
# ══════════════════════════════════════

def register_crud(app_or_bp, table, url_prefix, is_blueprint=False):
    """Register CRUD routes for a table."""
    prefix = f'/api/{url_prefix}' if not is_blueprint else f'/{url_prefix}'

    @app_or_bp.route(f'{prefix}', methods=['GET'], endpoint=f'{table}_list')
    @token_required
    def list_items():
        return jsonify(q(f"SELECT * FROM {table}"))

    @app_or_bp.route(f'{prefix}/<item_id>', methods=['GET'], endpoint=f'{table}_get')
    @token_required
    def get_item(item_id):
        item = q(f"SELECT * FROM {table} WHERE id=?", (item_id,), one=True)
        if not item:
            return jsonify({'error': 'Non trouvé'}), 404
        return jsonify(item)

    @app_or_bp.route(f'{prefix}', methods=['POST'], endpoint=f'{table}_create')
    @token_required
    @admin_required
    def create_item():
        data = request.get_json()
        # Convert empty strings to None for FK columns (ending with _id) to avoid FK constraint errors
        for k in list(data.keys()):
            if k.endswith('_id') and k != 'id' and data[k] == '':
                data[k] = None
        item_id = data.get('id') or f"{table[:3]}_{uuid.uuid4().hex[:8]}"
        cols = list(data.keys())
        if 'id' not in cols:
            cols.insert(0, 'id')
            data['id'] = item_id
        placeholders = ','.join(['?' for _ in cols])
        col_names = ','.join(cols)
        q(f"INSERT INTO {table} ({col_names}) VALUES ({placeholders})",
          tuple(data[c] for c in cols), commit=True)
        return jsonify({'status': 'ok', 'id': item_id}), 201

    @app_or_bp.route(f'{prefix}/<item_id>', methods=['PUT'], endpoint=f'{table}_update')
    @token_required
    @admin_required
    def update_item(item_id):
        data = request.get_json()
        # Convert empty strings to None for FK columns
        for k in list(data.keys()):
            if k.endswith('_id') and k != 'id' and data[k] == '':
                data[k] = None
        sets = ', '.join([f"{k}=?" for k in data.keys() if k != 'id'])
        vals = [v for k,v in data.items() if k != 'id']
        vals.append(item_id)
        q(f"UPDATE {table} SET {sets} WHERE id=?", tuple(vals), commit=True)
        return jsonify({'status': 'ok'})

    @app_or_bp.route(f'{prefix}/<item_id>', methods=['DELETE'], endpoint=f'{table}_delete')
    @token_required
    @admin_required
    def delete_item(item_id):
        q(f"DELETE FROM {table} WHERE id=?", (item_id,), commit=True)
        return jsonify({'status': 'ok'})

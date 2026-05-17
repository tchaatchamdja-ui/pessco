# PESSCO

Planification, Exécution et Suivi de la Surveillance Continue (AAC / URSAC).

Application Flask (monolithe + blueprints modulaires) avec frontend SPA JavaScript.

## Stack
- Backend : Flask 3.1, SQLite (PostgreSQL en production via `DATABASE_URL`)
- Auth : JWT (pyjwt) + bcrypt
- Frontend : JavaScript vanilla (modules `execution`, `planification`, `profil_risque`, `suivi`)

## Installation
```bash
pip install -r requirements.txt
cp .env.example .env
python3 -c "import secrets;print(secrets.token_hex(32))"   # coller dans SECRET_KEY
```

## Lancement
```bash
# Développement
FLASK_ENV=development python3 app.py        # http://localhost:5050

# Production
gunicorn -w 4 -b 0.0.0.0:5050 app:app
```

Au premier démarrage, le mot de passe Admin initial est affiché dans la console
(`[SEED] Compte Admin cree — mot de passe initial: ...`). Changement forcé à la
première connexion.

## Docker
```bash
docker compose up --build
```

## Tests
```bash
pytest -q
```

## Variables d'environnement
Voir `.env.example`.

## Structure
```
app.py              Shell : auth, données de référence, init DB
core.py             Helpers DB, décorateurs auth, CRUD générique
modules/<m>/        Blueprint backend + static (js/css) par module
static/             Shell frontend (shell.js, shell.css)
templates/          index.html, login.html
```

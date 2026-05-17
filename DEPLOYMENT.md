# Déploiement — PESSCO

Localhost → GitHub → Render. Monolithe Flask + PostgreSQL managé.

## 1. GitHub
```bash
git init
git add .
git commit -m "Initial commit: production-ready"
git branch -M main
# créer le repo sur github.com puis :
git remote add origin https://github.com/<user>/pessco.git
git push -u origin main
```
Vérifier que `.env` et `pessco.db` ne sont PAS poussés (couverts par `.gitignore`).

## 2. Render
1. render.com → New → Blueprint → sélectionner le repo.
2. Render lit `render.yaml` : crée le Web Service `pessco` + la base `pessco-db`.
3. `SECRET_KEY` est généré automatiquement (`generateValue`). `DATABASE_URL` est injecté depuis la base.
4. Après le 1er déploiement, mettre `CORS_ORIGINS` = l'URL réelle du service.

## 3. Vérification
```bash
curl -I https://pessco.onrender.com/healthz   # 200 attendu
```
Mot de passe Admin initial : voir les logs Render au 1er démarrage
(`[SEED] Compte Admin cree — mot de passe initial: ...`).

## Points d'attention
- **Uploads non persistants** : le disque Render free est éphémère → les fichiers de
  `uploads/` sont perdus au redéploiement. Ajouter un **Render Disk** (payant) monté
  sur `/app/uploads`, ou migrer vers un stockage objet (S3).
- **PostgreSQL free** supprimé après 90 jours — sauvegarder régulièrement.
- **Cold start** : le service free dort après 15 min d'inactivité (~30 s au réveil).
- Les tables sont créées automatiquement au démarrage (`init_db`), compatible Postgres.

## Rollback
Render → Events → choisir un déploiement précédent → "Rollback".

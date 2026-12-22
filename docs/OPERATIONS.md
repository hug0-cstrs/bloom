# Exploitation de Bloom

Ce qu'il faut régler une fois en production, et comment réagir en cas de panne (M7.2, D37).
**Règle d'or : aucun secret ne passe par une conversation ni par une commande dont la
sortie est partagée.** Les clés se génèrent dans un terminal à part et se collent
directement dans Vercel, Supabase ou GitHub.

## 1. Rappels toutes les minutes (pg_cron)

1. Supabase → **Database → Extensions** : activer `pg_cron` et `pg_net`.
2. **SQL Editor** : coller `supabase/snippets/schedule_reminders.sql`, remplacer les deux
   valeurs (URL de production et `CRON_SECRET`, la même que dans Vercel), exécuter.
3. Vérifier au bout de deux minutes : `https://<domaine>/api/reminders/health` répond
   `{"reminders":"ok"}`.

## 2. Alerte si les rappels s'arrêtent

GitHub → dépôt → **Settings → Secrets and variables → Actions → Variables** :
`APP_URL` = `https://<domaine>` (sans barre finale). Le workflow **Monitor** interroge
la santé chaque heure ; un échec envoie un e-mail de GitHub.

## 3. Sauvegarde quotidienne chiffrée

À faire une fois, **dans un terminal à part** :

1. **Clé de chiffrement** : `age-keygen -o bloom-backup.key`. Le fichier contient la clé
   privée : le ranger hors de l'ordinateur (gestionnaire de mots de passe, clé USB). La
   ligne `# public key: age1…` est la clé publique.
2. **Dépôt privé** `hug0-cstrs/bloom-backups`, vide, **privé**.
3. **Clé de dépôt** : `ssh-keygen -t ed25519 -N "" -f bloom-backups-deploy`. Dans
   `bloom-backups` → Settings → Deploy keys : ajouter `bloom-backups-deploy.pub`, avec
   **Allow write access**.
4. Dans le dépôt `bloom` → Settings → Secrets and variables → Actions :
   - secret `SUPABASE_DB_URL` : Supabase → **Connect** → *Session pooler*, avec le mot de
     passe de la base ;
   - secret `BACKUP_DEPLOY_KEY` : le contenu de `bloom-backups-deploy` (clé privée) ;
   - variable `AGE_RECIPIENT` : la clé publique `age1…`.
5. Effacer `bloom-backups-deploy` et `.pub` du disque, puis lancer **Backup** à la main
   (onglet Actions → Run workflow).

Chaque nuit, le workflow exporte la base, **la restaure dans une base jetable et compare
chaque table**, puis chiffre et envoie le fichier. La CI rejoue la même restauration sur
les données de démo à chaque PR.

## 4. Restaurer une sauvegarde

1. Récupérer le dernier `bloom-*.tar.gz.age` de `bloom-backups`.
2. `age --decrypt -i bloom-backup.key bloom-….tar.gz.age | tar -xzf -` : donne
   `schema.sql` et `data.sql` (données en clair : à effacer après usage).
3. Sur un projet Supabase **vide**, migrations appliquées
   (`pnpm exec supabase db push --remote`) :
   ```sh
   psql "<URL de la base cible>" --single-transaction --variable ON_ERROR_STOP=1 \
     --command 'set session_replication_role = replica' --file data.sql
   ```
4. Contrôler : `scripts/backup/check-restore.sh data.sql "<URL de la base cible>"`.
5. Repointer Vercel vers ce projet (URL et clés), redéployer. Les sessions en cours sont
   perdues : chacun se reconnecte.

## 5. Domaine et e-mails (à venir)

Domaine `bloom.auction` (Hostinger), envoi par Resend (Europe) : guide pas à pas ajouté
quand le domaine sera branché.

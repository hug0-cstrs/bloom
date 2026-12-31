# Sécurité de Bloom

Revue de la V1 (M7.1, 2026-12-22), refaite en entier à la fin de la V3 (M19.3, 2026-12-31) :
chaque action, route, policy, fonction privilégiée et en-tête. Rien à corriger dans le code.
À relire à chaque lot qui touche aux actions, aux
routes, au schéma ou aux en-têtes. Les décisions qui la fondent sont dans
`DECISIONS.md` (D22 limites d'essais, D33 compte, D34 droits sur les données).

## Ce qui a été vérifié

### Server Actions et Route Handlers

| Garde | Où | Ce qu'elle fait |
|---|---|---|
| `authedAction` | toutes les actions, sauf celles de la connexion et celles qui revérifient le mot de passe | Zod d'abord, puis `getClaims()` ; erreur générique, détail seulement dans les journaux |
| `reauthenticate` | mot de passe, adresse, suppression du compte, verrou du journal | Mot de passe revérifié sur une session jetable ; 5 essais / 15 min (3 pour la suppression, 10 pour le journal) ; identifiant comparé à celui de la session |
| `allowFromIp` / `allowAttempt` | connexion, inscription, mots de passe oubliés, confirmations | Limites par IP et par IP + adresse, communes à toutes les instances (D37) |
| `getClaims()` + limite | `/api/export`, `/api/push/subscribe`, `/api/push/test` | 401 sans session, 429 au-delà de la limite |
| `getClaims()` + contenu relu | `/api/journal/photos`, `/api/inspiration/images` | Voir « Photos du journal » |
| Secret partagé | `/api/reminders/dispatch` | Comparaison en temps constant (`timingSafeEqual` sur des empreintes) |
| Aucune, voulu | `/api/reminders/health` | Publique et sans donnée : dit seulement si les rappels tournent |

- L'adresse d'un appareil de notification passe par une liste blanche (FCM, Apple,
  Mozilla, Windows) : le serveur ne peut pas être utilisé pour appeler une autre
  machine (SSRF).
- La clé secrète Supabase n'est importable que dans quatre fichiers (règle ESLint) :
  `admin.ts`, l'envoi des rappels, leur état et la suppression du compte.

### Base de données

- 27 tables publiques, toutes sous RLS, 97 policies, plus 4 sur le stockage ; `user_id default auth.uid()`.
- Un visiteur sans compte n'a aucun droit sur une table. Une seule policy ne filtre pas sur le compte :
  `moon_events`, le calendrier de la lune, le même pour toutes et en lecture seule.
- Trois tables en lecture seule pour l'app, écrites par la base : `moon_events`, `garden_blooms`, `tarot_draws`.
- Toutes les fonctions ont un `search_path` fixé.
- 902 tests pgTAP : isolation entre comptes, invitations, limites, suppression en cascade.
- Advisors Supabase en production (revus le 2026-12-31), toutes les alertes voulues :
  - `private.invitations`, `private.rate_limits`, `private.heartbeats` et `private.photo_orphans` sans policy :
    le schéma `private` n'est pas exposé par l'API, ces tables ne sont lues que par des
    fonctions `security definer` ;
  - `allow_attempt` exécutable par `anon` et `authenticated` : c'est le compteur des
    limites d'essais (D37), qui n'accepte que des empreintes HMAC et un maximum borné ;
  - protection contre les mots de passe divulgués (HaveIBeenPwned) désactivée : réservée
    au plan Pro de Supabase ;
  - `save_push_subscription` exécutable par un compte connecté : elle vérifie
    `auth.uid()` et sert à transférer un appareil d'un compte à l'autre (D31) ;
  - `draw_tarot_card` exécutable par un compte connecté : sans paramètre, elle n'écrit que la
    carte du jour du compte de la session, que personne ne peut choisir ni refaire (D68).

- Advisors de performance : rien que des informations (clés étrangères et index peu utilisés). Avec si peu
  de lignes, ajouter des index coûterait plus qu'il ne rapporte.
- L'export contient le profil et les 25 tables liées à un compte, sans les clés des appareils.

### Journal (D39)

- Quatre policies « own rows », et chaque action filtre aussi sur le compte connecté.
- Brouillon non enregistré en clair sur l'appareil (`localStorage`) : effacé après l'envoi et à
  la déconnexion, rangé par compte, refusé par le serveur s'il vient d'un autre compte.
- 10 000 pages par compte au plus, 50 000 caractères par page. Aucun contenu dans les logs.

### Photos du journal (D41)

- Bucket privé, JPEG de 2 Mo au plus. Policies : lire et ajouter dans son propre dossier, avec un
  nom de fichier imposé ; aucun droit de modifier ni d'effacer.
- `/api/journal/photos` : `getClaims()`, 60 envois / 15 min, corps de 3 Mo au plus, page vérifiée.
  Le contenu est relu segment par segment (vrai JPEG, dimensions, métadonnées retirées, rien
  après la fin de l'image) ; le type annoncé par le navigateur n'est jamais utilisé.
- `/api/journal/photos/<id>` : `getClaims()` et filtre sur le compte avant tout, 304 compris.
  `nosniff`, `Cross-Origin-Resource-Policy: same-origin`, `Cache-Control: private, no-cache`.
- La clé secrète n'efface que les fichiers sans photo depuis un jour et ceux d'un compte supprimé.
- **Images d'Inspiration** (D51) : mêmes règles et même code (`src/lib/images`), dans un bucket à
  part ; 100 envois / 15 min (le plus que `allow_attempt` accepte), 500 par compte. Le verrou du journal ne les concerne pas.

### Verrou du journal (D44)

- Protège de quelqu'un qui a l'appareil en main. Ce n'est ni un chiffrement, ni une barrière pour
  l'administration, ni pour qui a aussi accès à la boîte mail (mot de passe oublié).
- Fermé, le serveur n'envoie rien : écrans, recherche, mots-clés, photos (`423`) et export (`423`).
  La garde est à la source, dans chaque lecture de `features/journal/queries.ts`.
- Ouvrir : mot de passe revérifié sur une session jetable, 10 essais / 15 min. L'ouverture est un
  cookie `httpOnly`, `SameSite=Strict`, signé (HMAC) avec le compte, la session et l'heure de fin.
- `/api/journal/verrou` prolonge une ouverture valable de 5 minutes ; il n'ouvre jamais.
- Le bilan de la semaine cite le journal : fermé, ses moments ne partent pas. L'image exportée ne les contient jamais (D47).
- Sunday Reset : journal fermé, les intentions s'écrivent mais ne se relisent pas. Le serveur dit seulement si la page existe, pour ne pas l'écraser (D48).
- Écrire reste permis journal fermé : une phrase en cours n'est pas perdue. Rien n'est renvoyé.
- Face ID et empreinte (D45) : seule la clé publique est en base. La demande à signer est elle-même
  signée (HMAC) avec son usage, le compte, la session et sa fin ; elle vaut 5 minutes et une seule
  fois. Site, domaine, reconnaissance de la personne et compteur sont vérifiés.
- Un nouveau mot de passe, changé ou oublié, oublie les appareils ajoutés avec l'ancien (trigger).
- Une demande d'ajout n'est donnée qu'après le mot de passe ; une demande d'ouverture ne permet pas
  d'ajouter. Un certificat d'appareil est refusé avant lecture : sa vérification ferait appeler au
  serveur une adresse choisie par l'expéditeur (SSRF).

### Copies hors connexion (D56)

- Aujourd'hui et les courses, en clair dans le stockage du navigateur ; jamais le journal. La liste
  des pages est fixée dans `sw.js` : un message ne peut pas en ajouter.
- Effacées à la déconnexion, à la suppression du compte, sur l'écran de connexion et à toute
  redirection. Une copie commencée avant l'effacement est jetée.
- Gestes en attente (D57) : en clair dans `localStorage`, rangés par compte, effacés après l'envoi et à
  la déconnexion. Chaque envoi repasse par `authedAction` : la file ne donne aucun droit.
- Chaque copie garde sa CSP et son nonce : un script injecté y reste bloqué.

### En-têtes (vérifiés en production)

- CSP avec nonce par requête et `strict-dynamic`, `connect-src 'self'`,
  `frame-ancestors 'none'`, `object-src 'none'`, `base-uri 'none'`.
- HSTS 2 ans, `X-Frame-Options: DENY`, `nosniff`, `Referrer-Policy: same-origin`,
  `Permissions-Policy` fermée (caméra, micro, géolocalisation, paiement, USB).
- Zod est réglé en `jitless` (`instrumentation-client.ts`) : il ne teste plus `eval`,
  la console ne signale plus de violation de la CSP.
- `robots.txt` interdit l'indexation.

### Secrets et dépendances

- gitleaks sur tout l'historique : rien. gitleaks tourne aussi en CI.
- `pnpm audit` : aucune vulnérabilité connue (2026-12-31). La CI bloque à partir de « high » : trois alertes
  « moderate » sur des outils de développement étaient passées, elles sont corrigées.
- Variables de production saisies dans Vercel, environnement Production seulement.

### Date de naissance (D72)

- Facultative, jamais demandée à l'inscription, effaçable d'un geste. Aucune heure ni lieu.
- Lue par deux écrans seulement (profil et astrologie), par une requête à part de `getProfile`. Elle part dans l'export et disparaît avec le compte.

### Production (M7.2)

- Dépôt public (D36) : détection de secrets, blocage des pushes, approbation des PR externes ; aucun journal de workflow ne contient de donnée de production.
- Sauvegarde chiffrée quotidienne, photos du journal comprises (D42), restauration testée chaque nuit et à chaque PR, 30 jours sans historique (D37, `OPERATIONS.md`).
- Rappels surveillés : alerte par e-mail après 10 minutes de silence.

## Reste à faire

| Point | Lot |
|---|---|
| Table des limites remplissable par un attaquant (D37) : accepté le 2026-12-23 (app sur invitation, limites de Supabase Auth en place) ; à reprendre si Bloom s'ouvre plus largement | plus tard |
| Marquer `SUPABASE_SECRET_KEY`, `VAPID_PRIVATE_KEY` et `CRON_SECRET` comme *Sensitive* dans Vercel | M7.2 (utilisateur) |
| SMTP du domaine, URL de redirection limitées au domaine, réglages Auth alignés sur `config.jsonc` | M7.2 |
| Previews reliées à une base distincte | M7.2 |

## Règles à garder

- Jamais de secret dans une conversation ni dans une commande dont la sortie est
  partagée : les clés se génèrent dans un terminal à part et se collent dans Vercel.
- Toute nouvelle action passe par `authedAction` ou revérifie l'auth elle-même.
- Toute nouvelle table : RLS, 4 policies, test d'isolation pgTAP.

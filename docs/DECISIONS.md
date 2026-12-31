# Bloom — Journal des décisions

> Décisions structurantes déjà prises. **Ne pas les remettre en cause sans m'en parler.**
> Pour en ajouter une : date, contexte, décision, conséquences. 5 lignes maximum.

### D1 — PWA plutôt qu'app native · 2026-12
- **Contexte** : une seule utilisatrice sur iPhone, pas de publication sur l'App Store.
- **Décision** : PWA installée sur l'écran d'accueil. Le Web Push est supporté sur iOS 16.4+ en mode installé.
- **Conséquences** : pas de widgets, pas d'accès à l'app Santé, pas de retour haptique. Capacitor reste une porte de sortie si un besoin natif devient indispensable.

### D2 — Next.js 16 + Supabase · 2026-12
- **Décision** : Next.js (App Router, Server Components, Server Actions) hébergé sur Vercel, Supabase pour Auth, Postgres, RLS et Storage.
- **Conséquences** : toute la sécurité des données repose sur la RLS, à tester à chaque nouvelle table.

### D3 — Cache Components activé · 2026-12
- **Décision** : garder le réglage par défaut de Next.js 16.
- **Conséquences** : les données personnelles sont rendues sous `<Suspense>`, et `"use cache"` est réservé au contenu non personnel.

### D4 — Service worker écrit à la main · 2026-12
- **Contexte** : la route de Serwist pour Turbopack exporte `dynamic` et `revalidate`, incompatibles avec Cache Components.
- **Décision** : `public/sw.js` maison (page hors ligne + push), volontairement minimal.

### D5 — Rappels planifiés par Postgres · 2026-12
- **Décision** : `next_fire_at` est calculé en SQL (fuseau de l'utilisatrice). pg_cron appelle `/api/reminders/dispatch` chaque minute, et `claim_due_reminders` réserve atomiquement les rappels.
- **Pourquoi** : le cron de Vercel en offre gratuite ne descend pas à la minute. Le verrouillage évite les doublons.

### D6 — Auth par e-mail et mot de passe · 2026-12
- **Contexte** : sur iOS, la PWA installée a son propre stockage. Un magic link s'ouvre dans Safari, pas dans l'app.
- **Décision** : e-mail + mot de passe. L'inscription, d'abord désactivée, est ouverte par D11.

### D7 — Polices auto-hébergées · 2026-12
- **Décision** : `next/font/local` + `@fontsource-variable` (Fraunces, Inter).
- **Pourquoi** : build sans réseau, aucune requête vers Google (confidentialité).

### D8 — Journal unifié · 2026-12
- **Décision** : un seul journal avec des types d'entrées (humeur, gratitude, rêve, intention, tirage…), au lieu de « Mon journal » et « Journal spirituel » séparés.

### D9 — Trois thèmes, Clair de lune par défaut · 2026-12
- **Décision** : Clair de lune (nouvelle palette bleue), Jardin enchanté (rose poudré et sauge), Nuit étoilée (sombre). Seul Clair de lune est en V1.
- **À confirmer** avec Laëthitia (PRD Q1).

### D10 — Grimoire en MDX versionné · 2026-12
- **Décision** : les fiches sont des fichiers MDX dans le repo (relecture et historique via git). Les favoris et notes sont en base.

### D11 — Inscription dans l'app, plusieurs utilisatrices possibles · 2026-12
- **Contexte** : Bloom pourra servir à d'autres personnes que Laëthitia.
- **Décision** : écrans « Créer mon espace » et « Vérifie ton e-mail » conformes aux maquettes, e-mail confirmé obligatoire.
- **Conséquences** : aucun prénom en dur, protection anti-robots, politique de confidentialité, isolation entre comptes testée pour chaque table. Code d'invitation obligatoire : D16.

### D12 — L'hydratation est une habitude · 2026-12
- **Décision** : une seule source, l'habitude repérée par `habits.metric = 'water'`. `daily_checkins.water_glasses` est supprimée (lot M0.3).

### D13 — Export JSON dès la V1 · 2026-12
- **Décision** : l'export remplace « Sauvegarde iCloud » (impossible en PWA). « Stockage local chiffré » est retiré des Paramètres, car inexact.

### D14 — Dépendances ajoutées · 2026-12
- **Décision** : `@date-fns/tz` (fuseaux) ; en développement, `@playwright/test` et `@axe-core/playwright` (parcours et accessibilité).

### D15 — CI sur GitHub Actions, déploiement par Vercel · 2026-12
- **Décision** : GitHub Actions contrôle chaque PR. Vercel déploiera une preview par PR et la production à chaque fusion dans `main`, via son intégration Git.
- **Conséquences** : aucun secret de déploiement dans GitHub.

### D16 — Inscription sur invitation uniquement · 2026-12
- **Décision** : le code d'invitation est **obligatoire** (la maquette indique « Optionnel »).
- **Conséquences** : le code est vérifié par la base, dans le hook Supabase `before_user_created`. Un contrôle dans l'app seule serait contournable en appelant directement l'API d'authentification.

### D17 — Règle des mots de passe · 2026-12
- **Décision** : 12 caractères minimum, avec au moins 1 majuscule, 1 minuscule et 1 chiffre (la maquette indique 8 caractères).
- **Conséquences** : règle appliquée par Supabase Auth et reprise dans les formulaires. Le texte d'aide de la maquette est adapté.

### D18 — Invitations : usage unique, 30 jours · 2026-12
- **Décision** : code de la forme `BLOOM-XXXX-XXXX-XXXX` (60 bits d'aléa), créé depuis le SQL Editor avec `select private.create_invitation('Prénom');`. Seule son empreinte est conservée.
- **Application** : le hook `before_user_created` refuse avec un message clair, et le trigger `handle_new_user` consomme le code dans la transaction qui crée le compte. Le second suffit, même si le hook n'est pas activé.
- **Conséquences** : créer un compte depuis le dashboard Supabase échoue aussi sans code. Un compte créé avec une mauvaise adresse e-mail consomme le code : en créer un nouveau.

### D19 — Ports Supabase propres à Bloom · 2026-12
- **Décision** : ports locaux 5532x au lieu de 5432x, pour tourner en même temps qu'un autre projet Supabase. Realtime, Edge Functions et Analytics sont coupés en local, car inutilisés.

### D20 — CSP stricte avec nonce, sans page prérendue · 2026-12
- **Décision** : `src/proxy.ts` génère un nonce par requête ; seuls les scripts qui le portent s'exécutent. Le layout racine lit ce nonce et déclare `instant = false`.
- **Pourquoi** : Bloom contient un journal intime. Sans nonce, il faudrait `script-src 'unsafe-inline'`, qui laisse passer un script injecté. SRI est expérimental et ne couvre pas les scripts en ligne que Next.js écrit dans chaque page.
- **Conséquences** : le premier chargement passe toujours par le serveur (pas de HTML servi par le CDN), et `instant = false` coupe le contrôle automatique du squelette statique. Les règles `<Suspense>` + squelette et `"use cache"` restent valables. À mesurer sur iPhone une fois l'app en ligne.
- **Limite** : `style-src` garde `'unsafe-inline'`, car Motion et Sonner écrivent des styles en ligne.

### D21 — Session illisible par le navigateur · 2026-12
- **Décision** : cookies Supabase en `httpOnly`, et `lib/supabase/client.ts` supprimé.
- **Conséquences** : toute lecture ou écriture Supabase passe par le serveur (Server Components, Server Actions, Route Handlers). Un envoi direct de fichier vers Storage utilisera une URL signée créée par le serveur.

### D22 — Protection des formulaires de compte · 2026-12
- **Décision** : pas de captcha. Le code d'invitation obligatoire (60 bits, D18) bloque déjà les robots à l'inscription, et un captcha ajouterait un service tiers. `lib/rate-limit.ts` limite les tentatives par quart d'heure : 10 par compte et par IP, 30 connexions, 10 inscriptions et 5 e-mails par IP.
- **Pourquoi** : les appels partent de notre serveur, donc Supabase voit son IP et non celle de la visiteuse. Ses propres limites par IP sont ainsi communes à tout le monde, et absentes en local.
- **Limite** : les compteurs sont en mémoire, propres à chaque instance et remis à zéro à chaque déploiement. À renforcer avant la production (M7.2) : compteurs en base, ou transmission de l'IP à Supabase avec `Sb-Forwarded-For`, qui exige la clé secrète.

### D23 — Thème rendu par le serveur, sans next-themes · 2026-12
- **Décision** : un cookie `bloom-theme` (`httpOnly`, sans donnée personnelle) copie `profiles.theme`. Le layout racine le lit et envoie la page déjà au bon thème. `next-themes` est retiré.
- **Pourquoi** : toutes les pages passent déjà par le serveur (D20). Avec `localStorage`, la couleur de la barre d'état restait fausse au lancement et un script en ligne de plus était nécessaire.
- **Conséquences** : le thème reste sur l'appareil après la déconnexion. La page hors ligne garde le thème du moment où elle a été mise en cache.

### D24 — La lune d'une journée · 2026-12
- **Décision** : nouvelle lune, quartiers et pleine lune ne durent qu'un jour, celui où ils ont lieu dans le fuseau du profil. Le signe et la part éclairée sont ceux de cet instant ; les autres jours, ceux de 21 h.
- **Pourquoi** : c'est la convention des almanachs, et le rappel « Pleine lune ce soir » doit tomber le bon soir. Huit parts égales afficheraient « Pleine lune » près de quatre jours de suite, comme sur la maquette du calendrier.
- **Limite** : le dessin est celui de l'hémisphère nord.

### D25 — Météo du ciel avec Open-Meteo · 2026-12
- **Décision** : ajouter la vraie météo après le cœur d'Aujourd'hui (M1.6), en une ligne de texte. La lune reste calculée par Bloom (D24) : une API n'apporterait que la dépendance à un service.
- **Pourquoi Open-Meteo** : ni clé ni compte, gratuit jusqu'à 10 000 appels par jour pour un usage **non commercial**, sans garantie de disponibilité. Source à citer (CC BY 4.0). Si Bloom devient payante, il faudra un abonnement.
- **Vie privée** : ville facultative choisie à la main, jamais de GPS. L'appel part du serveur avec une position arrondie : le service ne voit ni l'adresse IP ni le compte.
- **Réalisation** : la base impose l'arrondi à 0,1° (environ 11 km). Cache partagé par position (`use cache: remote`), 30 min, ou 1 min après une panne. La recherche de ville part au clic, jamais pendant la frappe. Appels par `node:https` et non `fetch`, qui abandonne une connexion après 250 ms : le serveur de recherche est parfois plus lent.

### D26 — Routines enregistrées d'un bloc, modèles proposés une fois · 2026-12
- **Décision** : `save_routine` enregistre la routine et toutes ses étapes en une transaction ; les étapes sont remplacées en bloc, dans l'ordre du formulaire. Le rangement se fait dans le formulaire et part avec l'enregistrement.
- **Pourquoi** : une coupure réseau ne laisse jamais une routine à moitié modifiée. Rien ne pointe vers une étape : la progression du jour ne compte que des étapes faites, plafonnée au nouveau nombre d'étapes.
- **Modèles de départ** : `seed_defaults` s'exécute à la première connexion et à la confirmation de l'e-mail (l'onboarding n'arrive qu'en M5.3 et reprendra la même fonction). `profiles.defaults_seeded_at` retient le passage : un compte qui a tout supprimé ne revoit pas les modèles, et un compte déjà rempli n'en reçoit aucun. Un échec n'empêche pas d'entrer ; le passage suivant réessaie.
- **Écran** : Next garde la page quittée (Activity, Cache Components). Le formulaire de création revient donc à zéro après une création, et celui de modification se recrée quand la routine enregistrée change.

### D27 — Lecteur de routine : progression du jour, minuteur sur l'appareil · 2026-12
- **Décision** : « Passer » et « Terminé » avancent tous deux d'une étape, et toutes deux comptent dans la progression du jour. Chaque pas enregistre le nombre d'étapes passées dans `routine_completions`, en valeur absolue et les envois l'un après l'autre : un envoi perdu est rattrapé par le suivant, aucune migration n'a été nécessaire. Le serveur n'accepte que la journée d'aujourd'hui ou d'hier, pour une routine commencée avant minuit.
- **Minuteur** : il démarre à l'ouverture d'une étape chronométrée, se met en pause, et n'enchaîne jamais seul : à zéro, un message doux s'affiche. Il garde son heure de fin sur l'appareil (`localStorage`, sans donnée personnelle hormis le numéro d'étape) : il reste exact après une mise en veille ou une fermeture de l'app. L'écran reste allumé grâce au Wake Lock quand le navigateur le permet.
- **Écran** : le lecteur vit dans un groupe de routes `(focus)`, sans barre d'onglets ni menu. Toucher une routine dans « Mes routines » la lance ; on la modifie depuis le crayon du lecteur.

### D28 — Habitudes : séries jugées avec l'objectif du jour · 2026-12
- **Décision** : chaque saisie garde l'objectif en vigueur ce jour-là (`habit_logs.target`, rempli par la base). Les jours passés sont jugés avec cet objectif, la journée en cours avec l'objectif actuel : passer de 8 à 10 verres n'efface pas une série déjà gagnée.
- **Série** : jours actifs consécutifs tenus, en remontant depuis aujourd'hui. Les jours non actifs ne cassent rien ; la journée en cours compte si elle est tenue, sinon elle attend. Calcul pur dans `features/habits/logic.ts`, sur au plus 366 jours d'historique. Le suivi commence à la création de l'habitude, ou à sa première saisie si elle est plus ancienne.
- **Taux** : jours tenus sur jours jugés (actifs, passés, ou aujourd'hui s'il est tenu).
- **Cycle de vie** : archiver garde l'historique et retire l'habitude de la journée ; une archivée se réactive ou se supprime pour de bon, après confirmation. Au plus 50 habitudes actives par compte, contrôlé par la base.
- **Écran** : `/suivi` montre « Mes habitudes » dès M4.1 ; M4.2 y ajoute eau, sommeil, énergie, sport et les vues Jour, Semaine, Mois.

### D29 — Mon suivi : périodes navigables, saisie sur le jour affiché · 2026-12
- **Sport** : la carte Sport lit l'habitude marquée `metric = 'sport'`, une seule active par compte (même index unique que l'eau). Chaque jour tenu compte une séance ; les séances prévues sont les jours actifs de la période. Le modèle « Sport » est marqué à la création du compte ; la migration marque aussi celui des comptes existants. Le marqueur se pose dans le formulaire de l'habitude.
- **Périodes** : Jour, Semaine (lundi à dimanche) ou Mois, dans l'adresse (`?vue=&jour=`), pour que le bouton retour et un rechargement gardent la vue. Flèches précédent/suivant ; l'avenir ne se consulte pas. La semaine en cours est la vue par défaut.
- **Saisie** : en vue Jour, on note le jour affiché (eau, nuit, énergie), jusqu'à 366 jours en arrière ; en Semaine ou Mois en cours, l'eau se remplit pour aujourd'hui ; une période passée se lit seulement. Le serveur refuse les dates futures dans le fuseau de l'utilisatrice.
- **Sommeil** : la nuit est notée sur le jour du réveil (`daily_checkins.sleep_minutes`), en heures et minutes.
- **Graphiques** : SVG maison, sans dépendance, avec un résumé en texte pour les lecteurs d'écran.

### D30 — Rappels liés à leur objet, et par intervalle · 2026-12
- **Lien** : un rappel peut viser une routine, une habitude ou une tâche (`source_type`, `source_id`), jusqu'à 10 par objet et 100 par compte. La base vérifie que l'objet est du même compte, supprime ses rappels avec lui et les met en pause tant que la tâche est faite ou l'habitude archivée (ils reprennent si on la décoche ou la réactive).
- **Intervalle** : « toutes les N minutes » (30 min à 4 h dans l'écran) dans une plage horaire locale, les jours choisis : couvre « une gorgée toutes les 2 h ». La lune reste en V3 (A6).
- **Contenu** : le serveur fixe l'écran ouvert (chemin interne) et un corps doux par type, sans donnée intime. Un rappel lié porte le nom actuel de son objet, relu à l'envoi.
- **Écran** : tuile « Rappel » de l'ajout rapide pour un rappel libre ; section « Me le rappeler » dans la modification d'une routine, d'une habitude ou d'une tâche, enregistrée à chaque geste. Le Planning ne montre que les rappels libres : un rappel lié doublerait sa routine ou sa tâche. La liste complète vient avec Paramètres (M6), l'activation des notifications avec l'onboarding (M5.3).

### D31 — Envoi des notifications : transfert d'appareil, essais immédiats, appareils muets retirés · 2026-12
- **Appareil partagé** : l'abonnement est enregistré par `save_push_subscription()`. Un `endpoint` déjà connu passe au compte connecté : celui qui détient l'adresse et ses clés détient l'appareil, et les rappels de l'ancien compte n'y arrivent plus. Au plus 10 appareils par compte.
- **Essais** : sur 429, 5xx ou erreur réseau, 2 nouveaux essais dans le même passage (1 s puis 4 s, ou `Retry-After` borné à 10 s). Pas de file d'attente en base : un rappel arrive à l'heure ou ne vient pas, plutôt qu'une heure en retard.
- **Appareils morts** : 404/410 supprimés tout de suite ; sinon retirés après 20 échecs d'affilée et 7 jours sans succès. L'app recrée l'abonnement à la prochaine activation.
- **Contenu** : borné côté serveur (titre 30, corps 80, lien interne ou accueil), quelle que soit la ligne en base. Les journaux ne gardent que le nom, le code et le statut d'une erreur.
- **Test** : `POST /api/push/test`, authentifiée, 5 par quart d'heure et par compte, texte fixe de `docs/CONTENT.md`. Son bouton arrive avec l'onboarding (M5.3) et Paramètres (M6).

### D32 — Onboarding : installation par appareil, rappels de départ · 2026-12
- **Installation** : sur iPhone hors app installée, `InstallGuide` montre 3 étapes adaptées au navigateur (Safari 26 cache Partager sous « ⋯ » ; sa version se lit dans `Version/`, car iOS y est figé à 18_x). « Passer » le cache 3 jours. Jamais sur les pages ouvertes depuis un e-mail (nouveau mot de passe, confirmation) ni sur ordinateur.
- **Rappels doux** : dans l'app installée seulement, à la première ouverture, puis depuis une carte fermable sur Aujourd'hui tant que les rappels ne sont pas actifs sur l'appareil. La permission est demandée en premier dans le clic. Un refus montre le chemin des Réglages ; rien n'est créé.
- **Rappels de départ** : interrupteurs activés par défaut pour la première routine du matin (à son heure, sinon 7 h 30) et l'eau (toutes les 2 h, 9 h–19 h). Relus et créés côté serveur ; un objet qui a déjà un rappel n'est pas reproposé. La pleine lune n'est pas proposée (V3).
- **Stockage** : marqueurs par appareil dans `localStorage` (la permission push est par appareil), aucune colonne en base ; effacés à la déconnexion.
- **Essai** : « Envoyer un essai » après l'activation, via `POST /api/push/test` (D31).

### D33 — Profil et réglages : une seule page, compte revérifié · 2026-12
- **Une page `/profil`** (maquette « Profil ») : Mon voyage, Mon compte, Mon univers (thème, rappels, fuseau, ville), horaires des routines, Mes données, Aide, déconnexion. Chaque réglage s'ouvre dans une feuille ; `/profil/rappels` liste tous les rappels avec leur interrupteur, l'état des notifications de l'appareil et « Envoyer un essai ». Face ID, sauvegarde iCloud, export PDF, thème automatique et cycles lunaires de la maquette « Paramètres » ne sont pas affichés : rien ne les fait fonctionner. L'avatar reste l'initiale (pas de photo en V1).
- **Mon voyage** : `profile_stats(p_today)` (security invoker, RLS). Un jour est actif si quelque chose y est noté (météo intérieure ou suivi, habitude comptée, routine commencée, tâche faite, à la date locale). La série compte les jours actifs consécutifs jusqu'à aujourd'hui, ou jusqu'à hier si aujourd'hui est encore vide. Les fleurs écloses sont les habitudes tenues, les routines terminées et les tâches faites. Rien n'est stocké à part.
- **Fuseau** : choisi dans la liste IANA (recherche par ville, ou celui de l'appareil). Les rappels du compte suivent : la base recalcule leur prochain envoi.
- **Ré-authentification** : changer de mot de passe ou d'adresse demande le mot de passe actuel, revérifié sur une session jetable sans cookies (5 essais par quart d'heure et par compte). Supabase exige une session de moins de 24 h pour un nouveau mot de passe ; l'app installée garde la sienne des semaines, la session neuve passe donc le changement, puis l'appareil la reprend et toutes les autres sessions sont fermées.
- **Adresse** : double confirmation (`double_confirm_changes`) : un lien à l'ancienne et à la nouvelle adresse, consommé au clic sur `/nouvelle-adresse` (publique : le lien s'ouvre souvent dans Safari) ; l'ancienne adresse reçoit ensuite un avis. Une adresse déjà prise reçoit un refus neutre.
- **Production** : reporter dans le tableau de bord Supabase les modèles `email_change` et `email_changed`, et « Secure email change » ; `require_current_password` est activé en local, l'app le revérifie de toute façon.

### D34 — Droits sur les données : export complet, suppression immédiate · 2026-12
- **Export** : « Exporter mes données » dans le profil. `GET /api/export` lit tout le compte avec le client de l'utilisatrice (RLS), page par page au-delà de 1 000 lignes, et renvoie un JSON versionné (`format: "bloom-export"`, `version: 1`) : profil, tâches, habitudes et relevés, routines, étapes et validations, suivi, journal, rappels, appareils de notification (navigateur et dates seulement : ni adresse d'envoi ni clés). `no-store`, 5 par quart d'heure, aucun contenu journalisé. Deux gestes, « Préparer » puis « Enregistrer » : sur écran tactile, la feuille de partage (iOS la refuse après une attente de plusieurs secondes), sinon un téléchargement.
- **Suppression** : lien discret sous la déconnexion. Feuille qui propose l'export d'abord, puis mot de passe revérifié sur une session jetable (3 essais par quart d'heure, compteur commun avec M6.1) et mot « SUPPRIMER » (casse libre). `auth.admin.deleteUser` avec l'identifiant de la session revérifiée, jamais celui du formulaire : suppression définitive, chaque table suit en cascade (pgTAP `account_deletion`), l'invitation reste marquée utilisée sans lien. L'action vide les cookies et redirige elle-même vers la page publique `/au-revoir` (rafraîchi sans session, le profil mènerait à la connexion) ; cette page arrête l'abonnement push et vide le stockage de l'appareil, seulement s'il n'y a plus de session. Pas d'e-mail de confirmation.
- **Clé secrète** : seul usage dans un parcours de l'utilisatrice, car Supabase ne laisse pas un compte se supprimer lui-même. Une règle ESLint refuse son import ailleurs que dans l'envoi des rappels et cette action.
- **Cascade** : Supabase Auth supprime le compte sous son propre rôle, sans droit sur les tables de l'app. Le nettoyage des rappels liés (déclenché par la cascade sur les tâches, habitudes et routines) passe donc par `reminders_drop_with_source()`, en security definer, limité aux rappels du même compte. Bug trouvé par l'e2e : sans lui, tout compte ayant une tâche, une habitude ou une routine était impossible à supprimer.
- **Limite connue** : le jeton d'accès déjà émis reste valable jusqu'à son expiration (1 h au plus) ; il ne donne plus accès à rien, toutes les lignes ayant disparu.
- **Journal de Supabase** : les dates et adresses IP de connexion restent chez Supabase le temps de sa rétention ; la politique de confidentialité (version 4) le dit.


### D35 — Production et qualité de la V1 · 2026-12
- **Hébergement** : Vercel (fonctions à Paris, `cdg1`, fixé dans `vercel.json`) et Supabase `eu-west-3` (Paris). Fonctions et base dans la même ville : chaque requête évite l'aller-retour transatlantique.
- **Mesures** : en production, mobile 393 px, Slow 4G, processeur ralenti 4 fois (un Android d'entrée de gamme). LCP de 0,96 à 2,46 s, CLS 0 partout, Lighthouse accessibilité 100.
- **Budget JavaScript** : 420 Ko compressés par page (`e2e/budget.spec.ts`), pour 381 à 399 Ko mesurés. Pistes d'allègement pour un lot séparé : Motion à la demande (`LazyMotion`), `zod/mini` côté navigateur.
- **Ajout rapide** : sa feuille reste montée une fois fermée (`keepMounted`), l'ouverture n'a plus rien à construire.
- **Zod sans eval** : `jitless` réglé avant l'hydratation, sinon la CSP signale une violation à chaque ouverture.
- **Revue de sécurité** : `docs/SECURITY.md`.

### D36 — Dépôt public · 2026-12
- **Décision** : le dépôt `hug0-cstrs/bloom` est public depuis le 2026-12-22 (minutes GitHub Actions épuisées ; app personnelle, non commerciale).
- **Vérifié avant** : aucun secret dans l'historique (gitleaks), aucun identifiant de production dans le code, codes d'invitation tirés au hasard et stockés en empreinte, aucun workflow ne lit de secret sur une PR.
- **Accepté** : l'adresse e-mail des anciens commits et le prénom de la première utilisatrice dans les docs restent visibles. Les nouveaux commits sont signés avec l'adresse `noreply` de GitHub.
- **Protections** : détection de secrets et blocage des pushes qui en contiennent ; la CI d'une PR venue d'un fork attend une approbation.
- **Conséquence** : les journaux des workflows sont publics. Aucun workflow n'y écrit de donnée de production, ni même de nombre de lignes (D37).

### D37 — Production : limites partagées, surveillance, sauvegardes · 2026-12
- **Limites d'essais** (remplace la limite de D22) : compteurs en base (`private.rate_limits`, fenêtre glissante de 15 min), communs à toutes les instances. La clé est une empreinte HMAC calculée par le serveur : ni e-mail ni IP en base, et personne ne peut viser le compteur d'une autre personne. Appel avec la clé publique, par un client sans cookies. Table plafonnée à 50 000 lignes : pleine, la base ne tranche pas et le serveur applique son frein en mémoire.
- **Limite connue** : un attaquant qui remplit la table ramène le serveur au frein par instance (l'état d'avant). Les limites de Supabase Auth restent. Le corriger demande soit la clé secrète dans la connexion (exception à la règle 5), soit un secret partagé avec la base : **accepté tel quel** le 2026-12-23 (app sur invitation, deux comptes), à reprendre si Bloom s'ouvre plus largement.
- **Rappels surveillés** : le dispatch note un battement ; `/api/reminders/health` répond 503 après 10 minutes de silence ; le workflow **Monitor** l'interroge chaque heure et envoie un e-mail en cas d'échec.
- **Sauvegarde** : chaque nuit, export complet (comptes compris), restauration réelle dans une base jetable et comparaison table par table, chiffrement `age` (clé privée hors ligne), envoi dans le dépôt privé `bloom-backups`. Rétention de 30 jours, sans historique : un compte supprimé disparaît des sauvegardes en 30 jours au plus. La CI rejoue la restauration sur les données de démo à chaque PR.
- **Mode d'emploi** : `docs/OPERATIONS.md`.

### D38 — Rappels et Planning : tout s'ouvre au toucher · 2026-12
- **Notification** (précise D30) : un rappel libre ouvre le Planning avec sa feuille (`/planning?rappel=<id>`), une tâche le Planning avec la sienne (`?tache=<id>`), une habitude « Mon suivi », une routine son lecteur. L'adresse est calculée **à l'envoi** : les rappels déjà créés suivent, et la colonne `reminders.url` n'est plus ni écrite ni lue. Un élément supprimé entre-temps mène au Planning, sans erreur.
- **Feuille du rappel** : la même dans le Planning, sur l'accueil (ordinateur) et dans « Rappels et notifications ». Titre et moment pour un rappel libre, moment seul pour un rappel lié, et suppression.
- **Routine dans le Planning** : le jour même, elle ouvre son lecteur ; un autre jour, sa modification, car une routine ne se suit que pour aujourd'hui.
- **Un rappel ne se coche pas** : pour une chose à faire, c'est une tâche avec « Me le rappeler ».

### D39 — Journal : écrire et relire · 2026-12
- **Une page = une adresse** : l'identifiant est tiré sur l'appareil au moment d'écrire (`/journal/<id>`). Enregistrer deux fois la même page ne peut pas la créer en double, même après une réponse perdue. Une page restée blanche n'est jamais créée.
- **Enregistrement automatique** : 800 ms après la dernière frappe, un seul envoi à la fois, toujours avec la dernière version. Nouvel essai toutes les 10 s et au retour du réseau.
- **Brouillon sur l'appareil** : le texte pas encore enregistré est gardé en clair dans le `localStorage`, puis effacé dès qu'il est enregistré ou à la déconnexion. Sa clé porte le compte, et le serveur refuse un brouillon écrit par un autre compte.
- **Deux appareils** : la dernière version envoyée gagne. Un brouillon hors connexion peut donc remplacer une modification faite entre-temps ailleurs. Accepté : une seule personne écrit, rarement sur deux appareils à la fois.
- **Titre** : facultatif, sur tous les types de page (demande du 2026-12-24, pour distinguer plusieurs notes du même jour). Une page qui n'a qu'un titre est enregistrée.
- **Humeur** : une page « Humeur » lit et change la météo intérieure de sa journée (`daily_checkins.mood`), la même que sur l'accueil.
- **Changer de type** ne perd rien : en quittant la gratitude, ses réponses passent au début du texte.
- **Pas d'étiquette « Privé »** avant le verrouillage (M8.5) : la personne qui administre Bloom a un accès technique à la base, la politique de confidentialité (version 6) le dit.
- **Tirage** : pas proposé avant le tarot (V3).

### D40 — Journal : retrouver ses pages · 2026-12
- **Recherche dans la base** : une colonne calculée garde les mots de chaque page, sous leur racine française et tels qu'ils sont écrits, sans accents (extension `unaccent`). « reve » trouve « rêves », et « chevau » trouve déjà « chevaux » pendant la frappe.
- **Mots cherchés jamais dans une adresse** : ils partent dans le corps d'une Server Action, puis d'un appel POST à la base. Une adresse finit dans l'historique et dans les logs. Contrepartie : recharger la page efface la recherche.
- **Pas d'index GIN** : sous RLS, Postgres ne peut pas s'en servir (`@@` n'est pas « leakproof »). Lire les pages du compte prend environ 5 ms pour 9 000 pages.
- **Un seul filtre à la fois** : un type, les favoris ou une journée. Choisir un jour montre toutes ses pages.
- **Calendrier** : affiché avec « Tout » et « Humeur ». Les jours sont rangés par jour de la semaine, contrairement à la maquette, et un point signale une page écrite.

### D41 — Journal : photos · 2026-12
- **Rien ne sort de Bloom** : espace de stockage privé, un dossier par compte. Les images passent par une route de Bloom qui vérifie le compte à chaque lecture. Pas d'URL signée : elle s'ouvrirait sans compte jusqu'à son expiration, et il faudrait élargir la CSP. Remplace ce que prévoyait D21.
- **Réduites sur l'appareil** : 1 600 px au plus, avec une vignette de 480 px, en JPEG (Safari ne sait pas écrire du WebP). Redessiner l'image retire la position GPS et le modèle du téléphone. Le serveur ne s'y fie pas : il relit le JPEG, retire les métadonnées restantes et mesure lui-même les dimensions.
- **Cache** : `private, no-cache`. Le navigateur garde l'image mais redemande à chaque fois ; après une déconnexion ou depuis un autre compte, elle ne s'affiche plus.
- **Limites** : 6 photos par page, 1 000 par compte, 60 envois par quart d'heure.
- **Deux entrées** : « Ajouter une photo » ouvre la photothèque et, au tactile seulement, un bouton ouvre l'appareil photo (`capture`). Sur les Android récents, le sélecteur du système ne propose pas l'appareil photo.
- **Une route pour l'envoi**, pas une Server Action : les actions passent une par une, une photo lente bloquerait l'enregistrement du texte.
- **Retirer, puis annuler** : seule la ligne disparaît. Les fichiers restés seuls plus d'un jour sont effacés une fois par heure par le dispatch. Le même nettoyage couvre une page supprimée et un envoi interrompu.
- **Compte supprimé** : ses fichiers sont effacés d'abord, puis le compte. S'ils ne peuvent pas l'être, rien n'est supprimé et un message le dit.
- **Export** : une archive ZIP (données et photos) assemblée sur l'appareil, sans dépendance. Sans photo, le fichier JSON reste seul.
- **Limites connues** : une photo en attente sans connexion n'est pas gardée si on quitte l'écran. Sauvegarde des fichiers : D42.

### D42 — Sauvegarde des photos du journal · 2026-12
- **Même dépôt, même clé que la base** (complète D37) : chaque photo est chiffrée avec `age` dans son propre fichier et rangée dans `bloom-backups`. Une photo ne change jamais : elle est envoyée une seule fois, et le dépôt n'est jamais retéléchargé en entier.
- **Noms illisibles** : le fichier porte l'empreinte de son chemin. Le dépôt ne montre ni compte ni identifiant de photo ; la base restaurée permet de tout retrouver.
- **Rétention** : une photo retirée reste tant qu'une des 30 sauvegardes de la base en a besoin, puis disparaît, sans historique.
- **Clés S3 du stockage**, pas la clé secrète : elles n'ouvrent que les fichiers, ni les comptes ni la base. Elles se révoquent seules. La signature est faite en Node (`storage.mjs`) : celle de `curl` change selon sa version.
- **Une photo illisible n'empêche jamais la base d'être sauvegardée** : tout le reste part, puis le workflow échoue et GitHub envoie un e-mail.
- **Testé à chaque PR** : sauvegarder, perdre, restaurer, comparer octet par octet. En production, la clé privée est hors ligne : chaque nuit prouve la lecture et l'envoi, pas le déchiffrement.
- **Limite** : GitHub conseille moins de 1 Go par dépôt, soit la taille du stockage gratuit de Supabase. À revoir si l'un des deux est dépassé.

### D43 — Journal : mots-clés · 2026-12
- **Une colonne sur la page** (`keywords`), pas de table à part : ils s'enregistrent avec le texte, donc aussi dans le brouillon, l'annulation et l'export. 5 par page, 30 caractères.
- **« Été » et « ete » sont le même mot-clé** : l'écran reprend l'écriture déjà utilisée. Un mot-clé disparaît des suggestions quand plus aucune page ne le porte ; il n'y a rien à gérer.
- **Jamais dans une adresse**, comme la recherche (D40) : toucher un mot-clé passe par une Server Action. Quitter le journal ramène donc à la liste entière.
- **Dans la liste** : les 12 plus utilisés, avec « Tout » seulement. Les autres se trouvent par la recherche, qui lit aussi les mots-clés.

### D44 — Journal : verrou · 2026-12
- **Facultatif**, réglé dans le profil et valable sur tous les appareils du compte. Mettre ou retirer le verrou demande le mot de passe.
- **Secours : le mot de passe du compte.** Rien de nouveau à retenir, et il marche partout. Face ID s'y ajoutera (seconde PR de M8.5).
- **Refermé après 5 minutes hors de l'app** (choix du 2026-12-25). Tant que Bloom est affichée, le journal reste ouvert ; se refermer tout de suite couperait le choix d'une photo.
- **Le journal seul** : cocher un verre d'eau reste instantané. L'humeur et le suivi restent visibles.
- **Le serveur décide** : fermé, aucune page ne part vers l'appareil. L'écran referme aussi de lui-même au retour, et voile les pages en arrière-plan.
- **L'export est fermé avec le journal** : le fichier le contient.
- **On ne dit pas « privé »** : la personne qui administre Bloom garde un accès technique à la base.

### D45 — Journal : Face ID et empreinte · 2026-12
- **WebAuthn, sur l'appareil lui-même**, avec reconnaissance obligatoire. Le mot de passe reste toujours proposé. iOS et Android peuvent accepter le code de l'appareil à la place du visage : c'est le système qui décide.
- **Ajouter un appareil demande le mot de passe**, en retirer un non. Retirer le verrou ou changer de mot de passe oublie tous les appareils. 10 appareils au plus.
- **Un toucher est nécessaire** : iOS n'affiche pas Face ID sans geste. La demande est préparée avant le toucher.
- **Clés attachées à `NEXT_PUBLIC_SITE_URL`** : changer de nom de domaine oblige à rajouter les appareils. Pas de Face ID sur les préversions, qui n'ont pas d'adresse fixe.
- **`@simplewebauthn/server`** (MIT) vérifie les signatures : du code de sécurité qu'on n'écrit pas soi-même. Côté navigateur, quelques lignes suffisent, sans dépendance. Les passkeys de Supabase Auth sont encore expérimentales et serviraient à se connecter, pas à ouvrir le journal.
- **Le texte suit l'appareil** : « Face ID » sur iPhone, « mon empreinte » sur Android, « cet appareil » ailleurs.

### D46 — Jardin Bloom · 2026-12
- **80 % des habitudes prévues ce jour-là.** Avec 4 habitudes ou moins, il faut donc toutes les tenir. Un jour passé se juge avec l'objectif qu'il avait, aujourd'hui avec l'objectif actuel.
- **Jour sans habitude prévue** : jour de repos. Le bouton reste fermé, sans rien reprocher.
- **Les fleurs sont gardées en base** (`garden_blooms`), pas recalculées : changer les jours d'une habitude refermerait sinon une fleur passée. Seule une saisie de ce jour-là corrigée à la baisse peut la refermer.
- **La base seule fait éclore** (déclencheurs) : la table se lit, l'app n'y écrit jamais. La règle n'existe qu'à un endroit, `garden_days`.
- **« Petits gestes » dans « Mon voyage »** (complète D33) : ce nombre additionne habitudes, routines et tâches. L'appeler « fleurs écloses » contredisait le jardin.
- **Le jardin a sa nuit** : en Nuit étoilée, l'aquarelle change, les fleurs restent.

### D47 — Bilan de la semaine · 2026-12
- **Pas de moyenne d'humeur** : entre un orage et un arc-en-ciel, elle ne voudrait rien dire. On montre la météo de chaque jour, et la plus fréquente si une seule se détache.
- **Trois moments du journal au plus, un par jour** : favorites, puis gratitudes, puis récentes. Le serveur choisit ; les autres pages ne partent pas.
- **Journal fermé** : les moments ne quittent pas le serveur, et l'écran ne dit pas s'il y en a. L'humeur, l'énergie et le sommeil restent visibles (D44).
- **L'image ne contient jamais le journal**, même ouvert. Elle est construite à partir de `WeekSummary`, qui n'en a aucun champ, et des fleurs et météos affichées.
- **Dessinée sur l'appareil** (canvas) : ni service tiers, ni dépendance, ni copie en ligne.
- **Accessible toute la semaine** depuis le jardin ; la carte d'Aujourd'hui n'apparaît que le dimanche.

### D48 — Sunday Reset guidé · 2026-12
- **Une routine, pas un écran à part** : ordre, étapes, reprise et rappels existent déjà, et tout reste modifiable. Une colonne sur l'étape (`routine_steps.opens`) dit ce qu'elle montre. Le titre n'y change rien : une étape renommée ou déplacée garde son rôle.
- **Du jeudi au dimanche**, il raconte la semaine en cours et prépare la suivante. **Du lundi au mercredi**, il est en retard : il raconte la semaine passée et prépare celle-ci.
- **Une seule carte sur Aujourd'hui** : le Sunday Reset tant qu'il n'est pas fini, puis le bilan le dimanche. La carte suit les jours de la routine.
- **Les intentions sont une page du journal**, une seule par jour : son identifiant est calculé à partir du compte et de la date.
- **Journal fermé** : on peut écrire, mais rien de déjà écrit ne revient. Si la page existe, l'étape le dit et mène au journal ; écrire à l'aveugle l'aurait remplacée. L'écran révèle donc qu'elle existe, jamais ce qu'elle contient.
- **Ménage et repas** restent des étapes simples jusqu'à M13.

### D49 — Nuit automatique · 2026-12
- **Décision** : une option du compte (`profiles.auto_night`), désactivée au départ, montre Nuit étoilée de 21 h à 6 h dans le fuseau du profil. Le thème choisi devient celui de la journée.
- **Choisir un thème la nuit** ne change pas l'écran : une phrase dit qu'il reviendra à 6 h. La nuit reste la nuit, et rien ne se perd.
- **Pas l'heure du soleil** : 21 h et 6 h se retiennent, et ne demandent pas de ville.
- **Pas le réglage sombre du téléphone** : Nuit étoilée est une ambiance de Bloom, pas un mode d'affichage.
- **Le cookie `bloom-theme` porte aussi le fuseau** quand l'option est active (complète D23) : le serveur connaît alors le bon thème dès la première ligne de la page, sans lire la base et sans flash. Il reste `httpOnly`.

### D50 — Univers · 2026-12
- **Un univers range, il ne possède pas** : une routine ou une habitude peut être dans plusieurs univers, et le supprimer n'efface que l'espace.
- **Accent seulement** : un univers ne change pas le thème de Bloom (confirme Q4 du PRD). Il reprend les quatre couleurs des habitudes, qui changent déjà de nom selon le thème.
- **Aquarelle choisie dans une liste** de neuf images de Bloom, toutes avec une version de nuit. Les photos personnelles viendront avec l'inspiration (M12).
- **Cinq univers de départ**, déjà reliés aux routines selon leur moment. Les comptes existants les reçoivent aussi, par la migration ; supprimés, ils ne reviennent pas.
- **Habitude archivée** : elle ne compte plus dans l'univers, mais y garde sa place.
- **Sa page sert à agir** : lancer une routine, cocher une habitude du jour. Les routines y sont en lignes sans image, car l'aquarelle de l'univers est souvent déjà la leur. L'accent colore la pastille et les boutons de lecture.
- **Composer** se fait dans une feuille à cocher, enregistrée en une fois (`set_universe_items`) ; modifier et supprimer se font depuis la page.

### D51 — Inspiration · 2026-12
- **Les univers servent de collections** : la maquette filtre déjà par univers. Une inspiration se range dans autant d'univers qu'on veut (`universe_items`), sans table de collections.
- **Une table, deux contenus** : une ligne est une image ou une citation, la base refuse un mélange des deux.
- **Mêmes images que le journal** (D41), même code (`src/lib/images`), bucket à part. Pas d'URL signée, contrairement à ce que prévoyait la roadmap.
- **500 inspirations par compte** : le stockage gratuit de Supabase est limité à 1 Go, partagé avec le journal. 100 envois par quart d'heure, car on importe souvent beaucoup d'images d'un coup.
- **Envoi une à une** : une coupure arrête la file avec un seul message, et « Réessayer » renvoie tout ce qui manque.
- **Grille en deux colonnes**, quatre sur ordinateur, calculée sans script : chaque image rejoint la colonne la plus courte. Une image très étirée y est recadrée, jamais en grand.
- **« Définir comme fond » vise un univers**, pas l'écran Aujourd'hui, où le texte deviendrait difficile à lire.
- **Écran vide au départ**, sans image d'exemple : tout ce qui s'y trouve vient de la personne.
- **Sauvegarde** : les images rejoignent celles du journal (D42).
- **Trois vues, un seul mur** : « Moodboards » montre tout, images et citations mêlées comme sur la maquette ; « Citations » et « Favoris » en montrent une partie. Le filtre ne propose que les univers qui ont quelque chose dans la vue : aucun ne mène à un écran vide.
- **Une feuille d'actions**, ouverte par l'appui long ou le clic droit, et par un bouton depuis l'image en grand. Une citation touchée ouvre directement cette feuille, où elle se lit en entier.
- **Alerte de place** : à partir de 50 places libres, l'écran dit combien il en reste. À 500, il l'explique et ne propose plus d'ajouter. La page de journal complète (6 photos) le dit aussi.
- **« Annuler » rend tout** : l'inspiration revient avec son favori, ses univers et ses couvertures, sauf si une autre couverture a été choisie entre-temps.
- **Ajouter depuis un univers** : quand le mur montre un univers, l'image ou la citation ajoutée y est rangée, et l'écran le dit. Ranger dix images une par une serait décourageant.
- **Couverture** : l'image remplace l'aquarelle sur la carte et la page de l'univers. Elle n'a pas besoin d'y être rangée. Choisir une aquarelle dans « Modifier l'univers » la retire ; l'image reste dans Inspiration.
- **Page d'un univers** : ses six dernières inspirations, avec les mêmes gestes que sur le mur, puis « Tout voir ».

### D52 — Séances de sport · 2026-12
- **Noter une séance coche l'habitude Sport du jour** : un seul geste. La supprimer ne la décoche pas, aucune fleur du jardin ne se perd ; la modifier ne recoche pas une habitude décochée à la main. Sans habitude Sport, la séance est gardée quand même.
- **La base s'en charge** (`save_workout`), dans la même transaction que la séance : jamais l'une sans l'autre.
- **Compte de la carte Sport** (complète D29) : chaque séance notée compte, et un jour coché sans séance notée compte pour une.
- **Une ligne par exercice**, pas par série : « 3 × 10 à 40 kg » se saisit d'un coup. Pour des séries différentes, on ajoute une ligne.
- **Ni courbe ni record** : Bloom rappelle la dernière fois, et propose de la reprendre. Rien ne compare, rien ne presse.
- **Supprimer sans question**, avec « Annuler » : la séance revient entière.

### D53 — La maison · 2026-12
- **Un seul écran, `/maison`**, pour les repas, les courses et le ménage. La barre du bas ne change pas : il s'ouvre depuis « Mon espace » et le menu de l'ordinateur.
- **Un repas est un texte.** La recette est un plus : le nom du plat est toujours gardé, même si elle est supprimée.
- **Ingrédients en texte, un par ligne** : ils s'écrivent et se collent tels quels. Pas de quantités à découper, donc pas de calcul de portions.
- **Un créneau = un repas** : en écrire un autre le remplace. Retirer se fait sans question, avec « Annuler » ; supprimer une recette pose la question.
- **Sunday Reset** (complète D48) : « Préparer les repas » montre la semaine à remplir. Une étape déjà renommée ne change pas.
- **Écrans vides au départ** : rien n'est créé à sa place.

### D54 — Liste de courses · 2026-12
- **Une seule liste**, groupée par rayon, dans l'ordre d'un magasin.
- **Le rayon est deviné d'après des mots connus**, sur l'appareil : instantané, sans service extérieur. Le premier mot reconnu l'emporte (« jus d'orange » : Boissons). Un mot inconnu va dans « Autre », et le rayon se change toujours. Si on renomme l'article, le rayon suit le nouveau nom, sauf s'il a été choisi à la main.
- **Un article coché reste à sa place**, barré : rien ne bouge sous le doigt pendant les courses. « Retirer les articles cochés » les enlève tous, avec « Annuler ».
- **Les ingrédients ne s'ajoutent jamais seuls** : on choisit. Le même article à une quantité différente est signalé, jamais fusionné ni additionné.
- **Repas** : la semaine en cours commence à aujourd'hui, les jours passés sont repliés.

### D55 — Ménage · 2026-12
- **La prochaine fois se compte depuis la dernière**, pas depuis un jour fixe : une tâche faite plus tard que prévu ne laisse rien à rattraper. Jamais faite, c'est le moment.
- **Rien n'est « en retard »** : la liste dit « C'est le moment » ou « vers le 10 janvier », sans compter les jours dépassés.
- **Une tâche cochée reste à sa place** pendant la journée, et se décoche. La base ne garde que la dernière fois : l'écran retient celle d'avant tant qu'il est ouvert. Après l'avoir quitté, décocher remet la tâche au moment présent.
- **L'étape « Ménage express » ne montre que les tâches du moment.** On les modifie dans Maison.
- **Les idées ne sont jamais ajoutées seules.** « Changer les draps » n'en fait pas partie : c'est déjà une étape du Sunday Reset.

### D56 — Lire sans connexion · 2026-12
- **Deux écrans seulement** : Aujourd'hui et la liste de courses. Le journal n'est jamais copié, pour ne pas contourner son verrou.
- **La copie est la page telle qu'envoyée par le serveur**, gardée par `sw.js`. Pas de seconde version de l'écran à écrire, ni de base de données sur l'appareil.
- **Non chiffrée** : quelqu'un qui a l'appareil déverrouillé peut la lire, comme Bloom ouvert. La clé serait de toute façon sur le même appareil.
- **Effacée** à la déconnexion, à la suppression du compte, sur l'écran de connexion et dès que le serveur renvoie vers lui.
- **Réseau trop lent** (5 s) : la copie s'ouvre aussi. En magasin, attendre une page blanche est pire que lire une liste datée.
- **`experimental.useOffline` de Next.js écarté** : expérimental, il garde les gestes en mémoire seulement et les perd quand l'app se ferme.

### D57 — Noter sans connexion · 2026-12
- **Les gestes en un tap seulement** : humeur, eau et habitudes, sommeil, énergie, tâches et courses cochées. Écrire, créer ou supprimer demande le réseau et le dit.
- **Tout geste passe par la file**, même en ligne : écrit sur l'appareil, puis envoyé. Un réseau qui se coupe en route, ou l'app qui se ferme, ne perd plus rien.
- **Chaque geste porte un numéro**. Une habitude garde les cent derniers reçus pour sa journée (`habit_logs.taps`) : un verre renvoyé ne compte qu'une fois. Les autres gestes fixent une valeur, les renvoyer ne change rien. Pas de table à part : le contrôle et l'addition se font sur la même ligne, donc ensemble.
- **La copie d'un autre jour ne se note pas**, sinon hier recevrait les verres d'aujourd'hui. Les courses font exception : la liste vaut pour tous les jours.
- **Pas d'envoi en arrière-plan** : iOS ne le permet pas. Les gestes partent quand Bloom est ouvert.
- **Le dernier envoi l'emporte** si deux appareils notent la même chose. Un geste jamais accepté est abandonné après huit erreurs du serveur, ou trente jours.

### D58 — Grimoire : 48 fiches contrôlées par le build · 2026-12
- **48 fiches au départ** (12 pierres, 12 plantes, 8 rituels, 8 saisons, 8 récits), une PR par chapitre. Peu de fiches, mais vérifiées et relues.
- **Quatre dépendances** : `@next/mdx`, `@mdx-js/loader`, `@mdx-js/react`, `@types/mdx`. Elles servent au build ; rien n'en part sur le téléphone. La description d'une fiche est un `export`, ce qui évite deux greffons pour lire du YAML.
- **Précautions dans la description, pas dans le texte** : le build peut les exiger, et une règle corrigée l'est partout.
- **« Côté science » sur chaque fiche**, y compris pour dire qu'aucune étude ne montre d'effet.
- **Rien de vide** : astrologie, lune et tirage du jour arrivent avec leurs lots.
- **Une aquarelle par pierre et par plante** ; en attendant, le symbole du chapitre.

### D59 — Grimoire : marque-pages et notes · 2026-12
- **Une note par fiche**, enregistrée toute seule, avec le même brouillon sur l'appareil que le journal. Vidée, elle est supprimée.
- **Hors du verrou du journal** : elle parle d'une pierre ou d'une plante. La page de confidentialité le dit.
- **Désignée par son adresse** (« chapitre/fiche »), sans table des fiches : elles restent dans le code.
- **À l'accueil, sous les chapitres** : rien ne bouge quand les marque-pages et les notes arrivent, et rien ne s'affiche sans eux.

### D60 — Grimoire : des plantes racontées, pas prescrites · 2026-12
- **Une source officielle par précaution** : les monographies de l'Agence européenne des médicaments, plante par plante. Le build refuse une plante sans précaution qui lui soit propre.
- **Aucun dosage** : Bloom ne dit jamais combien prendre, ni pour quel mal.
- **Le millepertuis ne se boit pas ici** : il rend la pilule et beaucoup de traitements moins efficaces. La fiche le dit deux fois et n'en propose que des usages décoratifs.
- **La sauge blanche n'est pas proposée** : elle est sacrée pour des peuples autochtones de Californie. La fiche explique pourquoi et reste sur la sauge du jardin.

### D61 — Grimoire : des rituels simples et sans danger · 2026-12
- **Le moins de feu possible** : une seule fiche allume une bougie, et propose une lampe à la place. On déchire le papier au lieu de le brûler, on aère au lieu d'enfumer.
- **Des gestes laïques, sans emprunt déguisé** : quand une idée vient d'une culture, la fiche le dit et ne prétend pas la reproduire.
- **Une aquarelle par rituel**, prise parmi celles de Bloom, au lieu d'une image partagée par tout le chapitre. `THUMBS` (`scripts/build-illustrations.mjs`) leur ajoute une vignette pour les listes.

### D62 — Grimoire : huit fêtes, racontées avec leur vraie histoire · 2026-12
- **La « roue de l'année » est récente** (années 1950), le nom de Mabon aussi (années 1970), et Ostara doit presque tout au XIXe siècle. Les fiches le disent, sans moquer celles et ceux qui les fêtent.
- **Titres astronomiques pour les solstices et les équinoxes** ; Ostara, Litha, Mabon et Yule restent trouvables par la recherche.
- **Quatre aquarelles à elles** (Imbolc, Lughnasadh, automne, hiver : prompt 5 de `docs/design/stitch/prompts-grimoire.md`) ; les autres fêtes reprennent une aquarelle de Bloom.

### D63 — Grimoire : des légendes anciennes, et l'histoire quand elle est grave · 2026-12
- **Folklore ancien uniquement** : aucun personnage de film, de jeu ou de roman récent (règle 14).
- **Les procès en sorcellerie sont racontés comme des faits**, avec les chiffres des historiens, sans folklore ni détail cruel.
- **« Une page à écrire »** remplace le mode d'emploi des autres chapitres : un récit invite à écrire, il ne demande rien à faire.
- **Une aquarelle par récit**, dans le style des planches (prompt 6 de `docs/design/stitch/prompts-grimoire.md`).

### D64 — Page Lune · 2026-12
- **Une seule adresse, `/grimoire/lune`**, ouverte depuis la carte Lune d'Aujourd'hui et l'accueil du grimoire. `?mois=` et `?jour=` y mènent à une date, de 2000 à 2099.
- **Le serveur calcule tout le mois d'un coup** : toucher un jour répond sans attendre, et `astronomy-engine` reste hors du téléphone.
- **La pleine lune ne dure qu'un jour** dans le calendrier aussi, contrairement à la maquette (D24).
- **Le jour choisi est résumé sous le calendrier** : sur téléphone, la grande lune peut être sortie de l'écran.
- **Le rituel suggéré est celui de la prochaine nouvelle ou pleine lune.** Il reste une fiche du grimoire : ajouté aux routines, il apparaîtrait chaque jour sur Aujourd'hui.

### D65 — Rituels de lune · 2026-12
- **« Commencer le rituel » joue la fiche** dans le même cadre plein écran que les routines, à `/grimoire/<chapitre>/<fiche>/lecture`. Seuls les deux rituels de lune se jouent pour l'instant.
- **Les étapes sont écrites une seule fois**, dans la fiche : elle les affiche et le lecteur les joue.
- **Rien n'est enregistré** : ni progression, ni date. C'est un moment, pas un suivi. Rouvrir un rituel le reprend au début.
- **À la fin, une page de journal est proposée** : « Intention » à la nouvelle lune, « Gratitude » à la pleine lune. Le type se change dans la page, et rien n'est créé avant la première phrase.
- **« Précédent » et « Suivant »** remplacent « Passer » et « Terminé » : sans suivi, il n'y a rien à passer.

### D66 — Rappels de lune · 2026-12
- **Deux interrupteurs et une heure commune**, dans « Rappels et notifications ». Éteints au départ, à 20 h. Un lien y mène depuis la page Lune, et la notification ouvre la page Lune.
- **Les dates sont en base jusqu'à fin 2050** (`moon_events`) : c'est elle qui calcule `next_fire_at`, et elle ne sait pas calculer la lune. Elles viennent d'`astronomy-engine`, comme la page Lune, et un test compare les deux.
- **La journée est celle du fuseau du profil** (D24) : la même lune peut être pleine un soir à Paris et la veille à New York. Changer de fuseau recalcule l'envoi.
- **Un rappel par phase et par compte.** Éteint, il garde sa ligne et son heure. Il n'apparaît ni dans la liste des rappels ni dans le Planning.
- **Pleine lune : « lâcher prise »**, et non « poser tes intentions » : le même geste que son rituel, les intentions allant à la nouvelle lune.

### D67 — Tarot : 22 cartes pour réfléchir · 2026-12
- **Les 22 arcanes majeurs**, avec les noms et l'ordre du tarot de Marseille : la Justice est la VIII, la Force la XI, la XIII n'a pas de nom, le Mat n'a pas de numéro et vient en dernier.
- **Toujours à l'endroit** : les cartes renversées ont souvent un sens plus sombre. La colonne `reversed` prévue pour `tarot_draws` disparaît.
- **Des objets et des paysages, jamais un personnage** sur les aquarelles : c'est le style du grimoire. Le texte décrit la carte ancienne, avec ses personnages. Le numéro et le nom sont écrits par l'app, pas dans l'image.
- **Toutes lisibles dès le départ**, dans un chapitre du grimoire, avec marque-page et note comme les autres fiches.
- **« Côté histoire » remplace « Côté science »** : ce qu'on sait du tarot est surtout historique. Chaque carte rappelle qu'il est né comme jeu et qu'aucune étude ne montre qu'il prédit quoi que ce soit.
- **Le tirage du jour restera dans le grimoire**, sans carte de plus sur Aujourd'hui.

### D68 — Tirage du jour : la base tire, une fois · 2026-12
- **Une carte par journée locale** (D24), choisie au hasard par `draw_tarot_card()`. L'app n'envoie ni carte ni date : impossible de choisir, de recommencer ou de tirer pour demain. Deux appareils reçoivent la même carte.
- **Une carte ne revient pas dans les sept jours qui suivent.**
- **La carte se retourne sur la page Tarot**, en grand. L'accueil du grimoire y mène, avec une petite carte de dos ou celle du jour.
- **« Touche la carte pour la révéler » n'est écrit que là où la toucher la retourne** : sur l'accueil, la maquette le disait, mais le lien ouvre une page. Il dit « Une carte t'attend ».
- **Le panneau reste de nuit dans les trois thèmes**, comme sur la maquette.
- **Pas d'historique à l'écran** : la carte du jour seule compte. Les tirages partent dans l'export et avec le compte.

### D69 — Écrire sur sa carte : une page par tirage · 2026-12
- **La page de journal prend l'identifiant du tirage** : une seule par jour, et la rouvrir retrouve la même, sans colonne ni recherche. Supprimée, elle peut être réécrite.
- **Elle s'ouvre avec le nom de la carte pour titre et sa question en haut**, à la date du tirage. Ouverte puis refermée sans rien écrire, elle n'est pas créée.
- **« Tirage » est un type de page comme les autres** : on peut aussi le choisir pour ses propres cartes, sans question toute faite.
- **Le verrou du journal s'applique** : la page est une page du journal, pas du grimoire. La carte tirée, elle, reste visible.

### D70 — Astrologie : douze signes, sans horoscope · 2026-12
- **Un chapitre du grimoire**, comme le tarot : 12 fiches, avec marque-page et note. Le texte dit « on lui prête », jamais « tu es », et l'invitation vaut pour tout le monde.
- **Pas d'horoscope du jour ni d'alerte.** Mercure rétrograde sera expliqué, sans dramatiser.
- **Les dates viennent du ciel, pas d'un almanach** : le jour d'entrée du Soleil le plus fréquent à Paris de 1970 à 2040, calculé par `astronomy-engine`. Un test les recalcule. Elles varient d'un jour selon les années, d'où « environ », et s'écartent parfois d'un jour des dates des magazines.
- **Les astres sont ceux de la tradition**, les sept visibles à l'œil nu : Mars pour le Scorpion, Saturne pour le Verseau, Jupiter pour les Poissons. Leurs fiches citent Pluton, Uranus et Neptune, associées plus tard.
- **« Côté science » parle du ciel réel** (constellations, étoiles filantes) et rappelle que les signes ne suivent plus les constellations, et qu'aucune étude solide ne montre un effet sur le caractère.
- **Thème natal repoussé** : il demande l'heure et le lieu de naissance, des données très personnelles (Q3).

### D71 — Le ciel du moment : calculé, jamais interprété · 2026-12
- **En tête du chapitre Astrologie** : le Soleil, la Lune, Mercure, Vénus, Mars, Jupiter et Saturne, leur signe et le suivant. Chaque ligne mène à la fiche du signe. Rien sur Aujourd'hui, qui a déjà la lune.
- **Calcul sur le serveur par `astronomy-engine`** (`lib/sky.ts`), à 21 h dans le fuseau du profil (D24) : la Lune y a toujours le même signe que sur sa page. Les tests comparent à des éphémérides publiées.
- **On dit où sont les astres, pas ce que cela ferait** : ni horoscope, ni conseil, ni aspect entre planètes.
- **« Rétrograde » s'affiche avec sa fin et son explication** : une illusion de perspective, qui n'annonce rien.
- **Le panneau est celui du tirage** (`NightPanel`), de nuit dans les trois thèmes.

### D72 — Mon signe : une date, rien de plus · 2026-12
- **La date de naissance est facultative**, donnée depuis « Trouver mon signe » ou le profil, et effaçable d'un geste. Ni heure ni lieu : le thème natal est repoussé (D70).
- **Elle ne sert qu'à cela** : ni anniversaire souhaité, ni statistique. La politique de confidentialité le dit (version 15).
- **Le signe est calculé, jamais enregistré** : position du Soleil au début et à la fin de cette journée. S'il a changé de signe entre les deux, Bloom montre les deux au lieu de trancher.
- **Limite** : la journée est celle du fuseau du profil, pas du lieu de naissance. Une naissance à l'autre bout du monde, un jour de changement ou la veille, peut donner le signe voisin.
- **Son signe ouvre le chapitre**, au-dessus du ciel du moment. Sans date, la même place propose de le trouver.

### D73 — Minuteur bougie : un décor, pas une alarme · 2026-12
- **Une bougie pour les étapes chronométrées**, l'aquarelle du moment pour les autres.
- **Elle suit le minuteur enregistré sur l'appareil** : après une mise en veille, elle est au bon niveau. En pause, elle ne fond plus.
- **À la fin, la flamme s'éteint dans un filet de fumée**, sans son ni notification, et la routine n'enchaîne pas seule : rien ne presse.
- **Le temps en chiffres reste à l'écran** : la bougie est ignorée par les lecteurs d'écran, et elle descend aussi en animations réduites, sans vaciller.

### D74 — Pages qui tournent : les transitions natives · 2026-12
- **`<ViewTransition>` de React**, sans bibliothèque : le navigateur anime deux images de l'écran. S'il ne sait pas le faire, la page change sans effet.
- **Seules les fiches se tournent** : depuis l'accueil du grimoire, un chapitre ou une fiche voisine. Ouvrir un chapitre reste immédiat.
- **« Page précédente » et « Page suivante »** en bas de chaque fiche, dans l'ordre du chapitre, sans boucler : c'est ce qui donne l'impression d'un livre.
- **Limite** : le geste ou le bouton « retour » du téléphone n'est pas animé, React l'écarte pour garder la position dans la page.
- **Animations réduites** : aucune transition d'écran ne bouge.

### D75 — Ambiances : quatre écrans, zéro JavaScript · 2026-12
- **Où** : Aujourd'hui, l'accueil du grimoire, la Lune et les lecteurs (routine et rituel). Ailleurs, le calme aide à lire et ménage la batterie.
- **Une ambiance par thème** : étoiles, pollen, poussière de lumière. Mêmes places, seuls la forme et le mouvement changent.
- **Deux calques animés d'un bloc**, pas une boucle par lueur. Un seul dans les lecteurs, où la flamme est l'autre boucle.
- **Défilement suivi en CSS** (`animation-timeline`), sans Motion : rien à calculer pendant le geste. Un navigateur qui ne le connaît pas garde l'image fixe.
- **Animations réduites** : les lueurs restent, immobiles.

### D76 — Audit final : ce qui est mesuré, où et quand · 2026-12
- **Deux audits de plus**, `keyboard` et `performance` (`pnpm test:audit`) : chaque semaine et à la demande sur GitHub, jamais sur une PR, pour ne pas l'allonger.
- **Clavier** : Tab sur chaque écran, en 1280 × 800 et 640 × 400. Tout s'atteint, le focus se voit et n'est pas recouvert, rien ne bouge sans fin en animations réduites.
- **Vitesse** : dix écrans, processeur quatre fois plus lent, réseau 4G, rien en cache, médiane de trois ouvertures. Mesures du 2026-12-31 : LCP de 0,6 à 1 s, INP de 16 à 144 ms, CLS 0, aucune tâche de plus de 50 ms au défilement.
- **Limite** : le serveur est celui de la CI et le téléphone est simulé. Un vrai iPhone garde le dernier mot (M7.1).
- **Pas de Lighthouse dans la CI** : ce serait une dépendance de plus pour des mesures déjà là.
- **Réordonner** : la poignée « Déplacer » est le seul arrêt du clavier. Motion 15 rend aussi la ligne focalisable, mais ce déplacement-là n'était pas enregistré.

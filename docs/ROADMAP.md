# Bloom : roadmap

> **Mode d'emploi**
>
> - Un **lot** (`M0.1`, `M0.2`…) = une **branche** = une **PR**. On prend le premier lot non coché du jalon en cours.
> - Une case est cochée dans la PR qui réalise la tâche, jamais avant que ce soit vérifié.
> - Un jalon est clos quand tous ses lots sont cochés **et** que sa « Définition de terminé » est remplie.
> - 🔒 = sécurité · 🧪 = test exigé · 📱 = vérification sur un vrai iPhone · ⚖️ = dépend d'une décision (voir « Décisions »)

**Jalon en cours : aucun, les trois versions sont écrites. Restent les vérifications sur un vrai iPhone (📱).**

| Version | Jalons | Résultat |
|---|---|---|
| **V1, le cœur** | M0 → M7 | Utilisable chaque jour sur son iPhone |
| **V2, la vie** | M8 → M14 | Journal, jardin, thèmes, univers, sport, maison |
| **V3, la magie** | M15 → M19 | Grimoire, lune, tarot, astrologie, finitions |

---

## Préparation

- [x] Analyse de la documentation, du code existant et des maquettes Stitch
- [x] État initial vérifié : `pnpm check` et `pnpm build` verts, `pnpm audit` sans vulnérabilité connue
- [x] Export de 26 maquettes sur 27 dans `docs/design/stitch/`, et de 25 aquarelles dans `illustrations/`
- [x] Exporter « Mes univers » à la main depuis Stitch (plus de 16 Mo, refusé par l'API) → `univers.webp`
- [x] Décisions A1, A2, A3 et A10 validées
- [ ] Valider les autres décisions, au plus tard au lot concerné

## Décisions ⚖️

Les lots sont écrits avec la **recommandation** pour hypothèse. Une fois tranchée, la décision passe dans `DECISIONS.md`.

| # | Sujet | Constat | Recommandation |
|---|---|---|---|
| A1 | Inscription | PRD et D6 : pas d'inscription publique. Maquettes : écran d'inscription avec code « optionnel » | ✅ **Validé** : inscription comme sur la maquette, car d'autres personnes pourront utiliser Bloom (D11), avec code d'invitation obligatoire (D16) |
| A2 | Hydratation | Deux sources de vérité : `daily_checkins.water_glasses` et l'habitude « Hydratation » | ✅ **Validé** (D12) : une seule, l'habitude, repérée par `habits.metric = 'water'`. `water_glasses` est supprimée |
| A3 | Paramètres de la maquette | « Sauvegarde iCloud » est impossible en PWA, « Stockage local chiffré » serait inexact | ✅ **Validé** (D13) : les retirer, export JSON dès la V1 |
| A4 | Verrouillage du journal (Face ID) | Envisageable avec WebAuthn, absent du PRD | V2, lot M8.5 |
| A5 | Journal : photos et mots-clés | Présents dans la maquette, absents du schéma et du PRD | V2, lots M8.4 (photos) et M8.8 (mots-clés) |
| A6 | Rappels « toutes les 2 h » et rappels lunaires | Présents dans la maquette, le schéma ne gère que l'horaire fixe | Intervalle en V1 (M5.1), lune en V3 (M16.3) |
| A7 | Thèmes | V1 = Clair de lune seul, mais les 3 thèmes sont déjà dessinés | Un seul thème livré en V1, composants codés pour les trois |
| A8 | E-mails (mot de passe oublié) | Le service d'e-mail intégré de Supabase n'est pas prévu pour la production | Boîte de test locale pendant le développement, puis Resend branché en SMTP dans Supabase une fois le domaine acheté. Nodemailer n'est pas nécessaire |
| A9 | Sauvegardes | Perdre un journal intime serait irréparable | `pg_dump` chiffré et planifié, restauration testée, quelle que soit l'offre Supabase |
| A10 | Dépendances à ajouter | Règle 12 : accord requis | ✅ **Validé** (D14) : `@date-fns/tz` ; en développement `@playwright/test` et `@axe-core/playwright` |
| A11 | Questions produit Q1 à Q9 | Voir `PRD.md` § 10 | À poser à Laëthitia avant M8, rien ne bloque la V1 |

## Constats de l'audit initial

Chaque constat est rattaché au lot qui le corrige.

**Sécurité et données**

- [x] 🔒 Les tables enfants peuvent référencer la ligne d'une autre utilisatrice (`habit_logs.habit_id`, `routine_steps.routine_id`, `routine_completions.routine_id`) : la clé étrangère ne passe pas par la RLS → M0.3
- [x] 🔒 `reminders.url` accepte n'importe quelle adresse et le service worker l'ouvre telle quelle → M0.3 et M0.4
- [x] 🔒 `push/subscribe` accepte n'importe quelle URL, que le serveur appellera ensuite (SSRF, compte connecté requis) → M0.4
- [x] 🔒 Les routes API renvoient le message d'erreur brut de la base → M0.4
- [x] 🔒 Aucun en-tête de sécurité configuré (CSP, anti-iframe, HSTS…) → M0.4
- [x] 🔒 Supabase local : inscription ouverte, mot de passe de 6 caractères, changement sans ré-authentification → M0.3
- [x] 🔒 Textes sans longueur maximale (notes, journal, corps des rappels), `journal_entries.mood` sans contrainte → M0.3
- [x] `default current_date` (UTC) sur trois tables → M0.3
- [x] Le dispatch avance `next_fire_at` avant l'envoi et ignore l'erreur de lecture des abonnements : un rappel peut être perdu sans trace → M5.2 (erreur journalisée et réponse 500 ; envois passagers retentés dans le passage)

**Design et accessibilité** (contrastes calculés sur les tokens actuels)

- [x] Focus `ring` sur `background` : 1,67 (Clair de lune) et 1,71 (Jardin enchanté), minimum 3 → M0.5
- [x] `muted-foreground` sur `sky` : 3,99 et 3,56, minimum 4,5 → M0.5
- [x] Nuit étoilée : `foreground` sur `gold` 1,45 et sur `lavender` 2,46, il manque des tokens `*-foreground` → M0.5
- [x] `body` ajoute les marges de safe area : les en-têtes illustrés ne peuvent pas monter sous la barre d'état → M0.5
- [x] Les maquettes ne montrent que 5 météos, le PRD en prévoit 6 (« Orage ») → M1.3

**Outillage**

- [x] `supabase/.temp/` est versionné, SVG de démonstration inutiles, `@types/node` 20 pour Node 24 → M0.1

---

# V1 : le cœur

## M0 · Fondations

### M0.1 · Dépôt, CI et hygiène — `chore/repo-foundations`

- [x] GitHub Actions : lint, format, types, tests et build en jobs parallèles, sur chaque PR
- [x] 🔒 Actions épinglées par SHA, `permissions: contents: read`, `pnpm audit` et détection de secrets
- [x] Dependabot (npm et actions), groupé et hebdomadaire
- [x] Modèle de PR : objectif, captures, checklist sécurité et design
- [ ] 🔒 Protection de `main` : PR et CI obligatoires, push forcé interdit. **Bloqué** : GitHub la réserve aux dépôts publics ou à l'offre Pro
- [x] Nettoyage : `supabase/.temp`, SVG de démonstration, `@types/node` 24

### M0.2 · Bibliothèque commune — `feat/core-lib`

- [x] 🧪 `lib/dates.ts` : `todayLocal`, `toLocalDate`, `weekDays`, `formatLongFr`, `isoDow`, `partOfDay` ; passage à minuit, heure d'été et d'hiver
- [x] 🧪 `lib/typography.ts` : `fr()` (espaces insécables, guillemets, apostrophes)
- [x] `lib/motion.ts` : presets de `DESIGN.md` § 9.2
- [x] 🧪 🔒 `lib/env.ts` et `lib/env.server.ts` : variables validées par Zod, secrets inaccessibles côté client
- [x] 🧪 🔒 `lib/actions.ts` : `ActionResult` et `authedAction(schema, handler)` (Zod → `getClaims()` → handler → erreur en français)

### M0.3 · Base de données durcie — `feat/db-hardening`

- [x] Supabase local opérationnel, `pnpm db:types` généré, clients typés avec `Database`
- [x] Migration : suppression des `default current_date`
- [x] 🔒 Migration : clés étrangères composites `(id, user_id)` sur les tables enfants
- [x] 🔒 Migration : longueurs maximales, `mood` contraint, `reminders.url` limité aux chemins internes
- [x] Migration : `habits.metric`, suppression de `water_glasses`, incrément atomique (aucun « +1 » perdu)
- [x] Migration : `routine_steps.description`, `routines.scheduled_time` et `days_of_week` (horaires affichés dans Planning et Paramètres)
- [x] 🔒 `config.jsonc` : e-mail confirmé obligatoire, 12 caractères minimum avec majuscule, minuscule et chiffre (D17), ré-authentification pour changer de mot de passe
- [x] 🧪 🔒 Migration : table des codes d'invitation et hook `before_user_created` qui refuse tout compte sans code valide, même en appelant l'API directement (D16)
- [x] 🧪 🔒 Tests pgTAP : une utilisatrice ne lit, ne modifie et ne référence jamais les lignes d'une autre, table par table ; `anon` n'a accès à rien ; exécutés dans la CI
- [x] `seed.sql` : utilisatrice de démo et 7 jours de données réalistes
- [x] `DATA_MODEL.md` à jour

### M0.4 · Sécurité applicative — `feat/app-security`

- [x] 🔒 En-têtes : CSP, `frame-ancestors 'none'`, HSTS, `nosniff`, `Referrer-Policy`, `Permissions-Policy`
- [x] 🔒 CSP compatible avec Cache Components : les nonces sont incompatibles avec le prérendu partiel (doc Next.js) ; nonces retenus, SRI écarté, compromis documenté (D20)
- [x] 🧪 🔒 `push/subscribe` : liste blanche des services push (Apple, Google, Mozilla, Microsoft), HTTPS, tailles bornées
- [x] 🧪 🔒 Service worker : seules les URL de même origine sont ouvertes
- [x] 🧪 🔒 Erreurs génériques côté client, logs serveur sans donnée personnelle
- [x] 🔒 Cookies de session : `httpOnly`, Supabase uniquement côté serveur (D21)

### M0.5 · Design system — `feat/design-system`

- [x] Tokens d'ombre, de verre, grain de papier et `*-foreground` manquants ; contrastes corrigés dans les 3 thèmes
- [x] 🧪 Test automatique des contrastes AA sur les paires de tokens
- [x] Safe areas retirées de `body` et gérées par `ScreenHeader` et chaque écran (`pt-safe-*`, `pb-safe-*`)
- [x] `BloomCard`, `SectionHeader`, `ScreenHeader`, `EmptyState` et squelettes
- [x] 🧪 `CheckCircle`, `ProgressRing`, `Counter`, `StarScale`, clavier et lecteur d'écran inclus
- [x] Icônes maison : lune, bougie, cristal, constellation, 6 météos
- [x] Illustrations : recadrage (bords de photo visibles sur `grimoire-livre` et `jardin-fleurs`), 2 tailles, WebP et AVIF, `public/illustrations/`
- [x] Page `/dev/kit`, absente de la production

### M0.6 · Authentification — `feat/auth`

- [x] `/connexion` : maquette, erreurs en français, compatible avec le gestionnaire de mots de passe iOS
- [x] `/inscription` : prénom, e-mail, mot de passe avec robustesse, confirmation, code d'invitation, consentement
- [x] `/inscription/verification` : « Vérifie ton e-mail », renvoi limité dans le temps
- [x] 🧪 🔒 Code d'invitation refusé ou expiré : message clair, protection anti-robots
- [x] Première version de la politique de confidentialité, liée depuis l'inscription
- [x] `/mot-de-passe` et `/mot-de-passe/nouveau`, avec le message de retour vers l'app installée
- [x] 🧪 🔒 Réponse identique que l'e-mail existe ou non, limitation des tentatives vérifiée
- [x] 🧪 🔒 Redirection du proxy vers `/connexion`, revérification côté serveur dans `(app)`, aucune redirection ouverte
- [x] 🔒 Déconnexion : feuille de confirmation, caches locaux vidés

### M0.7 · Coquille de l'app — `feat/app-shell`

- [x] `TabBar` mobile flottante et `Sidebar` desktop, état actif conforme
- [x] Route group `(app)`, pages « bientôt » soignées pour Journal et Grimoire
- [x] `error.tsx`, `not-found.tsx`, `global-error.tsx`, page hors ligne et toasts aux couleurs de Bloom
- [x] Thème synchronisé avec `profiles.theme`, sans flash, `theme-color` suivi
- [x] Icônes et écran de lancement iOS définitifs
- [x] 🧪 Playwright : connexion, navigation et déconnexion à 393 px et 1280 px, avec audit axe

**Définition de terminé** : connexion avec le compte de démo, navigation mobile et desktop, kit correct dans les 3 thèmes, tests RLS verts, CI verte.

## M1 · Aujourd'hui (F1)

### M1.1 · Lune — `feat/moon`

- [x] 🧪 `lib/moon.ts` : 8 phases, illumination, signe, prochaines nouvelle et pleine lune, sur des dates connues
- [x] `MoonPhase` : dessin SVG exact de la phase, libellé accessible
- [x] Carte « La lune ce soir » : phase, signe, part éclairée, une phrase par phase

### M1.2 · En-tête et structure — `feat/today-header`

- [x] Salutation selon l'heure, date longue, illustration du moment, avatar
- [x] Squelettes par carte, sans décalage de mise en page
- [x] 🧪 Page relue au retour dans l'app : salutation, date et lune toujours à jour

### M1.3 · Météo intérieure — `feat/mood`

- [x] 🧪 `setMood` : enregistrement, remplacement, retour en arrière en cas d'erreur
- [x] `MoodWeatherPicker` : 6 météos, seule l'icône active est animée, utilisable au clavier

### M1.4 · Priorités, routine et habitudes — `feat/today-cards`

- [x] « Mes 3 priorités », cochables avec l'animation du catalogue
- [x] Routine du moment : progression et « Reprendre »
- [x] 🧪 `HabitChip` : tap = +1 atomique, appui long = détail, alternative au clavier
- [x] États vides conformes à `CONTENT.md`

### M1.5 · Desktop — `feat/today-desktop`

- [x] Grille bento et planning du jour à droite

### M1.6 · Météo du ciel — `feat/sky-weather` (D25)

- [x] 🔒 Migration : ville facultative et position arrondie dans le profil
- [x] 🔒 Choix de la ville dans « Mon espace », sans GPS ; effacer la ville coupe la météo
- [x] 🧪 🔒 Lecture d'Open-Meteo par le serveur : délai maximal court, réponse validée par Zod, cache partagé par position arrondie
- [x] Une ligne de texte dans l'en-tête (« 8° · ciel voilé »), absente en cas de panne
- [x] 🧪 Carte de la lune : ciel dégagé ou couvert ce soir
- [x] Mention de la source, et service ajouté à la politique de confidentialité

**Définition de terminé** : conforme à la maquette, actions express en 2 taps au plus, 60 fps 📱.

## M2 · Planning, tâches et ajout rapide (F2, F5)

### M2.1 · Domaine tâches — `feat/tasks`

- [x] 🧪 🔒 Schémas, requêtes et actions : créer, modifier, cocher, déplacer (par la date), supprimer
- [x] Formulaire en feuille : titre, notes, date, heure, prioritaire (3 par jour au plus)
- [x] Suppression annulable pendant 5 s

### M2.2 · Vues — `feat/planning`

- [x] 🧪 Vue Jour : tâches, routines planifiées et rappels fusionnés et triés
- [x] Vue Semaine avec glyphe lunaire, section « À planifier »
- [x] Glisser pour cocher ou supprimer, et boutons équivalents
- [x] 🧪 🔒 Réordonner les tâches sans horaire, au doigt et au clavier

### M2.3 · Ajout rapide — `feat/quick-add`

- [x] `QuickAddSheet` : 6 tuiles, verre d'eau et humeur sans quitter la feuille
- [x] « Qu'as-tu en tête ? » crée une tâche sans date
- [x] 📱 Clavier iOS : le champ reste visible

**Définition de terminé** : une journée complète se planifie depuis l'iPhone, une suppression par erreur s'annule.

## M3 · Routines (F3)

### M3.1 · Domaine et écrans — `feat/routines`

- [x] 🧪 🔒 CRUD des routines et étapes (description, durée), réordonnancement au doigt et au clavier
- [x] 🧪 `seedDefaults` idempotente : routines et habitudes de `CONTENT.md` § 5
- [x] Écran « Mes routines », modèles à découvrir, création et édition

### M3.2 · Lecteur — `feat/routine-player`

- [x] 🧪 Lecteur plein écran : étape, durée, « Passer », « Terminé », reprise après fermeture
- [x] 📱 Minuteur exact au retour de veille, écran maintenu allumé si possible
- [x] Écran de fin de routine

**Définition de terminé** : une routine se joue, s'interrompt et se reprend sans perdre la progression.

## M4 · Habitudes et suivi (F4)

### M4.1 · Domaine — `feat/habits`

- [x] 🧪 🔒 CRUD et archivage, formulaire (icône, couleur, objectif, unité, jours)
- [x] 🧪 Séries et taux de réussite : jours inactifs, journée en cours, objectif modifié

### M4.2 · Mon suivi — `feat/tracking`

- [x] Hydratation (carafe), Sommeil, Énergie ; carte Sport alimentée par l'habitude en V1 (marqueur `metric = 'sport'`)
- [x] Vues Jour, Semaine et Mois, avec flèches précédent/suivant, constellation de série
- [x] Graphiques SVG maison avec résumé textuel
- [x] 🧪 Calculs des périodes et résumés, actions sommeil/énergie (dates refusées), cartes, parcours e2e + axe

**Définition de terminé** : les chiffres affichés correspondent aux données de démo, vérifiés par les tests.

## M5 · Rappels et notifications (F6)

### M5.1 · Domaine — `feat/reminders` ⚖️ A6

- [x] Migration : `source_type`, `source_id`, rappels par intervalle dans une plage horaire
- [x] 🧪 🔒 CRUD : ponctuel, récurrent, lié à une routine, une habitude ou une tâche, nettoyé avec sa source
- [x] 🧪 pgTAP de `next_occurrence` : fuseaux, changements d'heure, intervalles
- [x] Tuile « Rappel » de l'ajout rapide (rappel libre) et section « Me le rappeler » dans les routines, habitudes et tâches ; la liste complète arrive avec Paramètres (M6)

### M5.2 · Envoi fiable — `feat/push-delivery`

- [x] 🧪 Appareil partagé : l'abonnement push passe au compte connecté (`endpoint` est unique, l'upsert actuel échouerait)
- [x] 🧪 Erreurs journalisées, échecs temporaires retentés, abonnements expirés supprimés
- [x] 🧪 🔒 Contenu borné et sans donnée intime
- [x] 🔒 Notification de test : route authentifiée et limitée

### M5.3 · Onboarding — `feat/onboarding`

- [x] 📱 Installation en 3 étapes selon la version d'iOS (Safari 26, Safari 17–18, autres navigateurs), fermable 3 jours
- [x] « Activer mes rappels » dans le clic, refus expliqué avec douceur ; rappels de départ (routine du matin, eau), carte sur Aujourd'hui et notification d'essai
- [ ] 📱 De bout en bout : réception app fermée, tap vers le bon écran (à vérifier sur un vrai iPhone, depuis la preview Vercel)

**Définition de terminé** : les rappels arrivent à ± 1 min sur un vrai iPhone, app fermée.

## M6 · Profil et paramètres (F14)

### M6.1 · Profil et réglages — `feat/settings`

- [x] Profil, statistiques, prénom, fuseau, horaires des routines, rappels
- [x] 🧪 🔒 Changement de mot de passe et d'e-mail avec ré-authentification
- [x] Page Confidentialité exacte et en français

### M6.2 · Droits sur les données — `feat/data-rights`

- [x] 🧪 🔒 Export JSON complet (avancé de la V2 à la V1 : seule copie dont l'utilisatrice dispose)
- [x] 🧪 🔒 Suppression du compte : mot de passe revérifié, mot de confirmation, seul usage admin autorisé hors tâches système

**Définition de terminé** : tous les réglages affichés fonctionnent, export et suppression testés.

## M7 · Lancement V1

### M7.1 · Qualité — `chore/v1-quality`

- [ ] Audit d'accessibilité : axe, clavier, zoom 200 % et animations réduites sont vérifiés sur tous les écrans (M19.3) ; **reste VoiceOver** 📱
- [ ] Performance : LCP < 2,5 s, INP < 200 ms, CLS < 0,05, Lighthouse mobile ≥ 90, budget JS par route. Mesuré sur un téléphone simulé (M19.3) ; **reste un vrai iPhone** 📱
- [x] 🔒 Revue de sécurité : actions, routes, RLS, en-têtes, secrets, dépendances (`docs/SECURITY.md`)

### M7.2 · Production — `chore/production` ⚖️ A8, A9

- [x] Supabase en Europe, migrations appliquées, advisors de sécurité sans alerte
- [x] 🔒 Nom de domaine acheté, SMTP configuré et domaine vérifié, URL de redirection limitées au domaine
- [x] 🔒 Limitation des tentatives commune à toutes les instances, ou transmission de l'IP à Supabase Auth (D22)
- [x] 🔒 Politique de confidentialité : nom du responsable, adresse de contact et hébergeurs définitifs
- [x] 🔒 Vercel : secrets par environnement, previews protégées et reliées à une base distincte
- [x] pg_cron actif, alerte si le dispatch cesse de répondre
- [x] 🔒 Sauvegarde chiffrée automatique et **restauration testée**
- [ ] 📱 Compte de Laëthitia, installation, une semaine d'usage, retours transformés en tâches

**Définition de terminé** : Laëthitia utilise Bloom chaque jour, les rappels arrivent, une restauration a réussi.

---

# V2 : la vie

Les sous-lots seront détaillés à l'ouverture de chaque jalon, après les retours de la V1.

## M8 · Journal (F7)

- [x] **M8.1** 🔒 Domaine : types d'entrée, contenu structuré (gratitude en 3 champs), favoris
- [x] **M8.2** 🧪 Éditeur « page de carnet » : sauvegarde automatique à 800 ms, brouillon conservé hors connexion
- [x] **M8.3** 🧪 Flux filtrable, calendrier de la météo intérieure, recherche plein texte en français
- [x] **M8.4** 🔒 🧪 Photos : espace privé, 6 par page, sans métadonnées, visionneuse, annulation, export ⚖️ A5
- [x] **M8.5** 🔒 📱 Verrouillage par Face ID (WebAuthn) avec solution de secours ⚖️ A4
  - [x] Verrou du journal par mot de passe, refermé après 5 minutes hors de l'app (D44)
  - [x] Ouverture par Face ID ou empreinte (D45)
- [x] **M8.6** « Note au journal » dans l'ajout rapide
- [x] **M8.7** 🔒 🧪 Sauvegarde chiffrée des photos chaque nuit, restauration répétée à chaque PR (D42)
- [x] **M8.8** 🧪 Mots-clés : 5 par page, suggestions, recherche et export ⚖️ A5

## M9 · Jardin, bilan et Sunday Reset (F8)

- [x] **M9.1** 🧪 Règle des 80 %, jours sans habitude compris (D46)
- [x] **M9.2** `BloomGarden` : 7 fleurs, éclosions, jamais fanées
- [x] **M9.3** 🔒 🧪 Bilan hebdomadaire « page de grimoire », export image sans service tiers (D47)
- [x] **M9.4** 🔒 🧪 Sunday Reset guidé : bilan, semaine à venir et intentions dans le lecteur de routine (D48)

## M10 · Thèmes (F9)

- [x] **M10.1** 🧪 Jardin enchanté et Nuit étoilée sur tous les écrans, contrastes vérifiés
- [x] **M10.2** Illustrations par thème : dix aquarelles de nuit, carte du jardin propre à chaque thème
- [x] **M10.3** 🧪 Sélecteur avec aperçus, fondu croisé, nuit automatique de 21 h à 6 h

## M11 · Univers (F10)

- [x] **M11.1** 🔒 🧪 `universes` et `universe_items`, RLS et tests
- [x] **M11.2** Écran « Mes univers » : créer, renommer, supprimer, accent
- [x] **M11.3** Page d'un univers : routines, habitudes et inspirations

## M12 · Inspiration (F11)

- [x] **M12.1** 🔒 🧪 Bucket privé, compte vérifié à chaque image (sans URL signée, D51), type réel et taille contrôlés
- [x] **M12.2** 🔒 📱 Import photothèque et appareil photo : HEIC converti par l'iPhone, réduction à 1 600 px, métadonnées GPS supprimées ; export, suppression du compte et sauvegarde
- [x] **M12.3** Citations, favoris, rangement dans les univers, alerte quand la place vient à manquer
- [x] **M12.4** Menu d'appui long et équivalent accessible
- [x] **M12.5** Inspirations sur la page et la carte d'un univers, image en couverture

## M13 · Sport et maison (F12)

- [x] **M13.1** 🧪 Séances, détail facultatif exercices × séries × charge, carte Sport du suivi
- [x] **M13.2** 🧪 Repas de la semaine et recettes favorites
- [x] **M13.3** 🧪 Courses par rayon, ajout depuis un repas
- [x] **M13.4** 🧪 Ménage récurrent, relié au Sunday Reset

## M14 · Hors ligne

- [x] **M14.1** 🔒 🧪 Aujourd'hui et les courses lisibles hors connexion, cache vidé à la déconnexion
- [x] **M14.2** 🧪 📱 File d'attente des actions express et des courses cochées, sans doublon au retour du réseau

---

# V3 : la magie

## M15 · Grimoire (F13)

- [x] **M15.1** 🧪 MDX, frontmatter validé au build ; précautions manquantes = build en échec
- [x] **M15.2** Accueil, 7 rubriques, recherche insensible aux accents
- [x] **M15.3** Fiche, `<Tradition>`, `<Precautions>`, `<Correspondances>`
- [x] **M15.4** 🔒 🧪 Favoris et notes personnelles (D59)
- [x] **M15.5** Rédaction et relecture, une PR par rubrique (48 fiches, D58)
  - [x] Pierres et cristaux (12)
  - [x] Plantes et herboristerie (12)
  - [x] Rituels et intentions (8)
  - [x] Nature et saisons (8)
  - [x] Magie et folklore (8)

## M16 · Lune

- [x] **M16.1** 🧪 Page Lune et calendrier mensuel : la lune du soir en grand, chaque jour du mois à toucher, prochaines nouvelle et pleine lune, rituel suggéré (D64)
- [x] **M16.2** 🧪 Rituels de nouvelle et pleine lune, joués étape par étape depuis leur fiche, puis une page de journal proposée (D65)
- [x] **M16.3** 🔒 🧪 Rappels de nouvelle et de pleine lune : deux interrupteurs, une heure commune, dates en base jusqu'à fin 2050 (D66) ⚖️ A6

## M17 · Tarot du jour

- [x] **M17.1** 🧪 22 arcanes majeurs : illustrations originales et textes introspectifs, dans un chapitre du grimoire (D67)
- [x] **M17.2** 🔒 🧪 Tirage stable sur la journée, décidé par la base, avec le retournement 3D de la carte (D68)
- [x] **M17.3** 🧪 Écrire sur sa carte : une page de journal par tirage, avec son nom et sa question (D69)

## M18 · Astrologie

- [x] **M18.1** 🧪 Les 12 signes : chapitre « Astrologie » du grimoire (D70)
  - [x] 🎨 Leurs 12 aquarelles (prompt 8 de `prompts-grimoire.md`)
- [x] **M18.2** 🧪 Le ciel du moment : dans quel signe se trouvent les sept astres visibles à l'œil nu (D71)
- [x] **M18.3** 🔒 Mon signe : date de naissance facultative, effaçable à tout moment (D72)
- Thème natal (date, heure et lieu de naissance) : repoussé après la V3 (Q3)

## M19 · Finitions

- [x] **M19.1** `CandleTimer` animé (D73)
- [x] **M19.2a** 📱 Pages qui tournent, « Page précédente » et « Page suivante » (D74)
- [x] **M19.2b** 📱 Ambiances avancées (D75) ; la fluidité se mesure en M19.3
- [x] **M19.3** Audit final : sécurité, accessibilité, performance (D76)

---

## Définition de « fait » (à vérifier dans chaque PR)

- Conforme à la maquette à 393 px, correct à 360 px et sur desktop
- Les 3 thèmes fonctionnent, aucune couleur en dur
- États vide, chargement et erreur soignés, animations réduites respectées
- 🔒 Auth revérifiée, entrées validées par Zod, RLS testée pour toute nouvelle table, aucun secret ni donnée intime dans les logs
- `pnpm check` et `pnpm build` verts, tests ajoutés, documentation et cases à jour

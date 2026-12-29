# Bloom — Product Requirements Document

> Version 1.0 · décembre 2026 · Statut : validé pour la V1, V2 et V3 à affiner

## 1. Vision

Bloom est une application personnelle qui aide Laëthitia à **organiser sa vie**, **adopter de bonnes habitudes** et **prendre soin de son bien-être**, dans un univers **immersif, féerique et esthétique**.

C'est un mélange de **planner lifestyle**, de **journal magique** et de **grimoire enchanté**. L'app doit être **aussi belle que pratique** : la magie sert l'usage, elle ne le ralentit jamais.

> « Une application qui m'aide à organiser ma vie tout en explorant mes passions. »

## 2. Utilisatrice

**Laëthitia**, première utilisatrice et référence pour tous les choix. D'autres personnes pourront créer leur espace, entièrement isolé du sien.
- **Appareils** : iPhone 16 ou 17, avec Bloom installée sur l'écran d'accueil (usage principal, plusieurs fois par jour). Ordinateur en usage secondaire (planification, journal, lecture du grimoire).
- **Univers** : Clean Girl, Gym Girl, Wellness, magie, nature, cottagecore, ésotérisme (cristaux, lune, astrologie, tarot, plantes).
- **Deux usages** à servir :
  - **Express** (5 à 30 s) : cocher une habitude, noter un verre d'eau, noter son humeur, voir sa journée.
  - **Contemplatif** (5 à 20 min) : écrire dans son journal, faire sa routine du soir, lire le grimoire, préparer sa semaine.

## 3. Objectifs et indicateurs

| Objectif | Indicateur |
|---|---|
| Usage quotidien naturel | Ouverte au moins 2 fois par jour, 5 jours sur 7 |
| Actions express sans friction | Cocher une habitude, noter un verre d'eau ou une humeur : **≤ 2 taps, < 2 s** |
| Rappels fiables | Notification reçue à ± 1 min de l'heure prévue |
| Sensation premium | Aucune saccade (60 fps sur iPhone), INP < 200 ms, LCP < 2,5 s en 4G |
| Confiance | Données privées, chiffrées en transit, hébergées en Europe, exportables |

## 4. Principes produit

1. **La beauté au service de l'usage.** La magie vit dans les fonds, les illustrations, la lumière et les transitions. Les contrôles restent nets et évidents.
2. **La règle des 2 secondes.** Toute action quotidienne fréquente se fait en 2 taps au plus.
3. **Jamais culpabilisant.** Pas de compteur rouge, pas de « tu as raté ». Une série cassée se dit avec douceur, et le jardin ne fane pas.
4. **Privé par défaut.** Le journal, l'humeur et le sommeil sont intimes : rien n'est partagé, rien n'est loggé.
5. **Personnalisable sans être compliqué.** Des valeurs par défaut belles et utiles, que l'on peut modifier ensuite.
6. **Calme.** Peu de notifications, des animations douces, aucune surcharge d'information.

## 5. Glossaire

| Terme | Définition |
|---|---|
| **Tâche** | Action ponctuelle, avec date facultative (« Appeler la banque »). Peut être marquée prioritaire. |
| **Habitude** | Action récurrente qu'on coche, avec objectif quotidien (« Boire 8 verres », « Lire 10 min »). Elle produit une série. |
| **Routine** | Suite ordonnée d'étapes à un moment donné (routine du soir : démaquillage → sérum → lecture). On la « joue » étape par étape. |
| **Rituel** | Routine à dimension spirituelle (pleine lune, intention). Techniquement, c'est une routine. |
| **Météo intérieure** | Humeur du jour exprimée en météo : soleil, éclaircie, nuageux, pluie, orage, arc-en-ciel. |
| **Univers** | Espace thématique (Gym Girl, Wellness…) qui regroupe routines, conseils, inspirations et une couleur d'accent. |
| **Jardin Bloom** | Illustration qui fleurit au fil de la semaine selon les habitudes tenues. |
| **Grimoire** | Bibliothèque de fiches (cristaux, plantes, astrologie, rituels…) et outils spirituels (lune, tarot). |

## 6. Périmètre par version

| Version | Contenu | Objectif |
|---|---|---|
| **V1, le cœur** | Socle (auth, thème Clair de lune, navigation, PWA installable), Aujourd'hui, Planning et tâches, Ajout rapide, Routines, Habitudes et suivi (eau, sommeil, énergie, humeur), Rappels push | Utilisable au quotidien sur son iPhone |
| **V2, la vie** | Journal unifié, Jardin Bloom, bilan hebdo, Sunday Reset, thèmes Jardin enchanté et Nuit étoilée, Univers, Inspiration et moodboards, sport détaillé, maison (repas, courses, ménage), export des données | Couvrir tout le quotidien |
| **V3, la magie** | Grimoire (7 rubriques), page Lune, rituels lunaires, tarot du jour, astrologie avancée, minuteur bougie, animations d'ambiance avancées | L'expérience enchantée complète |

## 7. Fonctionnalités détaillées

Format : **user stories** puis **critères d'acceptation (CA)**. Les identifiants (F1, F2…) sont repris dans `ROADMAP.md`.

### F0 — Socle *(V1)*

**Stories**
- Je me connecte une fois avec mon e-mail et mon mot de passe, puis je reste connectée.
- À la première ouverture dans Safari, on m'explique comment installer Bloom sur mon écran d'accueil.
- Je navigue entre les sections principales en un tap.

**CA**
- L'auth se fait par e-mail + mot de passe, avec une session persistante (refresh automatique via le proxy).
- Écrans `/inscription` et `/inscription/verification` conformes aux maquettes : **code d'invitation obligatoire**, et compte utilisable seulement une fois l'**e-mail confirmé**.
- Mot de passe : 12 caractères minimum, avec au moins 1 majuscule, 1 minuscule et 1 chiffre.
- Écran `/connexion` soigné, avec messages d'erreur en français et lien « Mot de passe oublié ».
- Si Bloom est ouverte dans Safari iOS hors mode installé, un **onboarding d'installation** en 3 étapes illustrées s'affiche. Il peut être fermé et revient plus tard.
- **Navigation mobile** : barre d'onglets flottante (Aujourd'hui · Planning · ＋ · Journal · Grimoire). En V1, Journal et Grimoire affichent un état « bientôt » élégant.
- **Navigation desktop** (≥ 1024 px) : sidebar en « table des matières ».
- Le thème choisi est appliqué sans flash et synchronisé avec `profiles.theme`.
- Chaque segment a des états loading (squelettes), erreur (message doux + réessayer) et vide (illustration + action).

### F1 — Aujourd'hui *(V1)*

**Stories**
- En ouvrant Bloom, je vois ma journée en un coup d'œil : salutation, priorités, routine en cours, habitudes, humeur, lune.
- Je note ma météo intérieure en un tap.

**CA**
- Salutation selon l'heure (textes de `CONTENT.md` § 3) avec le prénom, la date longue en français et l'illustration du moment (matin, journée, soir).
- **Météo intérieure** : 6 icônes ; un tap enregistre (upsert sur `daily_checkins`) ; un second tap sur une autre icône remplace le choix.
- **Lune** : phase du jour (nom + illustration), calculée localement (`astronomy-engine`).
- **Météo du ciel** *(facultative)* : température et état du ciel en une ligne de texte, pour la ville choisie. Jamais d'icônes, pour ne pas la confondre avec la météo intérieure.
- **Mes priorités** : jusqu'à 3 tâches du jour marquées prioritaires, cochables directement. Une quatrième est refusée, avec un message doux.
- **Routine du moment** : la routine du matin de 5 h à 12 h, celle du soir après 18 h, avec progression et bouton « Reprendre ».
- **Habitudes du jour** : rangée de pastilles avec progression (ex. 3/8 verres). Un tap ajoute +1 et propose « Annuler », un appui long ouvre le détail pour corriger.
- Mise à jour **optimiste** : le retour visuel est immédiat, avec rollback et toast en cas d'erreur.

### F2 — Planning et tâches *(V1)*

**Stories**
- Je vois ma journée et ma semaine, je crée, modifie, déplace et coche mes tâches.

**CA**
- Vue **Jour** (timeline) et vue **Semaine** (bande de 7 jours avec un glyphe de phase lunaire sous chaque date).
- Une tâche a un titre (obligatoire, ≤ 200 caractères), des notes, une date, une heure, une option « prioritaire » et un rappel facultatif.
- Les tâches sans date apparaissent dans « À planifier ».
- Glisser pour cocher ou supprimer (avec annulation possible pendant 5 s via un toast).
- Les routines planifiées et les rappels apparaissent dans la timeline avec leur couleur d'accent.

### F3 — Routines *(V1)*

**Stories**
- J'ai des routines (matin, soir, sport, skincare, Sunday Reset) préremplies que je peux modifier.
- Je lance une routine et je la suis étape par étape.

**CA**
- 5 **modèles** sont proposés à la création du compte (voir `docs/CONTENT.md` § Modèles de routines).
- CRUD des routines et des étapes, avec réordonnancement par glisser-déposer.
- **Lecteur de routine** plein écran : étape courante, durée, boutons « Passer » et « Terminé ». En V1 la progression s'affiche en points ; en V3, un minuteur bougie animé s'ajoute.
- La progression du jour est enregistrée (`routine_completions`) et reprise si l'app est fermée.

### F4 — Habitudes et suivi *(V1)*

**Stories**
- Je crée mes habitudes avec un objectif quotidien et je vois mes séries.
- Je suis mon eau, mon sommeil, mon énergie et mon humeur sur la semaine et le mois.

**CA**
- Une habitude a un nom, une icône, une couleur (token), un objectif par jour, une unité facultative et des jours actifs (tous les jours par défaut).
- La **série** compte les jours consécutifs où l'objectif est atteint, en ignorant les jours non actifs. Le calcul est une fonction pure testée.
- **Hydratation** : un compteur de verres avec +/−, objectif par défaut 8.
- **Sommeil** : durée saisie en heures et minutes, avec un graphique sur 7 jours.
- **Énergie** : échelle de 1 à 5 en étoiles.
- **Écran Mon suivi** : vues Jour, Semaine et Mois, avec des graphiques sobres (barres arrondies, sans grille chargée).

### F5 — Ajout rapide *(V1)*

**CA**
- Le bouton central ＋ ouvre une feuille avec : Tâche, Habitude (cocher), Verre d'eau, Humeur, Note au journal (V2), Rappel.
- « Verre d'eau » et « Humeur » s'exécutent **directement depuis la feuille**, sans écran intermédiaire.
- Un champ texte « Qu'as-tu en tête ? » crée une tâche sans date en un envoi.

### F6 — Rappels et notifications *(V1)*

**Stories**
- Je reçois une notification pour mes routines, mes habitudes et mes tâches, même app fermée.

**CA**
- Pendant l'onboarding (app installée), un écran explique les rappels. Le bouton « Activer mes rappels » déclenche la permission iOS dans le gestionnaire de clic.
- Un rappel est **ponctuel** (date et heure) ou **récurrent** (heure + jours de la semaine).
- Des rappels peuvent être attachés à une routine, une habitude ou une tâche.
- Les notifications ont un titre court et un corps doux (voir `docs/CONTENT.md`). Un tap ouvre l'écran concerné.
- Paramètres : liste des rappels, activation et désactivation, et un bouton « Envoyer une notification de test ».
- Les abonnements expirés sont nettoyés automatiquement.

### F7 — Journal *(V2)*

**CA**
- Un **journal unifié** avec des types d'entrée : note, humeur, gratitude, confiance, objectif, rêve, intention, tirage.
- Un titre facultatif, sur tous les types de page.
- Chaque type a son modèle d'écriture (par exemple gratitude = 3 champs numérotés).
- Le flux est filtrable par type, avec un calendrier mensuel de la météo intérieure.
- L'éditeur reproduit une page de carnet ancien, avec sauvegarde automatique (debounce 800 ms) et indicateur « Enregistré ».
- Favoris et recherche plein texte.
- Jusqu'à 5 mots-clés par page, avec des suggestions tirées du journal ; toucher un mot-clé montre toutes ses pages.
- Jusqu'à 6 photos par page, choisies dans la photothèque ou prises sur le moment, privées, réduites sur l'appareil et sans position GPS ; une photo retirée peut revenir.
- Un verrou facultatif : le journal demande le mot de passe du compte (puis Face ID), et se referme après 5 minutes hors de l'app.

### F8 — Jardin Bloom, bilan et Sunday Reset *(V2)*

**CA**
- **Jardin** : 7 emplacements (lundi → dimanche). Une fleur éclot quand au moins 80 % des habitudes actives du jour sont tenues, sinon elle reste en bouton. Elle ne fane jamais. Un jour sans habitude prévue est un jour de repos : le bouton reste fermé.
- **Bilan hebdo** : habitudes tenues, météo intérieure de chaque jour et celle qui revient le plus, moyennes d'énergie et de sommeil, plus 3 moments du journal. Il s'affiche sous forme de « page de grimoire » exportable en image, sans le journal. Toujours ouvert depuis le jardin, proposé sur Aujourd'hui le dimanche ; les semaines passées se relisent.
- **Sunday Reset** : mode guidé (bilan → ménage → repas → semaine à venir → intentions). C'est la routine du même nom, que je peux modifier : cinq de ses étapes montrent le bilan, le ménage du moment, les repas à prévoir, la semaine à préparer et un champ pour mes intentions, gardées dans le journal. Aujourd'hui la propose le dimanche, à commencer ou à reprendre ; une fois finie, le bilan prend sa place.

### F9 — Thèmes *(V2 ; Clair de lune dès la V1)*

**CA**
- Trois thèmes : Clair de lune (défaut), Jardin enchanté et Nuit étoilée. Le changement est instantané.
- Option « Thème nuit automatique » : passage en Nuit étoilée de 21 h à 6 h.
- Les illustrations ont une variante par thème.

### F10 — Univers *(V2)*

**CA**
- Les univers par défaut sont Clean Girl, Gym Girl, Wellness, Magie et Nature. On peut en créer, renommer et supprimer.
- Un univers regroupe des routines, des habitudes, des inspirations et une couleur d'accent.
- Un univers ne change pas le thème global, seulement l'accent de son propre espace (D50).

### F11 — Inspiration *(V2)*

**CA**
- Moodboards : on importe des images depuis la photothèque ou l'appareil photo (Supabase Storage, bucket privé) et on les range dans les univers, qui servent de collections (D51).
- Citations : on les écrit soi-même, elles s'affichent en cartes typographiques.
- Grille masonry ; un appui long ouvre un menu (favori, ranger dans un univers, mettre en couverture d'un univers, partager, supprimer).
- Les images sont réduites sur l'appareil avant envoi (≤ 1 600 px, JPEG), sans position GPS. 500 inspirations au plus par compte ; l'écran prévient à partir des 50 dernières places.

### F12 — Sport, maison *(V2)*

- **Sport** : séance = type (jambes, haut du corps, corps entier, cardio, étirements, autre), jour, durée, ressenti, note, et en option exercices × séries × répétitions × charge. Seul le type est obligatoire. Bloom rappelle la dernière fois qu'un exercice a été fait. Noter une séance coche l'habitude Sport du jour (D52).
- **Maison** (`/maison`) : repas, courses et ménage, ouverts depuis « Mon espace » et le menu de l'ordinateur.
- **Repas** : planning de la semaine, midi et soir, avec un texte libre ou une de ses recettes. Recettes : nom, ingrédients, préparation, favorite ; seul le nom est obligatoire (D53).
- **Courses** : liste cochable, groupée par rayon. Bloom propose le rayon d'après le nom, on peut le changer. Les ingrédients viennent d'une recette ou de tous les repas à venir de la semaine ; ceux qui sont déjà dans la liste sont signalés et pas cochés d'avance (D54).
- **Ménage** : tâches qui reviennent chaque semaine, toutes les 2 semaines, chaque mois ou tous les 3 mois. Quand une tâche revient, c'est « le moment », jamais un retard. On la coche dans Maison ou dans l'étape « Ménage express » du Sunday Reset ; elle n'apparaît pas sur Aujourd'hui. Quelques idées s'ajoutent d'un geste, rien n'est créé d'avance (D55).

### F13 — Grimoire *(V3)*

**CA**
- 7 rubriques : Rituels et intentions, Pierres et cristaux, Astrologie, Plantes et herboristerie, Magie et folklore, Journal spirituel (lien vers le journal), Nature et saisons.
- Un chapitre **Tarot** les complète : les 22 arcanes majeurs, tous lisibles dès le départ (D67).
- Un chapitre apparaît quand ses fiches sont écrites : jamais de « bientôt » (D58).
- Les fiches sont du contenu éditorial versionné dans le repo (voir `ARCHITECTURE.md`), avec recherche et favoris.
- **Chaque fiche distingue tradition et science.** Les fiches plantes et huiles essentielles ont un **bloc de précautions obligatoire** (voir `CONTENT.md`).
- **Page Lune** : phase, illumination, signe lunaire, prochaines nouvelle et pleine lune, calendrier mensuel, rituel suggéré.
- **Tarot du jour** : une carte tirée par jour, stable sur la journée, avec une animation de retournement. « Écrire » ouvre sa page de journal, une par tirage (D69).
- **Astrologie** : un chapitre de 12 signes, puis le ciel du moment et son propre signe. Pas d'horoscope. Le thème natal (date, heure et lieu de naissance) attendra (D70).

### F14 — Paramètres et données *(V1 partiel, complet en V2)*

**CA**
- Profil (prénom), thème, fuseau horaire, horaires des routines, rappels.
- **Export** de toutes ses données en JSON (V2).
- **Suppression du compte** avec double confirmation (V2).
- Page « Confidentialité » claire, en français.

## 8. Exigences non fonctionnelles

| Domaine | Exigence |
|---|---|
| **Compatibilité** | iOS 17+ Safari en mode installé (cible principale), Safari et Chrome desktop récents |
| **Performance** | LCP < 2,5 s (4G), INP < 200 ms, CLS < 0,05, animations à 60 fps sur iPhone ; JS client par route le plus léger possible |
| **Hors ligne** | V1 : page hors ligne élégante. V2 : Aujourd'hui et la liste de courses se lisent sans connexion, avec l'heure de leur dernière mise à jour (D56) ; humeur, eau, habitudes, sommeil, énergie, tâches et courses s'y notent, et partent au retour du réseau (D57) |
| **Sécurité** | RLS sur toutes les tables, secrets côté serveur uniquement, validation Zod de toutes les entrées, auth revérifiée dans chaque action |
| **Confidentialité** | Supabase en région Europe, aucun tracker ni analytics tiers, aucune donnée personnelle dans les logs, export et suppression possibles |
| **Accessibilité** | WCAG 2.2 AA : contraste, focus, labels, `prefers-reduced-motion` respecté |
| **Langue** | Français uniquement ; dates et nombres au format `fr-FR`, fuseau de l'utilisatrice |
| **Qualité** | `pnpm check` et `pnpm build` verts ; logique métier (dates, séries, lune, rappels) couverte par des tests |

## 9. Hors périmètre

- Publication sur l'App Store ou une app native.
- Multi-utilisatrices, partage, fonctions sociales.
- Synchronisation avec l'app Santé, les widgets iOS et les retours haptiques (impossibles en PWA).
- Conseils médicaux, diagnostics, prédictions présentées comme des faits.
- Paiement ou abonnement.

## 10. Questions ouvertes

| # | Question | Hypothèse actuelle |
|---|---|---|
| Q1 | La nouvelle palette bleue remplace-t-elle rose poudré et sauge, ou sont-ce deux thèmes ? | Deux thèmes ; **Clair de lune par défaut** |
| Q2 | Le contenu du grimoire est-il rédigé par Laëthitia, pré-rempli, ou les deux ? | Pré-rempli (rédigé avec relecture) + notes personnelles |
| Q3 | Astrologie : signes et lune seulement, ou thème natal complet ? | **Tranchée (D70)** : signes et lune en V3, thème natal plus tard |
| Q4 | Un univers change-t-il l'ambiance visuelle ? Peut-on en créer ? | Tranché (D50) : accent de couleur seulement ; création libre |
| Q5 | Sport : suivi détaillé (séries et charges) ou « séance faite » ? | Tranché (D52) : séance simple + détail facultatif |
| Q6 | Repas : recettes et génération de la liste de courses, ou listes simples ? | Tranché (D53) : planning simple, recettes facultatives, ajout choisi aux courses |
| Q7 | Inspiration : import Pinterest souhaité ? | Non, import depuis la photothèque seulement |
| Q8 | Le nom « Bloom » est-il définitif ? Y a-t-il une échéance ? | Oui ; pas d'échéance connue |
| Q9 | Style d'illustration définitif (aquarelle, gouache, trait fin) ? | Aquarelle, comme l'image de référence |

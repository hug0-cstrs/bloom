# Maquettes Stitch

Exporte ici chaque écran validé dans Google Stitch (WebP), en respectant **exactement** les noms ci-dessous. Claude Code s'appuie sur ces noms pour retrouver la maquette d'un écran.

Ces maquettes sont une **référence visuelle** (composition, hiérarchie, ambiance). Le code reste construit avec les tokens et composants de `docs/DESIGN.md` : ne copie jamais le HTML de Stitch tel quel.

## Écrans

### Authentification et compte

| Fichier | Écran | Route | Prompt Stitch |
|---|---|---|---|
| `connexion.webp` | Connexion (avec exemple d'erreur) | `/connexion` | 11 |
| `mot-de-passe-oublie.webp` | Mot de passe oublié + état « Regarde ta boîte mail » | `/mot-de-passe` | 11 |
| `inscription.webp` | Créer mon espace (code d'invitation, robustesse du mot de passe) | `/inscription` | 12 |
| `verification-email.webp` | Vérifie ton e-mail | `/inscription/verification` | 12 |
| `profil.webp` | Mon profil (stats, réglages, déconnexion) | `/profil` | 13 |
| `deconnexion.webp` | Feuille de confirmation de déconnexion | `/profil` (feuille) | 13 |
| `suppression-compte.webp` | Supprimer mon compte | `/profil/suppression` | 13 |

### Onboarding

| Fichier | Écran | Route | Prompt Stitch |
|---|---|---|---|
| `onboarding-installation.webp` | Installer Bloom sur l'écran d'accueil | `/bienvenue` | 8 |
| `onboarding-rappels.webp` | Activer les rappels | `/bienvenue/rappels` | 8 |

### Cœur de l'app (V1)

| Fichier | Écran | Route | Prompt Stitch |
|---|---|---|---|
| `aujourdhui.webp` | Aujourd'hui (mobile) | `/` | 1 |
| `aujourdhui-desktop.webp` | Aujourd'hui (desktop, sidebar) | `/` | 10 |
| `planning.webp` | Planning (jour / semaine) | `/planning` | 2 |
| `ajout-rapide.webp` | Feuille d'ajout rapide (＋) | feuille globale | 2 |
| `routines.webp` | Mes routines | `/routines` | 3 |
| `routine-lecture.webp` | Lecteur de routine (bougie) | `/routines/[id]/lecture` | 3 |
| `suivi.webp` | Mon suivi | `/suivi` | 4 |
| `parametres.webp` | Paramètres (thèmes, rappels…) | `/parametres` | 8 |

### V2

| Fichier | Écran | Route | Prompt Stitch |
|---|---|---|---|
| `jardin.webp` | Mon jardin Bloom | `/suivi/jardin` | 4 |
| `journal.webp` | Mon journal | `/journal` | 5 |
| `journal-entree.webp` | Nouvelle entrée | `/journal/nouvelle` | 5 |
| `univers.webp` | Mes univers | `/univers` | 7 |
| `inspiration.webp` | Inspiration (moodboards) | `/inspiration` | 7 |

### V3

| Fichier | Écran | Route | Prompt Stitch |
|---|---|---|---|
| `grimoire.webp` | Accueil du grimoire + tirage du jour | `/grimoire` | 6 |
| `grimoire-fiche.webp` | Fiche (ex. Améthyste) | `/grimoire/[rubrique]/[slug]` | 6 |
| `lune.webp` | Calendrier lunaire | `/grimoire/lune` | 6 |

### Thèmes

| Fichier | Contenu | Prompt Stitch |
|---|---|---|
| `theme-jardin-enchante.webp` | Écran Aujourd'hui en thème Jardin enchanté | 9 |
| `theme-nuit-etoilee.webp` | Écran Aujourd'hui en thème Nuit étoilée | 9 |

### Illustrations

`illustrations/signe-*.webp` : les 12 signes du zodiaque (écrans « Grimoire signs 1 » à « 3 », prompt 8 de `prompts-grimoire.md`).

`illustrations/tarot-*.webp` : les 22 arcanes du tarot (écrans « Grimoire tarot 1 » à « 4 », prompt 7 de `prompts-grimoire.md`).

`illustrations/` contient aussi les 23 planches du grimoire (pierres et plantes, écrans « Grimoire stones » et « Grimoire plants », prompts dans `prompts-grimoire.md`) ; le papier de la cornaline a été remis à la teinte des autres. On y trouve les 25 aquarelles extraites des maquettes (fichiers sources), et dix versions de nuit (`-nuit`, écrans « Night illustrations 1 » et « 2 », prompts dans `prompts-nuit.md`). Les versions optimisées vont dans `public/illustrations/` (lot M0.5).

`univers.webp` est rendu à partir de l'export HTML de Stitch (2026-12-22). Ses illustrations d'origine ne s'ouvrent qu'avec une session Stitch : elles sont remplacées par les aquarelles les plus proches du projet (skincare, sport, tasse, soir, fleurs). Seuls la mise en page et les textes font référence.

## Conventions

- **Nommage** : minuscules, sans accents, mots séparés par des tirets. Les variantes desktop prennent le suffixe `-desktop`.
- **Plusieurs états sur un même écran** (erreur, succès, vide) : ajoute un suffixe, par exemple `connexion-erreur.webp` ou `mot-de-passe-oublie-envoye.webp`.
- **Format** : WebP à 2x, rendu à 390 px (1280 px pour le desktop). Le HTML de Stitch n'est pas versionné.
- **Mise à jour d'une maquette** : remplace le fichier existant. L'historique est conservé par git.
- **Nouvel écran** : ajoute-le dans le tableau correspondant ci-dessus, dans le même commit.

## Notes pour Claude Code

- **Inscription** : la page `/inscription` sert à créer le compte de Laëthitia. Elle exige un **code d'invitation** valide (vérifié côté serveur). Sans code valide, aucun compte n'est créé.
- **Suppression du compte** : elle passe par une Server Action qui revérifie le mot de passe, puis supprime l'utilisatrice avec le client admin (`auth.admin.deleteUser`). Les données suivent grâce aux `on delete cascade`, et les fichiers du Storage sont supprimés explicitement. C'est la **seule** exception autorisée à la règle « pas de client admin dans un parcours utilisatrice ».
- **Profil et Paramètres** : `/profil` est le point d'entrée (avatar dans l'en-tête d'Aujourd'hui). Les réglages détaillés (thème, rappels, fuseau) restent dans `/parametres`, accessible depuis le profil.
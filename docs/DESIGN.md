# Bloom — Design system

> Référence visuelle de chaque écran : `docs/design/stitch/` (exports WebP de Google Stitch).
> Reproduis **la composition, la hiérarchie et l'ambiance** des maquettes, mais **avec les tokens et composants de ce document**. Ne copie jamais le HTML de Stitch tel quel.

## 1. Principes

1. **Lumineux, calme, luxueux.** Beaucoup d'air, peu d'éléments par écran, une hiérarchie évidente.
2. **La magie dans l'ambiance, la clarté dans les contrôles.** Aquarelles, lumière et particules vont en arrière-plan ; boutons, champs et listes restent nets et modernes.
3. **Un écran = une intention.** Chaque écran répond à une question (« Qu'est-ce que j'ai aujourd'hui ? », « Comment je me sens ? »).
4. **Chaque interaction répond.** Pas un tap sans retour visuel immédiat (< 100 ms).
5. **Jamais kitsch, jamais enfantin.** Les paillettes sont rares et précieuses.

## 2. Thèmes et tokens

Définis dans `src/app/globals.css`. Dans les composants, utilise **uniquement les classes de tokens**.

| Token (classe Tailwind) | Clair de lune *(défaut)* | Jardin enchanté | Nuit étoilée |
|---|---|---|---|
| `background` | `#F8F5EE` crème | `#FBF6EF` | `#141B2D` |
| `foreground` (encre) | `#1F2A44` | `#2F3B2F` forêt | `#F3EEE4` ivoire |
| `card` | `#FFFFFF` | `#FFFFFF` | `#1F2A44` |
| `primary` | `#1F2A44` | `#2F3B2F` | `#E3C48A` or bougie |
| `secondary` | `#E8E3F5` lavande | `#EBC8C4` rose poudré | `#2A3554` |
| `muted` / `muted-foreground` | `#EDF1F6` / `#4F5C7A` | `#F1EBE1` / `#4F5948` | `#232D47` / `#B8B3C9` |
| `accent` | `#C7DDF2` bleu ciel | `#B5C4A8` sauge | `#9C93C4` |
| `border` (décoratif) | `#E4E1DA` | `#E6DED0` | `#2E3A5C` |
| `input` (contour de champ, de case) | `#7B859D` | `#7F8777` | `#7F8AAB` |
| `ring` (focus) | `#557B99` | `#637857` | `#B3ABD6` |
| `destructive` | `#A94148` | `#A94148` | `#EE9498` |
| `sky` | `#C7DDF2` | `#E8DCC8` beige | `#2C3F5E` |
| `lavender` | `#E8E3F5` | `#E8E3F5` | `#37375F` |
| `mist` | `#A8C4D8` bleu brume | `#B5C4A8` | `#6F8AA6` |
| `gold` (réussite, séries) | `#E9B88A` pêche doré | `#D9A47A` miel | `#E3C48A` |
| `orchid` (magie, grimoire) | `#C9A0C8` | `#EBC8C4` | `#9C93C4` |

**Usages sémantiques**
- `gold` : réussite, habitude cochée, série, fleur éclose, bouton ＋.
- `orchid` : tout ce qui touche au grimoire, au rêve, à l'intention, et les mots-clés du journal (en aplat sur une page, en contour quand ils sont proposés).
- `sky` et `lavender` : fonds de cartes, dégradés d'en-tête. `foreground` et `muted-foreground` s'y lisent dans les 3 thèmes.
- `gold`, `orchid`, `mist` et `accent` sont des aplats : le texte posé dessus est en `text-gold-foreground`, `text-orchid-foreground`… Ne les utilise pas comme couleur de texte.
- Le **rouge n'existe pas** pour l'échec d'une habitude. `destructive` est réservé à la suppression.

**Matières** : `shadow-soft`, `shadow-float`, `bg-glass`, `bg-page` (dégradé d'écran du thème) et `bg-grain` (grain de papier). Le composant `PageBackdrop` pose les deux derniers.

**Variantes `dark:` et `garden:`** : elles s'appliquent à Nuit étoilée et à Jardin enchanté.

## 3. Typographie

| Rôle | Police | Taille / hauteur de ligne | Graisse |
|---|---|---|---|
| Display (salutation) | Fraunces (`font-display`) | 34 / 40 | 500, axe SOFT 50–100 |
| Titre d'écran | Fraunces | 28 / 34 | 500 |
| Titre de section | Fraunces | 22 / 28 | 500 |
| Titre de carte | Inter | 17 / 24 | 600 |
| Corps | Inter (`font-sans`) | 16 / 24 | 400 |
| Secondaire | Inter | 14 / 20 | 400, `text-muted-foreground` |
| Overline | Inter | 12 / 16, `uppercase tracking-[0.12em]` | 600 |
| Citation, journal | Fraunces *italic* | 18 / 28 | 400 |

- Classes prêtes : `type-display`, `type-title`, `type-section`, `type-overline`.
- `h1`–`h3` sont en Fraunces par défaut (`globals.css`).
- Les chiffres des compteurs sont en `tabular-nums`.
- Pas plus de 2 tailles de texte par carte.

## 4. Espacements, formes, profondeur

- **Grille de 8 pt.** Marges latérales mobiles : `px-5` (20 px). Espace entre cartes : `gap-4`. Entre sections : `gap-8`.
- **Rayons** : cartes `rounded-3xl` (24 px), feuilles `rounded-t-[32px]`, boutons et pastilles `rounded-full`, champs `rounded-2xl`.
- **Ombres** : uniquement `--shadow-soft` (cartes) et `--shadow-float` (barre d'onglets, ＋, feuilles). Jamais d'ombre dure.
- **Bordures** : 1 px `border-border`, souvent à 60 % d'opacité. Les cartes sur fond illustré n'ont pas de bordure, mais le verre.
- **Verre (frosted)** : `bg-[var(--glass)] backdrop-blur-xl`, utilisé pour la barre d'onglets, les feuilles et les cartes posées sur une illustration. **Maximum 3 surfaces en verre visibles à la fois** (coût GPU).

## 5. Mise en page

- **Mobile** (cible 393 × 852) : une colonne, contenu `max-w-[480px] mx-auto`. Safe areas : `pt-[env(safe-area-inset-top)]`, et barre d'onglets à `bottom: calc(env(safe-area-inset-bottom) + 12px)`.
- Le contenu a une marge basse suffisante pour ne jamais passer sous la barre d'onglets (`pb-32`).
- **Desktop** (≥ `lg`) : sidebar fixe de 264 px + contenu en grille bento de 12 colonnes, `max-w-6xl`. Sur Aujourd'hui, le planning du jour est dans la colonne de droite à partir de `xl`, sous les cartes entre `lg` et `xl`.
- **En-têtes d'écran** : illustration aquarelle en fond (hauteur 220–280 px sur mobile), avec un dégradé vers `background` en bas pour fondre le contenu.

## 6. Navigation

- **Barre d'onglets** (mobile, < `lg`) : flottante, en verre, pilule, détachée des bords (16 px).
  Elle contient : Aujourd'hui · Planning · **＋** · Journal · Grimoire.
  - L'onglet actif a une icône pleine encre, un label visible et un petit point lumineux `gold` dessous.
  - Le **＋** est un cercle de 56 px, surélevé de 12 px, `bg-gold`, avec un halo doux qui « respire » (animation d'ambiance).
- **Sidebar** (≥ `lg`) : façon « table des matières » d'un livre ancien. Logo en Fraunces + croissant, et un item actif avec fond `lavender` et un signet `gold`.
- Suivi, Routines, Univers, Inspiration et Paramètres sont accessibles depuis l'avatar (feuille « Mon espace ») sur mobile.

## 7. Composants Bloom (`src/components/bloom/`)

Ils sont créés au fil des jalons. **Réutilise avant de créer.** Catalogue interactif en développement : `http://localhost:3000/dev/kit` (absent de la production).

| Composant | Rôle |
|---|---|
| `AppShell` | Layout de `(app)` : fond, barre d'onglets ou sidebar, safe areas |
| `TabBar`, `Sidebar` | Navigation (voir § 6) |
| `ScreenHeader` | Titre Fraunces + sous-titre + illustration de fond + action à droite |
| `BloomCard` | Carte de base : `rounded-3xl`, `shadow-soft`, variantes `solid`, `glass` et `tinted` (sky, lavender, gold, orchid) |
| `SectionHeader` | Overline + titre + lien « Tout voir » |
| `BackLink` | Retour, dans l'`overline` de `ScreenHeader` |
| `SegmentNav` | Onglets en pilule qui changent d'adresse (2 ou 3) |
| `FormSheet` | Feuille du bas : titre, phrase, formulaire |
| `UndoNotice` | « … supprimé. » + « Annuler », avec `useRemoval` |
| `CheckRow` | Ligne de liste : case, nom, détail, crayon |
| `Fold` | Partie secondaire repliée derrière son titre |
| `QuickAddSheet` | Feuille du ＋ (shadcn `Drawer`) |
| `MoodWeatherPicker` | 6 icônes météo animées, sélection unique |
| `MoonPhase` | Illustration de la phase ; `still` pour les petites lunes d'un calendrier |
| `MonthGrid`, `MonthLink` | Mois en grille du lundi au dimanche, flèches vers le mois voisin |
| `PlayerFrame`, `PlayerEnd` | Lecture plein écran étape par étape (routine, rituel) : fermer, avancée en points, écran de fin |
| `HabitChip` | Pastille avec icône, label et progression (anneau ou remplissage) |
| `ProgressRing` | Anneau SVG animé |
| `CheckCircle` | Case ronde avec remplissage d'encre dorée et petits pétales |
| `Counter` | +/− avec chiffre animé (eau) |
| `StarScale` | Échelle 1–5 étoiles (énergie) |
| `EmptyState` | Illustration + phrase douce + action |
| `Skeleton*` | Un squelette par carte, à la même forme que la carte finale |
| `CandleTimer` | Bougie qui se consume pendant une étape chronométrée. Un décor : le temps reste écrit à côté |
| `BloomGarden` (`features/garden`) | Aquarelle de la semaine, 7 fleurs de trois espèces, papillons |

**Icônes** : `lucide-react` avec `strokeWidth={1.5}`, en 20–24 px. Les glyphes propres (lune, bougie, cristal, constellation) sont des SVG maison dans `components/bloom/icons/`.

## 8. Illustrations

- **Style** : aquarelle peinte à la main, lavis doux, trait d'encre délicat, grain de papier visible.
- **Motifs** : lunes et croissants, petites étoiles, fleurs sauvages, papillons, livres anciens ouverts, bougies, silhouettes de château dans la brume, prairies.
- **Originales uniquement** : aucun élément reconnaissable d'une œuvre existante. L'image de référence (clipart) **ne doit pas** être intégrée.
- **Fichiers** : sources dans `docs/design/stitch/illustrations/`. `node scripts/build-illustrations.mjs` les recadre et génère `public/illustrations/<nom>[-800].{avif,webp}`. Affiche-les avec `<Illustration name="…" />`.
- **En-têtes par thème** : `<ScreenHeader illustration="theme" />` lit le token `--header-image` de `globals.css`. Avec `moment`, l'image suit aussi l'heure (Aujourd'hui).
- **Avant les illustrations finales** : des placeholders élégants (dégradés de tokens + formes SVG simples), jamais de photo stock.
- **Version de nuit** : `<nom>-nuit` remplace `<nom>` en Nuit étoilée, sans rien demander : `Illustration` la choisit seule. Ajoute-la dès qu'une aquarelle a un fond de papier clair ; sinon, inscris l'aquarelle dans `DAYLIGHT` pour l'adoucir la nuit.
- **Image propre à un thème** : `themes={{ garden: "…", night: "…" }}` (carte « Mon jardin Bloom »).
- **Nouvelle image** : `node scripts/build-illustrations.mjs <nom>` ne refait que celle-ci. Prompts des versions de nuit : `docs/design/stitch/prompts-nuit.md` ; des pierres et des plantes : `prompts-grimoire.md`.

## 9. Motion

### 9.1 Règles

1. **Uniquement `transform` et `opacity`** (et `filter: blur` avec parcimonie). Jamais d'animation de `width`, `height`, `top` ou `box-shadow`.
2. **Ressorts, pas de durées linéaires** pour les interactions. Courbes d'easing pour les fondus.
3. **Courtes** : interactions ≤ 400 ms, transitions d'écran ≤ 350 ms. Seules les animations d'ambiance sont longues et en boucle.
4. **`prefers-reduced-motion` respecté** : `MotionConfig reducedMotion="user"` est déjà en place. Les boucles d'ambiance sont **désactivées** dans ce cas.
5. **Les animations d'ambiance sont en CSS** (`@keyframes`), en pause quand l'onglet est caché, et jamais plus de 2 simultanées par écran. Le halo du ＋ et l'icône de météo choisie, minuscules, ne comptent pas.
6. **Pas d'animation au premier rendu des données** répétées (pas de stagger sur une liste de 50 éléments : 8 premiers éléments maximum).

### 9.2 Presets (`src/lib/motion.ts`)

```ts
import type { Transition, Variants } from "motion/react";

export const spring = {
  tap:    { type: "spring", stiffness: 500, damping: 30, mass: 0.6 },   // pressions, coches
  ui:     { type: "spring", stiffness: 380, damping: 32 },               // éléments, cartes
  sheet:  { type: "spring", stiffness: 300, damping: 34 },               // feuilles, modales
  gentle: { type: "spring", stiffness: 160, damping: 22 },               // éclosions, jardin
} satisfies Record<string, Transition>;

export const ease = {
  soft: [0.22, 1, 0.36, 1],   // fondus, transitions d'écran
} as const;

export const fadeUp: Variants = {
  hidden: { opacity: 0, y: 8 },
  show:   { opacity: 1, y: 0, transition: { duration: 0.32, ease: ease.soft } },
};

export const stagger = (step = 0.04): Variants => ({
  hidden: {},
  show: { transition: { staggerChildren: step } },
});

export const pressable = { whileTap: { scale: 0.96 }, transition: spring.tap };
```

### 9.3 Catalogue des interactions

| Moment | Animation |
|---|---|
| **Arrivée sur un écran** | Fondu + translation de 8 px vers le haut (`fadeUp`), cartes en `stagger(0.04)` |
| **Tap sur un bouton ou une carte** | `scale 0.96` avec `spring.tap` |
| **Cocher une tâche ou une habitude** | Le cercle se remplit d'encre `gold` (scale 0 → 1 depuis le centre), coche tracée en `pathLength`, 4 à 6 petits pétales ou étincelles qui s'envolent et s'estompent (600 ms), puis la ligne se range doucement (`layout`) |
| **+1 verre d'eau** | Le niveau de la carafe monte (`scaleY` sur un calque masqué), le chiffre défile (`AnimatePresence` vertical) |
| **Météo intérieure** | Icône choisie : `scale 1.12` + halo, les autres passent à 50 % d'opacité. Chaque icône a une micro-boucle (nuage qui dérive, pluie, arc-en-ciel qui scintille), uniquement sur l'icône active |
| **Ouverture du ＋** | Le bouton tourne de 45°, la feuille monte avec `spring.sheet`, les tuiles arrivent en `stagger(0.03)`, et le fond se floute |
| **Feuilles et modales** | `spring.sheet`, fermeture au glissé vers le bas |
| **Progression (anneau)** | `pathLength` animé avec `spring.ui` |
| **Série / constellation** | Les étoiles s'allument une à une (stagger de 60 ms), avec un léger scintillement à l'arrivée |
| **Lune** | La partie éclairée glisse depuis le bord au chargement (`animate-moonlight`), 800 ms `ease.soft` |
| **Jardin Bloom** | Chaque bouton s'efface et sa fleur s'ouvre, une à une (`animate-bloom`, scale 0.6 → 1 + rotation 6° → 0) ; les papillons dérivent lentement (`animate-flutter`). En CSS : l'éclosion démarre dès l'affichage |
| **Pages du grimoire** | La page tourne autour du bord gauche (`PageTurn`) : `rotate` avec perspective + ombre de pli, 450 ms. Vers une fiche elle se lève, au retour elle retombe. Un lien tourne la page s'il porte `TURN_NEXT` ou `TURN_BACK` |
| **Carte de tarot** (V3) | Retournement 3D `rotateY 180°` avec `spring.gentle`, une fois l'image prête, puis un reflet balaie la carte. Animations réduites : un fondu. Le panneau du tirage garde les couleurs de Nuit étoilée dans les trois thèmes (`data-theme` local) |
| **Minuteur bougie** | La cire descend (`translateY` derrière la soucoupe, pour garder l'épaisseur du trait) avec le temps restant. Flamme vacillante (`animate-flicker`), figée en pause. À la fin, elle s'éteint dans un filet de fumée (`animate-smoke`), une seule fois |
| **Ambiance** | `Ambience` : étoiles qui scintillent (Nuit étoilée), pollen (Jardin enchanté) ou poussière de lumière (Clair de lune), en deux calques décalés. L'aquarelle de l'en-tête suit le défilement avec 24 px de retard (`data-parallax`, `animation-timeline` en CSS). Sur Aujourd'hui, l'accueil du grimoire, la Lune et les lecteurs seulement |
| **Changement de thème** | Fondu croisé de 300 ms (overlay), sans flash |

### 9.4 Performance

- Les éléments animés en boucle portent `will-change: transform` (et rien d'autre).
- Sur la liste, les animations `layout` sont réservées aux réordonnancements, pas au défilement.
- Vérifie à 60 fps sur iPhone (Safari Web Inspector › Timelines) avant de clore un jalon.

## 10. Accessibilité

- Contraste **AA** dans les 3 thèmes, vérifié par `src/lib/__tests__/contrast.test.ts`. Ajoute-y chaque nouvelle paire de tokens.
- Focus visible : contour global `ring` de 2 px (`globals.css`), jamais à opacité réduite. Jamais sous la barre d'onglets non plus (`scroll-padding-bottom`).
- Tout se fait au clavier : `pnpm test:audit` parcourt chaque écran avec Tab, aussi en 640 × 400 (un portable zoomé à 200 %).
- Les icônes météo, phases de lune et étoiles ont un **libellé textuel** (`aria-label`, ou texte `sr-only`).
- Les graphiques ont un résumé textuel (« 7 h 20 de sommeil en moyenne cette semaine »).
- Cibles tactiles ≥ 44 × 44 px, même pour les petites pastilles (zone de tap élargie). `StarScale` a besoin de 220 px de large pour y arriver : préfère la pleine largeur à la demi-carte pour la saisie.
- Aucune information transmise par la couleur seule.

## 11. Checklist visuelle (avant de clore une tâche)

- [ ] Conforme à la maquette Stitch (composition, hiérarchie, ambiance)
- [ ] Parfait à 393 px, correct à 360 px et sur desktop
- [ ] Beau dans les 3 thèmes (aucune couleur en dur)
- [ ] États vide, chargement et erreur soignés
- [ ] Interactions animées selon le catalogue, rien de saccadé
- [ ] `prefers-reduced-motion` : tout reste utilisable et lisible
- [ ] Contraste AA, focus visible, libellés présents

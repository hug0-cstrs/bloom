# Bloom — instructions pour Claude Code

Bloom est une **PWA lifestyle personnelle** : planner, journal magique et grimoire enchanté.
Elle est faite **d'abord pour Laëthitia**, mais d'autres personnes pourront créer leur compte : aucun prénom en dur, données strictement isolées. Elle s'utilise surtout sur **iPhone (app installée sur l'écran d'accueil)**, et aussi sur ordinateur.
Le niveau attendu est **premium** : belle, fluide, fiable. Chaque écran doit donner envie d'être ouvert.

## Documents de référence

Lis le document concerné **avant** de coder une fonctionnalité. Ne les charge pas tous à chaque fois.

| Document | Quand le lire |
|---|---|
| `docs/PRD.md` | Ce qu'on construit, pourquoi, critères d'acceptation |
| `docs/ROADMAP.md` | Ordre des chantiers, prochaine tâche à faire |
| `docs/ARCHITECTURE.md` | Structure du code, patterns obligatoires (lecture, mutation, auth, push) |
| `docs/DATA_MODEL.md` | Schéma de base, conventions, règles de migration |
| `docs/DESIGN.md` | Design system, thèmes, composants, **motion** |
| `docs/CONTENT.md` | Ton, textes de l'interface, règles du grimoire |
| `docs/OPERATIONS.md` | Production : pg_cron, alerte, sauvegarde, restauration |
| `docs/SECURITY.md` | Revue de sécurité, gardes en place, points restants |
| `docs/DECISIONS.md` | Décisions déjà prises : ne pas les remettre en cause sans me demander |
| `docs/design/stitch/` | Maquettes exportées de Stitch : la référence visuelle de chaque écran |

## Stack

Next.js 16 (App Router, Turbopack, React Compiler, **Cache Components activé**) · React 19 · TypeScript strict ·
Tailwind CSS v4 · shadcn/ui · Motion (`motion/react`) · TanStack Query · Zod 4 · date-fns ·
Supabase (Auth, Postgres, RLS, Storage) · Web Push (`web-push`) · Vitest · pnpm · Node 24.

## Commandes

```bash
pnpm dev                 # serveur de dev (http://localhost:3000)
pnpm check               # lint + typecheck + tests → doit passer avant chaque commit
pnpm build               # build de production → doit passer avant de clore une tâche
pnpm format              # Prettier (avec tri des classes Tailwind)
pnpm test:watch          # Vitest en continu
pnpm test:e2e            # Playwright + axe sur le build (pnpm build et Supabase local d'abord)
pnpm db:start            # Supabase local (Docker)
pnpm db:reset            # recrée la base locale depuis les migrations + seed
pnpm db:test             # tests pgTAP : isolation, invitations, limites
pnpm db:types            # régénère src/lib/supabase/database.types.ts
pnpm exec supabase migration new <nom>   # nouvelle migration
pnpm dlx shadcn@latest add <composant>   # nouveau composant shadcn
```

## Règles non négociables

1. **pnpm uniquement.** Jamais `npm`, `npx` ni `yarn`. Pour exécuter un binaire : `pnpm exec` ou `pnpm dlx`.
2. **Interface 100 % en français**, avec tutoiement (voir `docs/CONTENT.md`). Le code, les noms de fichiers, les variables et les commits sont en anglais.
3. **TypeScript strict**, pas de `any` (si inévitable, justifie-le en commentaire). Les types de la base viennent de `database.types.ts`.
4. **Auth côté serveur** : utilise `supabase.auth.getClaims()`, jamais `getSession()`. **Chaque Server Action et chaque Route Handler revérifie l'auth** : le proxy ne protège pas les actions.
5. **RLS partout.** Toute nouvelle table a la RLS activée, les 4 policies « own rows » et `user_id default auth.uid()`.
   `createAdminClient()` (clé secrète, contourne la RLS) est **réservé aux tâches système** (dispatch des rappels). Il ne sert jamais dans un parcours de l'utilisatrice.
6. **Migrations** : ne modifie **jamais** une migration existante. Crée-en une nouvelle, puis lance `pnpm db:reset && pnpm db:types`.
7. **Cache Components est activé.** Tout ce qui lit les cookies, la session ou les données de l'utilisatrice est rendu sous `<Suspense>` avec un squelette.
   `"use cache"` est réservé au contenu non personnel (fiches du grimoire, contenus éditoriaux).
8. **Mobile first** : chaque écran est conçu à **393 px** de large d'abord, avec les safe areas iOS respectées et des cibles tactiles ≥ 44 px. Le desktop vient ensuite (sidebar à partir de `lg`).
9. **Couleurs uniquement via les tokens** (`bg-background`, `text-foreground`, `bg-card`, `text-muted-foreground`, `bg-sky`, `bg-lavender`, `text-gold`, `bg-orchid`…). **Aucune couleur en dur** dans les composants : les 3 thèmes doivent fonctionner partout.
10. **Animations** : Motion, uniquement `transform` et `opacity`, avec les presets de `src/lib/motion.ts` et le respect de `prefers-reduced-motion`. Tout est détaillé dans `docs/DESIGN.md` § Motion.
11. **Accessibilité** : contraste AA, `label` sur chaque champ, focus visible, `aria-label` sur les boutons-icônes, HTML sémantique.
12. **Aucune nouvelle dépendance** sans m'expliquer pourquoi et sans mon accord.
13. Ne jamais commiter `.env.local` ni aucun secret. Ne jamais logger de données personnelles (journal, humeur, sommeil).
14. **Propriété intellectuelle** : aucun personnage, logo, nom, lieu ou élément reconnaissable d'univers existants (Ghibli, Harry Potter, Disney…). Uniquement des créations originales qui évoquent une ambiance.
15. **Dates** : une « journée » est une **date locale** dans le fuseau de l'utilisatrice (`profiles.timezone`, défaut `Europe/Paris`). Passe toujours par `src/lib/dates.ts`. Ne compte jamais sur `current_date` côté SQL (UTC).

## Façon de travailler

1. **Comprendre** : lis la tâche dans `docs/ROADMAP.md`, la section correspondante du PRD et la maquette Stitch si elle existe.
2. **Planifier** : propose un plan court (fichiers créés ou modifiés, changements de schéma, composants, tests).
   **Attends mon accord** si le plan touche au schéma, ajoute une dépendance ou prend une décision produit que le PRD ne couvre pas.
3. **Implémenter** par petites étapes cohérentes, en réutilisant les composants de `src/components/bloom` avant d'en créer de nouveaux.
4. **Vérifier** : `pnpm check` et `pnpm build` passent. Vérifie aussi le rendu à 393 px et sur desktop, dans les 3 thèmes, avec et sans animations réduites.
5. **Clore** : coche la tâche dans `docs/ROADMAP.md`, puis fais un commit conventionnel (`feat(habits): add daily water tracker`).
   Un lot de la roadmap = une branche = une PR vers `main`, jamais de push direct.
   Les commits et les PR ne portent aucune signature ni mention d'un assistant.
   Si tu as pris une décision structurante, ajoute-la dans `docs/DECISIONS.md`.

En cas de doute sur le produit, **pose la question** au lieu de deviner, et note-la dans `docs/PRD.md` § Questions ouvertes.

## Pièges connus

- **Push iOS** : il ne fonctionne que dans l'app **installée** sur l'écran d'accueil, et la permission doit être demandée **dans un gestionnaire de clic** (`enablePushNotifications()`).
- **Stockage iOS** : l'app installée a son **propre stockage**, séparé de Safari. Un magic link ouvert depuis Mail atterrit dans Safari, pas dans l'app. **Pas de magic link** : l'auth se fait par e-mail + mot de passe.
- **Pas de Vibration API sur iOS** : pas de retour haptique, la sensation passe par l'animation.
- **Service worker** : `public/sw.js` est écrit à la main (Serwist est incompatible avec Cache Components). Incrémente `CACHE_VERSION` à chaque modification.
- **Polices** : elles sont auto-hébergées via `next/font/local` + `@fontsource-variable`. Ne repasse pas à `next/font/google`.
- **shadcn/ui** : les composants de `src/components/ui` peuvent être restylés, mais garde leur API. Les composants propres à Bloom vont dans `src/components/bloom`.
- **Rappels** : `next_fire_at` est calculé **par la base** (trigger + `claim_due_reminders`). Ne le recalcule pas en TypeScript.

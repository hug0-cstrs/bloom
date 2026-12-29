# Bloom — Architecture

## 1. Vue d'ensemble

```
iPhone (PWA installée) / navigateur desktop
        │  HTTPS
        ▼
Next.js 16 sur Vercel ─────────────── public/sw.js (offline + push)
  · proxy.ts : refresh de session Supabase
  · Server Components : lectures (sous <Suspense>)
  · Server Actions : mutations (Zod + getClaims)
  · Route Handlers : /api/push/subscribe, /api/reminders/dispatch
        │
        ▼
Supabase (région Europe)
  · Auth (e-mail + mot de passe)
  · Postgres + RLS (une ligne = une utilisatrice)
  · Storage (buckets privés `journal-photos` et `inspirations`)
  · pg_cron ── chaque minute ──► POST /api/reminders/dispatch ──► Web Push ──► iPhone
```

## 2. Arborescence cible

```
src/
├── app/
│   ├── (auth)/connexion/            # page de connexion (publique)
│   ├── (auth)/inscription/          # compte, verification/, confirmation/
│   ├── confidentialite/page.tsx     # politique de confidentialité (publique)
│   ├── (auth)/mot-de-passe/         # mot de passe oublié / nouveau
│   ├── (app)/                       # tout ce qui exige d'être connectée
│   │   ├── layout.tsx               # AppShell : TabBar mobile + Sidebar desktop
│   │   ├── page.tsx                 # Aujourd'hui  (/)
│   │   ├── planning/
│   │   ├── routines/  routines/[id]/  routines/[id]/lecture/
│   │   ├── suivi/
│   │   ├── journal/                 # liste ; une page s'ouvre dans (focus)/journal/[id]/
│   │   ├── univers/   inspiration/                      (V2)
│   │   ├── grimoire/  grimoire/[chapter]/[slug]/  grimoire/lune/   (V3)
│   │   ├── parametres/
│   │   ├── [...section]/            # adresses inconnues, avec la navigation autour
│   │   └── template.tsx  error.tsx  not-found.tsx
│   ├── api/push/subscribe/route.ts
│   ├── api/reminders/dispatch/route.ts
│   ├── offline/page.tsx
│   ├── error.tsx  global-error.tsx   # erreurs hors de l'app, puis dernier recours
│   ├── manifest.ts  favicon.ico
│   ├── layout.tsx                   # html, polices, Providers
│   └── globals.css                  # Tailwind + tokens des 3 thèmes
├── features/                        # un dossier par domaine métier
│   └── <feature>/                   # tasks, habits, routines, checkins, reminders, journal…
│       ├── components/              # composants propres à la feature
│       ├── actions.ts               # Server Actions ("use server")
│       ├── queries.ts               # lectures serveur (server-only)
│       ├── schemas.ts               # schémas Zod partagés client/serveur
│       ├── logic.ts                 # fonctions pures (séries, calculs…)
│       └── __tests__/
├── components/
│   ├── ui/                          # shadcn/ui (restylables, API conservée)
│   ├── bloom/                       # design system Bloom (voir DESIGN.md)
│   ├── providers/
│   └── pwa/
├── lib/
│   ├── supabase/{server,admin,proxy,cookies}.ts + database.types.ts
│   ├── push/{client,server,encoding,endpoint}.ts
│   ├── csp.ts  log.ts               # politique CSP, logs sans donnée personnelle
│   ├── dates.ts                     # dates locales, fuseau
│   ├── env.ts  env.server.ts        # variables d'environnement validées
│   ├── typography.ts                # fr() : typographie française
│   ├── moon.ts                      # phase, signe, prochaines lunes (V1 pour Aujourd'hui)
│   ├── sky.ts                       # signe des sept astres, prochain changement, rétrogradation
│   ├── motion.ts                    # presets d'animation
│   ├── actions.ts                   # type ActionResult + helper authedAction
│   ├── navigation.ts                # entrées de la TabBar, de la Sidebar et de « Mon espace »
│   ├── launch-screens.json          # tailles d'iPhone des écrans de lancement
│   └── themes.ts  theme-choice.ts  theme-cookie.ts   # thèmes, nuit automatique, copie sur l'appareil
├── proxy.ts
content/grimoire/<chapitre>/<slug>.mdx   # fiches, listées dans index.ts, contrôlées par check.ts
public/illustrations/                   # aquarelles, `-nuit` en Nuit étoilée (WebP/AVIF)
supabase/migrations/  supabase/seed.sql  supabase/snippets/
```

**Règle** : une feature n'importe jamais les `actions.ts` ou `queries.ts` d'une autre feature. Ce qui est partagé remonte dans `lib/` ou `components/bloom/`.

## 3. Routing et protection

- Les URL sont **en français** et lisibles : `/`, `/planning`, `/routines`, `/suivi`, `/journal`, `/grimoire`, `/parametres`.
- `src/proxy.ts` pose la CSP et son nonce (D20) et rafraîchit la session sur chaque requête. Les autres en-têtes de sécurité sont dans `next.config.ts`. Il **redirige vers `/connexion`** toute visite sans session, sauf vers les pages de la liste publique de `lib/auth/paths.ts` (refus par défaut). La page demandée est rouverte après la connexion, via `safeNextPath()` qui n'accepte que les pages de Bloom.
- Chaque page de `(app)` revérifie avec `requireUser()` (`lib/auth/session.ts`), sous `<Suspense>`. Pas dans le layout : il n'est pas rejoué à chaque navigation.
- **Chaque Server Action et chaque Route Handler revérifie l'auth.** Le proxy ne suffit pas.

## 4. Lire des données

Les lectures se font dans les **Server Components**, via `features/<x>/queries.ts`, sous `<Suspense>` avec un squelette : Cache Components est activé et les données sont personnelles.

```tsx
// app/(app)/page.tsx
export default function TodayPage() {
  return (
    <>
      <TodayHeader />                         {/* statique : date calculée côté client */}
      <Suspense fallback={<PrioritiesSkeleton />}>
        <Priorities />                        {/* async, lit Supabase */}
      </Suspense>
    </>
  );
}
```

```ts
// features/tasks/queries.ts
import "server-only";
import { createClient } from "@/lib/supabase/server";

export async function getTodayPriorities(localDate: string) {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("tasks")
    .select("id, title, completed_at")
    .eq("due_date", localDate)
    .eq("is_priority", true)
    .order("position");
  if (error) throw error;          // capturé par error.tsx
  return data;
}
```

- **`"use cache"`** est réservé au contenu non personnel (fiches du grimoire, données de lune d'un jour donné), avec `cacheLife` adapté.
- **TanStack Query** n'est **pas** le mode par défaut. Il sert aux listes chargées côté client ou aux données à rafraîchir en arrière-plan. Inspiration n'en a pas besoin : 500 lignes au plus, lues d'un coup, et des images chargées à l'approche de l'écran.

## 5. Modifier des données

Toutes les mutations passent par des **Server Actions** construites avec `authedAction(schema, handler)` (`lib/actions.ts`) :

```ts
// features/checkins/actions.ts
"use server";
import { refresh } from "next/cache";
import { authedAction } from "@/lib/actions";
import { SetMoodSchema } from "./schemas";

export const setMood = authedAction(SetMoodSchema, async ({ date, mood }, { supabase }) => {
  const { error } = await supabase
    .from("daily_checkins")
    .upsert({ checkin_date: date, mood }, { onConflict: "user_id,checkin_date" });
  if (error) throw error;
  refresh();
});
```

- `authedAction` valide l'entrée (Zod), vérifie la session (`getClaims()`), puis exécute l'action. Le résultat est un `ActionResult` : `{ ok: true, data }` ou `{ ok: false, error }`.
- **Toute erreur levée est masquée** : message neutre en français à l'écran, nom et code seuls dans les logs. Pour un message précis, lève `new ActionError("…")`.
- **Côté client**, utilise `useOptimistic` + `startTransition` pour un retour immédiat. En cas de `ok: false` : rollback, toast `sonner` avec le message, et le bouton « Réessayer » si pertinent.
- Les messages d'erreur sont **en français, doux et actionnables**. Ne remonte jamais l'erreur brute de la base à l'interface.
- Les **formulaires** utilisent les schémas Zod de `schemas.ts`, pour une validation identique côté client et côté serveur.

## 6. Supabase : quel client, où

| Contexte | Client | RLS |
|---|---|---|
| Composant client | aucun : les cookies de session sont `httpOnly` (D21) | — |
| Server Component, Server Action, Route Handler | `lib/supabase/server.ts` | ✅ |
| Proxy | `lib/supabase/proxy.ts` (`updateSession`) | ✅ |
| Tâche système (dispatch des rappels, seed, admin) et suppression du compte (D34) | `lib/supabase/admin.ts` | ❌ contourne la RLS ; import limité par ESLint à `api/reminders/dispatch` et `features/account/actions.ts` |

- **Types** : `pnpm db:types` après chaque migration. Les clients sont typés avec `Database` dès que le fichier existe.
- Ne jamais exposer `SUPABASE_SECRET_KEY` côté client. Seules les variables `NEXT_PUBLIC_*` sont publiques.

## 7. Authentification

- **E-mail + mot de passe** (pas de magic link : le stockage de la PWA installée est séparé de celui de Safari sur iOS).
- **Inscription dans l'app** (D11) : e-mail confirmé obligatoire, protection anti-robots, limitation des tentatives. Le code d'invitation obligatoire (D16) est vérifié en base par le hook `before_user_created`.
- **E-mails** : envoyés par Supabase Auth. En local, la boîte de test est sur `http://127.0.0.1:55324` (aucun envoi réel). En production, SMTP d'un fournisseur avec domaine vérifié (M7.2).
- **Mot de passe oublié** : l'e-mail de réinitialisation ouvre Safari. La page `/mot-de-passe/nouveau` le dit clairement : « Une fois ton mot de passe changé, reviens dans Bloom depuis ton écran d'accueil ».
- **Création du profil** : un trigger SQL `handle_new_user` crée la ligne `profiles`. Les modèles de routines et d'habitudes sont créés à la première connexion ou à la confirmation de l'e-mail (`seedDefaults` → fonction SQL `seed_defaults`, idempotente, D26).

- **Liens reçus par e-mail** (`supabase/templates/`) : ils portent un `token_hash` et ouvrent une page avec un bouton. Rien n'est validé à l'ouverture, car les filtres anti-spam visitent les liens. Cela fonctionne aussi quand le lien s'ouvre dans un autre navigateur.
- **Aucune fuite sur l'existence d'un compte** : réponses identiques, et envois d'e-mails après la réponse (`after()`).
- **Déconnexion** : `SignOutSheet` retire l'abonnement push, ferme la session de l'appareil, vide les données locales (`clearLocalData`), puis recharge la page. Toute nouvelle donnée gardée sur l'appareil doit être couverte par `clearLocalData`.

## 8. Dates et fuseau horaire

- Une **journée** = une date locale `YYYY-MM-DD` dans `profiles.timezone`.
- `lib/dates.ts` expose : `todayLocal(tz)`, `toLocalDate(instant, tz)`, `addLocalDays(date, n)`, `weekDays(date)`, `isoDow(date)` (1 = lundi), `formatLongFr(date)` (« mardi 14 avril »), `formatShortFr(date)` (« 14 avr. »), `partOfDay(instant, tz)`.
  Il repose sur `date-fns` + `@date-fns/tz`.
- **Toujours envoyer la date locale depuis l'app** dans les mutations. Ne jamais compter sur `current_date` en SQL (UTC).
- Le **calcul des rappels** est fait par Postgres (`next_occurrence`, fuseau de la ligne). On ne le duplique pas en TypeScript.

## 9. Notifications push

```
[Onboarding, app installée]  « Rappels doux » (features/onboarding) → tap « Activer mes rappels »
   → enablePushNotifications()  (lib/push/client.ts)
   → Notification.requestPermission() → pushManager.subscribe(VAPID)
   → POST /api/push/subscribe → rpc save_push_subscription() (transfert sur appareil partagé)

[Création d'un rappel]  Server Action → reminders (trigger calcule next_fire_at)

[pg_cron, chaque minute] → POST /api/reminders/dispatch (Bearer CRON_SECRET)
   → rpc claim_due_reminders()  (verrouillage SKIP LOCKED, avance next_fire_at)
   → web-push vers chaque abonnement, 10 à la fois, contenu borné (titre 30, corps 80, chemin interne)
      429/5xx/réseau = 2 nouveaux essais (1 s, 4 s ou Retry-After ≤ 10 s) · 404/410 = abonnement supprimé
   → rpc record_push_results() (échecs comptés, appareil muet 7 jours retiré)

[Réglages] POST /api/push/test → notification fixe vers les appareils du compte (5 par quart d'heure)

[iPhone]  sw.js « push » → showNotification → tap → « notificationclick » → ouvre l'URL
```

- `getPushSupport()` renvoie `needs-install` sur iOS hors mode installé : on affiche alors l'onboarding d'installation (`InstallGuide`, dans la mise en page racine), jamais un bouton qui ne marcherait pas.
- `enablePushNotifications()` renvoie `enabled`, `denied`, `unsupported` ou `failed`, et doit être le **premier** `await` du clic. `getPushState()` lit l'état sans rien demander.
- Les marqueurs d'onboarding (`bloom:*`) vivent dans le `localStorage` de l'appareil ; `clearLocalData()` les efface à la déconnexion.
- **Adresses autorisées** : `lib/push/endpoint.ts` n'accepte que les services d'Apple, Google, Mozilla et Microsoft, à l'abonnement et à l'envoi. `sw.js` n'ouvre que des pages de Bloom.
- Le contenu d'une notification ne contient **jamais** de donnée intime (pas d'extrait de journal).
- En dev, le push fonctionne sur Chrome desktop via `localhost`. Le test sur iPhone se fait sur l'URL de preview Vercel (HTTPS).

## 10. PWA

- `app/manifest.ts` : `display: standalone`, `lang: fr`, icônes de `public/icons/`.
- **Icônes et écrans de lancement iOS** : dessinés dans `scripts/app-icon.svg`, générés par `node scripts/build-app-icons.mjs`. Un nouvel iPhone = une ligne dans `lib/launch-screens.json`.
- `public/sw.js` est **écrit à la main** (Serwist est incompatible avec Cache Components). Rôle en V1 : page `/offline` avec ses styles et polices + push. En V2 : copies d'Aujourd'hui et des courses.
- **Copies hors connexion** (D56) : `KeepCopies`, dans les layouts, change à chaque rendu du serveur et demande à `sw.js` de refaire les deux copies (HTML, CSP et fichiers statiques), deux secondes après le dernier geste. Sans réseau, ou s'il met plus de 5 s, `sw.js` ouvre la copie ; `OfflineBanner` la date et la remplace au retour du réseau. `clearLocalData()`, l'écran de connexion et toute redirection les effacent. Une nouvelle page lisible sans connexion s'ajoute à `COPIED_PAGES`.
- **Gestes en un tap** (D57) : `features/offline`. Un composant appelle `push(kind, input)` et affiche `usePending(kind)` par-dessus les données du serveur, à la place de `useOptimistic`. Le geste est écrit sur l'appareil, envoyé, puis retiré dans la même transition que l'écran à jour. Une action qui échoue sans être refusée rend `retry` (`authedAction` le fait) ; tout autre échec retire le geste et l'annonce. L'état vit hors de React, chaque composant s'y abonne une fois affiché : un contexte modifié pendant l'arrivée de la page ferait redessiner en double les blocs encore en route. Pour ajouter un geste : `Inputs`, `send`, et une action qu'on peut renvoyer sans la compter deux fois.
- **Mise à jour** : `skipWaiting` + `clients.claim`. Incrémenter `CACHE_VERSION` à chaque modification du fichier.
- **iOS** : `appleWebApp.capable`, `viewportFit: cover`, safe areas gérées dans `globals.css` et l'AppShell.

## 11. Thèmes

- Thèmes `clair-de-lune`, `jardin-enchante` et `nuit-etoilee`, portés par `data-theme` sur `<html>`. L'attribut fonctionne aussi sur un élément, pour les miniatures.
- **Nuit automatique** (D49) : toute la logique est dans `src/lib/theme-choice.ts`. Le serveur choisit le thème à chaque page (`getDeviceTheme`), à l'heure que `proxy.ts` note dans `x-request-time` : un `new Date()` dans le layout racine bloquerait la préparation des écrans par Next.js ; `NightKeeper`, dans le layout racine, change celui d'un écran resté ouvert à 21 h et à 6 h, et relit l'heure au retour dans l'app.
- Les tokens sont dans `globals.css` (variables shadcn surchargées par thème + `--sky`, `--lavender`, `--mist`, `--gold`, `--orchid`).
- **Synchronisation** (D23) : `profiles.theme` fait foi ; le cookie `bloom-theme` en garde une copie que le serveur lit pour envoyer la page déjà au bon thème, `theme-color` compris. Au changement, `showTheme()` applique tout de suite et `updateTheme` enregistre. Si le thème a changé sur un autre appareil, celui du profil l'emporte au chargement.

## 12. Contenu du grimoire (V3)

- Les fiches sont des fichiers **MDX versionnés** : `content/grimoire/<chapitre>/<slug>.mdx`. Chacune exporte `fiche`, sa description (voir `CONTENT.md` § 6.2). **Ajouter une fiche** : le fichier, plus une ligne dans `content/grimoire/index.ts`.
- **Deux contrôles arrêtent le build** : `check.ts`, lancé par `next.config.ts`, lit le texte (précautions, blocs, promesses d'effet, oubli dans l'index) ; `features/grimoire/library.ts` valide `fiche` avec Zod.
- Le rendu passe par `@next/mdx` et `src/mdx-components.tsx` (`<Tradition>`, `<Science>`, typographie française). Les précautions et les correspondances viennent de `fiche`, pas du texte.
- Tout reste sur le serveur. La recherche n'envoie à l'appareil que les titres, les résumés et les mots proches, puis filtre sur place.
- Un chapitre sans fiche ne s'affiche pas.
- Les **marque-pages** et les **notes personnelles** sont en base (`grimoire_favorites`, `grimoire_notes`), rendus sous `<Suspense>` : la fiche, elle, est prête d'avance. La note s'enregistre comme une page de journal (`lib/autosaver.ts`), brouillon sur l'appareil compris.
- Le **tirage du jour** (D68) aussi : `drawCard` n'envoie rien, la base choisit la carte et la journée. `CardFlip` ne reçoit la carte qu'une fois tirée : elle n'est jamais dans la page avant.

## 13. Images et illustrations

- Les illustrations sont dans `public/illustrations/<nom>[-nuit][-800].{avif,webp}`, générées par `scripts/build-illustrations.mjs` et affichées par `<Illustration>`, qui suit le thème en CSS : seule l'image visible est téléchargée.
- **Images personnelles** (D41, D51) : un bucket privé par domaine, `journal-photos` et `inspirations`, chemins `<user_id>/<uuid>.jpg` et `<user_id>/<uuid>-s.jpg` (vignette). Les policies Storage limitent l'accès à son propre dossier.
  - Envoi : `useUploads` réduit chaque image sur l'appareil (`prepare.ts`) et les envoie une à une ; `receiveImage` relit le JPEG (`jpeg.ts`), retire ses métadonnées, range les fichiers et crée la ligne. Le tout dans `src/lib/images/`, commun à `/api/journal/photos` et `/api/inspiration/images`.
  - Lecture : `serveImage`, `GET <route>/<id>` (`?taille=vignette`), toujours après vérification du compte. Aucune URL Supabase n'arrive dans le navigateur : la CSP garde `img-src 'self'`.
  - Affichage : `<ImagePicker>`, `<ImageTile>` et `<ImageViewer>` (`components/bloom`).
  - Appui long : `useLongPress` (`src/lib`), avec un autre chemin vers la même action au clavier. `<ChoiceList>` : liste à cocher d'une feuille.
  - Fichiers sans image : retirés par le dispatch, une fois par heure (`removeOrphanImages`).

## 14. Erreurs, logs, observabilité

- `error.tsx` par segment de `(app)` (illustration douce + « Réessayer »), et `global-error.tsx`.
- Logs serveur : toujours `logError(contexte, error)` de `lib/log.ts` (nom, code et statut seulement), **sans donnée personnelle**.
- Pas d'analytics tiers. Vercel Speed Insights est envisageable plus tard, avec accord.

## 15. Tests

| Niveau | Outil | Quoi |
|---|---|---|
| Unitaires | Vitest | `lib/dates`, `lib/moon`, `features/*/logic.ts` (séries, jardin, regroupements), schémas Zod |
| Composants | Vitest + Testing Library | Interactions clés : cocher une habitude, météo intérieure, ajout rapide |
| Base | pgTAP dans `supabase/tests/database/` (`pnpm db:test`) | Isolation entre comptes, invitations, limites de saisie |
| Manuel | iPhone réel | Installation, push, safe areas, animations (avant chaque fin de jalon) |

Les tests vont dans `__tests__/` à côté du code, nommés `*.test.ts(x)`.

## 16. Variables d'environnement

Elles sont lues **uniquement** via `lib/env.ts` (publiques) et `lib/env.server.ts` (secrètes), jamais avec `process.env` dans le reste du code.

| Variable | Public | Rôle |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | oui | URL du projet Supabase |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | oui | Clé publique (RLS appliquée) |
| `SUPABASE_SECRET_KEY` | **non** | Clé secrète (admin), serveur uniquement |
| `NEXT_PUBLIC_VAPID_PUBLIC_KEY` | oui | Clé publique Web Push |
| `VAPID_PRIVATE_KEY` | **non** | Clé privée Web Push |
| `VAPID_SUBJECT` | non | `mailto:` de contact |
| `CRON_SECRET` | **non** | Secret partagé avec pg_cron |
| `NEXT_PUBLIC_SITE_URL` | oui | URL publique de l'app ; Face ID y est attaché (D45) |

## 17. Déploiement

1. **Supabase cloud** en région Europe. Puis `pnpm exec supabase link` et `pnpm exec supabase db push`.
2. **Vercel** : import du repo, variables d'environnement, domaine. Ensuite, une preview par PR et la production à chaque fusion dans `main`.
   Les contrôles (lint, format, types, tests, build, secrets, dépendances) tournent dans GitHub Actions (`.github/workflows/`).
3. Exécuter `supabase/snippets/schedule_reminders.sql` une fois (URL de prod + `CRON_SECRET`).
4. Dans Supabase › Authentication, reprendre les réglages de `supabase/config.jsonc` : hook `before_user_created`, confirmation de l'e-mail, règle des mots de passe, modèles d'e-mails, délai de 60 s entre deux envois, ré-authentification, SMTP et URL de redirection. Puis créer une invitation (D18) et le compte de Laëthitia depuis `/inscription`.
5. Sur son iPhone : ouvrir dans Safari → Partager → Sur l'écran d'accueil → ouvrir Bloom → activer les rappels → notification de test.

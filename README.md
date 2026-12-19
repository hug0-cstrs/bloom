# Bloom ✨

Planner lifestyle, journal magique et grimoire enchanté — PWA mobile first.

## Stack

Next.js 16 (App Router, Turbopack, React Compiler) · React 19 · TypeScript · Tailwind CSS v4 ·
shadcn/ui · Motion · TanStack Query · Zod · Supabase (Auth, Postgres, RLS) · Web Push · Vitest · pnpm

## Démarrer

```bash
pnpm db:start          # Supabase local (Docker requis)
pnpm db:status         # copie la Publishable key et la Secret key dans .env.local
pnpm db:types          # génère les types TypeScript de la base
pnpm dev               # http://localhost:3000
```

## Scripts utiles

| Commande                                 | Rôle                                        |
| ---------------------------------------- | ------------------------------------------- |
| `pnpm check`                             | lint + types + tests                        |
| `pnpm format`                            | formate tout le code                        |
| `pnpm db:reset`                          | recrée la base locale depuis les migrations |
| `pnpm db:test`                           | teste l'isolation et les règles de la base  |
| `pnpm exec supabase migration new <nom>` | nouvelle migration SQL                      |

## Notifications sur iPhone

Le push ne fonctionne que dans l'app **installée sur l'écran d'accueil** (Safari › Partager ›
Sur l'écran d'accueil), et la permission doit être demandée **après un tap** :
`enablePushNotifications()` dans `src/lib/push/client.ts`.
Les rappels sont envoyés par `/api/reminders/dispatch`, appelée chaque minute par pg_cron
(`supabase/snippets/schedule_reminders.sql`, à exécuter une fois en production).

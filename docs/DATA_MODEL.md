# Bloom — Modèle de données

Source de vérité : `supabase/migrations/`. Ce document en est le résumé lisible.
**À mettre à jour dans le même commit que chaque migration.**

## 1. Conventions

- Noms en `snake_case`, tables au pluriel.
- Clé primaire `id uuid default gen_random_uuid()` (sauf `profiles.id` = `auth.users.id`).
- **Propriétaire** : `user_id uuid not null default auth.uid() references auth.users(id) on delete cascade`.
- Horodatage `created_at timestamptz default now()`, plus `updated_at` avec le trigger `set_updated_at()` si la ligne est modifiable.
- **Énumérations** : `text` + `check (col in (...))`, pas de type `enum` Postgres (plus simple à faire évoluer).
- **Dates de journée** : `date`, **toujours fournie par l'app** (date locale de l'utilisatrice). Aucun `default current_date`.
- Les jours de la semaine sont des `smallint[]` ISO (1 = lundi … 7 = dimanche). Tableau vide = tous les jours.
- Contraintes de longueur sur les textes saisis (`char_length(...) between 1 and N`).
- **Table enfant** : clé étrangère composite `(parent_id, user_id)` vers `(id, user_id)`. Une clé simple échappe à la RLS et accepterait le parent d'un autre compte.
- Index sur `(user_id, <date>)` pour chaque table consultée par jour.
- Les fonctions SQL ont `set search_path = ''` et qualifient tous les noms (`public.`, `auth.`).

## 2. RLS — règle unique

Chaque table possédée par une utilisatrice a la RLS activée et **4 policies** :

```sql
alter table public.<t> enable row level security;
create policy <t>_select_own on public.<t> for select to authenticated using ((select auth.uid()) = user_id);
create policy <t>_insert_own on public.<t> for insert to authenticated with check ((select auth.uid()) = user_id);
create policy <t>_update_own on public.<t> for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy <t>_delete_own on public.<t> for delete to authenticated using ((select auth.uid()) = user_id);
```

Il n'y a aucune policy ni aucun droit pour `anon`. Une nouvelle fonction n'est exécutable par personne : ajoute un `grant execute … to authenticated` si l'app l'appelle. Les fonctions `security definer` sont réservées à `service_role` (`revoke … from public, anon, authenticated`).

## 3. Tables existantes (V1)

### `profiles`
| Colonne | Type | Notes |
|---|---|---|
| id | uuid PK → auth.users | créé par le trigger `handle_new_user` |
| display_name | text (1–50) | prénom affiché |
| theme | text | `clair-de-lune` · `jardin-enchante` · `nuit-etoilee` ; avec `auto_night`, le thème de la journée |
| auto_night | bool | Nuit étoilée de 21 h à 6 h, dans `timezone` ; défaut `false` (D49) |
| timezone | text | défaut `Europe/Paris`, fuseau valide exigé |
| birth_date | date | facultatif, sert seulement à trouver son signe (D72) |
| city | text (1–80) | facultatif, choisi à la main (météo du ciel, D25) |
| city_lat, city_lon | numeric(3,1), numeric(4,1) | position arrondie à 0,1° (≈ 11 km) ; remplies avec `city` ou vides toutes les trois |
| journal_lock | boolean | verrou du journal, `false` par défaut (D44) ; l'ouverture n'est pas en base |
| defaults_seeded_at | timestamptz | modèles de départ déjà proposés par `seed_defaults()` (D26) : ils ne reviennent jamais |
| created_at, updated_at | timestamptz | |

RLS : select et update sur sa propre ligne (pas d'insert ni de delete côté client).

`profile_stats(p_today date)` → `active_days`, `streak`, `flowers` du compte connecté (« Mon voyage », D33). Lecture seule, security invoker : la RLS s'applique. `p_today` vient de l'app (date locale), jamais de `current_date`.

### `tasks`
| Colonne | Type | Notes |
|---|---|---|
| title | text (1–200) | |
| notes | text (≤ 5000) | |
| due_date / due_time | date / time | facultatifs ; sans date = « À planifier » |
| is_priority | boolean | « Mes priorités » (3 max affichées) |
| completed_at | timestamptz | null = à faire |
| position | integer | ordre manuel, enregistré par `reorder_tasks(ids)` : tout ou rien, sous RLS |

### `habits` et `habit_logs`
| habits | Notes |
|---|---|
| name (1–80), icon, color | `color` = nom de token (`sky`, `gold`…), jamais un hex |
| metric | `water`, `sport` ou null : repère l'habitude de la carte Hydratation ou Sport de « Mon suivi » (une seule active de chaque par compte) |
| target_per_day | ≥ 1 |
| unit | « verres », « min »… |
| days_of_week | `smallint[]`, vide = tous les jours |
| position, archived_at | archivage plutôt que suppression |

Au plus **50 habitudes actives** par compte (déclencheur `habits_enforce_limit`, erreur `54000`) ; les archivées ne comptent pas.

| habit_logs | Notes |
|---|---|
| habit_id → habits, log_date | **unique (habit_id, log_date)** → upsert |
| value | quantité du jour (0–10000) |
| target | objectif en vigueur ce jour-là, rempli par la base à chaque saisie (déclencheur `habit_logs_set_target`) : changer l'objectif ne réécrit pas le passé |

**Pour un « +1 »**, appelle `increment_habit(p_habit_id, p_date, p_delta, p_tap)` : l'incrément est atomique, deux taps simultanés comptent pour deux. `p_tap`, facultatif, est le numéro du geste : `habit_logs.taps` garde les cent derniers de la journée, et un numéro déjà vu ne compte pas une seconde fois (D57).

### `garden_blooms` (D46)
| Colonne | Notes |
|---|---|
| bloomed_on | journée éclose, **unique (user_id, bloomed_on)** |

**Lecture seule pour l'app** : une seule policy (`select`), par exception. La base ajoute la fleur quand au moins 80 % des habitudes prévues sont tenues (`habit_logs_tend_garden`, `habits_tend_garden`), et ne la retire que si une saisie de ce jour-là est corrigée à la baisse.

`garden_days(p_user, p_from, p_to)` → `day`, `planned`, `met`, `bloomed` : une ligne par jour, un an au plus. Security invoker : la RLS s'applique.

### `routines`, `routine_steps`, `routine_completions`
| routines | Notes |
|---|---|
| name, icon, position | |
| moment | `matin` · `soir` · `sport` · `skincare` · `sunday_reset` · `autre` |
| scheduled_time, days_of_week | horaire facultatif ; jours vides = tous les jours |

| routine_steps | Notes |
|---|---|
| routine_id, title (1–120), description (≤ 500), duration_minutes (1–600), position | |
| opens | `review` (bilan), `chores` (ménage), `meals` (repas), `planning` (semaine à venir), `intention` (page du journal) ou null : ce que l'étape montre dans le lecteur (D48) |

| routine_completions | Notes |
|---|---|
| routine_id, completed_on, steps_done | **unique (routine_id, completed_on)** |

`save_routine(name, moment, days, steps, id?, scheduled_time?)` enregistre une routine et toutes ses étapes en une fois, sous RLS : 1 à 50 étapes, 50 routines au plus, étapes remplacées en bloc dans l'ordre reçu (D26). `seed_defaults()` crée les 5 routines et 4 habitudes de `CONTENT.md` § 5, une seule fois et seulement sur un compte vide. Elle crée aussi les 5 univers de départ, même sur un compte déjà rempli.

### `universes`, `universe_items` (D50)
| universes | Notes |
|---|---|
| name, tagline | 40 caractères ; phrase d'ambiance facultative, 80 caractères |
| accent | `sky` · `lavender` · `orchid` · `gold` |
| illustration | nom d'une aquarelle ; la liste proposée est dans `features/universes/look.ts` |
| position | ordre d'affichage |

| universe_items | Notes |
|---|---|
| universe_id | l'univers, du même compte (clé étrangère composée) |
| routine_id, habit_id **ou** inspiration_id | un seul des trois, du même compte ; unique par univers |

20 univers au plus par compte. Un lien disparaît avec son univers, sa routine ou son habitude ; supprimer un univers ne touche à rien d'autre. `set_universe_items(universe_id, routine_ids, habit_ids)` remplace tout le contenu en une fois, garde le lien d'une habitude archivée et ceux des inspirations, et ignore un identifiant inconnu. `universes.cover_id` : image d'Inspiration choisie comme couverture ; `null`, ou image supprimée : l'aquarelle.

### `inspirations` (D51)
| Colonne | Notes |
|---|---|
| id | uuid choisi par l'écran, sert aussi de nom de fichier |
| width, height | une image : dimensions relues par le serveur |
| quote (≤ 280), author (≤ 80) | une citation : le texte, l'auteur facultatif. Une ligne est une image **ou** une citation |
| is_favorite | favori |

500 inspirations au plus par compte (trigger, code `54000`). Fichiers dans le bucket privé `inspirations`, mêmes règles que les photos du journal.

### `workouts`, `workout_sets` (D52)
| workouts | Notes |
|---|---|
| id | choisi par l'écran : renvoyer la même séance ne la crée pas en double |
| workout_date, kind | `jambes` · `haut` · `complet` · `cardio` · `etirements` · `autre` |
| duration_minutes (1–600), feeling (1–5), note (≤ 500) | facultatifs |

| workout_sets | Notes |
|---|---|
| workout_id, position (0–29) | **unique (workout_id, position)** : 30 lignes au plus par séance |
| exercise (1–80), sets (1–99), reps (1–999), weight_kg | une ligne = des séries identiques, « 3 × 10 à 40 kg » ; sans charge = poids du corps |

3 000 séances au plus par compte (`54000`). `save_workout(…)` enregistre la séance et ses exercices en une fois, sous RLS. Nouvelle ou changée de jour, elle porte l'habitude `metric = 'sport'` à son objectif ce jour-là, sans jamais baisser une valeur. `last_exercises()` rend la dernière fois de chaque exercice, sans tenir compte des majuscules.

### `recipes`, `meal_plans`, `shopping_items`, `chores` (D53)
| Table | Colonnes | Limite par compte |
|---|---|---|
| recipes | title (1–120), ingredients (texte, un par ligne, ≤ 4 000), preparation (≤ 10 000), is_favorite | 500 |
| meal_plans | plan_date, slot (`midi` · `soir`), title (toujours rempli), recipe_id ; **unique (user_id, plan_date, slot)** | 5 000 |
| shopping_items | label (1–120), aisle (10 rayons), checked_at | 300 |
| chores | title (1–80), every (`semaine` · `quinzaine` · `mois` · `trimestre`), last_done_on (date locale, null = jamais faite) | 100 |

- Renommer une recette renomme ses repas (trigger). La supprimer les laisse, avec leur nom.
- `home_enforce_limit()` porte les quatre limites (`54000`) ; remplacer une ligne reste possible à la limite.
- `id` choisi par l'écran, sauf `meal_plans` : le créneau suffit à ne rien créer en double.

### `daily_checkins`
Une ligne par jour : **unique (user_id, checkin_date)**.

| Colonne | Notes |
|---|---|
| mood | `soleil` · `eclaircie` · `nuageux` · `pluie` · `orage` · `arc_en_ciel` |
| energy | 1–5 |
| sleep_minutes | 0–1440 |

### `journal_entries`
| Colonne | Notes |
|---|---|
| entry_type | `note` · `humeur` · `gratitude` · `confiance` · `objectif` · `reve` · `intention` · `tirage` |
| title (≤ 200) | Facultatif, `null` sans titre |
| content (≤ 50000) | Texte brut |
| answers | `text[]`, 3 réponses de 500 caractères au plus, pour `gratitude` seulement. Une réponse vide garde sa place |
| keywords | `text[]`, 5 mots-clés de 30 caractères au plus, jamais vides |
| entry_date, is_favorite | `entry_date` : journée où la page a été commencée, elle ne change plus |
| search | `tsvector` calculé par la base (titre, texte, réponses, mots-clés), en français et sans accents. Jamais écrit ni exporté |
| mood | Pas utilisée. L'humeur vit dans `daily_checkins.mood`, jamais en double (D39) |

10 000 pages au plus par compte (trigger, code `54000`).
- `search_journal(p_query, p_limit)` (security invoker, comptes connectés seulement) : les pages qui contiennent tous les mots, le dernier pouvant être incomplet (D40).
- `journal_keywords(p_limit)` : les mots-clés du compte, des plus utilisés aux moins utilisés. `journal_by_keyword(p_keyword, p_limit)` : les pages d'un mot-clé, sans tenir compte des accents ni des majuscules (D43). Toutes deux security invoker, comptes connectés seulement.

### `journal_photos` (D41)
| Colonne | Type | Notes |
|---|---|---|
| id | uuid PK | choisi par l'écran, sert aussi de nom de fichier |
| entry_id | uuid | FK `(entry_id, user_id)` → `journal_entries`, cascade |
| width, height | integer | dimensions relues par le serveur |
| created_at | timestamptz | donne l'ordre d'affichage |

- 6 photos par page et 1 000 par compte (trigger).
- Les fichiers sont dans le bucket privé `journal-photos` : JPEG, 2 Mo au plus. Un compte lit et ajoute dans son dossier ; il ne modifie ni n'efface aucun fichier.
- `private.photo_orphans` et `claim_orphan_photos(p_limit, p_bucket)` (`service_role` seulement), pour les deux espaces d'images : fichiers vus sans image depuis plus d'un jour, à effacer par l'API de stockage.

### `grimoire_favorites` et `grimoire_notes` (D59)
| Colonne | Type | Notes |
|---|---|---|
| page | text | « chapitre/fiche », unique par compte. Les fiches sont dans le code : l'app vérifie qu'elle existe |
| content | text | notes seulement, 1–2000. Vidée, la note est supprimée |

- 500 lignes par compte et par table (trigger, `54000`).
- Renommer une fiche demande une migration qui suit ces lignes.

### `tarot_draws` (D68)
| Colonne | Type | Notes |
|---|---|---|
| draw_date | date | journée locale du profil, **unique (user_id, draw_date)** |
| card | text | « tarot/fiche », l'adresse de la carte dans le grimoire, toujours à l'endroit (D67) |

**Lecture seule pour l'app** : une seule policy (`select`), par exception. Seule `draw_tarot_card()` écrit. Sans paramètre, elle prend le compte dans la session et la journée dans le fuseau du profil, tire une carte absente des sept derniers jours et rend toujours la même ensuite. Security definer, réservée à `authenticated`.

La page de journal d'un tirage (`entry_type = 'tirage'`) porte le même `id` que lui (D69). Aucune clé étrangère : l'une vit sans l'autre.

La liste des 22 cartes est dans la fonction : renommer une carte demande une migration qui la remplace et suit les lignes. Un test la compare aux fiches.

### `journal_passkeys` (D45)
| Colonne | Type | Notes |
|---|---|---|
| credential_id | text | identifiant de la clé, base64url, unique par compte |
| public_key | text | clé publique, base64url ; ne permet pas d'ouvrir un journal |
| counter | bigint | usages annoncés par l'appareil ; seule colonne modifiable |
| device | text | `iphone`, `android` ou `other` : sert aux textes |
| created_at | timestamptz | |

- 10 appareils par compte (trigger). Tout est effacé quand le verrou est retiré ou que le mot de passe change (trigger sur `auth.users`).

### `push_subscriptions`
`endpoint` (unique), `p256dh`, `auth`, `user_agent`, `failure_count`, `last_success_at`. Une ligne par appareil abonné, 10 au plus par compte (les plus anciens laissent la place).
- Écriture par `save_push_subscription()` (security definer, `auth.uid()`) : sur un appareil partagé, la ligne passe au compte connecté.
- `record_push_results()` (serveur seulement) note succès et échecs, et retire un appareil après 20 échecs d'affilée et 7 jours sans succès. 404/410 : supprimé tout de suite.

### `reminders`
| Colonne | Notes |
|---|---|
| title (1–120), body (≤ 200), url | contenu de la notification + écran à ouvrir. `url` est un **chemin interne** (`/routines/…`) |
| kind | `once` (avec `fire_at`), `recurring` (avec `time_of_day` + `days_of_week`), `interval` (avec `interval_minutes` 30–720, `window_start` < `window_end`, `days_of_week`) ou `lunar` (avec `moon_phase` + `time_of_day`) |
| moon_phase | `new` · `full`, seulement pour `lunar`. Un rappel par phase et par compte (unique) |
| source_type, source_id | `routine` · `habit` · `task` + son id, ou les deux null (rappel libre). Même compte vérifié par trigger ; supprimés avec l'objet ; en pause tant que la tâche est faite ou l'habitude archivée |
| timezone | défaut `Europe/Paris` |
| enabled | |
| next_fire_at | **calculé par trigger**, ne jamais l'écrire depuis l'app |
| last_sent_at | |

Fonctions :
- `next_occurrence(time, days, tz, after)` : prochaine occurrence dans le fuseau.
- `reminders_compute_next()` (trigger) : recalcule `next_fire_at` quand la planification change.
- `reminders_drop_with_source()` (trigger, security definer) : efface les rappels liés quand leur routine, habitude ou tâche est supprimée, même compte seulement. Droits du propriétaire, car la suppression du compte passe par le rôle de Supabase Auth (D34).
- `claim_due_reminders(limit)` (`service_role` seulement) : réserve les rappels dus (`for update skip locked`) et avance `next_fire_at`.

- `next_interval_occurrence(every, start, end, days, tz, after)` et `reminder_next(…)` : échéance de chaque type, en heure locale.
- `next_moon_occurrence(phase, time, tz, after)` : à cette heure locale, le jour où la lune est nouvelle ou pleine dans ce fuseau.
- Limites : 100 rappels par compte, 10 par objet (`54000`).

### `moon_events`
`phase` (`new` · `full`) + `happens_at` : l'instant de chaque nouvelle et pleine lune, de décembre 2026 à fin 2050.
- **Exception à la règle `user_id`** : table commune à tous les comptes, sans donnée personnelle. RLS activée, une seule policy (lecture, comptes connectés), aucun droit d'écriture.
- Un test compare ces dates à `astronomy-engine`. Pour prolonger après 2050 : une nouvelle migration qui ajoute les suivantes.
- **Hors des sauvegardes** (`--exclude` dans `backup.yml` et `ci.yml`) : les migrations la remplissent déjà, une copie de plus ferait échouer la restauration.

### `private.invitations`
Schéma non exposé par l'API, aucune policy : seule l'admin y accède, depuis le SQL Editor.

| Colonne | Notes |
|---|---|
| code_hash | empreinte SHA-256, unique. Le code en clair n'est jamais conservé |
| label | pour qui (facultatif) |
| expires_at | création + 30 jours |
| used_at, used_by | remplis à la création du compte |

Créer un code : `select private.create_invitation('Prénom');` (affiché une seule fois). Voir D18.

## 4. Tables prévues

> Indicatif. Chaque table est créée par une migration au moment de sa fonctionnalité, après validation.

| Version | Table | Rôle |
|---|---|---|
| V2 | `weekly_reviews` | week_start, summary (jsonb), intentions |

## 5. Checklist pour une nouvelle migration

1. `pnpm exec supabase migration new <verbe_objet>` (ex. `add_reminder_source`).
2. Tables : conventions ci-dessus, `user_id default auth.uid()`, contraintes, index.
3. RLS activée + 4 policies (ou justification écrite si exception).
4. Fonctions : `set search_path = ''`, droits minimaux.
5. Ajouter la table au jeu d'essai de `supabase/tests/database/isolation.test.sql`, qui échoue sinon, puis `pnpm db:test`.
6. `pnpm db:reset` (applique toutes les migrations + `seed.sql`) → aucune erreur.
7. `pnpm db:types` → `database.types.ts` régénéré et commité.
8. Mettre à jour ce document.
9. **Jamais** modifier une migration déjà commitée.

## 6. Seed local

`supabase/seed.sql` crée une utilisatrice de démo (`laethitia@bloom.local` / `Bloom-local-2026`) avec 3 tâches, 4 habitudes et 7 jours d'historique, 2 routines avec étapes, et 7 jours de `daily_checkins` variés. Ce seed sert au développement **local uniquement**.

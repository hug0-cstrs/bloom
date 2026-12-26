-- M13.2 à M13.4 · La maison (D53) : recettes, repas de la semaine, courses et ménage.

-- 1. Recettes ----------------------------------------------------------------------------
create table public.recipes (
  -- Choisi par l'écran : renvoyer la même recette ne la crée pas en double.
  id          uuid primary key,
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  title       text not null check (char_length(btrim(title)) >= 1 and char_length(title) <= 120),
  -- Un ingrédient par ligne, tel qu'elle l'écrit.
  ingredients text not null default '' check (char_length(ingredients) <= 4000),
  preparation text not null default '' check (char_length(preparation) <= 10000),
  is_favorite boolean not null default false,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  constraint recipes_id_user_key unique (id, user_id)
);
create index recipes_user_idx on public.recipes (user_id);
create trigger recipes_updated_at before update on public.recipes
  for each row execute function public.set_updated_at();

comment on table public.recipes is 'Recette personnelle : ingrédients et préparation.';

-- 2. Repas prévus --------------------------------------------------------------------------
create table public.meal_plans (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null default auth.uid() references auth.users (id) on delete cascade,
  plan_date  date not null,
  slot       text not null check (slot in ('midi', 'soir')),
  -- Toujours rempli : supprimer la recette laisse le nom du plat.
  title      text not null check (char_length(btrim(title)) >= 1 and char_length(title) <= 120),
  recipe_id  uuid,
  created_at timestamptz not null default now(),
  constraint meal_plans_slot_key unique (user_id, plan_date, slot),
  constraint meal_plans_recipe_fkey foreign key (recipe_id, user_id)
    references public.recipes (id, user_id) on delete set null (recipe_id)
);
create index meal_plans_recipe_idx on public.meal_plans (recipe_id, user_id);

comment on table public.meal_plans is 'Repas prévu, midi ou soir : un texte libre ou une recette.';

-- Une recette renommée l'est aussi dans les repas qui l'utilisent.
create function public.recipes_rename_meals()
returns trigger language plpgsql security invoker set search_path = '' as $$
begin
  update public.meal_plans m set title = new.title
  where m.recipe_id = new.id and m.user_id = new.user_id;
  return null;
end $$;
create trigger recipes_rename_meals
  after update of title on public.recipes
  for each row when (old.title is distinct from new.title)
  execute function public.recipes_rename_meals();

-- 3. Courses ---------------------------------------------------------------------------------
create table public.shopping_items (
  id         uuid primary key,
  user_id    uuid not null default auth.uid() references auth.users (id) on delete cascade,
  label      text not null check (char_length(btrim(label)) >= 1 and char_length(label) <= 120),
  aisle      text not null check (aisle in (
               'fruits_legumes', 'boulangerie', 'frais', 'viandes_poissons', 'epicerie',
               'surgeles', 'boissons', 'hygiene', 'entretien', 'autre')),
  checked_at timestamptz,
  created_at timestamptz not null default now()
);
create index shopping_items_user_idx on public.shopping_items (user_id);

comment on table public.shopping_items is 'Article de la liste de courses, rangé par rayon.';

-- 4. Ménage ------------------------------------------------------------------------------------
create table public.chores (
  id           uuid primary key,
  user_id      uuid not null default auth.uid() references auth.users (id) on delete cascade,
  title        text not null check (char_length(btrim(title)) >= 1 and char_length(title) <= 80),
  every        text not null check (every in ('semaine', 'quinzaine', 'mois', 'trimestre')),
  -- Date locale. Null : jamais faite, c'est donc le moment.
  last_done_on date,
  created_at   timestamptz not null default now()
);
create index chores_user_idx on public.chores (user_id);

comment on table public.chores is 'Tâche de la maison qui revient, sans jamais être en retard.';

-- 5. RLS -----------------------------------------------------------------------------------------
do $$
declare t text;
begin
  foreach t in array array['recipes', 'meal_plans', 'shopping_items', 'chores'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('create policy %I on public.%I for select to authenticated using ((select auth.uid()) = user_id)', t || '_select_own', t);
    execute format('create policy %I on public.%I for insert to authenticated with check ((select auth.uid()) = user_id)', t || '_insert_own', t);
    execute format('create policy %I on public.%I for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id)', t || '_update_own', t);
    execute format('create policy %I on public.%I for delete to authenticated using ((select auth.uid()) = user_id)', t || '_delete_own', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
  end loop;
end $$;

-- 6. Limites ---------------------------------------------------------------------------------------
-- Le nombre de lignes par compte est l'argument du trigger. Le verrou du profil sérialise les
-- ajouts. Un `upsert` déclenche aussi `before insert` : la ligne qu'il remplace ne compte pas.
create function public.home_enforce_limit()
returns trigger language plpgsql security invoker set search_path = '' as $$
declare v_count integer;
begin
  perform 1 from public.profiles p where p.id = new.user_id for update;
  if tg_table_name = 'meal_plans' then
    select count(*) into v_count from public.meal_plans m
    where m.user_id = new.user_id and (m.plan_date, m.slot) <> (new.plan_date, new.slot);
  else
    execute format('select count(*) from public.%I t where t.user_id = $1 and t.id <> $2', tg_table_name)
      into v_count using new.user_id, new.id;
  end if;
  if v_count >= tg_argv[0]::integer then
    raise exception 'too many rows in %', tg_table_name using errcode = '54000';
  end if;
  return new;
end $$;

create trigger recipes_enforce_limit before insert on public.recipes
  for each row execute function public.home_enforce_limit('500');
create trigger meal_plans_enforce_limit before insert on public.meal_plans
  for each row execute function public.home_enforce_limit('5000');
create trigger shopping_items_enforce_limit before insert on public.shopping_items
  for each row execute function public.home_enforce_limit('300');
create trigger chores_enforce_limit before insert on public.chores
  for each row execute function public.home_enforce_limit('100');

revoke execute on function public.recipes_rename_meals(), public.home_enforce_limit()
  from public, anon, authenticated;

-- 7. Sunday Reset ------------------------------------------------------------------------------------
-- Deux étapes de plus montrent leur contenu : le ménage du moment et les repas de la semaine.
alter table public.routine_steps drop constraint routine_steps_opens_check;
alter table public.routine_steps add constraint routine_steps_opens_check
  check (opens in ('review', 'chores', 'meals', 'planning', 'intention'));

-- Comptes existants : les étapes d'origine, si leur titre n'a pas été changé.
update public.routine_steps s
set opens = o.opens
from public.routines r,
  (values ('Ménage express', 'chores'), ('Préparer les repas', 'meals')) as o (title, opens)
where r.id = s.routine_id and r.user_id = s.user_id and r.moment = 'sunday_reset'
  and s.title = o.title and s.opens is null;

-- Modèles de départ. Identique à la version précédente, sauf `opens` sur ces deux étapes.
create or replace function public.seed_defaults()
returns boolean language plpgsql security invoker set search_path = '' as $$
declare
  v_user    uuid := (select auth.uid());
  v_id      uuid;
  v_routine record;
  v_empty   boolean;
begin
  if v_user is null then
    raise exception 'not authenticated' using errcode = 'insufficient_privilege';
  end if;

  -- Le verrou du profil sérialise deux appels simultanés : un seul crée les modèles.
  perform 1 from public.profiles p
  where p.id = v_user and p.defaults_seeded_at is null
  for update;
  if not found then
    return false;
  end if;

  update public.profiles p set defaults_seeded_at = now() where p.id = v_user;

  v_empty := not exists (select 1 from public.routines r where r.user_id = v_user)
    and not exists (select 1 from public.habits h where h.user_id = v_user);

  if v_empty then
    for v_routine in
      select * from (values
        (0, 'Matin', 'matin', 'sun', '{}'::smallint[], $j$[
          {"title": "Verre d'eau"},
          {"title": "Étirements", "duration_minutes": 5},
          {"title": "Nettoyant visage"},
          {"title": "Sérum"},
          {"title": "Crème + SPF"},
          {"title": "Intention du jour"}
        ]$j$::jsonb),
        (1, 'Soir', 'soir', 'moon', '{}', $j$[
          {"title": "Démaquillage"},
          {"title": "Nettoyant"},
          {"title": "Sérum"},
          {"title": "Crème de nuit"},
          {"title": "Lecture", "duration_minutes": 15},
          {"title": "Gratitude"}
        ]$j$),
        (2, 'Sport', 'sport', 'dumbbell', '{}', $j$[
          {"title": "Échauffement", "duration_minutes": 10},
          {"title": "Séance"},
          {"title": "Étirements", "duration_minutes": 10},
          {"title": "Protéines / collation"},
          {"title": "Note de ressenti"}
        ]$j$),
        (3, 'Skincare', 'skincare', 'sparkles', '{}', $j$[
          {"title": "Double nettoyage"},
          {"title": "Gommage (hebdo)"},
          {"title": "Masque"},
          {"title": "Sérum"},
          {"title": "Hydratant"}
        ]$j$),
        (4, 'Sunday Reset', 'sunday_reset', 'house', '{7}', $j$[
          {"title": "Bilan de la semaine", "opens": "review"},
          {"title": "Changer les draps"},
          {"title": "Ménage express", "opens": "chores"},
          {"title": "Préparer les repas", "opens": "meals"},
          {"title": "Planifier la semaine", "opens": "planning"},
          {"title": "Intentions", "opens": "intention"}
        ]$j$)
      ) as t (position, name, moment, icon, days, steps)
    loop
      insert into public.routines (name, moment, icon, days_of_week, position)
      values (v_routine.name, v_routine.moment, v_routine.icon, v_routine.days, v_routine.position)
      returning id into v_id;

      insert into public.routine_steps (routine_id, title, duration_minutes, opens, position)
      select v_id, s.title, s.duration_minutes, s.opens, (o.n - 1)::integer
      from jsonb_array_elements(v_routine.steps) with ordinality as o (step, n)
      cross join lateral jsonb_to_record(o.step) as s (title text, duration_minutes smallint, opens text);
    end loop;

    insert into public.habits (name, icon, color, target_per_day, unit, metric, days_of_week, position) values
      ('Hydratation', 'glass-water', 'sky', 8, 'verres', 'water', '{}', 0),
      ('Lecture', 'book-open', 'lavender', 10, 'min', null, '{}', 1),
      ('Méditation', 'sparkles', 'orchid', 1, null, null, '{}', 2),
      ('Sport', 'dumbbell', 'gold', 1, null, 'sport', '{1,3,5}', 3);
  end if;

  -- Les univers rangent aussi les routines d'un compte déjà rempli.
  if not exists (select 1 from public.universes u where u.user_id = v_user) then
    with worlds (name, tagline, accent, illustration, position, moments) as (values
    ('Clean Girl', 'Lin froissé, verre clair et lumière du matin', 'gold', 'routine-skincare', 0, '{skincare,matin}'::text[]),
    ('Gym Girl', 'Élan fluide, bleu brume et vitalité douce', 'sky', 'routine-sport', 1, '{sport}'),
    ('Wellness', 'Infusions fumantes, sauge et respiration lente', 'lavender', 'inspiration-tasse', 2, '{sunday_reset}'),
    ('Magie', 'Clair de lune, bougies dorées et rituels', 'orchid', 'routine-soir', 3, '{soir}'),
    ('Nature', 'Prairie en fleurs, papillons et brise légère', 'gold', 'jardin-fleurs', 4, '{}')
    ), created as (
      insert into public.universes (name, tagline, accent, illustration, position)
      select w.name, w.tagline, w.accent, w.illustration, w.position from worlds w
      returning id, name
    )
    insert into public.universe_items (universe_id, routine_id)
    select c.id, r.id
    from created c
    join worlds w on w.name = c.name
    join public.routines r on r.user_id = v_user and r.moment = any (w.moments);
  end if;

  return v_empty;
end;
$$;

revoke execute on function public.seed_defaults() from public, anon;
grant execute on function public.seed_defaults() to authenticated;

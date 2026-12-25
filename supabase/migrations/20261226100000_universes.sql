-- M11 · Univers (D50) : des espaces qui rassemblent des routines et des habitudes.

-- 1. Les univers ------------------------------------------------------------------
create table public.universes (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name         text not null check (char_length(btrim(name)) between 1 and 40 and char_length(name) <= 40),
  -- Phrase d'ambiance, facultative.
  tagline      text check (char_length(tagline) between 1 and 80),
  -- Un token de couleur, le même choix que pour une habitude. Il ne change pas le thème.
  accent       text not null check (accent in ('sky', 'lavender', 'orchid', 'gold')),
  -- Nom d'une aquarelle de Bloom ; l'application en propose une liste.
  illustration text not null check (illustration ~ '^[a-z][a-z0-9-]{0,59}$'),
  position     integer not null default 0,
  created_at   timestamptz not null default now(),
  constraint universes_id_user_key unique (id, user_id)
);
create index universes_user_idx on public.universes (user_id, position);

comment on table public.universes is 'Univers : un espace qui rassemble des routines et des habitudes.';

alter table public.universes enable row level security;
create policy universes_select_own on public.universes
  for select to authenticated using ((select auth.uid()) = user_id);
create policy universes_insert_own on public.universes
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy universes_update_own on public.universes
  for update to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy universes_delete_own on public.universes
  for delete to authenticated using ((select auth.uid()) = user_id);
revoke all on public.universes from anon, authenticated;
grant select, insert, update, delete on public.universes to authenticated;

-- Au plus 20 univers par compte. Le verrou du profil sérialise les créations.
create function public.universes_enforce_limit()
returns trigger language plpgsql security invoker set search_path = '' as $$
begin
  perform 1 from public.profiles p where p.id = new.user_id for update;
  if (select count(*) from public.universes u where u.user_id = new.user_id) >= 20 then
    raise exception 'too many universes' using errcode = '54000';
  end if;
  return new;
end $$;

create trigger universes_enforce_limit
  before insert on public.universes
  for each row execute function public.universes_enforce_limit();

revoke execute on function public.universes_enforce_limit() from public, anon, authenticated;

-- 2. Ce qu'ils rassemblent ----------------------------------------------------------
-- Une routine ou une habitude, dans autant d'univers qu'on veut. Les clés étrangères portent
-- aussi le compte : rien ne se rattache au contenu d'une autre personne. Supprimer un univers
-- n'efface que ses liens.
create table public.universe_items (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  universe_id uuid not null,
  routine_id  uuid,
  habit_id    uuid,
  created_at  timestamptz not null default now(),
  constraint universe_items_one_target check (num_nonnulls(routine_id, habit_id) = 1),
  constraint universe_items_universe_fkey foreign key (universe_id, user_id)
    references public.universes (id, user_id) on delete cascade,
  constraint universe_items_routine_fkey foreign key (routine_id, user_id)
    references public.routines (id, user_id) on delete cascade,
  constraint universe_items_habit_fkey foreign key (habit_id, user_id)
    references public.habits (id, user_id) on delete cascade,
  constraint universe_items_routine_key unique (universe_id, routine_id),
  constraint universe_items_habit_key unique (universe_id, habit_id)
);
create index universe_items_user_idx on public.universe_items (user_id);
create index universe_items_routine_idx on public.universe_items (routine_id, user_id);
create index universe_items_habit_idx on public.universe_items (habit_id, user_id);

comment on table public.universe_items is 'Lien entre un univers et une routine ou une habitude.';

alter table public.universe_items enable row level security;
create policy universe_items_select_own on public.universe_items
  for select to authenticated using ((select auth.uid()) = user_id);
create policy universe_items_insert_own on public.universe_items
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy universe_items_update_own on public.universe_items
  for update to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy universe_items_delete_own on public.universe_items
  for delete to authenticated using ((select auth.uid()) = user_id);
revoke all on public.universe_items from anon, authenticated;
grant select, insert, update, delete on public.universe_items to authenticated;

-- 3. Composer un univers ------------------------------------------------------------
-- Remplace tout le contenu en une fois. Une habitude archivée n'est pas proposée à l'écran :
-- son lien est gardé, elle retrouve sa place si elle est réactivée. Un identifiant inconnu
-- (supprimé entre-temps, ou d'un autre compte) est ignoré.
create function public.set_universe_items(p_universe_id uuid, p_routine_ids uuid[], p_habit_ids uuid[])
returns void language plpgsql security invoker set search_path = '' as $$
declare
  v_user uuid := (select auth.uid());
begin
  if v_user is null then
    raise exception 'not authenticated' using errcode = 'insufficient_privilege';
  end if;
  -- Verrou : deux enregistrements simultanés passent l'un après l'autre.
  perform 1 from public.universes u where u.id = p_universe_id and u.user_id = v_user for update;
  if not found then
    raise exception 'unknown universe' using errcode = 'no_data_found';
  end if;

  delete from public.universe_items i
  where i.universe_id = p_universe_id and i.user_id = v_user
    and case
      when i.routine_id is not null then i.routine_id <> all (coalesce(p_routine_ids, '{}'))
      else i.habit_id <> all (coalesce(p_habit_ids, '{}')) and exists (
        select 1 from public.habits h
        where h.id = i.habit_id and h.user_id = v_user and h.archived_at is null)
    end;

  insert into public.universe_items (universe_id, routine_id)
  select p_universe_id, r.id from public.routines r
  where r.user_id = v_user and r.id = any (p_routine_ids)
  on conflict do nothing;

  insert into public.universe_items (universe_id, habit_id)
  select p_universe_id, h.id from public.habits h
  where h.user_id = v_user and h.id = any (p_habit_ids)
  on conflict do nothing;
end;
$$;

revoke execute on function public.set_universe_items(uuid, uuid[], uuid[]) from public, anon;
grant execute on function public.set_universe_items(uuid, uuid[], uuid[]) to authenticated;

-- 4. Univers de départ --------------------------------------------------------------
-- Identique à la version précédente, plus les cinq univers. Ils rangent les routines selon
-- leur moment. Le résultat dit toujours si les routines et habitudes modèles ont été créées.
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
          {"title": "Ménage express"},
          {"title": "Préparer les repas"},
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

-- 5. Comptes existants ----------------------------------------------------------------
-- Les mêmes cinq univers, pour les comptes déjà passés par `seed_defaults`. Les autres les
-- recevront à leur prochaine connexion. Rien d'existant n'est modifié.
with worlds (name, tagline, accent, illustration, position, moments) as (values
    ('Clean Girl', 'Lin froissé, verre clair et lumière du matin', 'gold', 'routine-skincare', 0, '{skincare,matin}'::text[]),
    ('Gym Girl', 'Élan fluide, bleu brume et vitalité douce', 'sky', 'routine-sport', 1, '{sport}'),
    ('Wellness', 'Infusions fumantes, sauge et respiration lente', 'lavender', 'inspiration-tasse', 2, '{sunday_reset}'),
    ('Magie', 'Clair de lune, bougies dorées et rituels', 'orchid', 'routine-soir', 3, '{soir}'),
    ('Nature', 'Prairie en fleurs, papillons et brise légère', 'gold', 'jardin-fleurs', 4, '{}')
), created as (
  insert into public.universes (user_id, name, tagline, accent, illustration, position)
  select p.id, w.name, w.tagline, w.accent, w.illustration, w.position
  from public.profiles p cross join worlds w
  where p.defaults_seeded_at is not null
  returning id, user_id, name
)
insert into public.universe_items (user_id, universe_id, routine_id)
select c.user_id, c.id, r.id
from created c
join worlds w on w.name = c.name
join public.routines r on r.user_id = c.user_id and r.moment = any (w.moments);

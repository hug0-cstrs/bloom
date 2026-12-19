-- =============================================================================
-- Bloom — schéma initial (V1)
-- Toutes les tables sont protégées par RLS : chaque utilisatrice ne voit
-- que ses propres lignes. user_id est rempli automatiquement (auth.uid()).
-- =============================================================================

-- Fonctions utilitaires -------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end $$;

-- Profils ---------------------------------------------------------------------
create table public.profiles (
  id           uuid primary key references auth.users (id) on delete cascade,
  display_name text,
  theme        text not null default 'clair-de-lune'
               check (theme in ('clair-de-lune', 'jardin-enchante', 'nuit-etoilee')),
  timezone     text not null default 'Europe/Paris',
  birth_date   date,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

create trigger profiles_updated_at before update on public.profiles
  for each row execute function public.set_updated_at();

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, display_name)
  values (new.id, coalesce(new.raw_user_meta_data ->> 'display_name', split_part(new.email, '@', 1)));
  return new;
end $$;

create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

alter table public.profiles enable row level security;
create policy "profiles_select_own" on public.profiles for select to authenticated
  using ((select auth.uid()) = id);
create policy "profiles_update_own" on public.profiles for update to authenticated
  using ((select auth.uid()) = id) with check ((select auth.uid()) = id);

-- Tâches ----------------------------------------------------------------------
create table public.tasks (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null default auth.uid() references auth.users (id) on delete cascade,
  title        text not null check (char_length(title) between 1 and 200),
  notes        text,
  due_date     date,
  due_time     time,
  is_priority  boolean not null default false,
  completed_at timestamptz,
  position     integer not null default 0,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);
create index tasks_user_due_idx on public.tasks (user_id, due_date);
create trigger tasks_updated_at before update on public.tasks
  for each row execute function public.set_updated_at();

-- Habitudes -------------------------------------------------------------------
create table public.habits (
  id             uuid primary key default gen_random_uuid(),
  user_id        uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name           text not null check (char_length(name) between 1 and 80),
  icon           text,
  color          text,
  target_per_day smallint not null default 1 check (target_per_day > 0),
  unit           text,
  days_of_week   smallint[] not null default '{}',  -- vide = tous les jours (1 = lundi … 7 = dimanche)
  position       integer not null default 0,
  archived_at    timestamptz,
  created_at     timestamptz not null default now()
);
create index habits_user_idx on public.habits (user_id) where archived_at is null;

create table public.habit_logs (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null default auth.uid() references auth.users (id) on delete cascade,
  habit_id   uuid not null references public.habits (id) on delete cascade,
  log_date   date not null,
  value      smallint not null default 1 check (value >= 0),
  created_at timestamptz not null default now(),
  unique (habit_id, log_date)
);
create index habit_logs_user_date_idx on public.habit_logs (user_id, log_date);

-- Routines --------------------------------------------------------------------
create table public.routines (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name       text not null check (char_length(name) between 1 and 80),
  moment     text not null default 'autre'
             check (moment in ('matin', 'soir', 'sport', 'skincare', 'sunday_reset', 'autre')),
  icon       text,
  position   integer not null default 0,
  created_at timestamptz not null default now()
);
create index routines_user_idx on public.routines (user_id);

create table public.routine_steps (
  id               uuid primary key default gen_random_uuid(),
  user_id          uuid not null default auth.uid() references auth.users (id) on delete cascade,
  routine_id       uuid not null references public.routines (id) on delete cascade,
  title            text not null check (char_length(title) between 1 and 120),
  duration_minutes smallint check (duration_minutes > 0),
  position         integer not null default 0
);
create index routine_steps_routine_idx on public.routine_steps (routine_id, position);

create table public.routine_completions (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null default auth.uid() references auth.users (id) on delete cascade,
  routine_id   uuid not null references public.routines (id) on delete cascade,
  completed_on date not null default current_date,
  steps_done   smallint not null default 0,
  unique (routine_id, completed_on)
);

-- Suivi quotidien (météo intérieure, eau, sommeil, énergie) -------------------
create table public.daily_checkins (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null default auth.uid() references auth.users (id) on delete cascade,
  checkin_date  date not null default current_date,
  mood          text check (mood in ('soleil', 'eclaircie', 'nuageux', 'pluie', 'orage', 'arc_en_ciel')),
  energy        smallint check (energy between 1 and 5),
  water_glasses smallint not null default 0 check (water_glasses >= 0),
  sleep_minutes smallint check (sleep_minutes between 0 and 1440),
  updated_at    timestamptz not null default now(),
  unique (user_id, checkin_date)
);
create trigger daily_checkins_updated_at before update on public.daily_checkins
  for each row execute function public.set_updated_at();

-- Journal unifié --------------------------------------------------------------
create table public.journal_entries (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  entry_type  text not null default 'note'
              check (entry_type in ('note', 'humeur', 'gratitude', 'confiance', 'objectif', 'reve', 'intention', 'tirage')),
  title       text,
  content     text not null default '',
  mood        text,
  entry_date  date not null default current_date,
  is_favorite boolean not null default false,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index journal_user_date_idx on public.journal_entries (user_id, entry_date desc);
create trigger journal_entries_updated_at before update on public.journal_entries
  for each row execute function public.set_updated_at();

-- Notifications push ----------------------------------------------------------
create table public.push_subscriptions (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null default auth.uid() references auth.users (id) on delete cascade,
  endpoint   text not null unique,
  p256dh     text not null,
  auth       text not null,
  user_agent text,
  created_at timestamptz not null default now()
);
create index push_subscriptions_user_idx on public.push_subscriptions (user_id);

-- Rappels ---------------------------------------------------------------------
create table public.reminders (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null default auth.uid() references auth.users (id) on delete cascade,
  title        text not null check (char_length(title) between 1 and 120),
  body         text,
  url          text,
  kind         text not null default 'recurring' check (kind in ('once', 'recurring')),
  fire_at      timestamptz,                         -- pour kind = 'once'
  time_of_day  time,                                -- pour kind = 'recurring'
  days_of_week smallint[] not null default '{}',    -- vide = tous les jours (1 = lundi … 7 = dimanche)
  timezone     text not null default 'Europe/Paris',
  enabled      boolean not null default true,
  next_fire_at timestamptz,
  last_sent_at timestamptz,
  created_at   timestamptz not null default now(),
  check ((kind = 'once' and fire_at is not null) or (kind = 'recurring' and time_of_day is not null))
);
create index reminders_due_idx on public.reminders (next_fire_at) where enabled;

-- Prochaine occurrence d'un rappel récurrent, calculée dans le fuseau de l'utilisatrice
create or replace function public.next_occurrence(
  p_time time, p_days smallint[], p_tz text, p_after timestamptz
) returns timestamptz language plpgsql stable set search_path = '' as $$
declare
  local_now timestamp := p_after at time zone p_tz;
  candidate timestamp;
begin
  for i in 0..7 loop
    candidate := (local_now::date + i) + p_time;
    if candidate > local_now
       and (cardinality(p_days) = 0 or extract(isodow from candidate)::smallint = any (p_days)) then
      return candidate at time zone p_tz;
    end if;
  end loop;
  return null;
end $$;

create or replace function public.reminders_compute_next()
returns trigger language plpgsql set search_path = '' as $$
begin
  if not new.enabled then
    new.next_fire_at := null;
  elsif new.kind = 'once' then
    new.next_fire_at := case when new.fire_at > now() then new.fire_at end;
  else
    new.next_fire_at := public.next_occurrence(new.time_of_day, new.days_of_week, new.timezone, now());
  end if;
  return new;
end $$;

create trigger reminders_next_fire
  before insert or update of kind, fire_at, time_of_day, days_of_week, timezone, enabled
  on public.reminders
  for each row execute function public.reminders_compute_next();

-- Réserve atomiquement les rappels dus (pas de doublon si deux appels se chevauchent)
create or replace function public.claim_due_reminders(p_limit integer default 100)
returns setof public.reminders language plpgsql security definer set search_path = '' as $$
begin
  return query
  with due as (
    select r.id from public.reminders r
    where r.enabled and r.next_fire_at is not null and r.next_fire_at <= now()
    order by r.next_fire_at
    limit p_limit
    for update skip locked
  )
  update public.reminders r set
    last_sent_at = now(),
    next_fire_at = case
      when r.kind = 'once' then null
      else public.next_occurrence(r.time_of_day, r.days_of_week, r.timezone, now())
    end
  from due
  where r.id = due.id
  returning r.*;
end $$;

revoke execute on function public.claim_due_reminders(integer) from public, anon, authenticated;
grant execute on function public.claim_due_reminders(integer) to service_role;

-- RLS générique : « je ne vois et ne modifie que mes lignes » ------------------
do $$
declare
  t text;
begin
  foreach t in array array[
    'tasks', 'habits', 'habit_logs', 'routines', 'routine_steps', 'routine_completions',
    'daily_checkins', 'journal_entries', 'push_subscriptions', 'reminders'
  ] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('create policy %I on public.%I for select to authenticated using ((select auth.uid()) = user_id)', t || '_select_own', t);
    execute format('create policy %I on public.%I for insert to authenticated with check ((select auth.uid()) = user_id)', t || '_insert_own', t);
    execute format('create policy %I on public.%I for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id)', t || '_update_own', t);
    execute format('create policy %I on public.%I for delete to authenticated using ((select auth.uid()) = user_id)', t || '_delete_own', t);
  end loop;
end $$;

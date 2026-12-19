-- =============================================================================
-- Bloom — durcissement du schéma (lot M0.3)
-- Isolation entre comptes, inscription sur invitation, limites de saisie,
-- hydratation comme habitude, planification des routines.
-- =============================================================================

-- 1. Droits -------------------------------------------------------------------
-- La RLS reste la protection principale. On retire en plus tout droit inutile,
-- pour qu'un oubli de policy ne suffise pas à exposer une table.
revoke all on all tables in schema public from anon;
revoke truncate, references, trigger on all tables in schema public from authenticated;
revoke insert, delete on public.profiles from authenticated;
revoke execute on all functions in schema public from public, anon, authenticated;

alter default privileges for role postgres in schema public revoke all on tables from anon;
alter default privileges for role postgres in schema public revoke truncate, references, trigger on tables from authenticated;
alter default privileges for role postgres in schema public revoke all on sequences from anon;
alter default privileges for role postgres in schema public revoke execute on functions from anon, authenticated;
-- Le droit accordé à PUBLIC est un réglage global : il ne se retire pas par schéma.
alter default privileges for role postgres revoke execute on functions from public;

-- Appelée par le trigger des rappels, avec les droits de l'utilisatrice
grant execute on function public.next_occurrence(time, smallint[], text, timestamptz) to authenticated;

-- 2. Une ligne enfant appartient toujours à la propriétaire du parent ----------
-- Une clé étrangère simple n'est pas soumise à la RLS : elle acceptait
-- l'identifiant d'une habitude ou d'une routine d'un autre compte.
alter table public.habits add constraint habits_id_user_key unique (id, user_id);
alter table public.routines add constraint routines_id_user_key unique (id, user_id);

alter table public.habit_logs
  drop constraint habit_logs_habit_id_fkey,
  add constraint habit_logs_habit_fkey foreign key (habit_id, user_id)
    references public.habits (id, user_id) on delete cascade;
alter table public.routine_steps
  drop constraint routine_steps_routine_id_fkey,
  add constraint routine_steps_routine_fkey foreign key (routine_id, user_id)
    references public.routines (id, user_id) on delete cascade;
alter table public.routine_completions
  drop constraint routine_completions_routine_id_fkey,
  add constraint routine_completions_routine_fkey foreign key (routine_id, user_id)
    references public.routines (id, user_id) on delete cascade;

create index routine_steps_user_idx on public.routine_steps (user_id);
create index routine_completions_user_date_idx on public.routine_completions (user_id, completed_on);
create index reminders_user_idx on public.reminders (user_id);

-- 3. La journée est toujours fournie par l'app (current_date est en UTC) -------
alter table public.routine_completions alter column completed_on drop default;
alter table public.daily_checkins alter column checkin_date drop default;
alter table public.journal_entries alter column entry_date drop default;

-- 4. Hydratation : une habitude, et une seule source de vérité -----------------
alter table public.daily_checkins drop column water_glasses;
alter table public.habits
  add column metric text check (metric in ('water'));
create unique index habits_user_metric_key on public.habits (user_id, metric)
  where metric is not null and archived_at is null;

-- 5. Routines : horaire, jours et détail des étapes ---------------------------
alter table public.routines
  add column scheduled_time time,
  add column days_of_week smallint[] not null default '{}';  -- vide = tous les jours
alter table public.routine_steps
  add column description text;

-- 6. Limites de saisie ---------------------------------------------------------
create or replace function public.is_valid_timezone(p_tz text)
returns boolean language plpgsql stable set search_path = '' as $$
begin
  perform now() at time zone p_tz;
  return true;
exception when invalid_parameter_value then
  return false;
end $$;
revoke execute on function public.is_valid_timezone(text) from public, anon;
grant execute on function public.is_valid_timezone(text) to authenticated, service_role, supabase_auth_admin;

alter table public.profiles
  add constraint profiles_display_name_length check (char_length(display_name) between 1 and 50),
  add constraint profiles_timezone_valid check (public.is_valid_timezone(timezone));
alter table public.tasks
  add constraint tasks_notes_length check (char_length(notes) <= 5000);
alter table public.habits
  add constraint habits_icon_length check (char_length(icon) <= 40),
  add constraint habits_color_token check (color ~ '^[a-z][a-z-]{0,29}$'),
  add constraint habits_unit_length check (char_length(unit) <= 20),
  add constraint habits_days_valid check (days_of_week <@ '{1,2,3,4,5,6,7}'::smallint[] and cardinality(days_of_week) <= 7);
alter table public.habit_logs
  add constraint habit_logs_value_max check (value <= 10000);
alter table public.routines
  add constraint routines_icon_length check (char_length(icon) <= 40),
  add constraint routines_days_valid check (days_of_week <@ '{1,2,3,4,5,6,7}'::smallint[] and cardinality(days_of_week) <= 7);
alter table public.routine_steps
  add constraint routine_steps_description_length check (char_length(description) <= 500),
  add constraint routine_steps_duration_max check (duration_minutes <= 600);
alter table public.routine_completions
  add constraint routine_completions_steps_positive check (steps_done >= 0);
alter table public.journal_entries
  add constraint journal_entries_title_length check (char_length(title) <= 200),
  add constraint journal_entries_content_length check (char_length(content) <= 50000),
  add constraint journal_entries_mood_valid
    check (mood in ('soleil', 'eclaircie', 'nuageux', 'pluie', 'orage', 'arc_en_ciel'));
alter table public.push_subscriptions
  add constraint push_subscriptions_endpoint_https check (endpoint ~ '^https://' and char_length(endpoint) <= 2048),
  add constraint push_subscriptions_keys_length check (char_length(p256dh) <= 200 and char_length(auth) <= 100),
  add constraint push_subscriptions_user_agent_length check (char_length(user_agent) <= 512);
alter table public.reminders
  add constraint reminders_body_length check (char_length(body) <= 200),
  -- Chemin interne uniquement : ni « https://… », ni « //site », ni « /\site »
  add constraint reminders_url_internal
    check (url ~ '^/([^/\\[:cntrl:]][^\\[:cntrl:]]*)?$' and char_length(url) <= 500),
  add constraint reminders_days_valid check (days_of_week <@ '{1,2,3,4,5,6,7}'::smallint[] and cardinality(days_of_week) <= 7),
  add constraint reminders_timezone_valid check (public.is_valid_timezone(timezone));

-- 7. Incrément atomique d'une habitude ----------------------------------------
-- Deux « +1 » simultanés comptent pour deux. S'exécute avec les droits de
-- l'utilisatrice : la RLS et la clé étrangère composite s'appliquent.
create or replace function public.increment_habit(p_habit_id uuid, p_date date, p_delta integer default 1)
returns integer language plpgsql security invoker set search_path = '' as $$
declare
  new_value integer;
begin
  if p_delta is null or p_delta not between -10000 and 10000 then
    raise exception 'delta out of range' using errcode = '22003';
  end if;
  insert into public.habit_logs as l (habit_id, log_date, value)
  values (p_habit_id, p_date, greatest(p_delta, 0))
  on conflict (habit_id, log_date) do update
    set value = least(greatest(l.value + p_delta, 0), 10000)
  returning l.value into new_value;
  return new_value;
end $$;
revoke execute on function public.increment_habit(uuid, date, integer) from public, anon;
grant execute on function public.increment_habit(uuid, date, integer) to authenticated;

-- 8. Inscription sur invitation ------------------------------------------------
-- Schéma non exposé par l'API : inaccessible depuis l'app, même connectée.
create schema if not exists private;
revoke all on schema private from public, anon, authenticated;
grant usage on schema private to supabase_auth_admin;

create table private.invitations (
  id         uuid primary key default gen_random_uuid(),
  code_hash  bytea not null unique,  -- le code en clair n'est jamais conservé
  label      text check (char_length(label) <= 80),
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '30 days',
  used_at    timestamptz,
  used_by    uuid references auth.users (id) on delete set null
);
create index invitations_used_by_idx on private.invitations (used_by);
alter table private.invitations enable row level security;  -- aucune policy : aucun accès
revoke all on private.invitations from public, anon, authenticated, service_role;

-- Casse, espaces et tirets ignorés : le code se recopie facilement sur un téléphone
create or replace function private.hash_invitation_code(p_code text)
returns bytea language sql immutable set search_path = '' as $$
  select sha256(convert_to(regexp_replace(upper(coalesce(p_code, '')), '[^A-Z0-9]', '', 'g'), 'UTF8'));
$$;

-- À lancer depuis le SQL Editor : select private.create_invitation('Prénom');
-- Retourne le code une seule fois. 12 caractères parmi 32, soit 60 bits d'aléa.
create or replace function private.create_invitation(p_label text default null)
returns text language plpgsql set search_path = '' as $$
declare
  alphabet constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';  -- sans I, O, 0 ni 1
  bytes constant bytea := extensions.gen_random_bytes(12);
  code text := 'BLOOM';
begin
  for i in 0..11 loop
    if i % 4 = 0 then code := code || '-'; end if;
    code := code || substr(alphabet, get_byte(bytes, i) % 32 + 1, 1);
  end loop;
  insert into private.invitations (code_hash, label)
  values (private.hash_invitation_code(code), p_label);
  return code;
end $$;

-- Hook Supabase Auth : refus propre, avant la création du compte.
create or replace function private.before_user_created(event jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
begin
  if exists (
    select 1 from private.invitations i
    where i.code_hash = private.hash_invitation_code(event -> 'user' -> 'user_metadata' ->> 'invitation_code')
      and i.used_at is null
      and i.expires_at > now()
  ) then
    return '{}'::jsonb;
  end if;
  -- Même réponse pour un code inconnu, expiré ou déjà utilisé
  return jsonb_build_object('error', jsonb_build_object('http_code', 403, 'message', 'invalid_invitation_code'));
end $$;

-- Consomme le code dans la transaction qui crée le compte. C'est la garantie
-- finale : elle tient même si le hook n'est pas activé, et deux inscriptions
-- simultanées ne peuvent pas partager un code.
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  update private.invitations set used_at = now(), used_by = new.id
  where code_hash = private.hash_invitation_code(new.raw_user_meta_data ->> 'invitation_code')
    and used_at is null
    and expires_at > now();
  if not found then
    raise exception 'invalid_invitation_code' using errcode = '42501';
  end if;

  insert into public.profiles (id, display_name)
  values (
    new.id,
    coalesce(
      nullif(left(btrim(new.raw_user_meta_data ->> 'display_name'), 50), ''),
      nullif(left(split_part(new.email, '@', 1), 50), '')
    )
  );
  return new;
end $$;

revoke execute on all functions in schema private from public, anon, authenticated, service_role;
revoke execute on function public.handle_new_user() from public, anon, authenticated;
grant execute on function private.before_user_created(jsonb) to supabase_auth_admin;

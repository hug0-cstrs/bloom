-- M13.1 · Séances de sport (D52) : ce qu'elle a fait, avec le détail des exercices si elle veut.

-- 1. Les séances --------------------------------------------------------------------------
create table public.workouts (
  -- Choisi par l'écran : renvoyer la même séance ne la crée pas en double.
  id               uuid primary key,
  user_id          uuid not null default auth.uid() references auth.users (id) on delete cascade,
  workout_date     date not null,
  kind             text not null
                     check (kind in ('jambes', 'haut', 'complet', 'cardio', 'etirements', 'autre')),
  duration_minutes smallint check (duration_minutes between 1 and 600),
  -- De 1 (rude) à 5 (pleine d'élan).
  feeling          smallint check (feeling between 1 and 5),
  note             text check (char_length(btrim(note)) >= 1 and char_length(note) <= 500),
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  constraint workouts_id_user_key unique (id, user_id)
);
create index workouts_user_date_idx on public.workouts (user_id, workout_date desc, created_at desc);
create trigger workouts_updated_at before update on public.workouts
  for each row execute function public.set_updated_at();

comment on table public.workouts is 'Séance de sport : type, durée, ressenti.';

-- 2. Le détail, facultatif ------------------------------------------------------------------
-- Une ligne = des séries identiques : « 3 × 10 à 40 kg ». 30 lignes au plus par séance, tenues
-- par `position`.
create table public.workout_sets (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null default auth.uid() references auth.users (id) on delete cascade,
  workout_id uuid not null,
  position   smallint not null check (position between 0 and 29),
  exercise   text not null
               check (char_length(btrim(exercise)) >= 1 and char_length(exercise) <= 80),
  sets       smallint not null default 1 check (sets between 1 and 99),
  reps       smallint check (reps between 1 and 999),
  weight_kg  numeric(5, 2) check (weight_kg > 0),
  constraint workout_sets_workout_fkey foreign key (workout_id, user_id)
    references public.workouts (id, user_id) on delete cascade,
  constraint workout_sets_position_key unique (workout_id, position)
);
create index workout_sets_user_idx on public.workout_sets (user_id);
create index workout_sets_workout_idx on public.workout_sets (workout_id, user_id);

comment on table public.workout_sets is 'Exercice d''une séance : séries × répétitions × charge.';

-- 3. RLS --------------------------------------------------------------------------------------
do $$
declare t text;
begin
  foreach t in array array['workouts', 'workout_sets'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('create policy %I on public.%I for select to authenticated using ((select auth.uid()) = user_id)', t || '_select_own', t);
    execute format('create policy %I on public.%I for insert to authenticated with check ((select auth.uid()) = user_id)', t || '_insert_own', t);
    execute format('create policy %I on public.%I for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id)', t || '_update_own', t);
    execute format('create policy %I on public.%I for delete to authenticated using ((select auth.uid()) = user_id)', t || '_delete_own', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
  end loop;
end $$;

-- Au plus 3 000 par compte. Le verrou du profil sérialise les ajouts.
create function public.workouts_enforce_limit()
returns trigger language plpgsql security invoker set search_path = '' as $$
begin
  perform 1 from public.profiles p where p.id = new.user_id for update;
  if (select count(*) from public.workouts w where w.user_id = new.user_id) >= 3000 then
    raise exception 'too many workouts' using errcode = '54000';
  end if;
  return new;
end $$;

create trigger workouts_enforce_limit
  before insert on public.workouts
  for each row execute function public.workouts_enforce_limit();

revoke execute on function public.workouts_enforce_limit() from public, anon, authenticated;

-- 4. Enregistrement ------------------------------------------------------------------------------
-- La séance et ses exercices en une fois. Nouvelle, ou déplacée à un autre jour, elle coche
-- l'habitude Sport de ce jour-là, sans jamais baisser ce qui est déjà noté.
-- `security invoker` : la RLS s'applique.
create function public.save_workout(
  p_id       uuid,
  p_date     date,
  p_kind     text,
  p_duration smallint,
  p_feeling  smallint,
  p_note     text,
  p_sets     jsonb
)
returns void language plpgsql security invoker set search_path = '' as $$
declare
  v_user   uuid := (select auth.uid());
  v_before date;
begin
  if v_user is null then
    raise exception 'not authenticated' using errcode = 'insufficient_privilege';
  end if;
  if jsonb_typeof(p_sets) is distinct from 'array' or jsonb_array_length(p_sets) > 30 then
    raise exception 'a workout has at most 30 exercises' using errcode = 'check_violation';
  end if;

  select w.workout_date into v_before
    from public.workouts w where w.id = p_id and w.user_id = v_user for update;
  if found then
    update public.workouts w
    set workout_date = p_date, kind = p_kind, duration_minutes = p_duration,
        feeling = p_feeling, note = p_note
    where w.id = p_id and w.user_id = v_user;
    delete from public.workout_sets s where s.workout_id = p_id and s.user_id = v_user;
  else
    insert into public.workouts (id, workout_date, kind, duration_minutes, feeling, note)
    values (p_id, p_date, p_kind, p_duration, p_feeling, p_note);
  end if;

  insert into public.workout_sets (workout_id, position, exercise, sets, reps, weight_kg)
  select p_id, (o.n - 1)::smallint, s.exercise, s.sets, s.reps, s.weight
  from jsonb_array_elements(p_sets) with ordinality as o (line, n)
  cross join lateral jsonb_to_record(o.line)
    as s (exercise text, sets smallint, reps smallint, weight numeric);

  if v_before is distinct from p_date then
    insert into public.habit_logs as l (habit_id, log_date, value)
    select h.id, p_date, h.target_per_day
    from public.habits h
    where h.user_id = v_user and h.metric = 'sport' and h.archived_at is null
    on conflict (habit_id, log_date) do update
      set value = excluded.value where l.value < excluded.value;
  end if;
end $$;

revoke execute on function public.save_workout(uuid, date, text, smallint, smallint, text, jsonb)
  from public, anon;
grant execute on function public.save_workout(uuid, date, text, smallint, smallint, text, jsonb)
  to authenticated;

-- 5. La dernière fois ------------------------------------------------------------------------------
-- Pour chaque exercice, sans tenir compte des majuscules : sa ligne la plus récente, la plus
-- lourde ce jour-là. Les 200 derniers exercices pratiqués.
create function public.last_exercises()
returns table (
  exercise text, sets smallint, reps smallint, weight_kg numeric, workout_id uuid, workout_date date)
language sql stable security invoker set search_path = '' as $$
  select t.exercise, t.sets, t.reps, t.weight_kg, t.workout_id, t.workout_date
  from (
    select distinct on (lower(s.exercise))
      s.exercise, s.sets, s.reps, s.weight_kg, s.workout_id, w.workout_date, w.created_at
    from public.workout_sets s
    join public.workouts w on w.id = s.workout_id and w.user_id = s.user_id
    where s.user_id = (select auth.uid())
    order by lower(s.exercise), w.workout_date desc, w.created_at desc,
      s.weight_kg desc nulls last, s.position
  ) t
  order by t.workout_date desc, t.created_at desc, t.exercise
  limit 200;
$$;

revoke execute on function public.last_exercises() from public, anon;
grant execute on function public.last_exercises() to authenticated;

-- M5.1 : rappels liés à une routine, une habitude ou une tâche, et rappels par intervalle (D30).
--
-- - source_type + source_id : l'objet rappelé. La base vérifie qu'il appartient au même compte,
--   supprime ses rappels avec lui et les met en pause tant que la tâche est faite ou l'habitude archivée.
-- - kind = 'interval' : toutes les N minutes dans une plage horaire locale, les jours choisis.
-- - Au plus 100 rappels par compte et 10 par objet.

-- Colonnes et contraintes ---------------------------------------------------------
alter table public.reminders
  add column source_type text check (source_type in ('routine', 'habit', 'task')),
  add column source_id uuid,
  add column interval_minutes smallint check (interval_minutes between 30 and 720),
  add column window_start time,
  add column window_end time,
  add constraint reminders_source_pair check ((source_type is null) = (source_id is null));

alter table public.reminders
  drop constraint reminders_kind_check,
  drop constraint reminders_check;

alter table public.reminders
  add constraint reminders_kind_check check (kind in ('once', 'recurring', 'interval')),
  add constraint reminders_schedule check (
    (kind = 'once' and fire_at is not null)
    or (kind = 'recurring' and time_of_day is not null)
    or (
      kind = 'interval'
      and interval_minutes is not null
      and window_start is not null
      and window_end is not null
      and window_start < window_end
    )
  );

create index reminders_source_idx on public.reminders (source_type, source_id)
  where source_id is not null;

-- Prochaine échéance --------------------------------------------------------------
-- Toutes les p_every minutes de p_start à p_end (inclus), heure locale, les jours p_days
-- (vide = tous les jours). Même règle que next_occurrence pour les changements d'heure :
-- une heure locale qui n'existe pas est décalée par Postgres d'une heure en avant.
create function public.next_interval_occurrence(
  p_every smallint, p_start time, p_end time, p_days smallint[], p_tz text, p_after timestamptz
) returns timestamptz language plpgsql stable set search_path = '' as $$
declare
  local_now timestamp := p_after at time zone p_tz;
  day date;
  steps integer;
  candidate timestamp;
begin
  for i in 0..7 loop
    day := local_now::date + i;
    if cardinality(p_days) = 0 or extract(isodow from day)::smallint = any (p_days) then
      steps := 0;
      if day + p_start <= local_now then
        steps := floor(extract(epoch from local_now - (day + p_start)) / (p_every * 60))::integer + 1;
      end if;
      candidate := day + p_start + make_interval(mins => steps * p_every);
      if candidate <= day + p_end then
        return candidate at time zone p_tz;
      end if;
    end if;
  end loop;
  return null;
end $$;

-- Un rappel lié est en pause tant que sa tâche est faite ou son habitude archivée.
create function public.reminder_source_paused(p_type text, p_id uuid)
returns boolean language sql stable set search_path = '' as $$
  select case p_type
    when 'task' then exists (
      select 1 from public.tasks t where t.id = p_id and t.completed_at is not null
    )
    when 'habit' then exists (
      select 1 from public.habits h where h.id = p_id and h.archived_at is not null
    )
    else false
  end
$$;

-- Échéance suivant p_after, tous types confondus (null : plus rien à envoyer).
create function public.reminder_next(
  p_kind text, p_fire_at timestamptz, p_time time, p_days smallint[],
  p_every smallint, p_start time, p_end time, p_tz text, p_after timestamptz
) returns timestamptz language sql stable set search_path = '' as $$
  select case p_kind
    when 'once' then case when p_fire_at > p_after then p_fire_at end
    when 'recurring' then public.next_occurrence(p_time, p_days, p_tz, p_after)
    when 'interval' then public.next_interval_occurrence(p_every, p_start, p_end, p_days, p_tz, p_after)
  end
$$;

create or replace function public.reminders_compute_next()
returns trigger language plpgsql set search_path = '' as $$
begin
  if not new.enabled or public.reminder_source_paused(new.source_type, new.source_id) then
    new.next_fire_at := null;
  else
    new.next_fire_at := public.reminder_next(
      new.kind, new.fire_at, new.time_of_day, new.days_of_week,
      new.interval_minutes, new.window_start, new.window_end, new.timezone, now()
    );
  end if;
  return new;
end $$;

drop trigger reminders_next_fire on public.reminders;
create trigger reminders_next_fire
  before insert or update of
    kind, fire_at, time_of_day, days_of_week, timezone, enabled,
    interval_minutes, window_start, window_end, source_type, source_id
  on public.reminders
  for each row execute function public.reminders_compute_next();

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
      when public.reminder_source_paused(r.source_type, r.source_id) then null
      else public.reminder_next(
        r.kind, r.fire_at, r.time_of_day, r.days_of_week,
        r.interval_minutes, r.window_start, r.window_end, r.timezone, now()
      )
    end
  from due
  where r.id = due.id
  returning r.*;
end $$;

revoke execute on function public.claim_due_reminders(integer) from public, anon, authenticated;
grant execute on function public.claim_due_reminders(integer) to service_role;

-- Les triggers s'exécutent avec les droits de l'utilisatrice : elle doit pouvoir appeler ces calculs.
revoke execute on function public.next_interval_occurrence(smallint, time, time, smallint[], text, timestamptz) from public, anon;
revoke execute on function public.reminder_source_paused(text, uuid) from public, anon;
revoke execute on function public.reminder_next(text, timestamptz, time, smallint[], smallint, time, time, text, timestamptz) from public, anon;
grant execute on function public.next_interval_occurrence(smallint, time, time, smallint[], text, timestamptz) to authenticated, service_role;
grant execute on function public.reminder_source_paused(text, uuid) to authenticated, service_role;
grant execute on function public.reminder_next(text, timestamptz, time, smallint[], smallint, time, time, text, timestamptz) to authenticated, service_role;

-- Source du même compte, et limites ----------------------------------------------
create function public.reminders_check_source()
returns trigger language plpgsql security invoker set search_path = '' as $$
begin
  if new.source_id is not null and not exists (
    select 1 from public.tasks t
      where new.source_type = 'task' and t.id = new.source_id and t.user_id = new.user_id
    union all
    select 1 from public.habits h
      where new.source_type = 'habit' and h.id = new.source_id and h.user_id = new.user_id
    union all
    select 1 from public.routines r
      where new.source_type = 'routine' and r.id = new.source_id and r.user_id = new.user_id
  ) then
    raise exception 'reminder source not found' using errcode = '23503';
  end if;

  if tg_op = 'INSERT'
     or new.user_id <> old.user_id
     or new.source_id is distinct from old.source_id then
    -- Verrou du profil : deux ajouts simultanés ne dépassent pas la limite.
    perform 1 from public.profiles p where p.id = new.user_id for update;
    if (
      select count(*) from public.reminders r
      where r.user_id = new.user_id and r.id <> new.id
    ) >= 100 then
      raise exception 'too many reminders' using errcode = '54000';
    end if;
    if new.source_id is not null and (
      select count(*) from public.reminders r
      where r.user_id = new.user_id
        and r.source_type = new.source_type
        and r.source_id = new.source_id
        and r.id <> new.id
    ) >= 10 then
      raise exception 'too many reminders for this source' using errcode = '54000';
    end if;
  end if;
  return new;
end $$;

create trigger reminders_check_source
  before insert or update of source_type, source_id, user_id on public.reminders
  for each row execute function public.reminders_check_source();

revoke execute on function public.reminders_check_source() from public, anon, authenticated;

-- Les rappels suivent leur source ---------------------------------------------------
-- Supprimée : ses rappels partent avec elle. Faite, archivée ou rouverte : l'échéance est recalculée.
create function public.reminders_follow_source()
returns trigger language plpgsql security invoker set search_path = '' as $$
begin
  if tg_op = 'DELETE' then
    delete from public.reminders r
    where r.source_type = tg_argv[0] and r.source_id = old.id;
    return old;
  end if;
  update public.reminders r set enabled = r.enabled
  where r.source_type = tg_argv[0] and r.source_id = new.id;
  return new;
end $$;

revoke execute on function public.reminders_follow_source() from public, anon, authenticated;

create trigger tasks_reminders_cleanup
  after delete on public.tasks
  for each row execute function public.reminders_follow_source('task');
create trigger tasks_reminders_pause
  after update of completed_at on public.tasks
  for each row when (old.completed_at is distinct from new.completed_at)
  execute function public.reminders_follow_source('task');

create trigger habits_reminders_cleanup
  after delete on public.habits
  for each row execute function public.reminders_follow_source('habit');
create trigger habits_reminders_pause
  after update of archived_at on public.habits
  for each row when (old.archived_at is distinct from new.archived_at)
  execute function public.reminders_follow_source('habit');

create trigger routines_reminders_cleanup
  after delete on public.routines
  for each row execute function public.reminders_follow_source('routine');

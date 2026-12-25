-- Jardin Bloom (D46) : une fleur par journée où au moins 80 % des habitudes prévues sont tenues.
-- Une fleur éclose ne fane jamais : elle est gardée ici, car changer les jours d'une habitude ou
-- en ajouter une changerait sinon le calcul des journées passées.
create table public.garden_blooms (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  bloomed_on date not null,
  created_at timestamptz not null default now(),
  unique (user_id, bloomed_on)
);

comment on table public.garden_blooms is 'Journées écloses du Jardin Bloom, tenues par la base.';

-- Lecture seule, exception aux 4 policies habituelles : seule la base fait éclore une fleur.
alter table public.garden_blooms enable row level security;
create policy garden_blooms_select_own on public.garden_blooms
  for select to authenticated using ((select auth.uid()) = user_id);
revoke all on public.garden_blooms from anon, authenticated;
grant select on public.garden_blooms to authenticated;

-- Une ligne par jour : habitudes prévues, habitudes tenues, fleur éclose ou non.
-- Seule règle du jardin : l'écran, les déclencheurs et la reprise de l'historique l'utilisent.
-- Une habitude est suivie depuis sa création (ou sa première saisie) jusqu'à son archivage ; le
-- jour de l'archivage, elle ne compte que tenue. Aujourd'hui se juge avec l'objectif actuel,
-- un jour passé avec celui qu'il avait. S'exécute avec les droits de l'appelant (RLS).
create function public.garden_days(p_user uuid, p_from date, p_to date)
returns table (day date, planned integer, met integer, bloomed boolean)
language sql stable security invoker set search_path = '' as $$
  with me as (
    select p.id, p.timezone, (now() at time zone p.timezone)::date as today
    from public.profiles p where p.id = p_user
  ),
  days as (
    select p_from + i as day from generate_series(0, least(p_to - p_from, 366)) i
  ),
  tracked as (
    select h.id, h.target_per_day, h.days_of_week,
      least(
        (h.created_at at time zone me.timezone)::date,
        (select min(l.log_date) from public.habit_logs l where l.habit_id = h.id)
      ) as since,
      (h.archived_at at time zone me.timezone)::date as until
    from public.habits h join me on me.id = h.user_id
  ),
  judged as (
    select d.day, t.until,
      coalesce(
        l.value >= case when d.day = (select me.today from me) then t.target_per_day else l.target end,
        false
      ) as met
    from days d
    join tracked t on d.day >= t.since
      and (t.until is null or d.day <= t.until)
      and (cardinality(t.days_of_week) = 0 or extract(isodow from d.day)::smallint = any (t.days_of_week))
    left join public.habit_logs l on l.habit_id = t.id and l.log_date = d.day
  ),
  totals as (
    select j.day, count(*)::integer as planned, (count(*) filter (where j.met))::integer as met
    from judged j
    where j.until is null or j.day < j.until or j.met
    group by j.day
  )
  select d.day, coalesce(t.planned, 0), coalesce(t.met, 0),
    exists (select 1 from public.garden_blooms b where b.user_id = p_user and b.bloomed_on = d.day)
  from days d left join totals t on t.day = d.day
  order by d.day
$$;
revoke execute on function public.garden_days(uuid, date, date) from public, anon;
grant execute on function public.garden_days(uuid, date, date) to authenticated;

-- Ouvre la fleur d'une journée. Ne la referme que si `p_may_close`. Le verrou du profil met deux
-- saisies simultanées l'une après l'autre : la seconde voit la première.
create function private.tend_garden(p_user uuid, p_day date, p_may_close boolean)
returns void language plpgsql security definer set search_path = '' as $$
begin
  perform 1 from public.profiles p where p.id = p_user for no key update;
  -- Compte en cours de suppression : il n'y a plus de jardin.
  if not found or not exists (select 1 from auth.users u where u.id = p_user) then
    return;
  end if;
  if exists (
    select 1 from public.garden_days(p_user, p_day, p_day) g
    where g.planned > 0 and g.met * 5 >= g.planned * 4
  ) then
    insert into public.garden_blooms (user_id, bloomed_on) values (p_user, p_day)
    on conflict (user_id, bloomed_on) do nothing;
  elsif p_may_close then
    delete from public.garden_blooms b where b.user_id = p_user and b.bloomed_on = p_day;
  end if;
end $$;

-- Une saisie tenue peut ouvrir la fleur ; la corriger à la baisse peut la refermer.
create function private.garden_after_log()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.value >= new.target then
    perform private.tend_garden(new.user_id, new.log_date, false);
  elsif tg_op = 'UPDATE' and old.value >= old.target and new.value < old.value then
    perform private.tend_garden(new.user_id, new.log_date, true);
  end if;
  return null;
end $$;

create trigger habit_logs_tend_garden
  after insert or update of value on public.habit_logs
  for each row execute function private.garden_after_log();

-- Archiver, supprimer ou alléger une habitude peut suffire à ouvrir la fleur du jour, jamais à la
-- refermer.
create function private.garden_after_habit()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_today date;
begin
  select (now() at time zone p.timezone)::date into v_today
  from public.profiles p where p.id = old.user_id;
  if v_today is not null then
    perform private.tend_garden(old.user_id, v_today, false);
  end if;
  return null;
end $$;

create trigger habits_tend_garden
  after delete or update of archived_at, days_of_week, target_per_day on public.habits
  for each row execute function private.garden_after_habit();

revoke execute on function private.tend_garden(uuid, date, boolean) from public, anon, authenticated, service_role;
revoke execute on function private.garden_after_log() from public, anon, authenticated, service_role;
revoke execute on function private.garden_after_habit() from public, anon, authenticated, service_role;

-- Reprise de l'historique : les journées déjà réussies ont leur fleur.
insert into public.garden_blooms (user_id, bloomed_on)
select l.user_id, l.log_date
from (select distinct user_id, log_date from public.habit_logs) l
cross join lateral public.garden_days(l.user_id, l.log_date, l.log_date) g
where g.planned > 0 and g.met * 5 >= g.planned * 4;

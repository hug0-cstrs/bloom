-- M6.1 : « Mon voyage » du profil (D33), en lecture seule.
--
-- Un jour est actif quand quelque chose y a été noté : météo intérieure ou suivi,
-- une habitude comptée, une routine commencée, une tâche faite (date locale du fuseau
-- du profil). La série compte les jours actifs consécutifs jusqu'à `p_today` ; si
-- aujourd'hui est encore vide, elle part d'hier. Les fleurs écloses sont les habitudes
-- tenues, les routines terminées et les tâches faites.
--
-- `p_today` vient de l'app (date locale, src/lib/dates.ts) : jamais `current_date`, en UTC.
-- Security invoker : la RLS limite tout au compte connecté.

create function public.profile_stats(p_today date)
returns table (active_days integer, streak integer, flowers integer)
language sql stable security invoker set search_path = '' as $$
  with me as (
    select p.id, p.timezone from public.profiles p where p.id = auth.uid()
  ),
  days as (
    select c.checkin_date as d from public.daily_checkins c, me where c.user_id = me.id
    union
    select l.log_date from public.habit_logs l, me where l.user_id = me.id and l.value > 0
    union
    select r.completed_on from public.routine_completions r, me
      where r.user_id = me.id and r.steps_done > 0
    union
    select (t.completed_at at time zone me.timezone)::date from public.tasks t, me
      where t.user_id = me.id and t.completed_at is not null
  ),
  active as (
    select distinct d from days where d <= p_today
  ),
  -- Îlots de jours consécutifs : d - rang est constant dans un même îlot.
  islands as (
    select d, d - (row_number() over (order by d))::integer as island from active
  ),
  anchor as (
    select case when exists (select 1 from active where d = p_today) then p_today else p_today - 1 end as d
  )
  select
    (select count(*)::integer from active),
    coalesce((
      select count(*)::integer from islands
      where island = (select i.island from islands i, anchor where i.d = anchor.d)
    ), 0),
    (
      (select count(*)::integer from public.habit_logs l, me
        where l.user_id = me.id and l.log_date <= p_today and l.value >= greatest(coalesce(l.target, 1), 1))
      + (select count(*)::integer from public.routine_completions r, me
        where r.user_id = me.id and r.completed_on <= p_today and r.steps_done > 0
          and r.steps_done >= (select count(*) from public.routine_steps s where s.routine_id = r.routine_id))
      + (select count(*)::integer from public.tasks t, me
        where t.user_id = me.id and t.completed_at is not null)
    )
  from me
$$;

revoke execute on function public.profile_stats(date) from public, anon;
grant execute on function public.profile_stats(date) to authenticated;

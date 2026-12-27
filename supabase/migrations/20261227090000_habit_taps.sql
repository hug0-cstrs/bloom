-- Un geste noté sans connexion peut être envoyé deux fois : la réponse s'est perdue, ou l'app
-- s'est fermée avant de l'avoir. Chaque geste porte donc un numéro choisi par l'appareil, et la
-- journée garde les derniers reçus : un numéro déjà vu ne compte pas une seconde fois.
alter table public.habit_logs
  add column taps uuid[] not null default '{}',
  add constraint habit_logs_taps_max check (cardinality(taps) <= 100);
comment on column public.habit_logs.taps is
  'Numéros des derniers gestes comptés ce jour-là, le plus récent en premier.';

-- Remplacée, et non doublée : l'API ne saurait pas choisir entre deux versions. Sans `p_tap`,
-- elle fait exactement comme avant.
drop function public.increment_habit(uuid, date, integer);
create function public.increment_habit(
  p_habit_id uuid,
  p_date date,
  p_delta integer default 1,
  p_tap uuid default null
)
returns integer language plpgsql security invoker set search_path = '' as $$
declare
  new_value integer;
begin
  if p_delta is null or p_delta not between -10000 and 10000 then
    raise exception 'delta out of range' using errcode = '22003';
  end if;
  insert into public.habit_logs as l (habit_id, log_date, value, taps)
  values (p_habit_id, p_date, greatest(p_delta, 0), array_remove(array[p_tap], null))
  on conflict (habit_id, log_date) do update
    set value = least(greatest(l.value + p_delta, 0), 10000),
        taps = (excluded.taps || l.taps)[1:100]
    where not (l.taps @> excluded.taps and cardinality(excluded.taps) > 0)
  returning l.value into new_value;
  -- Déjà compté : la valeur du jour, sans rien changer.
  if new_value is null then
    select l.value into new_value
    from public.habit_logs l
    where l.habit_id = p_habit_id and l.log_date = p_date;
  end if;
  return new_value;
end $$;
revoke execute on function public.increment_habit(uuid, date, integer, uuid) from public, anon;
grant execute on function public.increment_habit(uuid, date, integer, uuid) to authenticated;

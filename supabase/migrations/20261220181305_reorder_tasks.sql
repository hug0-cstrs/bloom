-- Enregistre le nouvel ordre d'une liste de tâches, en une fois : tout ou rien.
-- `security invoker` : la RLS s'applique, seules les tâches du compte connecté sont modifiables.
create function public.reorder_tasks(p_ids uuid[])
returns void language plpgsql security invoker set search_path = '' as $$
declare
  v_first   integer;
  v_updated integer;
begin
  if cardinality(p_ids) > 500 then
    raise exception 'too many tasks' using errcode = 'program_limit_exceeded';
  end if;

  -- La liste garde sa place parmi les autres tâches.
  select min(t.position) into v_first
  from public.tasks t
  where t.id = any (p_ids) and t.user_id = (select auth.uid());

  update public.tasks t
  set position = v_first + o.rank - 1
  from unnest(p_ids) with ordinality as o (id, rank)
  where t.id = o.id and t.user_id = (select auth.uid());
  get diagnostics v_updated = row_count;

  -- Tâche supprimée entre-temps, en double ou d'un autre compte : rien n'est enregistré.
  if v_updated is distinct from cardinality(p_ids) then
    raise exception 'unknown task' using errcode = 'no_data_found';
  end if;
end;
$$;

revoke execute on function public.reorder_tasks(uuid[]) from public, anon;
grant execute on function public.reorder_tasks(uuid[]) to authenticated;

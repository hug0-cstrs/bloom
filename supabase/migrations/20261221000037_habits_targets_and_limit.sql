-- M4.1 · Habitudes : objectif du jour et limite par compte (D28).

-- 1. Objectif en vigueur le jour de la saisie ------------------------------------
-- Une série déjà gagnée ne se perd pas quand l'objectif change : chaque jour est
-- jugé avec l'objectif qu'il avait. Rempli par la base à chaque saisie.
alter table public.habit_logs add column target smallint;

update public.habit_logs l
set target = h.target_per_day
from public.habits h
where h.id = l.habit_id;

-- Le défaut ne sert qu'au typage : le déclencheur remplace toujours la valeur.
alter table public.habit_logs
  alter column target set default 1,
  alter column target set not null,
  add constraint habit_logs_target_positive check (target > 0);

-- S'exécute avec les droits de l'utilisatrice : l'habitude d'une autre reste
-- invisible, et la clé étrangère composite refuse ensuite la ligne.
create function public.habit_logs_set_target()
returns trigger language plpgsql security invoker set search_path = '' as $$
begin
  new.target := coalesce(
    (select h.target_per_day from public.habits h where h.id = new.habit_id),
    1
  );
  return new;
end $$;

create trigger habit_logs_set_target
  before insert or update of value on public.habit_logs
  for each row execute function public.habit_logs_set_target();

revoke execute on function public.habit_logs_set_target() from public, anon, authenticated;

-- 2. Au plus 50 habitudes actives par compte -------------------------------------
-- Les archivées ne comptent pas. Le verrou du profil sérialise deux créations
-- simultanées.
create function public.habits_enforce_limit()
returns trigger language plpgsql security invoker set search_path = '' as $$
begin
  if new.archived_at is null and (tg_op = 'INSERT' or old.archived_at is not null) then
    perform 1 from public.profiles p where p.id = new.user_id for update;
    if (
      select count(*) from public.habits h
      where h.user_id = new.user_id and h.archived_at is null and h.id <> new.id
    ) >= 50 then
      raise exception 'too many active habits' using errcode = '54000';
    end if;
  end if;
  return new;
end $$;

create trigger habits_enforce_limit
  before insert or update of archived_at on public.habits
  for each row execute function public.habits_enforce_limit();

revoke execute on function public.habits_enforce_limit() from public, anon, authenticated;

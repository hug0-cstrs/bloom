-- Suppression du compte (D34) : Supabase Auth supprime l'utilisateur sous le rôle
-- supabase_auth_admin, et la cascade efface ses tâches, habitudes et routines.
-- Leurs triggers de nettoyage tournaient avec les droits de l'appelant, qui n'en a
-- aucun sur public.reminders : la suppression échouait (500).
--
-- Une fonction dédiée aux suppressions, avec les droits de son propriétaire. Elle ne
-- touche que les rappels de l'objet supprimé et du même compte : rien de plus que ce
-- que la RLS laissait faire à l'utilisatrice, ni que ce que la cascade efface déjà.
-- La mise en pause (reminders_follow_source) reste en security invoker.

create function public.reminders_drop_with_source()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  delete from public.reminders r
  where r.source_type = tg_argv[0]
    and r.source_id = old.id
    and r.user_id = old.user_id;
  return old;
end $$;

revoke execute on function public.reminders_drop_with_source() from public, anon, authenticated;

drop trigger tasks_reminders_cleanup on public.tasks;
create trigger tasks_reminders_cleanup
  after delete on public.tasks
  for each row execute function public.reminders_drop_with_source('task');

drop trigger habits_reminders_cleanup on public.habits;
create trigger habits_reminders_cleanup
  after delete on public.habits
  for each row execute function public.reminders_drop_with_source('habit');

drop trigger routines_reminders_cleanup on public.routines;
create trigger routines_reminders_cleanup
  after delete on public.routines
  for each row execute function public.reminders_drop_with_source('routine');

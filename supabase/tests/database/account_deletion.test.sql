-- Suppression du compte (D34) : effacer l'utilisateur d'auth.users efface toutes ses
-- données, sans toucher aux autres comptes. Une table ajoutée plus tard sans
-- « on delete cascade » vers auth.users fait échouer ce fichier.
begin;
create extension if not exists pgtap with schema extensions;
select * from no_plan();

insert into auth.users (id, email, raw_user_meta_data) values
  ('aaaaaaaa-0000-4000-8000-000000000001', 'alice@test.local',
   jsonb_build_object('invitation_code', private.create_invitation('alice'))),
  ('bbbbbbbb-0000-4000-8000-000000000002', 'bob@test.local',
   jsonb_build_object('invitation_code', private.create_invitation('bob')));

-- Une ligne par table, pour Alice et pour Bob.
create function pg_temp.fill(p_user uuid, p_tag text) returns void language plpgsql as $$
declare
  v_habit uuid := gen_random_uuid();
  v_routine uuid := gen_random_uuid();
  v_entry uuid := gen_random_uuid();
  v_universe uuid := gen_random_uuid();
  v_image uuid := gen_random_uuid();
  v_workout uuid := gen_random_uuid();
  v_recipe uuid := gen_random_uuid();
begin
  insert into public.tasks (user_id, title) values (p_user, 'Tâche');
  insert into public.habits (id, user_id, name) values (v_habit, p_user, 'Habitude');
  -- Tenue : la base fait éclore la fleur de ce jour-là (garden_blooms).
  insert into public.habit_logs (user_id, habit_id, log_date, value) values (p_user, v_habit, '2026-01-01', 1);
  insert into public.routines (id, user_id, name) values (v_routine, p_user, 'Routine');
  insert into public.routine_steps (user_id, routine_id, title) values (p_user, v_routine, 'Étape');
  insert into public.routine_completions (user_id, routine_id, completed_on) values (p_user, v_routine, '2026-01-01');
  insert into public.daily_checkins (user_id, checkin_date) values (p_user, '2026-01-01');
  insert into public.universes (id, user_id, name, accent, illustration) values (v_universe, p_user, 'Univers', 'sky', 'routine-soir');
  insert into public.universe_items (user_id, universe_id, habit_id) values (p_user, v_universe, v_habit);
  insert into public.inspirations (id, user_id, width, height) values (v_image, p_user, 10, 10);
  insert into public.universe_items (user_id, universe_id, inspiration_id) values (p_user, v_universe, v_image);
  update public.universes set cover_id = v_image where id = v_universe;
  insert into public.workouts (id, user_id, workout_date, kind) values (v_workout, p_user, '2026-01-01', 'cardio');
  insert into public.workout_sets (user_id, workout_id, position, exercise) values (p_user, v_workout, 0, 'Course');
  insert into public.recipes (id, user_id, title) values (v_recipe, p_user, 'Recette');
  insert into public.meal_plans (user_id, plan_date, slot, title, recipe_id) values (p_user, '2026-01-01', 'midi', 'Recette', v_recipe);
  insert into public.shopping_items (id, user_id, label, aisle) values (gen_random_uuid(), p_user, 'Tomates', 'autre');
  insert into public.chores (id, user_id, title, every) values (gen_random_uuid(), p_user, 'Vitres', 'mois');
  insert into public.grimoire_favorites (user_id, page) values (p_user, 'pierres/amethyste');
  insert into public.grimoire_notes (user_id, page, content) values (p_user, 'pierres/amethyste', 'Note');
  insert into public.tarot_draws (user_id, draw_date, card) values (p_user, '2026-01-01', 'tarot/lune');
  insert into public.journal_entries (id, user_id, entry_date, content) values (v_entry, p_user, '2026-01-01', 'Secret');
  insert into public.journal_photos (id, user_id, entry_id, width, height) values (gen_random_uuid(), p_user, v_entry, 10, 10);
  insert into public.journal_passkeys (user_id, credential_id, public_key, device)
    values (p_user, repeat('a', 22), repeat('b', 100), 'iphone');
  insert into public.push_subscriptions (user_id, endpoint, p256dh, auth)
    values (p_user, 'https://push.example/' || p_tag, 'p', 'a');
  insert into public.reminders (user_id, title, time_of_day) values (p_user, 'Rappel', '08:00');
  -- Un rappel lié à une tâche : sa suppression passe par le trigger de nettoyage.
  insert into public.reminders (user_id, title, time_of_day, source_type, source_id)
    select p_user, 'Rappel lié', '09:00', 'task', t.id from public.tasks t where t.user_id = p_user;
end $$;
select pg_temp.fill('aaaaaaaa-0000-4000-8000-000000000001', 'alice');
select pg_temp.fill('bbbbbbbb-0000-4000-8000-000000000002', 'bob');

-- Toutes les tables de public, avec la colonne qui désigne le compte.
create temp table owned as
  select c.relname::text as name, case c.relname when 'profiles' then 'id' else 'user_id' end as owner
  from pg_class c where c.relnamespace = 'public'::regnamespace and c.relkind in ('r', 'p')
  -- Dates de lune : communes à tous les comptes, elles ne partent avec aucun.
  and c.relname <> 'moon_events';

create function pg_temp.rows_of(p_table text, p_owner text, p_user uuid) returns int
language plpgsql as $$
declare n int;
begin
  execute format('select count(*) from public.%I where %I = $1', p_table, p_owner) into n using p_user;
  return n;
end $$;

select is(
  (select count(*)::int from owned where pg_temp.rows_of(name, owner, 'aaaaaaaa-0000-4000-8000-000000000001') = 0),
  0, 'avant : Alice a au moins une ligne dans chaque table');

delete from auth.users where id = 'aaaaaaaa-0000-4000-8000-000000000001';

select is(
  (select array_agg(name order by name) from owned
   where pg_temp.rows_of(name, owner, 'aaaaaaaa-0000-4000-8000-000000000001') > 0),
  null, 'après : plus aucune ligne d''Alice, dans aucune table');
select is(
  (select count(*)::int from owned where pg_temp.rows_of(name, owner, 'bbbbbbbb-0000-4000-8000-000000000002') = 0),
  0, 'Bob garde toutes ses données');

select is(
  (select count(*)::int from private.invitations where label = 'alice' and used_by is null and used_at is not null),
  1, 'l''invitation reste marquée utilisée, sans lien vers le compte effacé');
select is(
  (select count(*)::int from private.invitations i join auth.users u on u.id = i.used_by where i.label = 'bob'),
  1, 'l''invitation de Bob le désigne toujours');

-- Garde-fou : toute table de public renvoie vers auth.users avec « on delete cascade »,
-- directement ou par la table qui la porte.
select is(
  (select array_agg(o.name order by o.name) from owned o
   where not exists (
     select 1 from pg_constraint k
     where k.contype = 'f' and k.conrelid = ('public.' || o.name)::regclass
       and k.confdeltype = 'c'
       and (k.confrelid = 'auth.users'::regclass or k.confrelid::regclass::text like 'public.%'))),
  null, 'chaque table s''efface en cascade avec le compte');

-- Le nettoyage des rappels tourne avec les droits de son propriétaire : Supabase Auth
-- supprime le compte sous un rôle qui n'a aucun droit sur public.reminders.
select is(
  (select array_agg(t.tgname::text order by t.tgname) from pg_trigger t
   where t.tgfoid = 'public.reminders_drop_with_source'::regproc),
  array['habits_reminders_cleanup', 'routines_reminders_cleanup', 'tasks_reminders_cleanup'],
  'les trois suppressions passent par reminders_drop_with_source');
select ok(
  (select prosecdef and proconfig = array['search_path=""'] from pg_proc
   where oid = 'public.reminders_drop_with_source'::regproc),
  'security definer, search_path vide');
select ok(
  not has_function_privilege('authenticated', 'public.reminders_drop_with_source()', 'execute'),
  'personne ne peut l''appeler directement');

-- Supprimer une tâche de Bob efface encore son rappel lié, et rien d'autre.
delete from public.tasks where user_id = 'bbbbbbbb-0000-4000-8000-000000000002';
select is(
  (select count(*)::int from public.reminders where user_id = 'bbbbbbbb-0000-4000-8000-000000000002'),
  1, 'la tâche supprimée emporte son rappel lié ; le rappel libre reste');

select * from finish();
rollback;

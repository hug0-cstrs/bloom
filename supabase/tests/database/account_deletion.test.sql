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
begin
  insert into public.tasks (user_id, title) values (p_user, 'Tâche');
  insert into public.habits (id, user_id, name) values (v_habit, p_user, 'Habitude');
  insert into public.habit_logs (user_id, habit_id, log_date) values (p_user, v_habit, '2026-01-01');
  insert into public.routines (id, user_id, name) values (v_routine, p_user, 'Routine');
  insert into public.routine_steps (user_id, routine_id, title) values (p_user, v_routine, 'Étape');
  insert into public.routine_completions (user_id, routine_id, completed_on) values (p_user, v_routine, '2026-01-01');
  insert into public.daily_checkins (user_id, checkin_date) values (p_user, '2026-01-01');
  insert into public.journal_entries (user_id, entry_date, content) values (p_user, '2026-01-01', 'Secret');
  insert into public.push_subscriptions (user_id, endpoint, p256dh, auth)
    values (p_user, 'https://push.example/' || p_tag, 'p', 'a');
  insert into public.reminders (user_id, title, time_of_day) values (p_user, 'Rappel', '08:00');
end $$;
select pg_temp.fill('aaaaaaaa-0000-4000-8000-000000000001', 'alice');
select pg_temp.fill('bbbbbbbb-0000-4000-8000-000000000002', 'bob');

-- Toutes les tables de public, avec la colonne qui désigne le compte.
create temp table owned as
  select c.relname::text as name, case c.relname when 'profiles' then 'id' else 'user_id' end as owner
  from pg_class c where c.relnamespace = 'public'::regnamespace and c.relkind in ('r', 'p');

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

select * from finish();
rollback;

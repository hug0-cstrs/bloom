-- Isolation entre comptes : table par table, pour les quatre opérations.
-- Une table ajoutée plus tard sans RLS ou sans jeu d'essai fait échouer ce fichier.
begin;
create extension if not exists pgtap with schema extensions;
select * from no_plan();

insert into auth.users (id, email, raw_user_meta_data) values
  ('aaaaaaaa-0000-4000-8000-000000000001', 'alice@test.local',
   jsonb_build_object('invitation_code', private.create_invitation())),
  ('bbbbbbbb-0000-4000-8000-000000000002', 'bob@test.local',
   jsonb_build_object('invitation_code', private.create_invitation()));

-- Une ligne d'Alice par table
insert into public.tasks (user_id, title) values ('aaaaaaaa-0000-4000-8000-000000000001', 'Tâche');
insert into public.habits (id, user_id, name) values
  ('aaaaaaaa-1111-4000-8000-000000000001', 'aaaaaaaa-0000-4000-8000-000000000001', 'Habitude');
-- Tenue, cette habitude fait éclore la fleur du jour : la ligne de garden_blooms.
insert into public.habit_logs (user_id, habit_id, log_date) values
  ('aaaaaaaa-0000-4000-8000-000000000001', 'aaaaaaaa-1111-4000-8000-000000000001', '2026-01-01');
insert into public.routines (id, user_id, name) values
  ('aaaaaaaa-2222-4000-8000-000000000001', 'aaaaaaaa-0000-4000-8000-000000000001', 'Routine');
insert into public.routine_steps (user_id, routine_id, title) values
  ('aaaaaaaa-0000-4000-8000-000000000001', 'aaaaaaaa-2222-4000-8000-000000000001', 'Étape');
insert into public.routine_completions (user_id, routine_id, completed_on) values
  ('aaaaaaaa-0000-4000-8000-000000000001', 'aaaaaaaa-2222-4000-8000-000000000001', '2026-01-01');
insert into public.daily_checkins (user_id, checkin_date) values ('aaaaaaaa-0000-4000-8000-000000000001', '2026-01-01');
insert into public.universes (id, user_id, name, accent, illustration) values
  ('aaaaaaaa-5555-4000-8000-000000000001', 'aaaaaaaa-0000-4000-8000-000000000001', 'Univers', 'sky', 'routine-soir');
insert into public.universe_items (user_id, universe_id, routine_id) values
  ('aaaaaaaa-0000-4000-8000-000000000001', 'aaaaaaaa-5555-4000-8000-000000000001', 'aaaaaaaa-2222-4000-8000-000000000001');
insert into public.inspirations (id, user_id, width, height) values
  ('aaaaaaaa-6666-4000-8000-000000000001', 'aaaaaaaa-0000-4000-8000-000000000001', 10, 10);
insert into public.workouts (id, user_id, workout_date, kind) values
  ('aaaaaaaa-7777-4000-8000-000000000001', 'aaaaaaaa-0000-4000-8000-000000000001', '2026-01-01', 'cardio');
insert into public.workout_sets (user_id, workout_id, position, exercise) values
  ('aaaaaaaa-0000-4000-8000-000000000001', 'aaaaaaaa-7777-4000-8000-000000000001', 0, 'Course');
insert into public.recipes (id, user_id, title) values
  ('aaaaaaaa-8888-4000-8000-000000000001', 'aaaaaaaa-0000-4000-8000-000000000001', 'Recette');
insert into public.meal_plans (user_id, plan_date, slot, title, recipe_id) values
  ('aaaaaaaa-0000-4000-8000-000000000001', '2026-01-01', 'midi', 'Recette', 'aaaaaaaa-8888-4000-8000-000000000001');
insert into public.shopping_items (id, user_id, label, aisle) values
  ('aaaaaaaa-9999-4000-8000-000000000001', 'aaaaaaaa-0000-4000-8000-000000000001', 'Tomates', 'autre');
insert into public.chores (id, user_id, title, every) values
  ('aaaaaaaa-9999-4000-8000-000000000002', 'aaaaaaaa-0000-4000-8000-000000000001', 'Vitres', 'mois');
insert into public.grimoire_favorites (user_id, page) values ('aaaaaaaa-0000-4000-8000-000000000001', 'pierres/amethyste');
insert into public.grimoire_notes (user_id, page, content) values ('aaaaaaaa-0000-4000-8000-000000000001', 'pierres/amethyste', 'Note');
insert into public.tarot_draws (user_id, draw_date, card) values ('aaaaaaaa-0000-4000-8000-000000000001', '2026-01-01', 'tarot/lune');
insert into public.journal_entries (id, user_id, entry_date) values
  ('aaaaaaaa-3333-4000-8000-000000000001', 'aaaaaaaa-0000-4000-8000-000000000001', '2026-01-01');
insert into public.journal_photos (id, user_id, entry_id, width, height) values
  ('aaaaaaaa-4444-4000-8000-000000000001', 'aaaaaaaa-0000-4000-8000-000000000001', 'aaaaaaaa-3333-4000-8000-000000000001', 10, 10);
insert into public.journal_passkeys (user_id, credential_id, public_key, device) values
  ('aaaaaaaa-0000-4000-8000-000000000001', repeat('a', 22), repeat('b', 100), 'iphone');
insert into public.push_subscriptions (user_id, endpoint, p256dh, auth) values
  ('aaaaaaaa-0000-4000-8000-000000000001', 'https://push.example/alice', 'p', 'a');
insert into public.reminders (user_id, title, time_of_day) values
  ('aaaaaaaa-0000-4000-8000-000000000001', 'Rappel', '08:00');

create temp table owned on commit drop as
  select c.relname::text as name, case c.relname when 'profiles' then 'id' else 'user_id' end as owner
  from pg_class c where c.relnamespace = 'public'::regnamespace and c.relkind in ('r', 'p')
  -- Dates de lune : communes à tous les comptes, sans donnée personnelle. Vérifiées dans moon.test.sql.
  and c.relname <> 'moon_events';
grant select on owned to authenticated, anon;

-- Structure
select ok(c.relrowsecurity, c.relname || ' : RLS activée')
  from pg_class c where c.relnamespace = 'public'::regnamespace and c.relkind in ('r', 'p');
select ok(not has_table_privilege('anon', format('public.%I', name), p), format('%s : anon sans droit %s', name, p))
  from owned, unnest(array['select', 'insert', 'update', 'delete', 'truncate']) p;
-- Seule exception : les limites d'essais, appelées avant toute session (connexion,
-- inscription). Elles n'acceptent que des empreintes et ne lisent aucune donnée (D37).
select is(
  (select array_agg(p.proname::text order by p.proname) from pg_proc p
     where p.pronamespace = 'public'::regnamespace
     and has_function_privilege('anon', p.oid, 'execute')
     and not exists (select 1 from pg_depend d where d.objid = p.oid and d.deptype = 'e')),
  array['allow_attempt'], 'anon n''exécute que la fonction des limites d''essais');
select ok(not has_schema_privilege(r, 'private', 'usage'), r || ' : schéma private fermé')
  from unnest(array['anon', 'authenticated']) r;

-- Le jeu d'essai couvre bien toutes les tables
create function pg_temp.owned_count(p_table text, p_owner text, p_user uuid) returns int language plpgsql as $$
declare n int;
begin
  execute format('select count(*) from public.%I where %I = $1', p_table, p_owner) into n using p_user;
  return n;
end $$;
grant execute on function pg_temp.owned_count(text, text, uuid) to authenticated;
select is(pg_temp.owned_count(name, owner, 'aaaaaaaa-0000-4000-8000-000000000001'), 1, name || ' : ligne d''Alice présente')
  from owned;

-- Bob, connecté
set local role authenticated;
set local request.jwt.claims = '{"sub": "bbbbbbbb-0000-4000-8000-000000000002", "role": "authenticated"}';

select is(pg_temp.owned_count(name, owner, 'aaaaaaaa-0000-4000-8000-000000000001'), 0, name || ' : Bob ne lit rien d''Alice')
  from owned;

create function pg_temp.affected(p_sql text) returns int language plpgsql as $$
declare n int;
begin
  execute p_sql;
  get diagnostics n = row_count;
  return n;
end $$;
select is(
  pg_temp.affected(format('update public.%I set %I = %I where %I = %L', name, owner, owner, owner, 'aaaaaaaa-0000-4000-8000-000000000001')),
  0, name || ' : Bob ne modifie rien d''Alice') from owned where name not in ('journal_passkeys', 'garden_blooms', 'tarot_draws');
-- Seul le compteur d'une clé se modifie, et pas celui d'une autre personne.
select throws_ok('update public.journal_passkeys set user_id = user_id', '42501', null,
  'journal_passkeys : changer de compte est interdit');
select is(pg_temp.affected('update public.journal_passkeys set counter = 9'), 0,
  'journal_passkeys : Bob ne modifie rien d''Alice');
-- Le jardin se lit seulement : la base fait éclore les fleurs.
select throws_ok('update public.garden_blooms set bloomed_on = bloomed_on', '42501', null,
  'garden_blooms : modification interdite');
select throws_ok('delete from public.garden_blooms', '42501', null, 'garden_blooms : suppression interdite');
-- Le tirage aussi : seule draw_tarot_card() écrit.
select throws_ok('update public.tarot_draws set card = card', '42501', null, 'tarot_draws : modification interdite');
select throws_ok('delete from public.tarot_draws', '42501', null, 'tarot_draws : suppression interdite');
select is(
  pg_temp.affected(format('delete from public.%I where user_id = %L', name, 'aaaaaaaa-0000-4000-8000-000000000001')),
  0, name || ' : Bob ne supprime rien d''Alice') from owned where name not in ('profiles', 'garden_blooms', 'tarot_draws');
select throws_ok('delete from public.profiles', '42501', null, 'profiles : suppression interdite');

-- Bob ne crée rien au nom d'Alice
select throws_ok(q, '42501', null, 'refusé : ' || q) from unnest(array[
  $q$insert into public.profiles (id) values ('aaaaaaaa-0000-4000-8000-000000000001')$q$,
  $q$insert into public.tasks (user_id, title) values ('aaaaaaaa-0000-4000-8000-000000000001', 'x')$q$,
  $q$insert into public.habits (user_id, name) values ('aaaaaaaa-0000-4000-8000-000000000001', 'x')$q$,
  $q$insert into public.habit_logs (user_id, habit_id, log_date) values ('aaaaaaaa-0000-4000-8000-000000000001', 'aaaaaaaa-1111-4000-8000-000000000001', '2026-01-02')$q$,
  $q$insert into public.routines (user_id, name) values ('aaaaaaaa-0000-4000-8000-000000000001', 'x')$q$,
  $q$insert into public.routine_steps (user_id, routine_id, title) values ('aaaaaaaa-0000-4000-8000-000000000001', 'aaaaaaaa-2222-4000-8000-000000000001', 'x')$q$,
  $q$insert into public.routine_completions (user_id, routine_id, completed_on) values ('aaaaaaaa-0000-4000-8000-000000000001', 'aaaaaaaa-2222-4000-8000-000000000001', '2026-01-02')$q$,
  $q$insert into public.daily_checkins (user_id, checkin_date) values ('aaaaaaaa-0000-4000-8000-000000000001', '2026-01-02')$q$,
  $q$insert into public.journal_entries (user_id, entry_date) values ('aaaaaaaa-0000-4000-8000-000000000001', '2026-01-02')$q$,
  $q$insert into public.journal_photos (id, user_id, entry_id, width, height) values ('bbbbbbbb-4444-4000-8000-000000000002', 'aaaaaaaa-0000-4000-8000-000000000001', 'aaaaaaaa-3333-4000-8000-000000000001', 10, 10)$q$,
  $q$insert into public.universes (user_id, name, accent, illustration) values ('aaaaaaaa-0000-4000-8000-000000000001', 'x', 'sky', 'x')$q$,
  $q$insert into public.inspirations (id, user_id, quote) values ('bbbbbbbb-6666-4000-8000-000000000002', 'aaaaaaaa-0000-4000-8000-000000000001', 'x')$q$,
  $q$insert into public.universe_items (user_id, universe_id, habit_id) values ('aaaaaaaa-0000-4000-8000-000000000001', 'aaaaaaaa-5555-4000-8000-000000000001', 'aaaaaaaa-1111-4000-8000-000000000001')$q$,
  $q$insert into public.workouts (id, user_id, workout_date, kind) values ('bbbbbbbb-7777-4000-8000-000000000002', 'aaaaaaaa-0000-4000-8000-000000000001', '2026-01-02', 'cardio')$q$,
  $q$insert into public.workout_sets (user_id, workout_id, position, exercise) values ('aaaaaaaa-0000-4000-8000-000000000001', 'aaaaaaaa-7777-4000-8000-000000000001', 1, 'x')$q$,
  $q$insert into public.recipes (id, user_id, title) values ('bbbbbbbb-8888-4000-8000-000000000002', 'aaaaaaaa-0000-4000-8000-000000000001', 'x')$q$,
  $q$insert into public.meal_plans (user_id, plan_date, slot, title) values ('aaaaaaaa-0000-4000-8000-000000000001', '2026-01-02', 'midi', 'x')$q$,
  $q$insert into public.shopping_items (id, user_id, label, aisle) values ('bbbbbbbb-9999-4000-8000-000000000001', 'aaaaaaaa-0000-4000-8000-000000000001', 'x', 'autre')$q$,
  $q$insert into public.chores (id, user_id, title, every) values ('bbbbbbbb-9999-4000-8000-000000000002', 'aaaaaaaa-0000-4000-8000-000000000001', 'x', 'mois')$q$,
  $q$insert into public.grimoire_favorites (user_id, page) values ('aaaaaaaa-0000-4000-8000-000000000001', 'pierres/x')$q$,
  $q$insert into public.grimoire_notes (user_id, page, content) values ('aaaaaaaa-0000-4000-8000-000000000001', 'pierres/x', 'x')$q$,
  $q$insert into public.tarot_draws (user_id, draw_date, card) values ('aaaaaaaa-0000-4000-8000-000000000001', '2026-01-02', 'tarot/lune')$q$,
  $q$insert into public.garden_blooms (user_id, bloomed_on) values ('aaaaaaaa-0000-4000-8000-000000000001', '2026-01-02')$q$,
  $q$insert into public.push_subscriptions (user_id, endpoint, p256dh, auth) values ('aaaaaaaa-0000-4000-8000-000000000001', 'https://push.example/x', 'p', 'a')$q$,
  $q$insert into public.reminders (user_id, title, time_of_day) values ('aaaaaaaa-0000-4000-8000-000000000001', 'x', '08:00')$q$
]) q;

-- Bob ne rattache rien aux habitudes et routines d'Alice, même en son propre nom
select throws_ok(q, '23503', null, 'rattachement refusé : ' || q) from unnest(array[
  $q$insert into public.habit_logs (habit_id, log_date) values ('aaaaaaaa-1111-4000-8000-000000000001', '2026-01-02')$q$,
  $q$insert into public.routine_steps (routine_id, title) values ('aaaaaaaa-2222-4000-8000-000000000001', 'x')$q$,
  $q$insert into public.routine_completions (routine_id, completed_on) values ('aaaaaaaa-2222-4000-8000-000000000001', '2026-01-02')$q$,
  $q$insert into public.journal_photos (id, entry_id, width, height) values ('bbbbbbbb-4444-4000-8000-000000000002', 'aaaaaaaa-3333-4000-8000-000000000001', 10, 10)$q$,
  $q$insert into public.universe_items (universe_id, habit_id) values ('aaaaaaaa-5555-4000-8000-000000000001', 'aaaaaaaa-1111-4000-8000-000000000001')$q$,
  $q$insert into public.meal_plans (plan_date, slot, title, recipe_id) values ('2026-01-02', 'midi', 'x', 'aaaaaaaa-8888-4000-8000-000000000001')$q$,
  $q$insert into public.workout_sets (workout_id, position, exercise) values ('aaaaaaaa-7777-4000-8000-000000000001', 1, 'x')$q$,
  $q$select public.increment_habit('aaaaaaaa-1111-4000-8000-000000000001', '2026-01-02')$q$
]) q;
select throws_ok(
  $$select public.increment_habit('aaaaaaaa-1111-4000-8000-000000000001', '2026-01-01')$$,
  '42501', null, 'Bob n''incrémente pas une ligne existante d''Alice');

-- Bob ne cède pas ses lignes à Alice, et n'accède pas aux fonctions réservées
insert into public.tasks (title) values ('Tâche de Bob');
select throws_ok(
  $$update public.tasks set user_id = 'aaaaaaaa-0000-4000-8000-000000000001'$$,
  '42501', null, 'Bob ne change pas la propriétaire de sa tâche');
-- Bob ne range pas les tâches d'Alice, même mêlées aux siennes
create temp table alice_task as select null::uuid as id;
reset role;
update alice_task set id = (select id from public.tasks where user_id = 'aaaaaaaa-0000-4000-8000-000000000001');
set local role authenticated;
select isnt((select id from alice_task), null, 'jeu d''essai : la tâche d''Alice est connue');
select throws_ok(
  'select public.reorder_tasks(array[(select id from alice_task), (select id from public.tasks)])',
  'P0002', null, 'Bob ne range pas la tâche d''Alice');
select throws_ok('select public.claim_due_reminders()', '42501', null, 'claim_due_reminders réservée au serveur');
select throws_ok('select private.create_invitation()', '42501', null, 'create_invitation réservée à l''admin');
select throws_ok('select * from private.invitations', '42501', null, 'invitations illisibles');

-- Les lignes d'Alice sont intactes
reset role;
select is(pg_temp.owned_count(name, owner, 'aaaaaaaa-0000-4000-8000-000000000001'), 1, name || ' : ligne d''Alice intacte')
  from owned;

select * from finish();
rollback;

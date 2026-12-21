-- Rappels : échéances (fuseaux, changements d'heure, intervalles), sources, pause, nettoyage, limites.
begin;
create extension if not exists pgtap with schema extensions;
select * from no_plan();

-- Échéances : calcul pur ----------------------------------------------------------
select is(public.next_occurrence('08:00', '{}', 'Europe/Paris', '2026-12-21 07:00Z'),
  '2026-12-22 07:00Z'::timestamptz, 'à l''heure pile, le rappel suivant est le lendemain');
select is(public.next_occurrence('08:00', '{1}', 'Europe/Paris', '2026-12-21 10:00Z'),
  '2026-12-28 07:00Z'::timestamptz, 'lundi seulement : le lundi suivant');
select is(public.next_occurrence('08:00', '{}', 'America/New_York', '2026-12-21 12:00Z'),
  '2026-12-21 13:00Z'::timestamptz, '8 h à New York, dans son fuseau');
select is(public.next_occurrence('08:00', '{}', 'Europe/Paris', '2027-03-27 12:00Z'),
  '2027-03-28 06:00Z'::timestamptz, 'passage à l''heure d''été : 8 h reste 8 h');
select is(public.next_occurrence('08:00', '{}', 'Europe/Paris', '2027-10-30 12:00Z'),
  '2027-10-31 07:00Z'::timestamptz, 'passage à l''heure d''hiver : 8 h reste 8 h');
select is(public.next_occurrence('02:30', '{}', 'Europe/Paris', '2027-03-27 12:00Z'),
  '2027-03-28 01:30Z'::timestamptz, 'une heure qui n''existe pas sonne une heure plus tard');

select is(public.next_interval_occurrence(120::smallint, '09:00', '19:00', '{}', 'Europe/Paris', '2026-12-21 07:00Z'),
  '2026-12-21 08:00Z'::timestamptz, 'intervalle : avant la plage, premier rappel à son ouverture');
select is(public.next_interval_occurrence(120::smallint, '09:00', '19:00', '{}', 'Europe/Paris', '2026-12-21 08:30Z'),
  '2026-12-21 10:00Z'::timestamptz, 'intervalle : 9 h 30, le suivant est à 11 h');
select is(public.next_interval_occurrence(120::smallint, '09:00', '19:00', '{}', 'Europe/Paris', '2026-12-21 17:59Z'),
  '2026-12-21 18:00Z'::timestamptz, 'intervalle : la fin de plage est incluse');
select is(public.next_interval_occurrence(120::smallint, '09:00', '19:00', '{}', 'Europe/Paris', '2026-12-21 18:00Z'),
  '2026-12-22 08:00Z'::timestamptz, 'intervalle : après la plage, le lendemain matin');
select is(public.next_interval_occurrence(90::smallint, '09:00', '10:00', '{}', 'Europe/Paris', '2026-12-21 08:10Z'),
  '2026-12-22 08:00Z'::timestamptz, 'intervalle : un pas qui dépasse la plage attend le lendemain');
select is(public.next_interval_occurrence(120::smallint, '09:00', '19:00', '{6,7}', 'Europe/Paris', '2026-12-21 08:30Z'),
  '2026-12-26 08:00Z'::timestamptz, 'intervalle : le week-end seulement');
select is(public.next_interval_occurrence(60::smallint, '09:00', '11:00', '{}', 'Europe/Paris', '2027-03-28 07:30Z'),
  '2027-03-28 08:00Z'::timestamptz, 'intervalle : heure locale gardée le jour du passage à l''heure d''été');

-- Comptes ---------------------------------------------------------------------------
insert into auth.users (id, email, raw_user_meta_data) values
  ('aaaaaaaa-0000-4000-8000-000000000001', 'alice@test.local',
   jsonb_build_object('invitation_code', private.create_invitation())),
  ('bbbbbbbb-0000-4000-8000-000000000002', 'bob@test.local',
   jsonb_build_object('invitation_code', private.create_invitation()));

create function pg_temp.as_user(p_id text) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', p_id, 'role', 'authenticated')::text, true);
$$;
grant execute on function pg_temp.as_user(text) to authenticated, anon;

set local role authenticated;
select pg_temp.as_user('aaaaaaaa-0000-4000-8000-000000000001');

create temp table src (task uuid, habit uuid, routine uuid) on commit drop;
insert into src values (null, null, null);
with t as (insert into public.tasks (title) values ('Appeler le dentiste') returning id)
  update src set task = (select id from t);
with h as (insert into public.habits (name) values ('Étirements') returning id)
  update src set habit = (select id from h);
with r as (insert into public.routines (name) values ('Matin doux') returning id)
  update src set routine = (select id from r);

-- Rappels liés et par intervalle
insert into public.reminders (title, kind, fire_at, source_type, source_id)
  select 'Dentiste', 'once', now() + interval '1 day', 'task', task from src;
insert into public.reminders (title, time_of_day, source_type, source_id)
  select 'Étirements', '18:00', 'habit', habit from src;
insert into public.reminders (title, time_of_day, source_type, source_id)
  select 'Matin', '07:30', 'routine', routine from src;
insert into public.reminders (title, kind, interval_minutes, window_start, window_end)
  values ('Une gorgée', 'interval', 120, '09:00', '19:00');

select is((select count(*) from public.reminders where next_fire_at is not null), 4::bigint,
  'chaque rappel reçoit une échéance');
select ok((select next_fire_at > now() from public.reminders where title = 'Une gorgée'),
  'l''intervalle a une échéance future');

-- Formes refusées
select throws_ok($q$insert into public.reminders (title, kind, interval_minutes, window_start, window_end)
  values ('x', 'interval', 120, '19:00', '09:00')$q$, '23514', null, 'plage à l''envers refusée');
select throws_ok($q$insert into public.reminders (title, kind, interval_minutes, window_start, window_end)
  values ('x', 'interval', 10, '09:00', '19:00')$q$, '23514', null, 'intervalle de moins de 30 min refusé');
select throws_ok($q$insert into public.reminders (title, kind, interval_minutes)
  values ('x', 'interval', 60)$q$, '23514', null, 'intervalle sans plage refusé');
select throws_ok($q$insert into public.reminders (title, time_of_day, source_type)
  values ('x', '08:00', 'task')$q$, '23514', null, 'type de source sans objet refusé');
select throws_ok($q$insert into public.reminders (title, time_of_day, source_type, source_id)
  values ('x', '08:00', 'journal', gen_random_uuid())$q$, '23503', null,
  'type de source inconnu refusé (le trigger passe avant la contrainte)');
select throws_ok($q$insert into public.reminders (title, time_of_day, source_type, source_id)
  values ('x', '08:00', 'task', gen_random_uuid())$q$, '23503', null, 'objet introuvable refusé');

-- Bob ne peut pas viser les objets d'Alice
select pg_temp.as_user('bbbbbbbb-0000-4000-8000-000000000002');
select throws_ok(format($q$insert into public.reminders (title, time_of_day, source_type, source_id)
  values ('x', '08:00', 'task', %L)$q$, (select task from src)), '23503', null,
  'la tâche d''une autre est refusée');
select throws_ok(format($q$insert into public.reminders (title, time_of_day, source_type, source_id)
  values ('x', '08:00', 'routine', %L)$q$, (select routine from src)), '23503', null,
  'la routine d''une autre est refusée');
select is((select count(*) from public.reminders), 0::bigint, 'Bob ne voit aucun rappel d''Alice');
select pg_temp.as_user('aaaaaaaa-0000-4000-8000-000000000001');
select throws_ok(format($q$update public.reminders set source_type = 'habit', source_id = %L
  where title = 'Matin'$q$, (select task from src)), '23503', null,
  'changer de source revérifie l''objet');

-- Pause : tâche faite, habitude archivée, rappel désactivé
update public.tasks set completed_at = now() where id = (select task from src);
select is((select next_fire_at from public.reminders where title = 'Dentiste'), null,
  'tâche faite : son rappel se met en pause');
update public.tasks set completed_at = null where id = (select task from src);
select isnt((select next_fire_at from public.reminders where title = 'Dentiste'), null,
  'tâche décochée : son rappel reprend');

update public.habits set archived_at = now() where id = (select habit from src);
select is((select next_fire_at from public.reminders where title = 'Étirements'), null,
  'habitude archivée : son rappel se met en pause');
update public.habits set archived_at = null where id = (select habit from src);
select isnt((select next_fire_at from public.reminders where title = 'Étirements'), null,
  'habitude réactivée : son rappel reprend');

update public.reminders set enabled = false where title = 'Une gorgée';
select is((select next_fire_at from public.reminders where title = 'Une gorgée'), null,
  'rappel désactivé : plus d''échéance');
update public.reminders set enabled = true where title = 'Une gorgée';

-- Nettoyage avec la source
delete from public.tasks where id = (select task from src);
select is((select count(*) from public.reminders where title = 'Dentiste'), 0::bigint,
  'supprimer la tâche supprime son rappel');
delete from public.habits where id = (select habit from src);
select is((select count(*) from public.reminders where title = 'Étirements'), 0::bigint,
  'supprimer l''habitude supprime son rappel');

-- Au plus 10 rappels par objet
insert into public.reminders (title, time_of_day, source_type, source_id)
  select 'Matin ' || i, make_time(6, i, 0), 'routine', routine from src, generate_series(1, 9) i;
select is((select count(*) from public.reminders where source_id = (select routine from src)), 10::bigint,
  '10 rappels pour une routine');
select throws_ok(format($q$insert into public.reminders (title, time_of_day, source_type, source_id)
  values ('Un de trop', '09:00', 'routine', %L)$q$, (select routine from src)), '54000', null,
  'le 11e rappel d''un objet est refusé');

delete from public.routines where id = (select routine from src);
select is((select count(*) from public.reminders where source_type = 'routine'), 0::bigint,
  'supprimer la routine supprime ses 10 rappels');

-- Au plus 100 rappels par compte
insert into public.reminders (title, time_of_day)
  select 'r' || i, '08:00' from generate_series(1, 99) i;
select is((select count(*) from public.reminders), 100::bigint, '100 rappels');
select throws_ok($q$insert into public.reminders (title, time_of_day) values ('x', '08:00')$q$,
  '54000', null, 'le 101e est refusé');
select lives_ok($q$update public.reminders set title = 'renommé' where title = 'r1'$q$,
  'modifier un rappel reste possible à 100');

select pg_temp.as_user('bbbbbbbb-0000-4000-8000-000000000002');
select lives_ok($q$insert into public.reminders (title, time_of_day) values ('Bob', '08:00')$q$,
  'la limite est propre à chaque compte');

select throws_ok('select public.reminders_check_source()', '42501', null, 'fonction du déclencheur fermée');
select throws_ok('select public.reminders_follow_source()', '42501', null, 'fonction du déclencheur fermée');

-- Envoi : l'intervalle avance au pas suivant
reset role;
update public.reminders set next_fire_at = now() - interval '1 minute' where title = 'Une gorgée';
select is((select count(*) from public.claim_due_reminders() where title = 'Une gorgée'), 1::bigint,
  'le rappel dû est réservé');
select ok((select next_fire_at > now() from public.reminders where title = 'Une gorgée'),
  'puis reprogrammé dans la plage suivante');

select * from finish();
rollback;

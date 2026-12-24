-- Limites de saisie et incrément atomique, avec les droits d'une utilisatrice.
begin;
create extension if not exists pgtap with schema extensions;
select * from no_plan();

insert into auth.users (id, email, raw_user_meta_data) values
  ('aaaaaaaa-0000-4000-8000-000000000001', 'alice@test.local',
   jsonb_build_object('invitation_code', private.create_invitation()));

set local role authenticated;
set local request.jwt.claims = '{"sub": "aaaaaaaa-0000-4000-8000-000000000001", "role": "authenticated"}';

-- Adresse ouverte par un rappel : pages de Bloom uniquement
create function pg_temp.add_reminder(p_url text) returns void language sql as $$
  insert into public.reminders (title, time_of_day, url) values ('Rappel', '08:00', p_url);
$$;
select lives_ok(format('select pg_temp.add_reminder(%L)', u), 'lien accepté : ' || coalesce(u, 'null'))
  from unnest(array['/', '/routines/42/lecture', '/suivi?vue=mois', null]) u;
select throws_ok(format('select pg_temp.add_reminder(%L)', u), '23514', null, 'lien refusé : ' || u)
  from unnest(array[
    'https://site.example', '//site.example', '/\site.example', E'/\t/site.example',
    'javascript:alert(1)', 'suivi', '', '/' || repeat('a', 500)
  ]) u;

-- Valeurs hors limites
select throws_ok(q, '23514', null, 'refusé : ' || left(q, 90)) from unnest(array[
  $q$insert into public.tasks (title, notes) values ('x', repeat('x', 5001))$q$,
  $q$insert into public.habits (name, color) values ('x', '#ff0000')$q$,
  $q$insert into public.habits (name, days_of_week) values ('x', '{0}')$q$,
  $q$insert into public.habits (name, metric) values ('x', 'inconnue')$q$,
  $q$insert into public.routines (name, days_of_week) values ('x', '{8}')$q$,
  $q$insert into public.journal_entries (entry_date, content) values ('2026-01-01', repeat('x', 50001))$q$,
  $q$insert into public.journal_entries (entry_date, title) values ('2026-01-01', repeat('x', 201))$q$,
  $q$insert into public.journal_entries (entry_date, mood) values ('2026-01-01', 'inconnue')$q$,
  $q$insert into public.push_subscriptions (endpoint, p256dh, auth) values ('http://push.example', 'p', 'a')$q$,
  $q$insert into public.reminders (title, time_of_day, body) values ('x', '08:00', repeat('x', 201))$q$,
  $q$insert into public.reminders (title, kind, fire_at, timezone) values ('x', 'once', now(), 'Lune/Mer')$q$,
  $q$update public.profiles set timezone = 'Lune/Mer'$q$,
  $q$update public.profiles set display_name = ''$q$,
  $q$update public.profiles set city = 'Lyon'$q$,
  $q$update public.profiles set city_lat = 45.7, city_lon = 4.8$q$,
  $q$update public.profiles set city = '', city_lat = 45.7, city_lon = 4.8$q$,
  $q$update public.profiles set city = repeat('x', 81), city_lat = 45.7, city_lon = 4.8$q$,
  $q$update public.profiles set city = 'x', city_lat = 90.1, city_lon = 4.8$q$,
  $q$update public.profiles set city = 'x', city_lat = 45.7, city_lon = -180.1$q$
]) q;

-- Ville facultative : position toujours arrondie, effaçable
update public.profiles set city = 'Lyon', city_lat = 45.74906, city_lon = 4.84789;
select results_eq('select city, city_lat, city_lon from public.profiles',
  $$values ('Lyon', 45.7, 4.8)$$, 'position de la ville arrondie à une décimale');
select lives_ok('update public.profiles set city = null, city_lat = null, city_lon = null', 'ville effacée');

-- La journée est obligatoire
select throws_ok('insert into public.daily_checkins (mood) values (''soleil'')', '23502', null, 'date du jour exigée');

-- Hydratation : une seule habitude active
insert into public.habits (id, name, metric) values ('aaaaaaaa-1111-4000-8000-000000000001', 'Eau', 'water');
select throws_ok($$insert into public.habits (name, metric) values ('Eau bis', 'water')$$, '23505', null, 'une seule hydratation active');

-- Incrément
create function pg_temp.water(p_delta int) returns int language sql as $$
  select public.increment_habit('aaaaaaaa-1111-4000-8000-000000000001', '2026-01-01', p_delta);
$$;
select is(pg_temp.water(1), 1, 'premier verre');
select is(pg_temp.water(2), 3, 'cumul');
select is(pg_temp.water(-10), 0, 'jamais négatif');
select is(pg_temp.water(10000), 10000, 'plafond atteint');
select is(pg_temp.water(1), 10000, 'plafond respecté');
select throws_ok('select pg_temp.water(10001)', '22003', null, 'pas d''incrément démesuré');

-- Ordre des tâches : tout ou rien
insert into public.tasks (id, title, position) values
  ('aaaaaaaa-3333-4000-8000-000000000001', 'un', 5),
  ('aaaaaaaa-3333-4000-8000-000000000002', 'deux', 5),
  ('aaaaaaaa-3333-4000-8000-000000000003', 'trois', 9);
create function pg_temp.task_order() returns text language sql as $$
  select string_agg(title || position, ' ' order by position, title) from public.tasks;
$$;
select lives_ok($q$select public.reorder_tasks(array[
  'aaaaaaaa-3333-4000-8000-000000000003',
  'aaaaaaaa-3333-4000-8000-000000000001',
  'aaaaaaaa-3333-4000-8000-000000000002']::uuid[])$q$, 'tâches rangées');
select is(pg_temp.task_order(), 'trois5 un6 deux7', 'nouvel ordre, à la même place');
select throws_ok(q, 'P0002', null, 'refusé : ' || q) from unnest(array[
  $q$select public.reorder_tasks(array['aaaaaaaa-3333-4000-8000-000000000002', 'aaaaaaaa-3333-4000-8000-000000000009']::uuid[])$q$,
  $q$select public.reorder_tasks(array['aaaaaaaa-3333-4000-8000-000000000002', 'aaaaaaaa-3333-4000-8000-000000000002']::uuid[])$q$,
  $q$select public.reorder_tasks(array['aaaaaaaa-3333-4000-8000-000000000002', null]::uuid[])$q$
]) q;
select throws_ok('select public.reorder_tasks(array(select gen_random_uuid() from generate_series(1, 501)))',
  '54000', null, 'liste démesurée refusée');
select is(pg_temp.task_order(), 'trois5 un6 deux7', 'un refus ne change rien');

select * from finish();
rollback;

-- Habitudes : objectif du jour gardé dans l'historique, au plus 50 habitudes actives.
begin;
create extension if not exists pgtap with schema extensions;
select * from no_plan();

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

-- Objectif du jour
create temp table h on commit drop as
  with ins as (insert into public.habits (name, target_per_day) values ('Eau', 8) returning id) select id from ins;
select public.increment_habit((select id from h), '2026-01-01', 8);
select is((select target from public.habit_logs where log_date = '2026-01-01'), 8::smallint,
  'la saisie garde l''objectif du jour');

update public.habits set target_per_day = 10 where id = (select id from h);
select is((select target from public.habit_logs where log_date = '2026-01-01'), 8::smallint,
  'changer l''objectif ne réécrit pas le passé');
select public.increment_habit((select id from h), '2026-01-02', 3);
select is((select target from public.habit_logs where log_date = '2026-01-02'), 10::smallint,
  'une nouvelle saisie prend l''objectif actuel');

insert into public.habit_logs (habit_id, log_date, value, target) select id, '2026-01-03', 1, 1 from h;
select is((select target from public.habit_logs where log_date = '2026-01-03'), 10::smallint,
  'l''objectif ne se choisit pas à la main');
select throws_ok('update public.habit_logs set target = 0', '23514', null, 'objectif toujours positif');

-- Un geste envoyé deux fois ne compte qu'une fois
select is(public.increment_habit((select id from h), '2026-02-01', 1, '11111111-0000-4000-8000-000000000001'), 1,
  'un premier geste compte');
select is(public.increment_habit((select id from h), '2026-02-01', 1, '11111111-0000-4000-8000-000000000001'), 1,
  'le même geste, renvoyé, ne compte pas deux fois');
select is(public.increment_habit((select id from h), '2026-02-01', 1, '11111111-0000-4000-8000-000000000002'), 2,
  'un autre geste compte');
select is(public.increment_habit((select id from h), '2026-02-01', 1, '11111111-0000-4000-8000-000000000001'), 2,
  'le premier, renvoyé après un autre, ne compte toujours pas');
select is(public.increment_habit((select id from h), '2026-02-01', -1, '11111111-0000-4000-8000-000000000003'), 1,
  'annuler est un geste comme un autre');
select is(public.increment_habit((select id from h), '2026-02-02', 1, '11111111-0000-4000-8000-000000000001'), 1,
  'le numéro ne vaut que pour sa journée');
select public.increment_habit((select id from h), '2026-02-03');
select is(public.increment_habit((select id from h), '2026-02-03'), 2, 'sans numéro, chaque appel compte');
select public.increment_habit((select id from h), '2026-02-04', 1, gen_random_uuid()) from generate_series(1, 120);
select is((select value from public.habit_logs where log_date = '2026-02-04'), 120::smallint,
  'au-delà de cent gestes, tout compte encore');
select is((select cardinality(taps) from public.habit_logs where log_date = '2026-02-04'), 100,
  'seuls les cent derniers numéros sont gardés');

-- Bob ne voit ni ne vise les habitudes d'Alice
select set_config('test.habit', (select id::text from h), true);
select pg_temp.as_user('bbbbbbbb-0000-4000-8000-000000000002');
select throws_ok(
  format('insert into public.habit_logs (habit_id, log_date) values (%L, %L)', (select id from h), '2026-01-04'),
  '23503', null, 'la clé étrangère refuse toujours l''habitude d''une autre');
select throws_ok(
  format('select public.increment_habit(%L, %L, 1, %L)', current_setting('test.habit'), '2026-02-01',
    '11111111-0000-4000-8000-000000000001'),
  '42501', null, 'un numéro connu n''ouvre pas la journée d''une autre');

-- Limite : 50 habitudes actives
select pg_temp.as_user('aaaaaaaa-0000-4000-8000-000000000001');
insert into public.habits (name) select 'h' || i from generate_series(2, 50) i;
select is((select count(*) from public.habits where archived_at is null), 50::bigint, '50 habitudes actives');
select throws_ok('insert into public.habits (name) values (''une de trop'')', '54000', null,
  'la 51e est refusée');

update public.habits set archived_at = now() where name = 'h2';
select lives_ok('insert into public.habits (name) values (''remplaçante'')', 'une archivée libère une place');
select throws_ok('update public.habits set archived_at = null where name = ''h2''', '54000', null,
  'réactiver au-delà de 50 est refusé');
select lives_ok('update public.habits set name = ''renommée'' where name = ''h3''',
  'modifier une habitude active reste possible à 50');

-- La limite est propre à chaque compte
select pg_temp.as_user('bbbbbbbb-0000-4000-8000-000000000002');
select lives_ok('insert into public.habits (name) values (''la mienne'')', 'Bob n''est pas limité par Alice');

-- Marqueur sport : une seule habitude active par compte, comme l'eau
select pg_temp.as_user('aaaaaaaa-0000-4000-8000-000000000001');
select lives_ok('update public.habits set metric = ''sport'' where name = ''h4''', 'une habitude devient celle du sport');
select throws_ok('update public.habits set metric = ''sport'' where name = ''h5''', '23505', null,
  'une deuxième habitude sport active est refusée');
select throws_ok('update public.habits set metric = ''yoga'' where name = ''h5''', '23514', null,
  'marqueur inconnu refusé');
update public.habits set archived_at = now() where name = 'h4';
select lives_ok('update public.habits set metric = ''sport'' where name = ''h5''', 'archivée, elle laisse la place');
select pg_temp.as_user('bbbbbbbb-0000-4000-8000-000000000002');
select lives_ok('update public.habits set metric = ''sport'' where name = ''la mienne''', 'chaque compte a la sienne');

select throws_ok('select public.habits_enforce_limit()', '42501', null, 'fonction du déclencheur fermée');

select * from finish();
rollback;

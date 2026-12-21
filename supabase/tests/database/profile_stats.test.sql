-- « Mon voyage » : jours actifs, série, fleurs écloses, sans rien voir des autres comptes.
begin;
create extension if not exists pgtap with schema extensions;
select * from no_plan();

insert into auth.users (id, email, raw_user_meta_data) values
  ('aaaaaaaa-0000-4000-8000-000000000001', 'alice@test.local',
   jsonb_build_object('invitation_code', private.create_invitation())),
  ('bbbbbbbb-0000-4000-8000-000000000002', 'bob@test.local',
   jsonb_build_object('invitation_code', private.create_invitation()));

-- Données posées en administrateur, puis lues en tant qu'Alice.
-- Alice : actif le 10, puis du 13 au 15 (le 15 est « aujourd'hui »).
insert into public.daily_checkins (user_id, checkin_date, mood) values
  ('aaaaaaaa-0000-4000-8000-000000000001', '2026-12-10', 'soleil'),
  ('aaaaaaaa-0000-4000-8000-000000000001', '2026-12-13', 'pluie');
insert into public.habits (id, user_id, name, target_per_day, unit) values
  ('cccccccc-0000-4000-8000-000000000001', 'aaaaaaaa-0000-4000-8000-000000000001', 'Eau test', 2, 'verres');
insert into public.habit_logs (user_id, habit_id, log_date, value) values
  ('aaaaaaaa-0000-4000-8000-000000000001', 'cccccccc-0000-4000-8000-000000000001', '2026-12-14', 2),
  ('aaaaaaaa-0000-4000-8000-000000000001', 'cccccccc-0000-4000-8000-000000000001', '2026-12-15', 1),
  -- Une saisie à zéro n'est pas une activité.
  ('aaaaaaaa-0000-4000-8000-000000000001', 'cccccccc-0000-4000-8000-000000000001', '2026-12-11', 0);
insert into public.tasks (user_id, title, completed_at) values
  ('aaaaaaaa-0000-4000-8000-000000000001', 'Faite', '2026-12-12 23:30+00');  -- 13 déc. à Paris
insert into public.tasks (user_id, title) values
  ('aaaaaaaa-0000-4000-8000-000000000001', 'Pas faite');
-- Bob : très actif, invisible pour Alice.
insert into public.daily_checkins (user_id, checkin_date, mood)
  select 'bbbbbbbb-0000-4000-8000-000000000002', d::date, 'soleil'
  from generate_series('2026-12-01'::date, '2026-12-15'::date, interval '1 day') d;

create function pg_temp.as_user(p_id text) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', p_id, 'role', 'authenticated')::text, true);
$$;
grant execute on function pg_temp.as_user(text) to authenticated, anon;

set local role authenticated;
select pg_temp.as_user('aaaaaaaa-0000-4000-8000-000000000001');

select is((select active_days from public.profile_stats('2026-12-15')), 4,
  '4 jours actifs : le 10, 13, 14 et 15 (une saisie à zéro ne compte pas)');
select is((select streak from public.profile_stats('2026-12-15')), 3,
  'série du 13 au 15, aujourd''hui compris');
select is((select streak from public.profile_stats('2026-12-16')), 3,
  'le lendemain encore vide, la série part d''hier');
select is((select streak from public.profile_stats('2026-12-17')), 0,
  'après un jour manqué, la série retombe à zéro');
select is((select active_days from public.profile_stats('2026-12-12')), 1,
  'rien n''est compté après la date demandée');
select is((select flowers from public.profile_stats('2026-12-15')), 2,
  'fleurs : l''habitude tenue le 14 et la tâche faite (pas le 15, à 1 sur 2)');

select pg_temp.as_user('bbbbbbbb-0000-4000-8000-000000000002');
select is((select active_days from public.profile_stats('2026-12-15')), 15,
  'Bob ne voit que ses propres jours');

set local role anon;
select throws_ok($q$select * from public.profile_stats('2026-12-15')$q$, '42501', null,
  'un visiteur n''a pas accès');

select * from finish();
rollback;

-- Séances (D52) : contenu, enregistrement en une fois, habitude cochée, dernière fois, limite.
begin;
create extension if not exists pgtap with schema extensions;
select * from no_plan();

insert into auth.users (id, email, raw_user_meta_data) values
  ('aaaaaaaa-0000-4000-8000-000000000001', 'alice@test.local',
   jsonb_build_object('invitation_code', private.create_invitation())),
  ('bbbbbbbb-0000-4000-8000-000000000002', 'bob@test.local',
   jsonb_build_object('invitation_code', private.create_invitation()));
-- Sans les habitudes de départ : une seule, celle du sport, à tenir deux fois.
delete from public.habits where user_id in
  ('aaaaaaaa-0000-4000-8000-000000000001', 'bbbbbbbb-0000-4000-8000-000000000002');
insert into public.habits (id, user_id, name, metric, target_per_day) values
  ('aaaaaaaa-1111-4000-8000-000000000001', 'aaaaaaaa-0000-4000-8000-000000000001', 'Sport', 'sport', 2);

create function pg_temp.as_user(p_id text) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', p_id, 'role', 'authenticated')::text, true);
$$;
create function pg_temp.save(p_date date, p_sets jsonb default '[]', p_id uuid default 'cccccccc-0000-4000-8000-000000000001',
  p_kind text default 'jambes', p_note text default null) returns void language sql as $$
  select public.save_workout(p_id, p_date, p_kind, 45::smallint, 4::smallint, p_note, p_sets);
$$;
create function pg_temp.sport(p_date date) returns integer language sql as $$
  select l.value::integer from public.habit_logs l where l.log_date = p_date;
$$;
grant execute on function pg_temp.as_user(text), pg_temp.save(date, jsonb, uuid, text, text), pg_temp.sport(date) to authenticated;

set local role authenticated;
select pg_temp.as_user('aaaaaaaa-0000-4000-8000-000000000001');

-- Nouvelle séance : ses exercices dans l'ordre, et l'habitude tenue
select lives_ok($$select pg_temp.save('2026-03-02', '[
  {"exercise": "Squat", "sets": 3, "reps": 10, "weight": 40},
  {"exercise": "Gainage", "sets": 2, "reps": null, "weight": null}]')$$, 'séance enregistrée');
select results_eq(
  'select position::int, exercise, sets::int, reps::int, weight_kg from public.workout_sets order by position',
  $$values (0, 'Squat', 3, 10, 40.00), (1, 'Gainage', 2, null, null)$$, 'exercices gardés dans l''ordre');
select is(pg_temp.sport('2026-03-02'), 2, 'l''habitude Sport est tenue, à son objectif');
select is((select count(*)::int from public.garden_blooms where bloomed_on = '2026-03-02'), 1, 'la fleur du jour éclot');

-- Modifier ne recoche pas une habitude décochée à la main
update public.habit_logs set value = 0 where log_date = '2026-03-02';
select lives_ok($$select pg_temp.save('2026-03-02', '[{"exercise": "Fentes", "sets": 1}]')$$, 'séance modifiée');
select is((select array_agg(exercise) from public.workout_sets), array['Fentes'], 'exercices remplacés');
select is((select count(*)::int from public.workouts), 1, 'toujours une seule séance');
select is(pg_temp.sport('2026-03-02'), 0, 'l''habitude décochée le reste');

-- Changer de jour coche le nouveau, sans baisser une valeur plus haute
insert into public.habit_logs (habit_id, log_date, value) values ('aaaaaaaa-1111-4000-8000-000000000001', '2026-03-04', 5);
select pg_temp.save('2026-03-03');
select is(pg_temp.sport('2026-03-03'), 2, 'le nouveau jour est coché');
select pg_temp.save('2026-03-04');
select is(pg_temp.sport('2026-03-04'), 5, 'une valeur plus haute est gardée');

-- Supprimer ne décoche rien
delete from public.workouts;
select is((select count(*)::int from public.workout_sets), 0, 'les exercices partent avec la séance');
select is(pg_temp.sport('2026-03-03'), 2, 'l''habitude reste tenue');

-- Une erreur n'enregistre rien
select throws_ok(q, c, null, 'refusé : ' || q) from (values
  ($q$select pg_temp.save('2026-03-05', p_kind => 'danse')$q$, '23514'),
  ($q$select pg_temp.save('2026-03-05', p_note => '  ')$q$, '23514'),
  ($q$select pg_temp.save('2026-03-05', p_note => repeat('a', 501))$q$, '23514'),
  ($q$select pg_temp.save('2026-03-05', '{}')$q$, '23514'),
  ($q$select pg_temp.save('2026-03-05', null)$q$, '23514'),
  ($q$select pg_temp.save('2026-03-05', '[{"exercise": " ", "sets": 1}]')$q$, '23514'),
  ($q$select pg_temp.save('2026-03-05', '[{"exercise": "Squat", "sets": 0}]')$q$, '23514'),
  ($q$select pg_temp.save('2026-03-05', '[{"exercise": "Squat", "sets": 1, "weight": 0}]')$q$, '23514'),
  ($q$select pg_temp.save('2026-03-05', '[{"exercise": "Squat"}]')$q$, '23502'),
  ($q$select pg_temp.save('2026-03-05', (select jsonb_agg(jsonb_build_object('exercise', 'x', 'sets', 1)) from generate_series(1, 31)))$q$, '23514')
) v (q, c);
select is((select count(*)::int from public.workouts), 0, 'aucune séance à moitié enregistrée');
select is(pg_temp.sport('2026-03-05'), null, 'et aucune habitude cochée');
select lives_ok($$select pg_temp.save('2026-03-05',
  (select jsonb_agg(jsonb_build_object('exercise', 'x', 'sets', 1)) from generate_series(1, 30)))$$, '30 exercices acceptés');
delete from public.workouts;

-- La dernière fois : la plus récente, puis la plus lourde, sans tenir compte des majuscules
select pg_temp.save('2026-03-01', '[{"exercise": "Squat", "sets": 5, "reps": 5, "weight": 60}]', 'cccccccc-0000-4000-8000-000000000001');
select pg_temp.save('2026-03-08', '[{"exercise": "squat", "sets": 2, "reps": 10, "weight": 30}, {"exercise": "squat", "sets": 3, "reps": 8, "weight": 42.5}]', 'cccccccc-0000-4000-8000-000000000002');
select results_eq(
  'select exercise, sets::int, reps::int, weight_kg, workout_date from public.last_exercises()',
  $$values ('squat', 3, 8, 42.50, '2026-03-08'::date)$$, 'dernière fois');

-- Bob n'atteint rien d'Alice
select pg_temp.as_user('bbbbbbbb-0000-4000-8000-000000000002');
select is((select count(*)::int from public.last_exercises()), 0, 'Bob ne voit pas les exercices d''Alice');
select throws_ok($$select pg_temp.save('2026-03-09')$$, '23505', null, 'Bob ne remplace pas une séance d''Alice');
select lives_ok($$select pg_temp.save('2026-03-09', p_id => 'dddddddd-0000-4000-8000-000000000001')$$,
  'sans habitude Sport, la séance est gardée');
select is((select count(*)::int from public.habit_logs), 0, 'et rien n''est coché');

-- Au plus 3 000 par compte
insert into public.workouts (id, workout_date, kind)
  select gen_random_uuid(), '2026-01-01', 'cardio' from generate_series(1, 2999);
select throws_ok($$select pg_temp.save('2026-03-10', p_id => 'dddddddd-0000-4000-8000-000000000002')$$,
  '54000', null, 'limite de 3 000');
select lives_ok($$select pg_temp.save('2026-03-10', p_id => 'dddddddd-0000-4000-8000-000000000001')$$,
  'une séance se modifie encore à la limite');

-- Sans session
select set_config('request.jwt.claims', '', true);
select throws_ok($$select pg_temp.save('2026-03-10')$$, '42501', null, 'refusé sans session');

select * from finish();
rollback;

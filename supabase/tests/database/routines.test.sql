-- Routines : enregistrement tout ou rien, isolation entre comptes, modèles créés une seule fois.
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
create function pg_temp.save(p_id uuid, p_steps jsonb, p_name text default 'Matin', p_moment text default 'matin')
returns uuid language sql as $$
  select public.save_routine(p_name, p_moment, '{1,2}', p_steps, p_id, '07:30');
$$;
create function pg_temp.steps(p_id uuid) returns text language sql as $$
  select string_agg(title || ':' || coalesce(duration_minutes::text, '-'), ' ' order by position)
  from public.routine_steps where routine_id = p_id;
$$;
grant execute on function pg_temp.as_user(text), pg_temp.save(uuid, jsonb, text, text), pg_temp.steps(uuid)
  to authenticated, anon;

set local role authenticated;
select pg_temp.as_user('aaaaaaaa-0000-4000-8000-000000000001');

-- Création, puis modification
create temp table r on commit drop as
  select pg_temp.save(null, '[{"title": "Eau"}, {"title": "Étirements", "duration_minutes": 5}]') as id;
select is(pg_temp.steps((select id from r)), 'Eau:- Étirements:5', 'étapes créées dans l''ordre');
select is((select position from public.routines where id = (select id from r)), 0, 'première routine en tête');
create temp table soir on commit drop as select pg_temp.save(null, '[{"title": "x"}]', 'Soir', 'soir') as id;
select is((select position from public.routines where id = (select id from soir)), 1, 'la suivante se range après');

insert into public.routine_completions (routine_id, completed_on, steps_done)
  select id, '2026-01-01', 2 from r;
select is(pg_temp.save((select id from r), '[{"title": "Étirements"}, {"title": "Sérum", "description": "Deux gouttes"}, {"title": "Eau"}]', 'Matin doux'),
  (select id from r), 'modification : même routine');
select is(pg_temp.steps((select id from r)), 'Étirements:- Sérum:- Eau:-', 'étapes remplacées dans le nouvel ordre');
select is((select description from public.routine_steps where title = 'Sérum'), 'Deux gouttes', 'description gardée');
select is((select name || ' ' || scheduled_time || ' ' || days_of_week::text from public.routines where id = (select id from r)),
  'Matin doux 07:30:00 {1,2}', 'routine modifiée');
select is((select steps_done from public.routine_completions where routine_id = (select id from r)), 2::smallint,
  'progression du jour conservée');

-- Une étape garde ce qu'elle ouvre, même renommée et déplacée ; sans rien, elle est ordinaire
create function pg_temp.opens(p_id uuid) returns text language sql as $$
  select string_agg(title || ':' || coalesce(opens, '-'), ' ' order by position)
  from public.routine_steps where routine_id = p_id;
$$;
create temp table reset_day on commit drop as
  select pg_temp.save(null, '[{"title": "Ma semaine", "opens": "review"}, {"title": "Ménage"}]', 'Dimanche', 'sunday_reset') as id;
select is(pg_temp.opens((select id from reset_day)), 'Ma semaine:review Ménage:-', 'une étape dit ce qu''elle ouvre');
select pg_temp.save((select id from reset_day), '[{"title": "Ménage", "opens": null}, {"title": "Le bilan", "opens": "review"}]', 'Dimanche', 'sunday_reset');
select is(pg_temp.opens((select id from reset_day)), 'Ménage:- Le bilan:review', 'renommée et déplacée, elle l''ouvre encore');
delete from public.routines where id = (select id from reset_day);

-- Refus : rien n'est enregistré
select throws_ok(format('select pg_temp.save(%L, %L, %L, %L)', (select id from r), s, n, m), e, null, 'refusé : ' || why)
from (values
  ('[]', 'Matin', 'matin', '23514', 'aucune étape'),
  ('{"title": "x"}', 'Matin', 'matin', '23514', 'étapes hors liste'),
  ((select jsonb_agg(jsonb_build_object('title', 'x')) from generate_series(1, 51))::text, 'Matin', 'matin', '23514', '51 étapes'),
  ('[{"title": ""}]', 'Matin', 'matin', '23514', 'titre vide'),
  ('[{"duration_minutes": 3}]', 'Matin', 'matin', '23502', 'titre absent'),
  ('[{"title": "x", "duration_minutes": 0}]', 'Matin', 'matin', '23514', 'durée nulle'),
  ('[{"title": "x", "duration_minutes": 601}]', 'Matin', 'matin', '23514', 'durée démesurée'),
  ('[{"title": "x", "opens": "profil"}]', 'Matin', 'matin', '23514', 'étape qui ouvre autre chose'),
  ('[{"title": "x"}]', '', 'matin', '23514', 'nom vide'),
  ('[{"title": "x"}]', 'Matin', 'midi', '23514', 'moment inconnu')
) as t (s, n, m, e, why);
select throws_ok(format('select pg_temp.save(%L, %L)', gen_random_uuid(), '[{"title": "x"}]'), 'P0002', null,
  'refusé : routine inconnue');
select is(pg_temp.steps((select id from r)), 'Étirements:- Sérum:- Eau:-', 'un refus ne change rien');

-- Bob ne voit ni ne modifie la routine d'Alice
select pg_temp.as_user('bbbbbbbb-0000-4000-8000-000000000002');
select throws_ok(format('select pg_temp.save(%L, %L)', (select id from r), '[{"title": "Piraté"}]'), 'P0002', null,
  'Bob ne modifie pas la routine d''Alice');
select is((select count(*) from public.routine_steps), 0::bigint, 'Bob ne voit aucune étape d''Alice');
reset role;
select is(pg_temp.steps((select id from r)), 'Étirements:- Sérum:- Eau:-', 'étapes d''Alice intactes');
set local role anon;
select throws_ok('select public.save_routine(''x'', ''autre'', ''{}'', ''[{"title": "x"}]'')', '42501', null,
  'save_routine fermée aux visiteurs');
select throws_ok('select public.seed_defaults()', '42501', null, 'seed_defaults fermée aux visiteurs');

-- Cinquante routines au plus
set local role authenticated;
select pg_temp.as_user('bbbbbbbb-0000-4000-8000-000000000002');
select lives_ok('select pg_temp.save(null, ''[{"title": "x"}]'') from generate_series(1, 50)', '50 routines');
select throws_ok('select pg_temp.save(null, ''[{"title": "x"}]'')', '54000', null, 'pas de 51e routine');
reset role;
delete from public.routines where user_id = 'bbbbbbbb-0000-4000-8000-000000000002';

-- Modèles de départ : une seule fois, jamais par-dessus des données existantes
set local role authenticated;
select is(public.seed_defaults(), true, 'modèles créés pour un compte vide');
select is((select string_agg(name || '/' || moment || '/' || days_of_week::text, ' ' order by position) from public.routines),
  'Matin/matin/{} Soir/soir/{} Sport/sport/{} Skincare/skincare/{} Sunday Reset/sunday_reset/{7}', 'cinq routines');
select is((select count(*) from public.routine_steps), 28::bigint, 'vingt-huit étapes');
select is(pg_temp.steps((select id from public.routines where name = 'Sport')),
  'Échauffement:10 Séance:- Étirements:10 Protéines / collation:- Note de ressenti:-', 'étapes du sport, avec durées');
select is((select string_agg(title || ':' || opens, ' ' order by position) from public.routine_steps where opens is not null),
  'Bilan de la semaine:review Ménage express:chores Préparer les repas:meals Planifier la semaine:planning Intentions:intention',
  'cinq étapes guidées, dans le Sunday Reset');
select is((select string_agg(name || '/' || target_per_day || '/' || coalesce(metric, '-') || '/' || days_of_week::text, ' ' order by position) from public.habits),
  'Hydratation/8/water/{} Lecture/10/-/{} Méditation/1/-/{} Sport/1/sport/{1,3,5}', 'quatre habitudes, Sport marquée pour sa carte');
select is(public.seed_defaults(), false, 'deuxième appel : rien de plus');
select is((select count(*) from public.routines), 5::bigint, 'toujours cinq routines');
delete from public.routines;
delete from public.habits;
select is(public.seed_defaults(), false, 'tout supprimé : les modèles ne reviennent pas');
select is((select count(*) from public.routines), 0::bigint, 'aucune routine recréée');

-- Alice avait déjà des routines : elle garde les siennes, sans ajout
select pg_temp.as_user('aaaaaaaa-0000-4000-8000-000000000001');
select is(public.seed_defaults(), false, 'compte déjà rempli : pas de modèles');
select is((select count(*) from public.routines), 2::bigint, 'routines d''Alice inchangées');
select is((select count(*) from public.habits), 0::bigint, 'aucune habitude ajoutée');
select isnt((select defaults_seeded_at from public.profiles), null, 'et ne sera plus proposé');

select * from finish();
rollback;

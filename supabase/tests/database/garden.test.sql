-- Jardin Bloom (D46) : règle des 80 %, jours sans habitude, fleurs qui ne fanent jamais.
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

-- Cinq habitudes quotidiennes, suivies depuis le lundi 5 janvier 2026.
insert into public.habits (id, user_id, name, target_per_day, created_at) select
  ('aaaaaaaa-1111-4000-8000-00000000000' || i)::uuid, 'aaaaaaaa-0000-4000-8000-000000000001',
  'h' || i, case i when 1 then 8 else 1 end, '2026-01-05 12:00+01' from generate_series(1, 5) i;

set local role authenticated;
select pg_temp.as_user('aaaaaaaa-0000-4000-8000-000000000001');

create function pg_temp.habit(i integer) returns uuid language sql as $$
  select ('aaaaaaaa-1111-4000-8000-00000000000' || i)::uuid
$$;
create function pg_temp.garden(p_day date) returns text language sql as $$
  select format('%s/%s %s', met, planned, case when bloomed then 'éclose' else 'bouton' end)
  from public.garden_days('aaaaaaaa-0000-4000-8000-000000000001', p_day, p_day)
$$;

-- La règle des 80 %
select is(pg_temp.garden('2026-01-05'), '0/5 bouton', 'rien de tenu : un bouton');
select public.increment_habit(pg_temp.habit(i), '2026-01-05', 1) from generate_series(2, 4) i;
select is(pg_temp.garden('2026-01-05'), '3/5 bouton', '3 sur 5 : pas encore');
select public.increment_habit(pg_temp.habit(1), '2026-01-05', 7);
select is(pg_temp.garden('2026-01-05'), '3/5 bouton', 'une habitude commencée ne compte pas');
select public.increment_habit(pg_temp.habit(1), '2026-01-05', 1);
select is(pg_temp.garden('2026-01-05'), '4/5 éclose', '4 sur 5 : la fleur s''ouvre');

-- Corriger une saisie de ce jour-là
select public.increment_habit(pg_temp.habit(1), '2026-01-05', 1);
select public.increment_habit(pg_temp.habit(1), '2026-01-05', -1);
select is(pg_temp.garden('2026-01-05'), '4/5 éclose', 'retirer un verre de trop ne la referme pas');
select public.increment_habit(pg_temp.habit(1), '2026-01-05', -1);
select is(pg_temp.garden('2026-01-05'), '3/5 bouton', 'annuler le geste la referme');
select public.increment_habit(pg_temp.habit(1), '2026-01-05', 1);

-- Avant le suivi, et jours sans habitude
select is(pg_temp.garden('2026-01-04'), '0/0 bouton', 'avant la première habitude : rien de prévu');
select is(
  (select count(*)::int from public.garden_days('aaaaaaaa-0000-4000-8000-000000000001', '2026-01-05', '2026-01-11')),
  7, 'une ligne par jour, même vide');
update public.habits set days_of_week = '{1,2,3,4,5}';
select is(pg_temp.garden('2026-01-10'), '0/0 bouton', 'samedi sans habitude : jour de repos');
insert into public.habit_logs (habit_id, log_date, value) values (pg_temp.habit(2), '2026-01-10', 1);
select is(pg_temp.garden('2026-01-10'), '0/0 bouton', 'une saisie hors des jours prévus ne fait pas éclore');

-- Une fleur éclose ne fane jamais
update public.habits set days_of_week = '{2}' where id <> pg_temp.habit(5);
select is(pg_temp.garden('2026-01-05'), '0/1 éclose', 'changer les jours ne referme pas une fleur passée');
update public.habits set days_of_week = '{}';
update public.habits set target_per_day = 20 where id = pg_temp.habit(1);
select is(pg_temp.garden('2026-01-05'), '4/5 éclose', 'l''objectif du jour reste celui de la saisie');
insert into public.habits (name) values ('nouvelle');
insert into public.habit_logs (habit_id, log_date, value)
  select id, '2026-01-02', 0 from public.habits where name = 'nouvelle';
select is(pg_temp.garden('2026-01-05'), '4/6 éclose', 'une habitude de plus ne referme pas le passé');
select public.increment_habit(pg_temp.habit(2), '2026-01-05', 1);
select is(pg_temp.garden('2026-01-05'), '4/6 éclose', 'ajouter un geste ne referme jamais');
delete from public.habits where name = 'nouvelle' or id = pg_temp.habit(4);
select is(pg_temp.garden('2026-01-05'), '3/4 éclose', 'supprimer une habitude garde la fleur');

-- Aujourd'hui, au fuseau du profil : archiver ou alléger peut ouvrir la fleur, pas la refermer
create function pg_temp.today() returns date language sql as $$
  select (now() at time zone 'Europe/Paris')::date
$$;
select public.increment_habit(pg_temp.habit(i), pg_temp.today(), 1) from unnest(array[1, 2, 3]) i;
select is(pg_temp.garden(pg_temp.today()), '2/4 bouton', 'aujourd''hui commence');
update public.habits set target_per_day = 1 where id = pg_temp.habit(1);
select is(pg_temp.garden(pg_temp.today()), '3/4 bouton', 'aujourd''hui se juge avec l''objectif actuel');
update public.habits set archived_at = now() where id = pg_temp.habit(5);
select is(pg_temp.garden(pg_temp.today()), '3/3 éclose', 'archiver la dernière ouvre la fleur');
update public.habits set archived_at = null where id = pg_temp.habit(5);
select is(pg_temp.garden(pg_temp.today()), '3/4 éclose', 'la réactiver ne la referme pas');
update public.habits set archived_at = now() where id = pg_temp.habit(3);
select is(pg_temp.garden(pg_temp.today()), '3/4 éclose', 'archivée le jour même, une habitude tenue compte encore');

-- La période lue est bornée
select is(
  (select count(*)::int from public.garden_days('aaaaaaaa-0000-4000-8000-000000000001', '1900-01-01', '2026-01-01')),
  367, 'au plus un an à la fois');

-- Seule la base écrit dans le jardin, et chacun ne voit que le sien
select throws_ok($$insert into public.garden_blooms (bloomed_on) values ('2026-01-06')$$, '42501', null,
  'on ne plante pas une fleur à la main');
select throws_ok('update public.garden_blooms set bloomed_on = bloomed_on + 1', '42501', null,
  'on ne déplace pas une fleur');
select throws_ok('delete from public.garden_blooms', '42501', null, 'on n''arrache pas une fleur');
select is((select count(*)::int from public.garden_blooms), 2, 'Alice voit ses fleurs');
select pg_temp.as_user('bbbbbbbb-0000-4000-8000-000000000002');
select is((select count(*)::int from public.garden_blooms), 0, 'Bob ne voit pas celles d''Alice');
select is(
  (select count(*)::int from public.garden_days('aaaaaaaa-0000-4000-8000-000000000001', '2026-01-05', '2026-01-05') g
    where g.planned > 0 or g.met > 0 or g.bloomed),
  0, 'le jardin d''Alice reste vide pour Bob');

reset role;
select ok(
  (select bool_and(p.prosecdef and p.proconfig = array['search_path=""']) from pg_proc p
   where p.oid in ('private.tend_garden'::regproc, 'private.garden_after_log'::regproc, 'private.garden_after_habit'::regproc)),
  'fonctions internes : security definer, search_path vide');

select * from finish();
rollback;
